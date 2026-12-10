"""Role-based access control: toggle catalog, effective permissions and sidebar modules.

* ADMIN always has everything.
* TRAINER / MEMBER features are toggles the Admin can switch on/off (Access Control page).
  Rows live in PermissionSetting; a missing row = default (enabled).
* The same toggles are enforced in the API *and* used by the frontend to show/hide UI.
"""
from .models import PermissionSetting, Role

# (key, label, description, group)
CATALOG = {
    Role.TRAINER: [
        ("add_members", "Add new members", "Show “+ Add New Member” and let trainers onboard members (auto-assigned to them).", "Members"),
        ("edit_members", "Edit assigned members", "Allow trainers to update profile details of their assigned members.", "Members"),
        ("view_member_contacts", "View member phone numbers", "Show members’ phone / emergency contact numbers to trainers.", "Members"),
        ("manage_workouts", "Manage workout routines", "Create and update workout routines for assigned members.", "Programs"),
        ("manage_diets", "Manage diet charts", "Create and update diet charts for assigned members.", "Programs"),
        ("manage_classes", "Create & edit classes", "Let trainers schedule and cancel their own group classes.", "Schedule"),
        ("mark_attendance", "Check members in", "Let trainers record gym check-ins for assigned members.", "Schedule"),
    ],
    Role.MEMBER: [
        ("view_workouts", "View workout plan", "Members can see their daily workout routine.", "My plan"),
        ("view_diet_plans", "View diet plan", "Members can see their daily meal plan.", "My plan"),
        ("view_trainer_info", "View assigned trainer", "Show the trainer card (name, specialty, contact) to members.", "My plan"),
        ("book_classes", "Book classes", "Members can browse and book group classes.", "Schedule"),
        ("self_check_in", "Self check-in", "Members can check themselves in at the gym.", "Schedule"),
    ],
}

ALL_KEYS = [row[0] for rows in CATALOG.values() for row in rows]


def effective_permissions(role):
    """{key: bool} for a role."""
    if role == Role.ADMIN:
        return {k: True for k in ALL_KEYS}
    perms = {row[0]: True for row in CATALOG.get(role, [])}
    for s in PermissionSetting.objects.filter(role=role):
        if s.key in perms:
            perms[s.key] = s.enabled
    return perms


def has_perm(user, key):
    return bool(user and user.is_authenticated and effective_permissions(user.role).get(key, False))


def catalog_with_state():
    out = {}
    for role, rows in CATALOG.items():
        state = effective_permissions(role)
        out[role] = [
            {"key": k, "label": label, "description": desc, "group": group, "enabled": state[k]}
            for k, label, desc, group in rows
        ]
    return out


def modules_for(user, perms=None):
    """Sidebar modules for a user (module keys match frontend/src/config/modules.js)."""
    role = user.role
    if role == Role.ADMIN:
        return [
            "dashboard", "members", "trainers", "plans", "subscriptions", "expiry_alerts",
            "classes", "attendance", "programs", "access_control",
        ]
    p = perms if perms is not None else effective_permissions(role)
    if role == Role.TRAINER:
        mods = ["dashboard", "members"]
        if p["manage_workouts"] or p["manage_diets"]:
            mods.append("programs")
        mods.append("classes")
        if p["mark_attendance"]:
            mods.append("attendance")
        return mods
    if role == Role.MEMBER:
        mods = ["dashboard"]
        if p["view_workouts"] or p["view_diet_plans"]:
            mods.append("programs")
        if p["book_classes"]:
            mods.append("classes")
        if p["self_check_in"]:
            mods.append("attendance")
        return mods
    return []
