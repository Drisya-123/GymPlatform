import { BellRing, CalendarCheck, IndianRupee, Plus, Receipt, UserCog, UserPlus, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { dashboardApi } from "../../api/endpoints";
import MemberFormDrawer from "../../components/MemberFormDrawer";
import TrainerFormDrawer from "../../components/TrainerFormDrawer";
import { Avatar, PageHeader, PageLoader, StatCard, SubscriptionProgress } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { fmtDate, greeting, money } from "../../utils/format";
import { notify } from "../../utils/notify";

function RevenueChart({ data }) {
  const max = Math.max(...data.map((d) => Number(d.revenue)), 1);
  return (
    <div className="flex h-44 items-end gap-3">
      {data.map((d, i) => {
        const h = Math.max((Number(d.revenue) / max) * 100, 3);
        const last = i === data.length - 1;
        return (
          <div key={d.month} className="group flex flex-1 flex-col items-center gap-2">
            <div className="text-[11px] font-semibold opacity-0 transition group-hover:opacity-100">{money(d.revenue)}</div>
            <div className="flex w-full flex-1 items-end"><div className={`w-full rounded-t-lg transition-all ${last ? "bg-gradient-to-t from-brand-600 to-accent-500" : "bg-slate-200 group-hover:bg-brand-300 dark:bg-slate-700"}`} style={{ height: `${h}%` }} /></div>
            <div className="text-xs muted">{d.month}</div>
          </div>
        );
      })}
    </div>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [memberDrawer, setMemberDrawer] = useState(false);
  const [trainerDrawer, setTrainerDrawer] = useState(false);

  const load = useCallback(() => dashboardApi.stats().then(setStats).catch((e) => notify.error(e)), []);
  useEffect(() => { load(); }, [load]);

  const quick = [
    { label: "Add Member", icon: UserPlus, onClick: () => setMemberDrawer(true), cls: "btn-primary" },
    { label: "Add Trainer", icon: Plus, onClick: () => setTrainerDrawer(true), cls: "btn-accent" },
    { label: "Assign Plan", icon: Receipt, onClick: () => navigate("/admin/subscriptions"), cls: "btn-secondary" },
    { label: "Send Reminders", icon: BellRing, onClick: () => navigate("/admin/expiry-alerts"), cls: "btn-secondary" },
  ];

  return (
    <div>
      <PageHeader title={`${greeting()}, ${user.full_name.split(" ")[0]} 👋`} subtitle="Here’s how your gym is doing today" />

      {/* Quick actions */}
      <div className="card mb-6 flex flex-wrap items-center gap-3 p-4">
        <span className="mr-1 text-sm font-semibold muted">Quick actions</span>
        {quick.map((q) => <button key={q.label} className={q.cls} onClick={q.onClick}><q.icon className="h-4 w-4" />{q.label}</button>)}
      </div>

      {!stats ? <PageLoader /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Users} tone="blue" label="Total members" value={stats.total_members} hint={`${stats.total_active_members} with active plans`} onClick={() => navigate("/admin/members")} />
            <StatCard icon={UserCog} tone="purple" label="Active trainers" value={stats.active_trainers} onClick={() => navigate("/admin/trainers")} />
            <StatCard icon={Receipt} tone="green" label="Active subscriptions" value={stats.active_subscriptions} hint={`${stats.expiring_soon_count} expiring in 7 days`} onClick={() => navigate("/admin/subscriptions")} />
            <StatCard icon={IndianRupee} tone="amber" label="Revenue this month" value={money(stats.monthly_revenue)} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="card p-6 lg:col-span-2">
              <div className="mb-5 flex items-center justify-between"><div><h3 className="font-bold">Revenue trend</h3><p className="text-sm muted">Last 6 months · hover a bar for the amount</p></div>
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800"><CalendarCheck className="h-4 w-4 text-brand-600" /><strong>{stats.todays_checkins}</strong> <span className="muted">check-ins today</span></div></div>
              <RevenueChart data={stats.revenue_trend} />
            </div>

            <div className="card p-6">
              <div className="mb-4 flex items-center justify-between"><h3 className="font-bold">Expiring soon</h3><button className="text-sm font-medium text-brand-600" onClick={() => navigate("/admin/expiry-alerts")}>View all</button></div>
              {stats.expiring_soon.length === 0 ? <p className="py-8 text-center text-sm muted">🎉 Nothing expiring this week</p> : (
                <ul className="space-y-4">{stats.expiring_soon.map((s) => (
                  <li key={s.id} className="flex items-center gap-3"><Avatar name={s.member_name} size="sm" />
                    <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{s.member_name}</div><div className="text-xs muted">{s.plan_name} · ends {fmtDate(s.end_date)}</div></div>
                    <span className={s.days_left <= 2 ? "badge-red" : "badge-amber"}>{s.days_left}d</span></li>))}</ul>
              )}
            </div>
          </div>

          <div className="card mt-6 p-6">
            <div className="mb-4 flex items-center justify-between"><h3 className="font-bold">Recently joined</h3><button className="text-sm font-medium text-brand-600" onClick={() => navigate("/admin/members")}>All members</button></div>
            {stats.recent_members.length === 0 ? <p className="py-6 text-center text-sm muted">No members yet — add your first one!</p> : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{stats.recent_members.map((m) => (
                <div key={m.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800"><Avatar name={m.full_name} />
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{m.full_name}</div><div className="mt-1.5"><SubscriptionProgress sub={m.subscription} /></div></div></div>))}</div>
            )}
          </div>
        </>
      )}
      <MemberFormDrawer open={memberDrawer} member={null} onClose={() => setMemberDrawer(false)} onSaved={load} />
      <TrainerFormDrawer open={trainerDrawer} trainer={null} onClose={() => setTrainerDrawer(false)} onSaved={load} />
    </div>
  );
}
