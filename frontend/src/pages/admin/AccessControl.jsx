import { Info, ShieldCheck, UserCog, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { permissionsApi } from "../../api/endpoints";
import { PageHeader, PageLoader, Toggle } from "../../components/ui";
import { notify } from "../../utils/notify";

const ROLES = [
  { role: "TRAINER", title: "Trainer permissions", icon: UserCog, tone: "from-brand-500 to-brand-700", blurb: "What trainers can see and do with their assigned members." },
  { role: "MEMBER", title: "Member permissions", icon: Users, tone: "from-accent-500 to-accent-700", blurb: "Which features appear in the member portal." },
];

export default function AccessControl() {
  const [catalog, setCatalog] = useState(null);
  const [saving, setSaving] = useState(null);

  useEffect(() => { permissionsApi.get().then(setCatalog).catch((e) => notify.error(e)); }, []);

  const flip = async (role, item, enabled) => {
    const keyId = `${role}.${item.key}`;
    setSaving(keyId);
    const patch = (value) => setCatalog((c) => ({ ...c, [role]: c[role].map((x) => (x.key === item.key ? { ...x, enabled: value } : x)) }));
    patch(enabled); // optimistic
    try {
      await permissionsApi.set(role, item.key, enabled);
      notify.success(`${item.label}: ${enabled ? "enabled" : "disabled"} for ${role === "TRAINER" ? "trainers" : "members"}`);
    } catch (e) { patch(!enabled); notify.error(e); } finally { setSaving(null); }
  };

  if (!catalog) return <PageLoader />;

  return (
    <div>
      <PageHeader title="Access Control" subtitle="Decide which modules and actions Trainers and Members can use" />
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-100">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Changes save instantly and are enforced by the server. Signed-in users see them the next time they open or refocus the app. Admins always have full access.</span>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        {ROLES.map(({ role, title, icon: Icon, tone, blurb }) => {
          const groups = [...new Set(catalog[role].map((i) => i.group))];
          return (
            <div key={role} className="card overflow-hidden">
              <div className={`flex items-center gap-4 bg-gradient-to-r p-5 text-white ${tone}`}>
                <div className="grid h-12 w-12 place-items-center rounded-xl bg-white/20"><Icon className="h-6 w-6" /></div>
                <div><h3 className="text-lg font-bold">{title}</h3><p className="text-sm text-white/80">{blurb}</p></div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {groups.map((g) => (
                  <div key={g} className="p-5">
                    <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide muted"><ShieldCheck className="h-3.5 w-3.5" />{g}</div>
                    <div className="space-y-4">
                      {catalog[role].filter((i) => i.group === g).map((item) => (
                        <div key={item.key} className="flex items-start justify-between gap-4">
                          <div><div className="text-sm font-semibold">{item.label}</div><div className="text-xs muted">{item.description}</div></div>
                          <Toggle checked={item.enabled} disabled={saving === `${role}.${item.key}`} onChange={(v) => flip(role, item, v)} label={item.label} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
