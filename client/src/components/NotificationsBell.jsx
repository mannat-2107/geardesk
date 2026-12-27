import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bell, CheckCircle2, Clock3 } from 'lucide-react';
import { api } from '../api.js';
import { isOverdue } from '../bookingUtils.js';
import Badge from './Badge.jsx';

const REFRESH_MS = 30_000;

function formatTimestamp(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
}

function buildNotifications(bookings, role) {
  if (role === 'admin') {
    return bookings
      .filter((booking) => booking.status === 'pending')
      .map((booking) => ({
        id: `pending-${booking._id}`,
        href: '#/admin/requests',
        title: booking.item?.name || 'Equipment',
        detail: `${booking.user?.name || 'Student'} · ${booking.days[0]} to ${booking.days.at(-1)}`,
        variant: 'pending',
        label: 'Pending',
        Icon: Clock3,
      }));
  }

  const overdueItems = bookings
    .filter((booking) => isOverdue(booking))
    .map((booking) => ({
      id: `overdue-${booking._id}`,
      href: '#/student/bookings',
      title: booking.item?.name || 'Equipment',
      detail: `Overdue · due ${booking.days.at(-1)}`,
      variant: 'overdue',
      label: 'Overdue',
      Icon: AlertTriangle,
    }));

  const recentChanges = bookings
    .map((booking) => {
      const latest = booking.history?.at(-1);
      if (!latest || latest.status === 'pending') return null;
      return {
        id: `change-${booking._id}-${latest.status}`,
        href: '#/student/bookings',
        title: booking.item?.name || 'Equipment',
        detail: `${latest.status[0].toUpperCase() + latest.status.slice(1)} · ${formatTimestamp(latest.changedAt)}`,
        variant: latest.status,
        label: latest.status,
        Icon: CheckCircle2,
        changedAt: latest.changedAt ? Date.parse(latest.changedAt) : 0,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.changedAt - a.changedAt)
    .slice(0, 5);

  return [...overdueItems, ...recentChanges];
}

export default function NotificationsBell({ role }) {
  const [bookings, setBookings] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    let active = true;

    async function fetchBookings() {
      try {
        const data = await api('/bookings');
        if (active) {
          setBookings(data);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    fetchBookings();
    const timer = setInterval(fetchBookings, REFRESH_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [role]);

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const notifications = buildNotifications(bookings, role);
  const count = notifications.length;

  return (
    <div className="notifications-menu" ref={containerRef}>
      <button
        type="button"
        className="btn btn--secondary btn--bell"
        aria-label={`Notifications (${count})`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((current) => !current)}
      >
        <Bell size={18} aria-hidden="true" />
        {count > 0 && <span className="bell-count">{count}</span>}
      </button>

      {open && (
        <div className="notifications-popover" role="region" aria-label="Notifications">
          <div className="notifications-header">
            <strong>{role === 'admin' ? 'Pending requests' : 'Notifications'}</strong>
            <span>Refreshes every 30s</span>
          </div>
          {error && <p className="notifications-empty" role="alert">{error}</p>}
          {!error && notifications.length === 0 && (
            <p className="notifications-empty">
              {role === 'admin' ? 'No pending requests.' : 'No overdue items or recent status changes.'}
            </p>
          )}
          {notifications.length > 0 && (
            <ul className="notifications-list">
              {notifications.map(({ id, href, title, detail, variant, label, Icon }) => (
                <li key={id}>
                  <a
                    href={href}
                    onClick={() => setOpen(false)}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span className="notification-text">
                      <strong>{title}</strong>
                      <small>{detail}</small>
                    </span>
                    <Badge variant={variant}>{label}</Badge>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
