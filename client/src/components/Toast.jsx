import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import Button from './Button.jsx';

export default function Toast({ message, type = 'success', onDismiss }) {
  if (!message) return null;
  const Icon = type === 'error' ? AlertCircle : CheckCircle2;

  return (
    <div className={`toast toast--${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <span className="toast-content">
        <Icon size={18} aria-hidden="true" />
        <span>{message}</span>
      </span>
      {onDismiss && (
        <Button variant="icon" icon={X} aria-label="Dismiss notification" onClick={onDismiss} />
      )}
    </div>
  );
}
