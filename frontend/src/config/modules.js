import {
  BellRing, CalendarDays, ClipboardCheck, Dumbbell, LayoutDashboard, Receipt, ShieldCheck, Tags, UserCog, Users,
} from "lucide-react";

/* Module keys MUST match backend accounts/rbac.py (modules_for).
   The backend decides WHICH modules a user gets (role + Admin toggles);
   this file only decides how they look and where they live per role. */
export const ROLE_BASE = { ADMIN: "/admin", TRAINER: "/trainer", MEMBER: "/member" };

export const MODULES = {
  dashboard:     { icon: LayoutDashboard, path: "dashboard", label: () => "Dashboard" },
  members:       { icon: Users,           path: "members",   label: (r) => (r === "TRAINER" ? "My Members" : "Members") },
  trainers:      { icon: UserCog,         path: "trainers",  label: () => "Trainers" },
  plans:         { icon: Tags,            path: "plans",     label: () => "Plans" },
  subscriptions: { icon: Receipt,         path: "subscriptions", label: () => "Subscriptions" },
  expiry_alerts: { icon: BellRing,        path: "expiry-alerts", label: () => "Expiry Alerts" },
  programs:      { icon: Dumbbell,        path: "programs",  label: (r) => (r === "MEMBER" ? "My Plan" : "Workout & Diet") },
  classes:       { icon: CalendarDays,    path: "classes",   label: (r) => (r === "MEMBER" ? "Book Classes" : "Classes") },
  attendance:    { icon: ClipboardCheck,  path: "attendance", label: () => "Attendance" },
  access_control:{ icon: ShieldCheck,     path: "access-control", label: () => "Access Control" },
};

export const MODULE_ORDER = [
  "dashboard", "members", "trainers", "plans", "subscriptions", "expiry_alerts",
  "programs", "classes", "attendance", "access_control",
];

export const homePath = (role) => `${ROLE_BASE[role] || ""}/dashboard`;
export const modulePath = (key, role) => `${ROLE_BASE[role]}/${MODULES[key].path}`;
export const moduleLabel = (key, role) => MODULES[key].label(role);
