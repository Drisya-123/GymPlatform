import { ArrowLeft, Dumbbell, Plus, Salad, Save, Trash2, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { membersApi, programsApi } from "../../api/endpoints";
import { Avatar, EmptyState, Field, PageHeader, PageLoader, SearchBox, Spinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { MEAL_TYPES, WEEKDAYS, WEEKDAYS_LONG, uid } from "../../utils/format";
import { notify } from "../../utils/notify";

const todayIdx = () => (new Date().getDay() + 6) % 7; // JS: Sun=0 → our Mon=0

/* --------------------------------------------------------------- Workout */
function WorkoutEditor({ member }) {
  const [data, setData] = useState(null);
  const [day, setDay] = useState(todayIdx());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    programsApi.workout(member.id).then((d) => setData({ title: d.title, goal: d.goal, notes: d.notes, items: d.items.map((i) => ({ ...i, _k: uid() })) })).catch((e) => notify.error(e));
  }, [member.id]);
  if (!data) return <PageLoader />;

  const dayItems = data.items.filter((i) => i.weekday === day);
  const patch = (k, v) => setData((d) => ({ ...d, [k]: v }));
  const upd = (key, p) => patch("items", data.items.map((i) => (i._k === key ? { ...i, ...p } : i)));
  const add = () => patch("items", [...data.items, { _k: uid(), weekday: day, name: "", sets: 3, reps: "10", notes: "" }]);
  const remove = (key) => patch("items", data.items.filter((i) => i._k !== key));

  const save = async () => {
    setSaving(true);
    try {
      const items = data.items.filter((i) => i.name.trim()).map(({ _k, id, ...rest }) => ({ ...rest, name: rest.name.trim(), sets: Number(rest.sets) || 1 }));
      await programsApi.saveWorkout(member.id, { title: data.title, goal: data.goal, notes: data.notes, items });
      notify.success(`Workout routine saved for ${member.full_name}`);
    } catch (e) { notify.error(e); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Routine name"><input className="input" placeholder="e.g. Push / Pull / Legs" value={data.title} onChange={(e) => patch("title", e.target.value)} /></Field>
        <Field label="Goal"><input className="input" placeholder="e.g. Build strength" value={data.goal} onChange={(e) => patch("goal", e.target.value)} /></Field>
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {WEEKDAYS.map((w, i) => {
          const n = data.items.filter((x) => x.weekday === i).length;
          return <button key={w} onClick={() => setDay(i)} className={`chip ${day === i ? "chip-active" : ""}`}>{w}{n > 0 && <span className="ml-1.5 opacity-70">{n}</span>}</button>;
        })}
      </div>
      <div>
        <div className="mb-3 text-sm font-semibold">{WEEKDAYS_LONG[day]}</div>
        {dayItems.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm muted dark:border-slate-700">Rest day — or add exercises below.</div>}
        <div className="space-y-3">
          {dayItems.map((it) => (
            <div key={it._k} className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
              <input className="input col-span-12 sm:col-span-5" placeholder="Exercise (e.g. Bench Press)" value={it.name} onChange={(e) => upd(it._k, { name: e.target.value })} />
              <input className="input col-span-4 sm:col-span-2" type="number" min="1" max="30" aria-label="Sets" placeholder="Sets" value={it.sets} onChange={(e) => upd(it._k, { sets: e.target.value })} />
              <input className="input col-span-5 sm:col-span-2" aria-label="Reps" placeholder="Reps" value={it.reps} onChange={(e) => upd(it._k, { reps: e.target.value })} />
              <button className="btn-icon-danger col-span-3 justify-self-end sm:col-span-1" onClick={() => remove(it._k)} aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
              <input className="input col-span-12 sm:col-span-12" placeholder="Notes (tempo, rest, tips)" value={it.notes} onChange={(e) => upd(it._k, { notes: e.target.value })} />
            </div>
          ))}
        </div>
        <button className="btn-secondary btn-sm mt-3" onClick={add}><Plus className="h-4 w-4" /> Add exercise</button>
      </div>
      <Field label="General notes"><textarea className="input" rows="2" placeholder="Warm-up, progression, safety…" value={data.notes} onChange={(e) => patch("notes", e.target.value)} /></Field>
      <div className="flex justify-end"><button className="btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} Save workout</button></div>
    </div>
  );
}

/* ------------------------------------------------------------------ Diet */
function DietEditor({ member }) {
  const [data, setData] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    programsApi.diet(member.id).then((d) => setData({ title: d.title, calorie_target: d.calorie_target ?? "", notes: d.notes, items: d.items.map((i) => ({ ...i, _k: uid() })) })).catch((e) => notify.error(e));
  }, [member.id]);
  if (!data) return <PageLoader />;

  const patch = (k, v) => setData((d) => ({ ...d, [k]: v }));
  const upd = (key, p) => patch("items", data.items.map((i) => (i._k === key ? { ...i, ...p } : i)));
  const add = () => patch("items", [...data.items, { _k: uid(), meal_type: "BREAKFAST", time_hint: "", description: "", calories: "" }]);
  const total = data.items.reduce((a, i) => a + (Number(i.calories) || 0), 0);

  const save = async () => {
    setSaving(true);
    try {
      const items = data.items.filter((i) => i.description.trim()).map(({ _k, id, ...r }) => ({ ...r, description: r.description.trim(), calories: r.calories === "" || r.calories == null ? null : Number(r.calories) }));
      await programsApi.saveDiet(member.id, { title: data.title, calorie_target: data.calorie_target === "" ? null : Number(data.calorie_target), notes: data.notes, items });
      notify.success(`Diet chart saved for ${member.full_name}`);
    } catch (e) { notify.error(e); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Diet chart name"><input className="input" placeholder="e.g. Lean bulk" value={data.title} onChange={(e) => patch("title", e.target.value)} /></Field>
        <Field label="Daily calorie target" hint={`Planned total: ${total} kcal`}><input className="input" type="number" min="0" placeholder="2200" value={data.calorie_target} onChange={(e) => patch("calorie_target", e.target.value)} /></Field>
      </div>
      <div className="space-y-3">
        {data.items.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm muted dark:border-slate-700">No meals yet. Add the first one below.</div>}
        {data.items.map((m) => (
          <div key={m._k} className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
            <select className="input col-span-6 sm:col-span-3" value={m.meal_type} onChange={(e) => upd(m._k, { meal_type: e.target.value })}>{MEAL_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <input className="input col-span-6 sm:col-span-3" placeholder="Time (8:00 AM)" value={m.time_hint} onChange={(e) => upd(m._k, { time_hint: e.target.value })} />
            <input className="input col-span-9 sm:col-span-4" type="number" min="0" placeholder="Calories" value={m.calories ?? ""} onChange={(e) => upd(m._k, { calories: e.target.value })} />
            <button className="btn-icon-danger col-span-3 justify-self-end sm:col-span-2" onClick={() => patch("items", data.items.filter((i) => i._k !== m._k))} aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
            <textarea className="input col-span-12" rows="2" placeholder="What to eat — e.g. Oats with banana, 3 egg whites" value={m.description} onChange={(e) => upd(m._k, { description: e.target.value })} />
          </div>
        ))}
      </div>
      <button className="btn-secondary btn-sm" onClick={add}><Plus className="h-4 w-4" /> Add meal</button>
      <Field label="General notes"><textarea className="input" rows="2" placeholder="Hydration, supplements, allergies…" value={data.notes} onChange={(e) => patch("notes", e.target.value)} /></Field>
      <div className="flex justify-end"><button className="btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} Save diet chart</button></div>
    </div>
  );
}

/* ------------------------------------------------------------------ Page */
export default function StaffPrograms() {
  const { role, can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const canWorkout = can("manage_workouts");
  const canDiet = can("manage_diets");
  const [tab, setTab] = useState(canWorkout ? "workout" : "diet");

  useEffect(() => { membersApi.list().then(setMembers).catch((e) => notify.error(e)).finally(() => setLoading(false)); }, []);

  const selectedId = Number(params.get("member")) || null;
  const selected = members.find((m) => m.id === selectedId);
  const filtered = useMemo(() => members.filter((m) => !q || m.full_name.toLowerCase().includes(q.toLowerCase())), [members, q]);

  return (
    <div>
      <PageHeader title="Workout & Diet" subtitle={role === "ADMIN" ? "Build routines and meal plans for any member" : "Assign and update plans for your members"} />
      {loading ? <PageLoader /> : members.length === 0 ? (
        <div className="card"><EmptyState icon={Users} title="No members to plan for" text="Members assigned to you will appear here." /></div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className={`card p-4 ${selected ? "hidden lg:block" : ""}`}>
            <SearchBox value={q} onChange={setQ} placeholder="Find a member…" className="mb-3" />
            <div className="max-h-[60vh] space-y-1 overflow-y-auto">
              {filtered.map((m) => (
                <button key={m.id} onClick={() => setParams({ member: m.id })}
                  className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${m.id === selectedId ? "bg-brand-50 ring-1 ring-brand-300 dark:bg-brand-500/10" : "hover:bg-slate-50 dark:hover:bg-slate-800"}`}>
                  <Avatar name={m.full_name} /><div className="min-w-0"><div className="truncate text-sm font-semibold">{m.full_name}</div><div className="truncate text-xs muted">{m.fitness_goal || m.email}</div></div>
                </button>
              ))}
            </div>
          </div>

          <div className={`card p-5 sm:p-6 ${selected ? "" : "hidden lg:block"}`}>
            {!selected ? <EmptyState icon={Dumbbell} title="Select a member" text="Pick someone on the left to edit their workout and diet." /> : (
              <>
                <div className="mb-5 flex items-center gap-3">
                  <button className="btn-icon lg:hidden" onClick={() => setParams({})} aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
                  <Avatar name={selected.full_name} size="lg" />
                  <div><h2 className="text-xl font-bold">{selected.full_name}</h2><p className="text-sm muted">{selected.fitness_goal || "No fitness goal set"}</p></div>
                </div>
                <div className="mb-5 flex gap-2 border-b border-slate-200 dark:border-slate-800">
                  {canWorkout && <button onClick={() => setTab("workout")} className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === "workout" ? "border-brand-600 text-brand-600" : "border-transparent muted"}`}><Dumbbell className="h-4 w-4" /> Workout</button>}
                  {canDiet && <button onClick={() => setTab("diet")} className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === "diet" ? "border-brand-600 text-brand-600" : "border-transparent muted"}`}><Salad className="h-4 w-4" /> Diet</button>}
                </div>
                {tab === "workout" && canWorkout ? <WorkoutEditor key={`w${selected.id}`} member={selected} /> : canDiet ? <DietEditor key={`d${selected.id}`} member={selected} /> : null}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
