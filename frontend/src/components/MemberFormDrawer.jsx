import { CalendarDays, Heart, Home, Mail, Phone, ShieldAlert, Target, User, UserCheck, Lock, Tag } from "lucide-react";
import { useEffect, useState } from "react";
import { membersApi, plansApi, trainersApi } from "../api/endpoints";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../api/client";
import { money, todayISO } from "../utils/format";
import { notify } from "../utils/notify";
import Drawer from "./Drawer";
import { Field, IconInput, Section, Spinner } from "./ui";

const EMPTY = {
  full_name: "", email: "", phone: "", password: "", date_of_birth: "", gender: "", fitness_goal: "", address: "",
  emergency_contact_name: "", emergency_contact_phone: "", health_notes: "",
  assigned_trainer: "", plan: "", start_date: todayISO(),
};

/** Add / Edit member slide-over. Admin can assign Trainer + Plan; a Trainer onboards into their own roster. */
export default function MemberFormDrawer({ open, member, onClose, onSaved }) {
  const { role } = useAuth();
  const isAdmin = role === "ADMIN";
  const editing = Boolean(member?.id);
  const [form, setForm] = useState(EMPTY);
  const [trainers, setTrainers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(member ? Object.fromEntries(Object.entries(EMPTY).map(([k, v]) => [k, member[k] ?? v])) : { ...EMPTY, start_date: todayISO() });
    if (isAdmin) {
      trainersApi.list().then(setTrainers).catch(() => {});
      plansApi.list({ is_active: "true" }).then(setPlans).catch(() => {});
    }
  }, [open, member, isAdmin]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const chosenPlan = plans.find((p) => String(p.id) === String(form.plan));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setError("");
    const payload = { ...form, date_of_birth: form.date_of_birth || null, assigned_trainer: form.assigned_trainer ? Number(form.assigned_trainer) : null };
    if (editing && !payload.password) delete payload.password;
    if (!isAdmin) { delete payload.assigned_trainer; delete payload.plan; delete payload.start_date; }
    else if (!form.plan) { delete payload.plan; delete payload.start_date; } else payload.plan = Number(form.plan);
    if (member?.contacts_hidden) { delete payload.phone; delete payload.emergency_contact_phone; }
    try {
      const saved = editing ? await membersApi.update(member.id, payload) : await membersApi.create(payload);
      notify.success(editing ? `${saved.full_name} updated` : `${saved.full_name} added as a member`);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg); notify.error(msg);
    } finally { setSaving(false); }
  };

  return (
    <Drawer open={open} onClose={onClose} title={editing ? "Edit member" : "Add new member"}
      subtitle={editing ? member.email : "Create the member’s profile and login in one step"}
      footer={<>
        <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" form="member-form" className="btn-primary" disabled={saving}>{saving && <Spinner className="h-4 w-4" />}{editing ? "Save changes" : "Add member"}</button>
      </>}>
      <form id="member-form" onSubmit={submit} className="space-y-8">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">{error}</div>}

        <Section title="Account" icon={User}>
          <Field label="Full name"><IconInput icon={User} required placeholder="e.g. Anu Mathew" value={form.full_name} onChange={set("full_name")} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email (login)"><IconInput icon={Mail} type="email" required placeholder="member@email.com" value={form.email} onChange={set("email")} /></Field>
            <Field label="Phone">
              {member?.contacts_hidden ? <div className="input muted">Hidden by admin</div> : <IconInput icon={Phone} placeholder="+91 98765 43210" value={form.phone} onChange={set("phone")} />}
            </Field>
          </div>
          <Field label={editing ? "New password" : "Login password"} hint={editing ? "Leave blank to keep the current password." : "Minimum 8 characters. Share it with the member."}>
            <IconInput icon={Lock} type="password" autoComplete="new-password" required={!editing} placeholder={editing ? "••••••••" : "Create a password"} value={form.password} onChange={set("password")} />
          </Field>
        </Section>

        {isAdmin && (
          <Section title="Trainer & plan" icon={UserCheck}>
            <Field label="Assigned trainer">
              <select className="input" value={form.assigned_trainer} onChange={set("assigned_trainer")}>
                <option value="">— No trainer yet —</option>
                {trainers.filter((t) => t.is_active || String(t.id) === String(form.assigned_trainer)).map((t) => <option key={t.id} value={t.id}>{t.full_name}{t.specialization ? ` · ${t.specialization}` : ""}</option>)}
              </select>
            </Field>
            <Field label={editing ? "Assign a new plan (optional)" : "Membership plan"} hint={editing ? "Pick a plan only if you want to add a new subscription." : "End date is calculated automatically from the plan’s duration."}>
              <div className="relative">
                <Tag className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <select className="input pl-10" value={form.plan} onChange={set("plan")}>
                  <option value="">{editing ? "Keep current plan" : "— Assign later —"}</option>
                  {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.duration_days} days · {money(p.price)}</option>)}
                </select>
              </div>
            </Field>
            {form.plan && (
              <Field label="Start date"><IconInput icon={CalendarDays} type="date" value={form.start_date} onChange={set("start_date")} />
                {chosenPlan && <p className="mt-1 text-xs muted">Amount: {money(chosenPlan.price)} · valid for {chosenPlan.duration_days} days</p>}
              </Field>
            )}
          </Section>
        )}
        {!isAdmin && !editing && (
          <div className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
            This member will be added to <strong>your</strong> roster. The gym admin will assign their membership plan.
          </div>
        )}

        <Section title="Profile" icon={Target}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date of birth"><IconInput icon={CalendarDays} type="date" value={form.date_of_birth} onChange={set("date_of_birth")} /></Field>
            <Field label="Gender">
              <select className="input" value={form.gender} onChange={set("gender")}>
                <option value="">Prefer not to say</option><option value="M">Male</option><option value="F">Female</option><option value="O">Other</option>
              </select>
            </Field>
          </div>
          <Field label="Fitness goal"><IconInput icon={Target} placeholder="e.g. Lose 8 kg, build strength" value={form.fitness_goal} onChange={set("fitness_goal")} /></Field>
          <Field label="Address"><IconInput icon={Home} placeholder="Street, city" value={form.address} onChange={set("address")} /></Field>
        </Section>

        <Section title="Emergency & health" icon={ShieldAlert}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Emergency contact"><IconInput icon={User} placeholder="Name" value={form.emergency_contact_name} onChange={set("emergency_contact_name")} /></Field>
            <Field label="Emergency phone">
              {member?.contacts_hidden ? <div className="input muted">Hidden by admin</div> : <IconInput icon={Phone} placeholder="Phone number" value={form.emergency_contact_phone} onChange={set("emergency_contact_phone")} />}
            </Field>
          </div>
          <Field label="Health notes"><textarea className="input" rows="3" placeholder="Injuries, allergies, medical conditions…" value={form.health_notes} onChange={set("health_notes")} /></Field>
        </Section>
      </form>
    </Drawer>
  );
}
