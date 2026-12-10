import { CalendarDays, Clock, MapPin, Plus, Users, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "../api/client";
import { classesApi, trainersApi } from "../api/endpoints";
import Drawer from "../components/Drawer";
import Modal, { ConfirmDialog } from "../components/Modal";
import { Avatar, Badge, EmptyState, Field, IconInput, PageHeader, PageLoader, ProgressBar, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { fmtDate, fmtTime } from "../utils/format";
import { notify } from "../utils/notify";

const EMPTY = { title: "", description: "", location: "", trainer: "", starts_at: "", ends_at: "", capacity: 20 };

function ClassDrawer({ open, onClose, onSaved }) {
  const { role, user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [trainers, setTrainers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError(""); setForm(EMPTY);
    if (role === "ADMIN") trainersApi.list().then((t) => setTrainers(t.filter((x) => x.is_active))).catch(() => {});
  }, [open, role]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setError("");
    const payload = { title: form.title.trim(), description: form.description, location: form.location, capacity: Number(form.capacity),
      starts_at: new Date(form.starts_at).toISOString(), ends_at: new Date(form.ends_at).toISOString() };
    if (role === "ADMIN") payload.trainer = Number(form.trainer);
    try { await classesApi.create(payload); notify.success("Class scheduled"); onSaved(); onClose(); }
    catch (err) { const m = getErrorMessage(err); setError(m); notify.error(m); } finally { setSaving(false); }
  };

  return (
    <Drawer open={open} onClose={onClose} title="Schedule a class" subtitle="Members can book until the class is full"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="class-form" className="btn-primary" disabled={saving}>{saving && <Spinner className="h-4 w-4" />}Create class</button></>}>
      <form id="class-form" onSubmit={submit} className="space-y-5">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">{error}</div>}
        <Field label="Title"><IconInput icon={CalendarDays} required placeholder="e.g. Morning HIIT" value={form.title} onChange={set("title")} /></Field>
        {role === "ADMIN" ? (
          <Field label="Trainer"><select className="input" required value={form.trainer} onChange={set("trainer")}><option value="">Select trainer…</option>{trainers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</select></Field>
        ) : <p className="text-sm muted">Trainer: <strong>{user.full_name}</strong> (you)</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Starts"><input className="input" type="datetime-local" required value={form.starts_at} onChange={set("starts_at")} /></Field>
          <Field label="Ends"><input className="input" type="datetime-local" required value={form.ends_at} onChange={set("ends_at")} /></Field>
          <Field label="Capacity"><input className="input" type="number" min="1" required value={form.capacity} onChange={set("capacity")} /></Field>
          <Field label="Location"><IconInput icon={MapPin} placeholder="Studio A" value={form.location} onChange={set("location")} /></Field>
        </div>
        <Field label="Description"><textarea className="input" rows="3" placeholder="What should members expect?" value={form.description} onChange={set("description")} /></Field>
      </form>
    </Drawer>
  );
}

export default function Classes() {
  const { role, can } = useAuth();
  const isMember = role === "MEMBER";
  const canCreate = role === "ADMIN" || can("manage_classes");
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [drawer, setDrawer] = useState(false);
  const [attendees, setAttendees] = useState(null);
  const [toCancel, setToCancel] = useState(null);

  const load = useCallback(async () => {
    try { setClasses(await classesApi.list({ upcoming: "true" })); } catch (e) { notify.error(e); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const replace = (u) => setClasses((p) => p.map((c) => (c.id === u.id ? u : c)));

  const book = async (c) => { setBusy(c.id); try { replace(await classesApi.book(c.id)); notify.success(`Booked “${c.title}” 🎉`); } catch (e) { notify.error(e); load(); } finally { setBusy(null); } };
  const unbook = async (c) => { setBusy(c.id); try { replace(await classesApi.cancelBooking(c.id)); notify.success("Booking cancelled"); } catch (e) { notify.error(e); } finally { setBusy(null); } };
  const cancelClass = async () => { try { await classesApi.update(toCancel.id, { is_cancelled: !toCancel.is_cancelled }); notify.success(toCancel.is_cancelled ? "Class reinstated" : "Class cancelled"); setToCancel(null); load(); } catch (e) { notify.error(e); setToCancel(null); } };
  const showAttendees = async (c) => { try { setAttendees({ cls: c, list: await classesApi.attendees(c.id) }); } catch (e) { notify.error(e); } };

  return (
    <div>
      <PageHeader title={isMember ? "Book a Class" : "Class Schedule"} subtitle={isMember ? "Reserve your spot — places are limited" : "Create and manage upcoming sessions"}
        actions={canCreate && <button className="btn-primary" onClick={() => setDrawer(true)}><Plus className="h-4 w-4" /> New Class</button>} />
      {loading ? <PageLoader /> : classes.length === 0 ? (
        <div className="card"><EmptyState icon={CalendarDays} title="No upcoming classes" text={isMember ? "Check back soon for new sessions." : "Schedule your first class."} /></div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((c) => {
            const pct = (c.booked_count / c.capacity) * 100;
            const started = new Date(c.starts_at) <= new Date();
            return (
              <div key={c.id} className={`card flex flex-col p-5 ${c.is_cancelled ? "opacity-60" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><h3 className="truncate text-lg font-bold">{c.title}</h3>
                    <div className="mt-1 flex items-center gap-2 text-sm muted"><Avatar name={c.trainer_name} size="sm" className="!h-6 !w-6 !text-[10px]" />{c.trainer_name}</div></div>
                  {c.is_cancelled ? <Badge tone="slate">Cancelled</Badge> : c.is_full ? <Badge tone="red">Full</Badge> : c.is_booked ? <Badge tone="green">Booked</Badge> : null}
                </div>
                <div className="mt-4 space-y-1.5 text-sm">
                  <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-brand-600" />{fmtDate(c.starts_at)} · {fmtTime(c.starts_at)} – {fmtTime(c.ends_at)}</div>
                  {c.location && <div className="flex items-center gap-2 muted"><MapPin className="h-4 w-4" />{c.location}</div>}
                </div>
                {c.description && <p className="mt-3 text-sm muted">{c.description}</p>}
                <div className="mt-4"><div className="mb-1.5 flex justify-between text-xs"><span className="muted">{c.booked_count}/{c.capacity} booked</span><span className="font-semibold">{c.spots_left} left</span></div>
                  <ProgressBar value={pct} tone={pct >= 100 ? "red" : pct >= 75 ? "amber" : "green"} /></div>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  {isMember ? (!c.is_cancelled && (c.is_booked
                    ? <button className="btn-secondary w-full" disabled={busy === c.id || started} onClick={() => unbook(c)}>Cancel booking</button>
                    : <button className="btn-primary w-full" disabled={busy === c.id || c.is_full || started} onClick={() => book(c)}>{busy === c.id ? <Spinner className="h-4 w-4" /> : null}{c.is_full ? "Class full" : "Book now"}</button>))
                    : <>
                      <button className="btn-secondary btn-sm" onClick={() => showAttendees(c)}><Users className="h-4 w-4" /> Attendees</button>
                      {canCreate && <button className="btn-ghost btn-sm !text-red-600" onClick={() => setToCancel(c)}><XCircle className="h-4 w-4" />{c.is_cancelled ? "Reinstate" : "Cancel class"}</button>}
                    </>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <ClassDrawer open={drawer} onClose={() => setDrawer(false)} onSaved={load} />
      <Modal open={Boolean(attendees)} title={`Attendees · ${attendees?.cls.title}`} onClose={() => setAttendees(null)} size="max-w-md">
        {attendees?.list.length === 0 ? <p className="muted">No bookings yet.</p> : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">{attendees?.list.map((b) => <li key={b.id} className="flex items-center gap-3 py-3"><Avatar name={b.member_name} size="sm" /><div><div className="text-sm font-semibold">{b.member_name}</div><div className="text-xs muted">{b.member_email}</div></div></li>)}</ul>
        )}
      </Modal>
      <ConfirmDialog open={Boolean(toCancel)} title={toCancel?.is_cancelled ? "Reinstate class?" : "Cancel class?"} confirmText={toCancel?.is_cancelled ? "Reinstate" : "Cancel class"} onClose={() => setToCancel(null)} onConfirm={cancelClass}
        message={toCancel?.is_cancelled ? "Members will be able to see and book this class again." : `“${toCancel?.title}” will be hidden from members.`} />
    </div>
  );
}
