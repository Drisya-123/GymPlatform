import { Award, Briefcase, FileText, Lock, Mail, Phone, User } from "lucide-react";
import { useEffect, useState } from "react";
import { getErrorMessage } from "../api/client";
import { trainersApi } from "../api/endpoints";
import { notify } from "../utils/notify";
import Drawer from "./Drawer";
import { Field, IconInput, Section, Spinner, Toggle } from "./ui";

const EMPTY = { full_name: "", email: "", phone: "", password: "", specialization: "", experience_years: 0, bio: "", certifications: "", is_active: true };

export default function TrainerFormDrawer({ open, trainer, onClose, onSaved }) {
  const editing = Boolean(trainer?.id);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(trainer ? Object.fromEntries(Object.entries(EMPTY).map(([k, v]) => [k, trainer[k] ?? v])) : EMPTY);
  }, [open, trainer]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setError("");
    const payload = { ...form, experience_years: Number(form.experience_years) || 0 };
    if (editing && !payload.password) delete payload.password;
    try {
      const saved = editing ? await trainersApi.update(trainer.id, payload) : await trainersApi.create(payload);
      notify.success(editing ? `${saved.full_name} updated` : `${saved.full_name} added as a trainer`);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg); notify.error(msg);
    } finally { setSaving(false); }
  };

  return (
    <Drawer open={open} onClose={onClose} title={editing ? "Edit trainer" : "Add new trainer"}
      subtitle={editing ? trainer.email : "Create the trainer’s profile and login credentials"}
      footer={<>
        <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" form="trainer-form" className="btn-primary" disabled={saving}>{saving && <Spinner className="h-4 w-4" />}{editing ? "Save changes" : "Add trainer"}</button>
      </>}>
      <form id="trainer-form" onSubmit={submit} className="space-y-8">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">{error}</div>}
        <Section title="Login credentials" icon={Lock}>
          <Field label="Full name"><IconInput icon={User} required placeholder="e.g. Rahul Nair" value={form.full_name} onChange={set("full_name")} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email (login)"><IconInput icon={Mail} type="email" required placeholder="trainer@email.com" value={form.email} onChange={set("email")} /></Field>
            <Field label="Phone"><IconInput icon={Phone} placeholder="+91 98765 43210" value={form.phone} onChange={set("phone")} /></Field>
          </div>
          <Field label={editing ? "Reset password" : "Login password"} hint={editing ? "Leave blank to keep the current password." : "Minimum 8 characters."}>
            <IconInput icon={Lock} type="password" autoComplete="new-password" required={!editing} placeholder={editing ? "••••••••" : "Create a password"} value={form.password} onChange={set("password")} />
          </Field>
        </Section>
        <Section title="Professional profile" icon={Briefcase}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Specialization"><IconInput icon={Award} placeholder="e.g. Strength & Conditioning" value={form.specialization} onChange={set("specialization")} /></Field>
            <Field label="Experience (years)"><IconInput icon={Briefcase} type="number" min="0" max="70" value={form.experience_years} onChange={set("experience_years")} /></Field>
          </div>
          <Field label="Certifications"><IconInput icon={FileText} placeholder="e.g. ACE-CPT, Precision Nutrition L1" value={form.certifications} onChange={set("certifications")} /></Field>
          <Field label="Bio"><textarea className="input" rows="3" placeholder="A short introduction members will see…" value={form.bio} onChange={set("bio")} /></Field>
        </Section>
        <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <div><div className="text-sm font-semibold">Account active</div><div className="text-xs muted">Inactive trainers can’t sign in.</div></div>
          <Toggle checked={form.is_active} onChange={(v) => setForm((f) => ({ ...f, is_active: v }))} label="Account active" />
        </div>
      </form>
    </Drawer>
  );
}
