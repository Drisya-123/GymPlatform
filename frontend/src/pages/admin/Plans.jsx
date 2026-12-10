import { Check, Pencil, Plus, Power, Tags, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import { plansApi } from "../../api/endpoints";
import Drawer from "../../components/Drawer";
import { ConfirmDialog } from "../../components/Modal";
import { Badge, EmptyState, Field, IconInput, PageHeader, PageLoader, Spinner, Toggle } from "../../components/ui";
import { money } from "../../utils/format";
import { notify } from "../../utils/notify";

const EMPTY = { name: "", description: "", duration_days: 30, price: "", is_active: true };
const GRADS = ["from-brand-500 to-brand-700", "from-accent-500 to-accent-700", "from-violet-500 to-violet-700", "from-orange-500 to-rose-600"];

function PlanDrawer({ open, plan, onClose, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editing = Boolean(plan?.id);

  useEffect(() => { if (open) { setError(""); setForm(plan ? { ...EMPTY, ...plan } : EMPTY); } }, [open, plan]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setError("");
    const payload = { name: form.name.trim(), description: form.description, duration_days: Number(form.duration_days), price: form.price, is_active: form.is_active };
    try {
      editing ? await plansApi.update(plan.id, payload) : await plansApi.create(payload);
      notify.success(editing ? "Plan updated" : "Plan created");
      onSaved(); onClose();
    } catch (err) { const m = getErrorMessage(err); setError(m); notify.error(m); } finally { setSaving(false); }
  };

  return (
    <Drawer open={open} onClose={onClose} title={editing ? "Edit plan" : "Create membership plan"} subtitle="Members can only be assigned active plans"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" form="plan-form" className="btn-primary" disabled={saving}>{saving && <Spinner className="h-4 w-4" />}{editing ? "Save changes" : "Create plan"}</button></>}>
      <form id="plan-form" onSubmit={submit} className="space-y-5">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">{error}</div>}
        <Field label="Plan name"><IconInput icon={Tags} required placeholder="e.g. Quarterly Pro" value={form.name} onChange={set("name")} /></Field>
        <Field label="Description"><textarea className="input" rows="3" placeholder="What’s included? e.g. Gym floor, group classes, locker" value={form.description} onChange={set("description")} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Duration (days)" hint="30 = 1 month · 90 = 3 months · 365 = 1 year"><input className="input" type="number" min="1" required value={form.duration_days} onChange={set("duration_days")} /></Field>
          <Field label="Price (₹)"><input className="input" type="number" min="0" step="0.01" required placeholder="1500" value={form.price} onChange={set("price")} /></Field>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <div><div className="text-sm font-semibold">Active</div><div className="text-xs muted">Inactive plans can’t be sold to new members.</div></div>
          <Toggle checked={form.is_active} onChange={(v) => setForm((f) => ({ ...f, is_active: v }))} label="Active" />
        </div>
      </form>
    </Drawer>
  );
}

export default function Plans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState({ open: false, plan: null });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try { setPlans(await plansApi.list()); } catch (e) { notify.error(e); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (p) => {
    try { await plansApi.update(p.id, { is_active: !p.is_active }); notify.success(`${p.name} ${p.is_active ? "deactivated" : "activated"}`); load(); } catch (e) { notify.error(e); }
  };
  const confirmDelete = async () => {
    setDeleting(true);
    try { await plansApi.remove(toDelete.id); notify.success("Plan deleted"); setToDelete(null); load(); } catch (e) { notify.error(e); setToDelete(null); } finally { setDeleting(false); }
  };

  return (
    <div>
      <PageHeader title="Membership Plans" subtitle="Create the packages members can buy"
        actions={<button className="btn-primary" onClick={() => setDrawer({ open: true, plan: null })}><Plus className="h-4 w-4" /> New Plan</button>} />
      {loading ? <PageLoader /> : plans.length === 0 ? (
        <div className="card"><EmptyState icon={Tags} title="No plans yet" text="Create your first membership plan, then assign it to members."
          action={<button className="btn-primary" onClick={() => setDrawer({ open: true, plan: null })}><Plus className="h-4 w-4" /> Create plan</button>} /></div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((p, i) => (
            <div key={p.id} className={`card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg ${p.is_active ? "" : "opacity-70"}`}>
              <div className={`bg-gradient-to-br p-6 text-white ${p.is_active ? GRADS[i % GRADS.length] : "from-slate-400 to-slate-600"}`}>
                <div className="flex items-center justify-between"><h3 className="text-lg font-bold">{p.name}</h3>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold">{p.is_active ? "Active" : "Inactive"}</span></div>
                <div className="mt-4 flex items-end gap-1"><span className="text-4xl font-extrabold">{money(p.price)}</span></div>
                <div className="mt-1 text-sm text-white/80">for {p.duration_days} days · ≈ {money(p.price / p.duration_days)}/day</div>
              </div>
              <div className="flex-1 space-y-2.5 p-6 text-sm">
                {(p.description || "Full gym access").split(/\n|,/).filter(Boolean).slice(0, 4).map((line) => (
                  <div key={line} className="flex items-start gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /><span>{line.trim()}</span></div>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                <Badge tone={p.is_active ? "green" : "slate"}>{p.is_active ? "On sale" : "Hidden"}</Badge>
                <div className="flex gap-0.5">
                  <button className="btn-icon" title="Edit" onClick={() => setDrawer({ open: true, plan: p })}><Pencil className="h-4 w-4" /></button>
                  <button className="btn-icon" title={p.is_active ? "Deactivate" : "Activate"} onClick={() => toggle(p)}><Power className="h-4 w-4" /></button>
                  <button className="btn-icon-danger" title="Delete" onClick={() => setToDelete(p)}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <PlanDrawer open={drawer.open} plan={drawer.plan} onClose={() => setDrawer({ open: false, plan: null })} onSaved={load} />
      <ConfirmDialog open={Boolean(toDelete)} busy={deleting} title="Delete plan?" onClose={() => setToDelete(null)} onConfirm={confirmDelete}
        message={`Delete “${toDelete?.name}”? Plans that already have subscriptions can’t be deleted — deactivate them instead.`} />
    </div>
  );
}
