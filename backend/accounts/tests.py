from datetime import timedelta

from django.core import mail
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import Role, User
from memberships.models import MembershipPlan, Subscription
from scheduling.models import GymClass


class GymApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser("admin@gym.test", "pw-Admin-123", full_name="Admin")
        cls.trainer = User.objects.create_user("t@gym.test", "pw-Trainer-123", full_name="Trainer", role=Role.TRAINER)
        cls.m1 = User.objects.create_user("m1@gym.test", "pw-Member-123", full_name="M One")
        cls.m2 = User.objects.create_user("m2@gym.test", "pw-Member-123", full_name="M Two")
        cls.plan = MembershipPlan.objects.create(name="Monthly", duration_days=30, price=1500)

    def setUp(self):
        cache.clear()  # reset login throttling between tests

    def login(self, email, pw):
        res = self.client.post("/api/auth/login/", {"email": email, "password": pw}, format="json")
        self.assertEqual(res.status_code, 200, res.content)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data

    def test_login_returns_modules_and_me(self):
        data = self.login("ADMIN@gym.test", "pw-Admin-123")  # case-insensitive email
        self.assertIn("expiry_alerts", data["modules"])
        me = self.client.get("/api/auth/me/")
        self.assertEqual(me.data["role"], "ADMIN")
        self.login("m1@gym.test", "pw-Member-123")
        self.assertEqual(self.client.get("/api/auth/me/").data["modules"], ["dashboard", "programs", "classes", "attendance"])

    def test_profiles_created_by_role(self):
        self.assertTrue(hasattr(self.m1, "member_profile"))
        self.assertTrue(hasattr(self.trainer, "trainer_profile"))

    def test_register_creates_member_only(self):
        res = self.client.post(
            "/api/auth/register/",
            {"email": "new@gym.test", "full_name": "New", "password": "Str0ng-pass-99", "role": "ADMIN"},
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.data["user"]["role"], "MEMBER")

    def test_permissions(self):
        self.login("m1@gym.test", "pw-Member-123")
        self.assertEqual(self.client.get("/api/memberships/plans/").status_code, 403)
        self.assertEqual(self.client.get("/api/dashboard/stats/").status_code, 403)
        self.login("t@gym.test", "pw-Trainer-123")
        self.assertEqual(self.client.get("/api/memberships/plans/").status_code, 403)
        self.assertEqual(self.client.get("/api/dashboard/stats/").status_code, 200)

    def test_subscription_end_date_and_expiring_and_reminder(self):
        self.login("admin@gym.test", "pw-Admin-123")
        start = timezone.localdate() - timedelta(days=25)
        res = self.client.post(
            "/api/memberships/subscriptions/",
            {"member": self.m1.id, "plan": self.plan.id, "start_date": start.isoformat()}, format="json",
        )
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.data["end_date"], (start + timedelta(days=30)).isoformat())
        self.assertEqual(res.data["current_status"], "EXPIRING_SOON")
        # overlapping subscription rejected
        dup = self.client.post(
            "/api/memberships/subscriptions/", {"member": self.m1.id, "plan": self.plan.id}, format="json"
        )
        self.assertEqual(dup.status_code, 400)
        exp = self.client.get("/api/memberships/expiring-soon/")
        self.assertEqual(len(exp.data), 1)
        r = self.client.post(f"/api/memberships/subscriptions/{res.data['id']}/send-reminder/")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.data["reminder_count"], 1)
        self.assertEqual(len(mail.outbox), 1)
        stats = self.client.get("/api/dashboard/stats/").data
        self.assertEqual(stats["total_active_members"], 1)
        self.assertEqual(stats["expiring_soon_count"], 1)
        self.assertEqual(stats["monthly_revenue"], "1500.00")

    def test_booking_capacity_and_checkin(self):
        for m in (self.m1, self.m2):
            Subscription.objects.create(member=m, plan=self.plan, amount_paid=1500)
        start = timezone.now() + timedelta(days=1)
        gc = GymClass.objects.create(
            title="HIIT", trainer=self.trainer, starts_at=start, ends_at=start + timedelta(hours=1), capacity=1
        )
        self.login("m1@gym.test", "pw-Member-123")
        self.assertEqual(self.client.post(f"/api/classes/{gc.id}/book/").status_code, 200)
        self.assertEqual(self.client.post(f"/api/classes/{gc.id}/book/").status_code, 400)  # duplicate
        self.login("m2@gym.test", "pw-Member-123")
        full = self.client.post(f"/api/classes/{gc.id}/book/")
        self.assertEqual(full.status_code, 400)
        self.assertIn("full", full.data["detail"])
        # m1 cancels -> m2 can book
        self.login("m1@gym.test", "pw-Member-123")
        self.assertEqual(self.client.post(f"/api/classes/{gc.id}/cancel-booking/").status_code, 200)
        self.login("m2@gym.test", "pw-Member-123")
        self.assertEqual(self.client.post(f"/api/classes/{gc.id}/book/").status_code, 200)
        # check-in: once per day
        self.assertEqual(self.client.post("/api/attendance/check-in/", {}, format="json").status_code, 201)
        self.assertEqual(self.client.post("/api/attendance/check-in/", {}, format="json").status_code, 400)
        # trainer checks in m1 (only allowed for assigned members)
        self.login("t@gym.test", "pw-Trainer-123")
        self.assertEqual(self.client.post("/api/attendance/check-in/", {"member": self.m1.id}, format="json").status_code, 403)
        self.m1.member_profile.assigned_trainer = self.trainer
        self.m1.member_profile.save()
        r = self.client.post("/api/attendance/check-in/", {"member": self.m1.id}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(self.client.get("/api/dashboard/stats/").data["todays_checkins"], 1)  # trainer sees only assigned members

    def test_member_without_subscription_cannot_book(self):
        start = timezone.now() + timedelta(days=1)
        gc = GymClass.objects.create(
            title="Yoga", trainer=self.trainer, starts_at=start, ends_at=start + timedelta(hours=1), capacity=5
        )
        self.login("m1@gym.test", "pw-Member-123")
        self.assertEqual(self.client.post(f"/api/classes/{gc.id}/book/").status_code, 403)

    def test_trainer_creates_only_own_classes(self):
        self.login("t@gym.test", "pw-Trainer-123")
        start = timezone.now() + timedelta(days=2)
        res = self.client.post("/api/classes/", {
            "title": "Core", "starts_at": start.isoformat(), "ends_at": (start + timedelta(hours=1)).isoformat(),
            "capacity": 10}, format="json")
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.data["trainer"], self.trainer.id)


class PeopleAndRbacTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser("admin@gym.test", "pw-Admin-123", full_name="Admin")
        cls.trainer = User.objects.create_user("t@gym.test", "pw-Trainer-123", full_name="Trainer", role=Role.TRAINER)
        cls.trainer2 = User.objects.create_user("t2@gym.test", "pw-Trainer-123", full_name="Trainer Two", role=Role.TRAINER)
        cls.plan = MembershipPlan.objects.create(name="Monthly", duration_days=30, price=1500)

    def setUp(self):
        cache.clear()  # reset login throttling between tests

    def login(self, email, pw):
        res = self.client.post("/api/auth/login/", {"email": email, "password": pw}, format="json")
        self.assertEqual(res.status_code, 200, res.content)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")

    def test_admin_trainer_crud_with_credentials(self):
        self.login("admin@gym.test", "pw-Admin-123")
        r = self.client.post("/api/trainers/", {
            "email": "new.trainer@gym.test", "full_name": "New Trainer", "password": "Tr@iner-pass-1",
            "specialization": "Yoga", "experience_years": 4}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        tid = r.data["id"]
        self.assertEqual(r.data["specialization"], "Yoga")
        self.assertNotIn("password", r.data)
        # the new trainer can log in
        self.client.credentials()
        self.login("new.trainer@gym.test", "Tr@iner-pass-1")
        self.assertEqual(self.client.get("/api/auth/me/").data["role"], "TRAINER")
        # admin edits (no password change) + lists + deletes
        self.login("admin@gym.test", "pw-Admin-123")
        r = self.client.patch(f"/api/trainers/{tid}/", {"experience_years": 6, "phone": "999"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.data["experience_years"], 6)
        self.assertEqual(len(self.client.get("/api/trainers/?search=yoga").data), 1)
        self.assertEqual(self.client.delete(f"/api/trainers/{tid}/").status_code, 204)

    def test_admin_member_crud_with_trainer_and_plan(self):
        self.login("admin@gym.test", "pw-Admin-123")
        r = self.client.post("/api/members/", {
            "email": "mem@gym.test", "full_name": "Mem Ber", "phone": "123", "password": "M3mber-pass-1",
            "assigned_trainer": self.trainer.id, "plan": self.plan.id, "fitness_goal": "Lose weight"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["assigned_trainer_name"], "Trainer")
        self.assertEqual(r.data["subscription"]["plan_name"], "Monthly")
        self.assertEqual(r.data["subscription"]["status"], "ACTIVE")
        mid = r.data["id"]
        r = self.client.patch(f"/api/members/{mid}/", {"assigned_trainer": self.trainer2.id, "full_name": "Mem Renamed"}, format="json")
        self.assertEqual(r.data["assigned_trainer_name"], "Trainer Two")
        # assigning an overlapping plan is rejected
        dup = self.client.patch(f"/api/members/{mid}/", {"plan": self.plan.id}, format="json")
        self.assertEqual(dup.status_code, 400)
        self.assertEqual(self.client.delete(f"/api/members/{mid}/").status_code, 204)
        self.assertFalse(User.objects.filter(pk=mid).exists())

    def test_trainer_scope_and_toggles(self):
        mine = User.objects.create_user("mine@gym.test", "pw-Member-123", full_name="Mine")
        mine.member_profile.assigned_trainer = self.trainer
        mine.member_profile.phone = ""
        mine.member_profile.save()
        mine.phone = "5551234"
        mine.save()
        User.objects.create_user("other@gym.test", "pw-Member-123", full_name="Other")

        self.login("t@gym.test", "pw-Trainer-123")
        lst = self.client.get("/api/members/").data
        self.assertEqual([m["email"] for m in lst], ["mine@gym.test"])
        self.assertEqual(lst[0]["phone"], "5551234")
        self.assertEqual(self.client.delete(f"/api/members/{mine.id}/").status_code, 403)
        # onboarding assigns to self and ignores plan
        r = self.client.post("/api/members/", {
            "email": "boarded@gym.test", "full_name": "Boarded", "password": "B0arded-pass-1", "plan": self.plan.id,
            "assigned_trainer": self.trainer2.id}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["assigned_trainer"], self.trainer.id)
        self.assertIsNone(r.data["subscription"])

        # admin switches toggles off
        self.login("admin@gym.test", "pw-Admin-123")
        for key in ("add_members", "view_member_contacts", "manage_workouts", "manage_diets"):
            res = self.client.patch("/api/auth/permissions/", {"role": "TRAINER", "key": key, "enabled": False}, format="json")
            self.assertEqual(res.status_code, 200, res.content)
        bad = self.client.patch("/api/auth/permissions/", {"role": "TRAINER", "key": "nope", "enabled": False}, format="json")
        self.assertEqual(bad.status_code, 400)

        self.login("t@gym.test", "pw-Trainer-123")
        me = self.client.get("/api/auth/me/").data
        self.assertFalse(me["permissions"]["add_members"])
        self.assertNotIn("programs", me["modules"])
        r = self.client.post("/api/members/", {"email": "x@gym.test", "full_name": "X", "password": "Xxxxxxx-pass-1"}, format="json")
        self.assertEqual(r.status_code, 403)
        lst = self.client.get("/api/members/").data
        self.assertTrue(all(m["phone"] is None for m in lst))
        self.assertEqual(self.client.get(f"/api/programs/workouts/{mine.id}/").status_code, 403)
        # members/trainers cannot reach admin APIs
        self.assertEqual(self.client.get("/api/auth/permissions/").status_code, 403)
        self.assertEqual(self.client.get("/api/trainers/").status_code, 403)

    def test_programs_workflow_and_member_view(self):
        m = User.objects.create_user("p@gym.test", "pw-Member-123", full_name="Prog Member")
        m.member_profile.assigned_trainer = self.trainer
        m.member_profile.save()
        stranger = User.objects.create_user("s@gym.test", "pw-Member-123", full_name="Stranger")

        self.login("t@gym.test", "pw-Trainer-123")
        weekday = timezone.localdate().weekday()
        res = self.client.put(f"/api/programs/workouts/{m.id}/", {
            "title": "Push/Pull", "goal": "Strength",
            "items": [{"weekday": weekday, "name": "Bench Press", "sets": 4, "reps": "8"},
                      {"weekday": (weekday + 1) % 7, "name": "Squat", "sets": 3, "reps": "10"}]}, format="json")
        self.assertEqual(res.status_code, 200, res.content)
        res = self.client.put(f"/api/programs/diets/{m.id}/", {
            "title": "Cut", "calorie_target": 2000,
            "items": [{"meal_type": "BREAKFAST", "description": "Oats", "calories": 400},
                      {"meal_type": "LUNCH", "description": "Rice & dal", "calories": 600}]}, format="json")
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(self.client.put(f"/api/programs/workouts/{stranger.id}/", {"items": []}, format="json").status_code, 403)

        self.login("p@gym.test", "pw-Member-123")
        mine = self.client.get("/api/programs/my/").data
        self.assertEqual([e["name"] for e in mine["workout"]["today"]], ["Bench Press"])
        self.assertEqual(mine["diet"]["total_calories"], 1000)
        self.assertEqual(self.client.put(f"/api/programs/workouts/{m.id}/", {"items": []}, format="json").status_code, 403)
        # admin hides the diet plan from members
        self.login("admin@gym.test", "pw-Admin-123")
        self.client.patch("/api/auth/permissions/", {"role": "MEMBER", "key": "view_diet_plans", "enabled": False}, format="json")
        self.login("p@gym.test", "pw-Member-123")
        self.assertIsNone(self.client.get("/api/programs/my/").data["diet"])

    def test_member_trainer_card_and_admin_dashboard(self):
        m = User.objects.create_user("c@gym.test", "pw-Member-123", full_name="Card Member")
        m.member_profile.assigned_trainer = self.trainer
        m.member_profile.save()
        self.login("c@gym.test", "pw-Member-123")
        prof = self.client.get("/api/auth/me/").data["profile"]
        self.assertEqual(prof["assigned_trainer"]["full_name"], "Trainer")
        self.login("admin@gym.test", "pw-Admin-123")
        stats = self.client.get("/api/dashboard/stats/").data
        for key in ("total_members", "active_trainers", "active_subscriptions", "monthly_revenue", "revenue_trend", "recent_members"):
            self.assertIn(key, stats)
        self.login("t@gym.test", "pw-Trainer-123")
        t = self.client.get("/api/dashboard/stats/").data
        self.assertEqual(t["role"], "TRAINER")
        self.assertNotIn("monthly_revenue", t)
        self.assertEqual(t["assigned_members_count"], 1)
