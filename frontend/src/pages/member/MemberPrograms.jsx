import { Dumbbell, Salad } from "lucide-react";
import { useEffect, useState } from "react";
import { programsApi } from "../../api/endpoints";
import { Badge, EmptyState, PageHeader, PageLoader } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { WEEKDAYS, WEEKDAYS_LONG, mealLabel } from "../../utils/format";
import { notify } from "../../utils/notify";

export default function MemberPrograms() {
  const { can } = useAuth();
  const showW = can("view_workouts");
  const showD = can("view_diet_plans");
  const [data, setData] = useState(null);
  const [tab, setTab] = useState(showW ? "workout" : "diet");
  const [day, setDay] = useState(null);

  useEffect(() => { programsApi.mine().then((d) => { setData(d); setDay(d.weekday); }).catch((e) => notify.error(e)); }, []);
  if (!data) return <PageLoader />;

  const exercises = data.workout?.by_day?.[String(day)] || [];
  const meals = data.diet?.meals || [];

  return (
    <div>
      <PageHeader title="My Plan" subtitle="Your workout routine and meal plan from your trainer" />
      <div className="mb-5 flex gap-2">
        {showW && <button onClick={() => setTab("workout")} className={`chip flex items-center gap-2 ${tab === "workout" ? "chip-active" : ""}`}><Dumbbell className="h-4 w-4" /> Workout</button>}
        {showD && <button onClick={() => setTab("diet")} className={`chip flex items-center gap-2 ${tab === "diet" ? "chip-active" : ""}`}><Salad className="h-4 w-4" /> Diet</button>}
      </div>

      {tab === "workout" && showW && (
        <div className="card p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-bold">{data.workout.title || "Workout routine"}</h2>{data.workout.goal && <p className="text-sm muted">Goal: {data.workout.goal}</p>}</div></div>
          <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
            {WEEKDAYS.map((w, i) => (
              <button key={w} onClick={() => setDay(i)} className={`chip ${day === i ? "chip-active" : ""}`}>{w}{i === data.weekday && <span className="ml-1.5 text-[10px] uppercase opacity-80">today</span>}</button>
            ))}
          </div>
          <h3 className="mb-3 font-semibold">{WEEKDAYS_LONG[day]}</h3>
          {exercises.length === 0 ? <EmptyState icon={Dumbbell} title="Rest day 🧘" text="Recover, stretch and hydrate." /> : (
            <div className="space-y-3">{exercises.map((ex, i) => (
              <div key={ex.id ?? i} className="flex items-center gap-4 rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 font-bold text-brand-600 dark:bg-brand-500/10">{i + 1}</div>
                <div className="min-w-0 flex-1"><div className="font-semibold">{ex.name}</div>{ex.notes && <div className="text-xs muted">{ex.notes}</div>}</div>
                <Badge tone="blue" dot={false}>{ex.sets} × {ex.reps}</Badge>
              </div>))}</div>
          )}
          {data.workout.notes && <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60"><strong>Trainer notes:</strong> {data.workout.notes}</p>}
        </div>
      )}

      {tab === "diet" && showD && (
        <div className="card p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{data.diet.title || "Meal plan"}</h2>
            {meals.length > 0 && <Badge tone="green" dot={false}>{data.diet.total_calories} kcal{data.diet.calorie_target ? ` / ${data.diet.calorie_target} target` : ""}</Badge>}</div>
          {meals.length === 0 ? <EmptyState icon={Salad} title="No diet plan yet" text="Your trainer will add one soon." /> : (
            <div className="space-y-3">{meals.map((m, i) => (
              <div key={m.id ?? i} className="rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                <div className="flex items-center justify-between"><div className="font-semibold">{mealLabel(m.meal_type)}{m.time_hint && <span className="ml-2 text-xs font-normal muted">{m.time_hint}</span>}</div>{m.calories ? <Badge tone="green" dot={false}>{m.calories} kcal</Badge> : null}</div>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{m.description}</p>
              </div>))}</div>
          )}
          {data.diet.notes && <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60"><strong>Notes:</strong> {data.diet.notes}</p>}
        </div>
      )}
      {!showW && !showD && <div className="card"><EmptyState icon={Dumbbell} title="Nothing to show yet" /></div>}
    </div>
  );
}
