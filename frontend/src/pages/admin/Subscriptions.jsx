import { CalendarDays, Plus, Receipt, XCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getErrorMessage } from "../../api/client";
import { membersApi, plansApi, subscriptionsApi } from "../../api/endpoints";
import Drawer from "../../components/Drawer";
import { ConfirmDialog } from "../../components/Modal";
import { Avatar, EmptyState, Field, IconInput, PageHeader, PageLoader, ProgressBar, Spinner, StatusBadge } from "../../components/ui";
import { addDaysISO, fmtDate, money, todayISO } from "../../utils/format";
import { notify } from "../../utils/notify";

const FILTERS = [["", "All"], ["ACTIVE", "Active"], ["EXPIRING_SOON", "Expiring"], ["UPCOMING", "Upcoming"], ["EXPIRED", "Expired"], ["CANCELLED", "Cancelled"]];

function AssignDrawer({ open, onClose, onSaved }) {
  const [members, setMembers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({ member: "", plan: "", start_date: todayISO() });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError(""); setForm({ member: "", plan: "", start_date: todayISO() });
    Promise.all([membersApi.list(), plansApi.list({ is_active: "true" })]).then(([m, p]) => { setMembers(m); setPlans(p); }).catch((e) => notify.error(e));
  }, [open]);

  const plan = useMemo(() => plans.find((p) => String(p.id) === String(form.plan)), [plans, form.plan]);
  const end = plan && form.start_date ? addDaysISO(form.start_date, plan.duration_days) : null;

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setError("");
    try {
      await subscriptionsApi.create({ member: Number(form.member), plan: Number(form.plan), start_date: form.start_date });
      notify.success("Plan assigned successfully");
      onSaved(); onClose();
    } catch (err) { const m = getErrorMessage(err); setError(m); notify.error(m); } finally { setSaving(false); }
  };

  return (
    <Drawer open={open} onClose={onClose} title="Assign plan to member" subtitle="End date and amount are calculated for you"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" form="assign-form" className="btn-primary" disabled={saving}>{saving && <Spinner className="h-4 w-4" />}Assign plan</button></>}>
      <form id="assign-form" onSubmit={submit} className="space-y-5">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">{error}</div>}
        <Field label="Member"><select className="input" required value={form.member} onChange={(e) => setForm({ ...form, member: e.target.value })}>
          <option value="">Select a member…</option>{members.map((m) => <option key={m.id} value={m.id}>{m.full_name} — {m.email}</option>)}</select></Field>
        <Field label="Plan"><select className="input" required value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}>
          <option value="">Select a plan…</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.duration_days} days · {money(p.price)}</option>)}</select></Field>
        <Field label="Start date"><IconInput icon={CalendarDays} type="date" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></Field>
        {plan && (
          <div className="grid grid-cols-2 gap-4 rounded-xl border border-dashed border-brand-300 bg-brand-50/60 p-4 dark:border-brand-500/40 dark:bg-brand-500/10">
            <div><div className="text-xs muted">End date (auto)</div><div className="font-bold">{fmtDate(end)}</div></div>
            <div><div className="text-xs muted">Amount</div><div className="font-bold">{money(plan.price)}</div></div>
          </div>
        )}
      </form>
    </Drawer>
  );
}

export default function Subscriptions() {
  const [subs, setSubs] = useState([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [toCancel, setToCancel] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setSubs(await subscriptionsApi.list(filter ? { status: filter } : {})); } catch (e) { notify.error(e); } finally { setLoading(false); }
  }, [filter]);
  useEffect(() => { load(); }, [load]);

  const cancel = async () => {
    setBusy(true);
    try { await subscriptionsApi.cancel(toCancel.id); notify.success("Subscription cancelled"); setToCancel(null); load(); } catch (e) { notify.error(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader title="Subscriptions" subtitle="Assign plans to members and track their status"
        actions={<button className="btn-primary" onClick={() => setDrawer(true)}><Plus className="h-4 w-4" /> Assign Plan</button>} />
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {FILTERS.map(([k, label]) => <button key={k} onClick={() => setFilter(k)} className={`chip ${filter === k ? "chip-active" : ""}`}>{label}</button>)}
      </div>
      {loading ? <PageLoader /> : subs.length === 0 ? (
        <div className="card"><EmptyState icon={Receipt} title="No subscriptions found" text="Assign a plan to a member to see it here." /></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-b border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40">
              <tr><th className="th">Member</th><th className="th">Plan</th><th className="th">Validity</th><th className="th">Paid</th><th className="th">Status</th><th className="th text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {subs.map((s) => {
                const total = Math.max((new Date(s.end_date) - new Date(s.start_date)) / 86400000, 1);
                const pct = s.days_left <= 0 ? 0 : Math.min(100, Math.round((s.days_left / total) * 100));
                const live = ["ACTIVE", "EXPIRING_SOON"].includes(s.current_status);
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="td"><div className="flex items-center gap-3"><Avatar name={s.member_detail.full_name} size="sm" /><div><div className="font-semibold">{s.member_detail.full_name}</div><div className="text-xs muted">{s.member_detail.email}</div></div></div></td>
                    <td className="td">{s.plan_detail.name}</td>
                    <td className="td w-56"><div className="mb-1 text-xs muted">{fmtDate(s.start_date)} → {fmtDate(s.end_date)}</div>
                      {live && <><ProgressBar value={pct} tone={s.days_left <= 7 ? "amber" : "green"} /><div className="mt-1 text-xs muted">{s.days_left} days left</div></>}</td>
                    <td className="td">{money(s.amount_paid)}</td>
                    <td className="td"><StatusBadge status={s.current_status} /></td>
                    <td className="td text-right">{!["CANCELLED", "EXPIRED"].includes(s.current_status) && <button className="btn-ghost btn-sm !text-red-600" onClick={() => setToCancel(s)}><XCircle className="h-4 w-4" /> Cancel</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <AssignDrawer open={drawer} onClose={() => setDrawer(false)} onSaved={load} />
      <ConfirmDialog open={Boolean(toCancel)} busy={busy} title="Cancel subscription?" confirmText="Cancel subscription" onClose={() => setToCancel(null)} onConfirm={cancel}
        message={`Cancel ${toCancel?.member_detail.full_name}'s ${toCancel?.plan_detail.name} subscription? They will lose access immediately.`} />
    </div>
  );
}
