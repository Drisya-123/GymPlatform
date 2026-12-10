import { CheckCircle2, ClipboardCheck, Flame, UserCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { attendanceApi, membersApi } from "../api/endpoints";
import { Avatar, EmptyState, PageHeader, PageLoader, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { fmtDate, fmtTime, todayISO } from "../utils/format";
import { notify } from "../utils/notify";

export default function Attendance() {
  const { role } = useAuth();
  const isStaff = role !== "MEMBER";
  const [date, setDate] = useState(todayISO());
  const [rows, setRows] = useState([]);
  const [members, setMembers] = useState([]);
  const [memberId, setMemberId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setRows(await attendanceApi.list(isStaff ? { date } : {})); } catch (e) { notify.error(e); } finally { setLoading(false); }
  }, [date, isStaff]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (isStaff) membersApi.list().then(setMembers).catch((e) => notify.error(e)); }, [isStaff]);

  const checkIn = async (e) => {
    e?.preventDefault();
    setBusy(true);
    try {
      const res = await attendanceApi.checkIn(isStaff ? { member: Number(memberId) } : {});
      notify.success(`${res.member_name} checked in at ${fmtTime(res.checked_in_at)}`);
      setMemberId(""); load();
    } catch (err) { notify.error(err); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader title="Attendance" subtitle={isStaff ? "Check members in and review the day’s log" : "Check in and see your visit history"}
        actions={isStaff && <input type="date" className="input !w-auto" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />} />

      <div className="card mb-6 p-5">
        {isStaff ? (
          <form onSubmit={checkIn} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1"><UserCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select className="input pl-10" required value={memberId} onChange={(e) => setMemberId(e.target.value)}><option value="">Select a member to check in…</option>{members.map((m) => <option key={m.id} value={m.id}>{m.full_name} — {m.email}</option>)}</select></div>
            <button className="btn-primary" disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />} Check in</button>
          </form>
        ) : (
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center"><div><div className="font-semibold">Arrived at the gym?</div><div className="text-sm muted">Tap to check in for today.</div></div>
            <button className="btn-primary" disabled={busy} onClick={checkIn}>{busy ? <Spinner className="h-4 w-4" /> : <Flame className="h-4 w-4" />} Check in now</button></div>
        )}
      </div>

      {loading ? <PageLoader /> : rows.length === 0 ? (
        <div className="card"><EmptyState icon={ClipboardCheck} title={isStaff ? "No check-ins for this date" : "No visits yet"} text={isStaff ? "Check-ins will appear here as members arrive." : "Check in to start your streak!"} /></div>
      ) : (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((r) => (
            <div key={r.id} className="flex items-center gap-4 p-4">
              <Avatar name={r.member_name} />
              <div className="min-w-0 flex-1"><div className="font-semibold">{isStaff ? r.member_name : "Gym visit"}</div><div className="text-xs muted">{isStaff ? r.member_email : r.class_title || "Open gym"}</div></div>
              <div className="text-right text-sm"><div className="font-semibold">{fmtTime(r.checked_in_at)}</div><div className="text-xs muted">{fmtDate(r.date)}</div></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
