import { Inbox, Loader2, Search } from "lucide-react";

/* ---------------------------------------------------------------- Avatar */
const AVATAR_TONES = [
  "from-blue-500 to-indigo-500", "from-emerald-500 to-teal-500", "from-orange-500 to-rose-500",
  "from-violet-500 to-fuchsia-500", "from-sky-500 to-cyan-500",
];
const AVATAR_SIZES = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-14 w-14 text-lg", xl: "h-20 w-20 text-2xl" };

export function Avatar({ name = "?", size = "md", className = "" }) {
  const idx = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_TONES.length;
  const initials = name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
  return (
    <div className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-semibold text-white ${AVATAR_TONES[idx]} ${AVATAR_SIZES[size]} ${className}`}>
      {initials}
    </div>
  );
}

/* ----------------------------------------------------------------- Badges */
const BADGE = { green: "badge-green", red: "badge-red", amber: "badge-amber", blue: "badge-blue", purple: "badge-purple", slate: "badge-slate" };

export function Badge({ tone = "slate", dot = true, children, className = "" }) {
  return (
    <span className={`${BADGE[tone]} ${className}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const STATUS = {
  ACTIVE: ["Active", "green"], EXPIRING_SOON: ["Expiring soon", "amber"], UPCOMING: ["Upcoming", "blue"],
  EXPIRED: ["Expired", "red"], CANCELLED: ["Cancelled", "slate"], INACTIVE: ["Inactive", "slate"], NO_PLAN: ["No plan", "slate"],
};
export function StatusBadge({ status }) {
  const [label, tone] = STATUS[status] || [status, "slate"];
  return <Badge tone={tone}>{label}</Badge>;
}

const ROLE = { ADMIN: ["Admin", "purple"], TRAINER: ["Trainer", "blue"], MEMBER: ["Member", "green"] };
export function RoleBadge({ role }) {
  const [label, tone] = ROLE[role] || [role, "slate"];
  return <Badge tone={tone}>{label}</Badge>;
}

/* ------------------------------------------------------------ Progress bar */
const BAR = {
  green: "from-emerald-400 to-emerald-600", amber: "from-amber-300 to-amber-500",
  red: "from-red-400 to-red-600", blue: "from-brand-400 to-brand-600", white: "from-white to-white/80",
};
export function ProgressBar({ value = 0, tone = "green", className = "", track }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full ${track || "bg-slate-100 dark:bg-slate-800"} ${className}`}>
      <div className={`h-full rounded-full bg-gradient-to-r transition-all duration-700 ${BAR[tone]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Days-remaining bar for a subscription summary object from the API. */
export function SubscriptionProgress({ sub }) {
  if (!sub) return <span className="text-sm muted">No plan assigned</span>;
  const tone = sub.status === "EXPIRED" ? "red" : sub.days_left <= 7 ? "amber" : "green";
  const text = sub.status === "UPCOMING" ? "Starts soon" : sub.days_left > 0 ? `${sub.days_left} days left` : sub.days_left === 0 ? "Ends today" : "Expired";
  return (
    <div className="min-w-[150px]">
      <div className="mb-1 flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-slate-700 dark:text-slate-200">{sub.plan_name}</span>
        <span className="muted">{text}</span>
      </div>
      <ProgressBar value={sub.progress_pct} tone={tone} />
    </div>
  );
}

/* --------------------------------------------------------------- Stat card */
const STAT_TONES = {
  blue: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300",
  green: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300",
  purple: "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300",
  red: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300",
};
export function StatCard({ icon: Icon, label, value, hint, tone = "blue", onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={`card flex items-center gap-4 p-5 text-left ${onClick ? "transition hover:-translate-y-0.5 hover:shadow-lg" : ""}`}>
      <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${STAT_TONES[tone]}`}><Icon className="h-6 w-6" /></div>
      <div className="min-w-0">
        <div className="truncate text-2xl font-bold tracking-tight">{value}</div>
        <div className="text-sm muted">{label}</div>
        {hint && <div className="mt-0.5 text-xs text-brand-600 dark:text-brand-400">{hint}</div>}
      </div>
    </Tag>
  );
}

/* ----------------------------------------------------------------- Layout */
export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800"><Icon className="h-7 w-7" /></div>
      <h3 className="text-base font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ className = "h-5 w-5" }) {
  return <Loader2 className={`animate-spin ${className}`} />;
}

export function PageLoader({ label = "Loading…" }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 muted"><Spinner className="h-5 w-5 text-brand-600" /> {label}</div>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search…", className = "" }) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input className="input pl-10" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}

/* ------------------------------------------------------------------ Forms */
export function Field({ label, hint, children, className = "" }) {
  return (
    <div className={className}>
      {label && <label className="label">{label}</label>}
      {children}
      {hint && <p className="mt-1 text-xs muted">{hint}</p>}
    </div>
  );
}

export function IconInput({ icon: Icon, className = "", right, ...props }) {
  return (
    <div className="relative">
      {Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />}
      <input {...props} className={`input ${Icon ? "pl-10" : ""} ${right ? "pr-11" : ""} ${className}`} />
      {right && <div className="absolute right-2 top-1/2 -translate-y-1/2">{right}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 disabled:opacity-50 ${checked ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`} />
    </button>
  );
}

export function Section({ title, icon: Icon, children }) {
  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {Icon && <Icon className="h-4 w-4" />} {title}
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}
