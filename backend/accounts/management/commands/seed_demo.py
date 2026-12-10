from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from accounts.models import Role, User
from memberships.models import MembershipPlan, Subscription
from programs.models import DietMeal, DietPlan, WorkoutExercise, WorkoutRoutine
from scheduling.models import GymClass


class Command(BaseCommand):
    help = "Create demo plans, a trainer, members and classes (password for all: Gym@12345)."

    def handle(self, *args, **options):
        pw = "Gym@12345"
        plans = {}
        for name, days, price in [("Monthly", 30, 1500), ("Quarterly", 90, 4000), ("Yearly", 365, 14000)]:
            plans[name], _ = MembershipPlan.objects.get_or_create(
                name=name, defaults={"duration_days": days, "price": price, "description": f"{days}-day access"}
            )

        trainer, _ = User.objects.get_or_create(
            email="trainer@gym.test", defaults={"full_name": "Rahul Trainer", "role": Role.TRAINER}
        )
        trainer.set_password(pw); trainer.save()

        today = timezone.localdate()
        for email, name, plan, start_offset in [
            ("anu@gym.test", "Anu Member", "Monthly", -25),      # expires in ~5 days
            ("john@gym.test", "John Member", "Quarterly", -10),
            ("sara@gym.test", "Sara Member", "Monthly", -29),    # expires tomorrow
        ]:
            user, _ = User.objects.get_or_create(email=email, defaults={"full_name": name, "role": Role.MEMBER})
            user.set_password(pw); user.save()
            profile = user.member_profile
            profile.assigned_trainer = trainer
            profile.fitness_goal = profile.fitness_goal or "Build strength"
            profile.save()
            if not user.subscriptions.exists():
                Subscription.objects.create(
                    member=user, plan=plans[plan], start_date=today + timedelta(days=start_offset),
                    amount_paid=plans[plan].price,
                )

        anu = User.objects.get(email="anu@gym.test")
        if not hasattr(anu, "workout_routine"):
            routine = WorkoutRoutine.objects.create(member=anu, title="Strength Foundation", goal="Build strength", updated_by=trainer)
            plan = [(0, "Bench Press", 4, "8-10"), (0, "Incline Dumbbell Press", 3, "10-12"), (0, "Triceps Pushdown", 3, "12"),
                    (1, "Back Squat", 4, "8"), (1, "Leg Press", 3, "12"), (1, "Calf Raises", 3, "15"),
                    (2, "Deadlift", 4, "6"), (2, "Lat Pulldown", 3, "10-12"), (2, "Barbell Row", 3, "10"),
                    (3, "Shoulder Press", 4, "8-10"), (3, "Lateral Raises", 3, "15"),
                    (4, "Full-body circuit", 3, "12"), (5, "Light cardio 30 min", 1, "30 min")]
            WorkoutExercise.objects.bulk_create([WorkoutExercise(routine=routine, weekday=d, name=n, sets=sets, reps=r, order=i) for i, (d, n, sets, r) in enumerate(plan)])
        if not hasattr(anu, "diet_plan"):
            diet = DietPlan.objects.create(member=anu, title="Lean bulk", calorie_target=2400, updated_by=trainer)
            meals = [("BREAKFAST", "8:00 AM", "Oats with banana, 3 egg whites, black coffee", 520),
                     ("SNACK", "11:00 AM", "Greek yogurt with almonds", 220),
                     ("LUNCH", "1:30 PM", "Grilled chicken, brown rice, mixed vegetables", 680),
                     ("PRE_WORKOUT", "5:00 PM", "Banana and peanut butter toast", 280),
                     ("DINNER", "8:30 PM", "Paneer tikka, 2 rotis, salad", 600)]
            DietMeal.objects.bulk_create([DietMeal(plan=diet, meal_type=t, time_hint=h, description=d, calories=c, order=i) for i, (t, h, d, c) in enumerate(meals)])

        if not GymClass.objects.exists():
            base = timezone.now().replace(minute=0, second=0, microsecond=0) + timedelta(days=1)
            for i, (title, cap) in enumerate([("Morning HIIT", 3), ("Yoga Flow", 15), ("Strength Basics", 10)]):
                start = base + timedelta(days=i, hours=i)
                GymClass.objects.create(
                    title=title, trainer=trainer, starts_at=start, ends_at=start + timedelta(hours=1),
                    capacity=cap, location="Studio A",
                )
        self.stdout.write(self.style.SUCCESS("Demo data ready. Logins: trainer@gym.test / anu@gym.test (pw Gym@12345)"))
