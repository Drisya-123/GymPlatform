import { CalendarDays, CheckCircle2, Circle, Clock, Dumbbell, Flame, Mail, MapPin, Phone, Salad, Sparkles, UserCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { attendanceApi, classesApi, programsApi, subscriptionsApi } from "../../api/endpoints";
import { Avatar, Badge, EmptyState, PageLoader, ProgressBar, Spinner, StatusBadge } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import useChecklist from "../../hooks/useChecklist";
import { fmtDate, fmtTime, greeting, mealLabel, todayISO } from "../../utils/format";
import { notify } from "../../utils/notify";

function Check({ done, onToggle, title, meta, note }) {
  return (
    <button onClick={onToggle} className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition ${done ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/10" : "border-slate-100 hover:border-brand-300 dark:border-slate-800"}`}>
      {done ? <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-500" /> : <Circle className="h-6 w-6 shrink-0 text-slate-300 dark:text-slate-600" />}
      <div className="min-w-0 flex-1">
        <div className={`text-sm font-semibold ${done ? "line-through opacity-60" : ""}`}>{title}</div>
        {note && <div className="truncate text-xs muted">{note}</div>}
      </div>
      <span className="shrink-0 text-xs font-semibold text-slate-500 dark:text-slate-400">{meta}</span>
    </button>
  );
}

export default function MemberDashboard() {
  const { user, can } = useAuth();
  const [sub, setSub] = useState(undefined);
  const [prog, setProg] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [checking, setChecking] = useState(false);
  const [checkedIn, setCheckedIn] = useState(false);
  const day = todayISO();
  const [doneEx, toggleEx] = useChecklist(`gym_ex_${user.id}_${day}`);
  const [doneMeal, toggleMeal] = useChecklist(`gym_meal_${user.id}_${day}`);

  useEffect(() => {
    subscriptionsApi.mine().then((list) => setSub(list.find((s) => ["ACTIVE", "EXPIRING_SOON"].includes(s.current_status)) || list.find((s) => s.current_status === "UPCOMING") || list[0] || null)).catch((e) => { setSub(null); notify.error(e); });
    if (can("view_workouts") || can("view_diet_plans")) programsApi.mine().then(setProg).catch(() => {});
    if (can("book_classes")) classesApi.myBookings().then(setBookings).catch(() => {});
    if (can("self_check_in")) attendanceApi.list({ date: day }).then((r) => setCheckedIn(r.length > 0)).catch(() => {});
  }, [can, day]);

  const checkIn = async () => {
    setChecking(true);
    try { await attendanceApi.checkIn(); setCheckedIn(true); notify.success("You’re checked in. Have a great workout! 💪"); } catch (e) { notify.error(e); } finally { setChecking(false); }
  };

  if (sub === undefined) return <PageLoader />;

  const trainer = user.profile?.assigned_trainer;
  const today = prog?.workout?.today || [];
  const meals = prog?.diet?.meals || [];
  const pct = sub ? (sub.end_date && sub.start_date ? Math.max(0, Math.min(100, Math.round((sub.days_left / Math.max((new Date(sub.end_date) - new Date(sub.start_date)) / 86400000, 1)) * 100))) : 0) : 0;
  const exDone = today.filter((_, i) => doneEx.includes(i)).length;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-600 to-accent-500 p-6 text-white shadow-xl shadow-brand-600/20 sm:p-8">
        <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10" />
        <div className="absolute -bottom-16 right-24 h-40 w-40 rounded-full bg-black/10" />
        <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <div className="flex items-center gap-2 text-sm text-white/80"><Sparkles className="h-4 w-4" /> {greeting()}</div>
            <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Hey {user.full_name.split(" ")[0]}, let’s get moving!</h1>
            {sub ? (
              <div className="mt-6 max-w-xl">
                <div className="flex flex-wrap items-center gap-3"><span className="text-xl font-bold">{sub.plan_detail.name} plan</span>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-800"><StatusBadge status={sub.current_status} /></span></div>
                <ProgressBar className="mt-3 !h-3" track="bg-white/25" tone="white" value={pct} />
                <div className="mt-2 flex justify-between text-sm text-white/85"><span>{sub.days_left > 0 ? `${sub.days_left} days remaining` : sub.days_left === 0 ? "Ends today" : "Membership expired"}</span><span>Valid until {fmtDate(sub.end_date)}</span></div>
              </div>
            ) : <p className="mt-4 text-white/85">You don’t have an active plan yet. Ask the front desk to get you started.</p>}
          </div>
          {can("self_check_in") && (
            <button onClick={checkIn} disabled={checking || checkedIn} className="btn !bg-white !px-6 !py-3.5 !text-brand-700 shadow-lg hover:!bg-white/90">
              {checking ? <Spinner className="h-4 w-4" /> : checkedIn ? <CheckCircle2 className="h-5 w-5 text-emerald-500" /> : <Flame className="h-5 w-5" />}
              {checkedIn ? "Checked in today" : "Check in now"}
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {can("view_workouts") && (
            <section className="card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><Dumbbell className="h-5 w-5 text-brand-600" /> Today’s workout</h2>
                {today.length > 0 && <Badge tone="blue" dot={false}>{exDone}/{today.length} done</Badge>}</div>
              {!prog ? <PageLoader /> : today.length === 0 ? <EmptyState icon={Dumbbell} title={prog.workout?.title || (prog.workout?.by_day && Object.values(prog.workout.by_day).some((d) => d.length)) ? "Rest day 🧘" : "No workout assigned yet"} text="Check the full week in My Plan." /> : (
                <div className="space-y-2.5">{today.map((ex, i) => <Check key={ex.id ?? i} done={doneEx.includes(i)} onToggle={() => toggleEx(i)} title={ex.name} note={ex.notes} meta={`${ex.sets} × ${ex.reps}`} />)}</div>
              )}
            </section>
          )}
          {can("view_diet_plans") && (
            <section className="card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><Salad className="h-5 w-5 text-accent-600" /> Today’s meals</h2>
                {meals.length > 0 && <Badge tone="green" dot={false}>{prog.diet.total_calories} kcal{prog.diet.calorie_target ? ` / ${prog.diet.calorie_target}` : ""}</Badge>}</div>
              {!prog ? <PageLoader /> : meals.length === 0 ? <EmptyState icon={Salad} title="No diet plan yet" text="Your trainer will add your meal plan soon." /> : (
                <div className="space-y-2.5">{meals.map((m, i) => <Check key={m.id ?? i} done={doneMeal.includes(i)} onToggle={() => toggleMeal(i)} title={`${mealLabel(m.meal_type)}${m.time_hint ? ` · ${m.time_hint}` : ""}`} note={m.description} meta={m.calories ? `${m.calories} kcal` : ""} />)}</div>
              )}
            </section>
          )}
          {!can("view_workouts") && !can("view_diet_plans") && <div className="card"><EmptyState icon={Dumbbell} title="Workout and diet plans are coming soon" /></div>}
        </div>

        <div className="space-y-6">
          {can("view_trainer_info") && (
            <section className="card p-5 sm:p-6">
              <h2 className="mb-4 flex items-center gap-2 font-bold"><UserCheck className="h-5 w-5 text-brand-600" /> Your trainer</h2>
              {trainer ? (
                <div>
                  <div className="flex items-center gap-4"><Avatar name={trainer.full_name} size="lg" /><div><div className="font-bold">{trainer.full_name}</div><div className="text-sm muted">{trainer.specialization || "Personal trainer"}</div>{trainer.experience_years > 0 && <div className="text-xs muted">{trainer.experience_years} yrs experience</div>}</div></div>
                  {trainer.bio && <p className="mt-3 text-sm muted">{trainer.bio}</p>}
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {trainer.phone && <a className="btn-secondary btn-sm" href={`tel:${trainer.phone}`}><Phone className="h-4 w-4" /> Call</a>}
                    <a className="btn-secondary btn-sm" href={`mailto:${trainer.email}`}><Mail className="h-4 w-4" /> Email</a>
                  </div>
                </div>
              ) : <p className="text-sm muted">No trainer assigned yet. Ask the front desk to match you with one.</p>}
            </section>
          )}
          {can("book_classes") && (
            <section className="card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><CalendarDays className="h-5 w-5 text-brand-600" /> Upcoming classes</h2><Link to="/member/classes" className="text-sm font-medium text-brand-600">Book</Link></div>
              {bookings.length === 0 ? <p className="text-sm muted">You haven’t booked any classes yet.</p> : (
                <ul className="space-y-3">{bookings.slice(0, 4).map((b) => (
                  <li key={b.id} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><div className="text-sm font-semibold">{b.gym_class.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 text-xs muted"><span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{fmtDate(b.gym_class.starts_at)}, {fmtTime(b.gym_class.starts_at)}</span>{b.gym_class.location && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{b.gym_class.location}</span>}</div></li>))}</ul>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
