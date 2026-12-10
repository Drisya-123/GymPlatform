import { Award, Briefcase, Eye, Mail, Pencil, Phone, Plus, Trash2, UserCog, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { trainersApi } from "../../api/endpoints";
import Modal, { ConfirmDialog } from "../../components/Modal";
import TrainerFormDrawer from "../../components/TrainerFormDrawer";
import { Avatar, Badge, EmptyState, PageHeader, PageLoader, SearchBox } from "../../components/ui";
import { notify } from "../../utils/notify";

export default function Trainers() {
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ open: false, trainer: null });
  const [viewing, setViewing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try { setTrainers(await trainersApi.list()); } catch (e) { notify.error(e); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return trainers.filter((t) => !s || [t.full_name, t.email, t.specialization].some((v) => v && v.toLowerCase().includes(s)));
  }, [trainers, q]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await trainersApi.remove(toDelete.id);
      notify.success(`${toDelete.full_name} was deleted`);
      setTrainers((p) => p.filter((t) => t.id !== toDelete.id));
      setToDelete(null);
    } catch (e) { notify.error(e); setToDelete(null); } finally { setDeleting(false); }
  };

  return (
    <div>
      <PageHeader title="Trainers" subtitle="Manage your coaching team and their login credentials"
        actions={<button className="btn-primary" onClick={() => setForm({ open: true, trainer: null })}><Plus className="h-4 w-4" /> Add Trainer</button>} />
      <SearchBox className="mb-5 max-w-sm" value={q} onChange={setQ} placeholder="Search by name, email or specialty…" />

      {loading ? <PageLoader /> : filtered.length === 0 ? (
        <div className="card"><EmptyState icon={UserCog} title={trainers.length ? "No trainers match your search" : "No trainers yet"}
          text={trainers.length ? "Try a different search term." : "Add a trainer so you can assign members to them."}
          action={!trainers.length && <button className="btn-primary" onClick={() => setForm({ open: true, trainer: null })}><Plus className="h-4 w-4" /> Add trainer</button>} /></div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((t) => (
            <div key={t.id} className="card overflow-hidden transition hover:shadow-lg">
              <div className="h-16 bg-gradient-to-r from-brand-600 to-accent-500" />
              <div className="-mt-8 px-5 pb-5">
                <Avatar name={t.full_name} size="lg" className="ring-4 ring-white dark:ring-slate-900" />
                <div className="mt-3 flex items-start justify-between gap-2">
                  <div className="min-w-0"><h3 className="truncate text-lg font-bold">{t.full_name}</h3><p className="truncate text-sm muted">{t.specialization || "General fitness"}</p></div>
                  <Badge tone={t.is_active ? "blue" : "slate"}>{t.is_active ? "Trainer" : "Inactive"}</Badge>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60"><Users className="h-4 w-4 text-brand-600" /><span><strong>{t.members_count}</strong> <span className="muted">members</span></span></div>
                  <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60"><Briefcase className="h-4 w-4 text-accent-600" /><span><strong>{t.experience_years}</strong> <span className="muted">yrs exp</span></span></div>
                </div>
                <div className="mt-4 space-y-1.5 text-sm muted">
                  <div className="flex items-center gap-2"><Mail className="h-4 w-4" /><span className="truncate">{t.email}</span></div>
                  <div className="flex items-center gap-2"><Phone className="h-4 w-4" />{t.phone || "—"}</div>
                </div>
                <div className="mt-4 flex items-center justify-end gap-1 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button className="btn-icon" title="View" onClick={() => setViewing(t)}><Eye className="h-4 w-4" /></button>
                  <button className="btn-icon" title="Edit" onClick={() => setForm({ open: true, trainer: t })}><Pencil className="h-4 w-4" /></button>
                  <button className="btn-icon-danger" title="Delete" onClick={() => setToDelete(t)}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <TrainerFormDrawer open={form.open} trainer={form.trainer} onClose={() => setForm({ open: false, trainer: null })} onSaved={load} />

      <Modal open={Boolean(viewing)} title="Trainer profile" onClose={() => setViewing(null)}
        footer={<button className="btn-primary" onClick={() => { const t = viewing; setViewing(null); setForm({ open: true, trainer: t }); }}><Pencil className="h-4 w-4" /> Edit trainer</button>}>
        {viewing && (
          <div>
            <div className="flex items-center gap-4"><Avatar name={viewing.full_name} size="xl" />
              <div><h3 className="text-xl font-bold">{viewing.full_name}</h3><p className="muted">{viewing.specialization || "General fitness"}</p>
                <div className="mt-2"><Badge tone={viewing.is_active ? "blue" : "slate"}>{viewing.is_active ? "Active trainer" : "Inactive"}</Badge></div></div></div>
            <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div><div className="text-xs muted">Email</div>{viewing.email}</div>
              <div><div className="text-xs muted">Phone</div>{viewing.phone || "—"}</div>
              <div><div className="text-xs muted">Experience</div>{viewing.experience_years} years</div>
              <div><div className="text-xs muted">Assigned members</div>{viewing.members_count}</div>
              <div className="sm:col-span-2"><div className="flex items-center gap-1 text-xs muted"><Award className="h-3.5 w-3.5" /> Certifications</div>{viewing.certifications || "—"}</div>
              <div className="sm:col-span-2"><div className="text-xs muted">Bio</div>{viewing.bio || "—"}</div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(toDelete)} busy={deleting} title="Delete trainer?" onClose={() => setToDelete(null)} onConfirm={confirmDelete}
        message={`${toDelete?.full_name} will lose access. Their ${toDelete?.members_count || 0} assigned member(s) become unassigned. If they have scheduled classes, deactivate the trainer instead.`} />
    </div>
  );
}
