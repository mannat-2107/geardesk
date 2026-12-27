import { AlertCircle, Archive, Check, CheckCircle2, LogIn, Pencil, Send, UserPlus, X } from 'lucide-react';

const iconByLabel = {
  Add: Check,
  Archive,
  Cancel: X,
  'Create account': UserPlus,
  'I already have an account': LogIn,
  'I need an account': UserPlus,
  'Log in': LogIn,
  Reject: X,
  'Reject booking': X,
  Save: CheckCircle2,
  'Confirm request': Send,
  Edit: Pencil,
  'Dismiss notification': AlertCircle,
};

export default function Button({ variant = 'primary', type = 'button', className = '', ...props }) {
  const { icon: Icon, children, ...buttonProps } = props;
  const ResolvedIcon = Icon || (typeof children === 'string' ? iconByLabel[children] : undefined);

  return (
    <button
      {...buttonProps}
      type={type}
      className={`btn btn--${variant} ${className}`.trim()}
    >
      {ResolvedIcon && <ResolvedIcon size={16} aria-hidden="true" />}
      {children}
    </button>
  );
}
