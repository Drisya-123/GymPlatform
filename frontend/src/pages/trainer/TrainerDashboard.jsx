import { CalendarDays, CheckCircle2, Clock, Dumbbell, MapPin, Plus, Timer, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { dashboardApi } from "../../api/endpoints";
import MemberFormDrawer from "../../components/MemberFormDrawer";
import { Avatar, EmptyState, PageHeader, PageLoader, ProgressBar, StatCard, SubscriptionProgress } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { fmtTime, greeting } from "../../utils/format";
import { notify } from "../../utils/notify";

export default function TrainerDashboard() {
  const { user, can, hasModule } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [drawer, setDrawer] = useState(false);

  const load = useCallback(() => dashboardApi.stats().then(setData).catch((e) => notify.error(e)), []);
  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <PageHeader title={`${greeting()}, ${user.full_name.split(" ")[0]} 💪`} subtitle="Your members and today’s schedule"
        actions={<>
          {can("add_members") && <button className="btn-primary" onClick={() => setDrawer(true)}><Plus className="h-4 w-4" /> Add New Member</button>}
          {hasModule("programs") && <button className="btn-secondary" onClick={() => navigate("/trainer/programs")}><Dumbbell className="h-4 w-4" /> Workout & Diet</button>}
        </>} />
      {!data ? <PageLoader /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Users} tone="blue" label="Assigned members" value={data.assigned_members_count} onClick={() => navigate("/trainer/members")} />
            <StatCard icon={CheckCircle2} tone="green" label="Active memberships" value={data.active_members_count} />
            <StatCard icon={Timer} tone="amber" label="Expiring in 7 days" value={data.expiring_soon_count} />
            <StatCard icon={CalendarDays} tone="purple" label="Classes today" value={data.classes_today} hint={`${data.todays_checkins} member check-ins`} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            <div className="card p-6 lg:col-span-2">
              <h3 className="mb-4 font-bold">Today’s schedule</h3>
              {data.todays_schedule.length === 0 ? <EmptyState icon={CalendarDays} title="No classes today" text="Enjoy the quieter day — or plan a session." /> : (
                <ol className="relative space-y-4 border-l-2 border-brand-100 pl-5 dark:border-slate-700">
                  {data.todays_schedule.map((c) => (
                    <li key={c.id} className="relative">
                      <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-brand-600 ring-4 ring-white dark:ring-slate-900" />
                      <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                        <div className="flex items-center gap-2 text-xs font-semibold text-brand-600 dark:text-brand-400"><Clock className="h-3.5 w-3.5" />{fmtTime(c.starts_at)} – {fmtTime(c.ends_at)}</div>
                        <div className="mt-1 font-semibold">{c.title}</div>
                        <div className="mt-1 flex items-center justify-between text-xs muted"><span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{c.location || "Gym floor"}</span><span>{c.booked_count}/{c.capacity} booked</span></div>
                        <ProgressBar className="mt-2" value={(c.booked_count / c.capacity) * 100} tone="blue" />
                      </div>
                    </li>))}
                </ol>
              )}
            </div>

            <div className="card p-6 lg:col-span-3">
              <div className="mb-4 flex items-center justify-between"><h3 className="font-bold">My members</h3><button className="text-sm font-medium text-brand-600" onClick={() => navigate("/trainer/members")}>View all</button></div>
              {data.members.length === 0 ? <EmptyState icon={Users} title="No members assigned yet" text={can("add_members") ? "Add your first member to get started." : "The admin will assign members to you."} /> : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {data.members.slice(0, 8).map((m) => (
                    <button key={m.id} onClick={() => hasModule("programs") ? navigate(`/trainer/programs?member=${m.id}`) : navigate("/trainer/members")}
                      className="rounded-xl border border-slate-100 p-3 text-left transition hover:border-brand-300 hover:shadow-md dark:border-slate-800">
                      <div className="flex items-center gap-3"><Avatar name={m.full_name} /><div className="min-w-0"><div className="truncate text-sm font-semibold">{m.full_name}</div><div className="truncate text-xs muted">{m.fitness_goal || "No goal set"}</div></div></div>
                      <div className="mt-3"><SubscriptionProgress sub={m.subscription} /></div>
                    </button>))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
      <MemberFormDrawer open={drawer} member={null} onClose={() => setDrawer(false)} onSaved={load} />
    </div>
  );
}
