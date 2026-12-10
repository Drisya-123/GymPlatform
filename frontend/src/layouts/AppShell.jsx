import { ChevronsLeft, ChevronsRight, Dumbbell, LogOut, MoreHorizontal, Moon, Sun, X } from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Avatar, RoleBadge } from "../components/ui";
import { MODULES, MODULE_ORDER, modulePath, moduleLabel } from "../config/modules";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { notify } from "../utils/notify";

const CONSOLE = { ADMIN: "Admin Console", TRAINER: "Trainer Hub", MEMBER: "Member Portal" };

function Logo({ small }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow-lg shadow-brand-500/30">
        <Dumbbell className="h-5 w-5" />
      </div>
      {!small && <span className="text-lg font-extrabold tracking-tight">FitZone</span>}
    </div>
  );
}

export default function AppShell() {
  const { user, role, modules, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("gym_sidebar") === "1");
  const [sheet, setSheet] = useState(false);

  // Sidebar is built ONLY from the modules the backend granted (role + Admin toggles)
  const items = MODULE_ORDER.filter((k) => modules.includes(k) && MODULES[k]).map((k) => ({
    key: k, label: moduleLabel(k, role), icon: MODULES[k].icon, to: modulePath(k, role),
  }));
  const primary = items.length > 5 ? items.slice(0, 4) : items;
  const overflow = items.length > 5 ? items.slice(4) : [];

  const toggleCollapsed = () => setCollapsed((c) => { localStorage.setItem("gym_sidebar", c ? "0" : "1"); return !c; });
  const handleLogout = async () => { await logout(); notify.success("Signed out. See you soon!"); navigate("/login", { replace: true }); };

  const linkCls = ({ isActive }) =>
    `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
      isActive ? "bg-brand-600 text-white shadow-md shadow-brand-600/30" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`;

  return (
    <div className="min-h-screen">
      {/* ---------------- Desktop sidebar ---------------- */}
      <aside className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-slate-200 bg-white p-3 transition-all duration-300 dark:border-slate-800 dark:bg-slate-900 md:flex ${collapsed ? "w-[76px]" : "w-64"}`}>
        <div className={`flex h-14 items-center ${collapsed ? "justify-center" : "px-2"}`}><Logo small={collapsed} /></div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">
          {items.map((it) => (
            <NavLink key={it.key} to={it.to} title={it.label} className={(s) => `${linkCls(s)} ${collapsed ? "justify-center" : ""}`}>
              <it.icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span className="truncate">{it.label}</span>}
            </NavLink>
          ))}
        </nav>
        {!collapsed && (
          <div className="mb-3 flex items-center gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <Avatar name={user.full_name} />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{user.full_name}</div>
              <RoleBadge role={role} />
            </div>
          </div>
        )}
        <button onClick={toggleCollapsed} className="btn-ghost w-full !justify-start" aria-label="Collapse sidebar">
          {collapsed ? <ChevronsRight className="mx-auto h-5 w-5" /> : <><ChevronsLeft className="h-5 w-5" /> Collapse</>}
        </button>
      </aside>

      <div className={`transition-all duration-300 ${collapsed ? "md:pl-[76px]" : "md:pl-64"}`}>
        {/* ---------------- Top bar ---------------- */}
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/80 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80 md:px-8">
          <div className="md:hidden"><Logo /></div>
          <div className="hidden text-sm font-semibold muted md:block">{CONSOLE[role]}</div>
          <div className="flex-1" />
          <button className="btn-icon" onClick={toggle} aria-label="Toggle dark mode" title={dark ? "Light mode" : "Dark mode"}>
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <div className="hidden items-center gap-3 sm:flex">
            <Avatar name={user.full_name} size="sm" />
            <span className="text-sm font-medium">{user.full_name}</span>
          </div>
          <button className="btn-secondary btn-sm hidden md:inline-flex" onClick={handleLogout}><LogOut className="h-4 w-4" /> Logout</button>
        </header>

        <main className="mx-auto max-w-7xl px-4 pb-28 pt-6 md:px-8 md:pb-10"><Outlet /></main>
      </div>

      {/* ---------------- Mobile bottom navigation ---------------- */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:hidden">
        <div className="flex items-stretch justify-around px-1">
          {primary.map((it) => (
            <NavLink key={it.key} to={it.to} className={({ isActive }) => `flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium ${isActive ? "text-brand-600 dark:text-brand-400" : "text-slate-500"}`}>
              <it.icon className="h-5 w-5" /><span className="max-w-full truncate">{it.label}</span>
            </NavLink>
          ))}
          <button onClick={() => setSheet(true)} className="flex flex-1 flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium text-slate-500">
            <MoreHorizontal className="h-5 w-5" /><span>More</span>
          </button>
        </div>
      </nav>

      {/* ---------------- Mobile slide-up sheet ---------------- */}
      {sheet && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 animate-fade-in bg-slate-900/50" onClick={() => setSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] animate-slide-up overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3"><Avatar name={user.full_name} /><div><div className="font-semibold">{user.full_name}</div><RoleBadge role={role} /></div></div>
              <button className="btn-icon" onClick={() => setSheet(false)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {items.map((it) => (
                <NavLink key={it.key} to={it.to} onClick={() => setSheet(false)}
                  className={({ isActive }) => `flex flex-col items-center gap-2 rounded-2xl p-3 text-center text-xs font-medium ${isActive ? "bg-brand-600 text-white" : "bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-200"}`}>
                  <it.icon className="h-6 w-6" />{it.label}
                </NavLink>
              ))}
            </div>
            <button className="btn-secondary mt-5 w-full" onClick={handleLogout}><LogOut className="h-4 w-4" /> Logout</button>
          </div>
        </div>
      )}
    </div>
  );
}
