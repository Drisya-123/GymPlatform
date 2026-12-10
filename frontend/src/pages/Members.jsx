import { Dumbbell, Eye, Pencil, Phone, Plus, Trash2, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { membersApi } from "../api/endpoints";
import { ConfirmDialog } from "../components/Modal";
import MemberDetailModal from "../components/MemberDetailModal";
import MemberFormDrawer from "../components/MemberFormDrawer";
import { Avatar, EmptyState, PageHeader, PageLoader, SearchBox, StatusBadge, SubscriptionProgress } from "../components/ui";
import { ROLE_BASE } from "../config/modules";
import { useAuth } from "../context/AuthContext";
import { notify } from "../utils/notify";

const FILTERS = [["ALL", "All"], ["ACTIVE", "Active"], ["EXPIRING_SOON", "Expiring"], ["EXPIRED", "Expired"], ["NO_PLAN", "No plan"]];
const statusOf = (m) => m.subscription?.status || "NO_PLAN";

/** Shared by Admin (all members, full CRUD) and Trainer (assigned members only; actions follow Admin toggles). */
export default function Members() {
  const { role, can, hasModule } = useAuth();
  const navigate = useNavigate();
  const isAdmin = role === "ADMIN";
  const canAdd = can("add_members");
  const canEdit = can("edit_members");

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [form, setForm] = useState({ open: false, member: null });
  const [viewing, setViewing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try { setMembers(await membersApi.list()); } catch (e) { notify.error(e); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return members.filter((m) =>
      (filter === "ALL" || statusOf(m) === filter) &&
      (!s || [m.full_name, m.email, m.phone, m.assigned_trainer_name].some((v) => v && v.toLowerCase().includes(s))));
  }, [members, q, filter]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await membersApi.remove(toDelete.id);
      notify.success(`${toDelete.full_name} was deleted`);
      setMembers((p) => p.filter((m) => m.id !== toDelete.id));
      setToDelete(null);
    } catch (e) { notify.error(e); } finally { setDeleting(false); }
  };

  const openPrograms = (m) => navigate(`${ROLE_BASE[role]}/programs?member=${m.id}`);
  const edit = (m) => setForm({ open: true, member: m });
  const Actions = ({ m }) => (
    <div className="flex items-center justify-end gap-0.5">
      <button className="btn-icon" title="View" onClick={() => setViewing(m)}><Eye className="h-4 w-4" /></button>
      {canEdit && <button className="btn-icon" title="Edit" onClick={() => edit(m)}><Pencil className="h-4 w-4" /></button>}
      {hasModule("programs") && <button className="btn-icon" title="Workout & diet" onClick={() => openPrograms(m)}><Dumbbell className="h-4 w-4" /></button>}
      {isAdmin && <button className="btn-icon-danger" title="Delete" onClick={() => setToDelete(m)}><Trash2 className="h-4 w-4" /></button>}
    </div>
  );
  const phone = (m) => (m.contacts_hidden ? <span className="muted">Hidden</span> : m.phone || <span className="muted">—</span>);

  return (
    <div>
      <PageHeader title={isAdmin ? "Members" : "My Members"} subtitle={isAdmin ? "Add, assign and manage every gym member" : "Members assigned to you"}
        actions={canAdd && <button className="btn-primary" onClick={() => setForm({ open: true, member: null })}><Plus className="h-4 w-4" /> {isAdmin ? "Add Member" : "Add New Member"}</button>} />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchBox className="w-full lg:max-w-sm" value={q} onChange={setQ} placeholder="Search name, email, phone or trainer…" />
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {FILTERS.map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)} className={`chip ${filter === k ? "chip-active" : ""}`}>
              {label} <span className="ml-1 opacity-70">{k === "ALL" ? members.length : members.filter((m) => statusOf(m) === k).length}</span>
            </button>
          ))}
        </div>
      </div>

      {loading ? <PageLoader /> : filtered.length === 0 ? (
        <div className="card"><EmptyState icon={Users} title={members.length ? "No members match your search" : "No members yet"}
          text={members.length ? "Try a different filter or search term." : isAdmin ? "Add your first member to get started." : "Members assigned to you will appear here."}
          action={!members.length && canAdd && <button className="btn-primary" onClick={() => setForm({ open: true, member: null })}><Plus className="h-4 w-4" /> Add member</button>} /></div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="card hidden overflow-hidden md:block">
            <table className="w-full">
              <thead className="border-b border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40">
                <tr><th className="th">Member</th>{isAdmin && <th className="th">Trainer</th>}<th className="th">Plan & validity</th><th className="th">Phone</th><th className="th">Status</th><th className="th text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((m) => (
                  <tr key={m.id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="td"><div className="flex items-center gap-3"><Avatar name={m.full_name} /><div className="min-w-0"><div className="font-semibold">{m.full_name}</div><div className="truncate text-xs muted">{m.email}</div></div></div></td>
                    {isAdmin && <td className="td">{m.assigned_trainer_name || <span className="muted">Unassigned</span>}</td>}
                    <td className="td w-64"><SubscriptionProgress sub={m.subscription} /></td>
                    <td className="td">{phone(m)}</td>
                    <td className="td"><StatusBadge status={statusOf(m)} /></td>
                    <td className="td"><Actions m={m} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((m) => (
              <div key={m.id} className="card p-4">
                <div className="flex items-center gap-3"><Avatar name={m.full_name} /><div className="min-w-0 flex-1"><div className="font-semibold">{m.full_name}</div><div className="truncate text-xs muted">{m.email}</div></div><StatusBadge status={statusOf(m)} /></div>
                <div className="mt-3"><SubscriptionProgress sub={m.subscription} /></div>
                <div className="mt-3 flex items-center justify-between text-xs muted">
                  <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{phone(m)}</span>{isAdmin && <span>{m.assigned_trainer_name || "Unassigned"}</span>}
                </div>
                <div className="mt-2 border-t border-slate-100 pt-2 dark:border-slate-800"><Actions m={m} /></div>
              </div>
            ))}
          </div>
        </>
      )}

      <MemberFormDrawer open={form.open} member={form.member} onClose={() => setForm({ open: false, member: null })} onSaved={load} />
      <MemberDetailModal member={viewing} onClose={() => setViewing(null)} canEdit={canEdit}
        onEdit={() => { const m = viewing; setViewing(null); edit(m); }}
        onPrograms={hasModule("programs") ? () => openPrograms(viewing) : null} />
      <ConfirmDialog open={Boolean(toDelete)} busy={deleting} title="Delete member?" onClose={() => setToDelete(null)} onConfirm={confirmDelete}
        message={`This permanently deletes ${toDelete?.full_name}, their subscriptions, attendance and workout/diet plans. This can’t be undone.`} />
    </div>
  );
}
