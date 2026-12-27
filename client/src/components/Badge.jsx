import {
  Archive, Ban, Check, CircleHelp, Clock3, GraduationCap, PackageCheck,
  RotateCcw, ShieldAlert, ShieldCheck, ShieldHalf, TriangleAlert,
  UserRound, Wrench, X,
} from 'lucide-react';

const iconByVariant = {
  admin: ShieldCheck,
  approved: Check,
  archived: Archive,
  available: PackageCheck,
  cancelled: Ban,
  'condition-damaged': ShieldAlert,
  'condition-fair': ShieldHalf,
  'condition-good': ShieldCheck,
  default: CircleHelp,
  faculty: GraduationCap,
  maintenance: Wrench,
  overdue: TriangleAlert,
  pending: Clock3,
  rejected: X,
  returned: RotateCcw,
  student: UserRound,
};

export default function Badge({ variant = 'default', className = '', children }) {
  const Icon = iconByVariant[variant] || CircleHelp;
  return (
    <span className={`badge badge--${variant} ${className}`.trim()}>
      <Icon size={13} aria-hidden="true" />
      {children}
    </span>
  );
}
