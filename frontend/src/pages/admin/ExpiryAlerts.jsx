import { BellRing, Flame, Mail, MailCheck, PartyPopper, Send } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { subscriptionsApi } from "../../api/endpoints";
import { Avatar, EmptyState, PageHeader, PageLoader, ProgressBar, Spinner, StatCard } from "../../components/ui";
import { fmtDate, fmtDateTime } from "../../utils/format";
import { notify } from "../../utils/notify";

export default function ExpiryAlerts() {
  const [days, setDays] = useState(7);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await subscriptionsApi.expiringSoon(days)); } catch (e) { notify.error(e); } finally { setLoading(false); }
  }, [days]);
  useEffect(() => { load(); }, [load]);

  const send = async (s) => {
    setSending(s.id);
    try {
      const updated = await subscriptionsApi.sendReminder(s.id);
      setItems((p) => p.map((x) => (x.id === s.id ? updated : x)));
      notify.success(`Reminder sent to ${s.member_detail.email}`);
    } catch (e) { notify.error(e); } finally { setSending(null); }
  };

  return (
    <div>
      <PageHeader title="Expiry Alerts" subtitle={`Members whose plan ends within the next ${days} days`}
        actions={<select className="input !w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))}>{[3, 7, 14, 30].map((d) => <option key={d} value={d}>Next {d} days</option>)}</select>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={BellRing} tone="amber" label="Expiring soon" value={items.length} />
        <StatCard icon={Flame} tone="red" label="Ending in ≤ 2 days" value={items.filter((s) => s.days_left <= 2).length} />
        <StatCard icon={MailCheck} tone="blue" label="Not yet reminded" value={items.filter((s) => s.reminder_count === 0).length} />
      </div>
      {loading ? <PageLoader /> : items.length === 0 ? (
        <div className="card"><EmptyState icon={PartyPopper} title="All clear!" text="No memberships are expiring in this window." /></div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((s) => {
            const urgent = s.days_left <= 2;
            return (
              <div key={s.id} className={`card border-l-4 p-5 ${urgent ? "border-l-red-500" : "border-l-amber-400"}`}>
                <div className="flex items-start gap-3">
                  <Avatar name={s.member_detail.full_name} />
                  <div className="min-w-0 flex-1"><div className="font-semibold">{s.member_detail.full_name}</div>
                    <div className="truncate text-xs muted">{s.member_detail.email}{s.member_detail.phone ? ` · ${s.member_detail.phone}` : ""}</div></div>
                  <span className={urgent ? "badge-red" : "badge-amber"}>{s.days_left === 0 ? "Today" : `${s.days_left} day${s.days_left === 1 ? "" : "s"}`}</span>
                </div>
                <div className="mt-4"><div className="mb-1 flex justify-between text-xs"><span className="font-medium">{s.plan_detail.name}</span><span className="muted">Ends {fmtDate(s.end_date)}</span></div>
                  <ProgressBar value={Math.min(100, (s.days_left / Math.max(days, 1)) * 100)} tone={urgent ? "red" : "amber"} /></div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-xs muted"><Mail className="h-3.5 w-3.5" />{s.last_reminder_at ? `Last sent ${fmtDateTime(s.last_reminder_at)} · ${s.reminder_count}×` : "No reminder sent yet"}</div>
                  <button className={s.reminder_count ? "btn-secondary btn-sm" : "btn-primary btn-sm"} disabled={sending === s.id} onClick={() => send(s)}>
                    {sending === s.id ? <Spinner className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}{s.reminder_count ? "Resend" : "Send reminder"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
