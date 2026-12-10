import { Calendar, Dumbbell, Mail, Pencil, Phone, Target, UserCheck, HeartPulse, Home } from "lucide-react";
import { fmtDate } from "../utils/format";
import Modal from "./Modal";
import { Avatar, Badge, StatusBadge, SubscriptionProgress } from "./ui";

function Row({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
      <div className="min-w-0"><div className="text-xs muted">{label}</div><div className="text-sm font-medium break-words">{children || <span className="muted font-normal">—</span>}</div></div>
    </div>
  );
}

export default function MemberDetailModal({ member, onClose, onEdit, onPrograms, canEdit }) {
  if (!member) return null;
  const sub = member.subscription;
  return (
    <Modal open title="Member details" onClose={onClose}
      footer={<>
        {onPrograms && <button className="btn-secondary" onClick={onPrograms}><Dumbbell className="h-4 w-4" /> Workout & diet</button>}
        {canEdit && <button className="btn-primary" onClick={onEdit}><Pencil className="h-4 w-4" /> Edit member</button>}
      </>}>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={member.full_name} size="xl" />
        <div>
          <h3 className="text-xl font-bold">{member.full_name}</h3>
          <div className="mt-1 flex flex-wrap gap-2"><StatusBadge status={sub?.status || "NO_PLAN"} />{!member.is_active && <Badge tone="red">Account disabled</Badge>}</div>
        </div>
      </div>

      <div className="mt-5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
        <SubscriptionProgress sub={sub} />
        {sub && <div className="mt-2 text-xs muted">{fmtDate(sub.start_date)} → {fmtDate(sub.end_date)}</div>}
      </div>

      <div className="mt-4 grid gap-x-8 sm:grid-cols-2">
        <Row icon={Mail} label="Email">{member.email}</Row>
        <Row icon={Phone} label="Phone">{member.contacts_hidden ? <span className="muted font-normal">Hidden by admin</span> : member.phone}</Row>
        <Row icon={UserCheck} label="Assigned trainer">{member.assigned_trainer_name}</Row>
        <Row icon={Target} label="Fitness goal">{member.fitness_goal}</Row>
        <Row icon={Calendar} label="Date of birth">{member.date_of_birth && fmtDate(member.date_of_birth)}</Row>
        <Row icon={Calendar} label="Joined">{fmtDate(member.joined_on)}</Row>
        <Row icon={Home} label="Address">{member.address}</Row>
        <Row icon={Phone} label="Emergency contact">{[member.emergency_contact_name, member.contacts_hidden ? "" : member.emergency_contact_phone].filter(Boolean).join(" · ")}</Row>
      </div>
      <Row icon={HeartPulse} label="Health notes">{member.health_notes}</Row>
    </Modal>
  );
}
