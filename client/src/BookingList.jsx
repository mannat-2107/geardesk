import { useState } from 'react';
import { Ban, Check, ClipboardList, Download, RotateCcw, Search, X } from 'lucide-react';
import { getSession } from './api.js';
import { isBorrowed, isOverdue } from './bookingUtils.js';
import Badge from './components/Badge.jsx';
import Button from './components/Button.jsx';
import CategoryIcon from './components/CategoryIcon.jsx';
import Modal from './components/Modal.jsx';

const statuses = ['all', 'pending', 'approved', 'rejected', 'cancelled', 'returned', 'overdue'];

function actions(status, isAdmin) {
  const list = [];
  if (isAdmin && status === 'pending') list.push(['approved', 'Approve', Check], ['rejected', 'Reject', X]);
  if (isAdmin && status === 'approved') list.push(['returned', 'Mark returned', RotateCcw]);
  if (['pending', 'approved'].includes(status)) list.push(['cancelled', 'Cancel', Ban]);
  return list;
}

export default function BookingList({
  bookings,
  isAdmin,
  onChange,
  attentionOnly = false,
  title,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [nameSearch, setNameSearch] = useState('');
  const [rejectingBooking, setRejectingBooking] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [submittingReject, setSubmittingReject] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const nameQuery = nameSearch.trim().toLowerCase();
  const visibleBookings = bookings
    .map((booking) => ({
      ...booking,
      overdue: isOverdue(booking),
    }))
    .filter((booking) => {
      const matchesStatus = attentionOnly
        ? booking.status === 'pending' || isBorrowed(booking) || booking.overdue
        : statusFilter === 'all'
          || (statusFilter === 'overdue' ? booking.overdue : booking.status === statusFilter);
      const matchesName = !isAdmin || !nameQuery
        || (booking.user?.name || '').toLowerCase().includes(nameQuery);
      return matchesStatus && matchesName;
    })
    .sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending'));

  async function submitRejection(event) {
    event.preventDefault();
    if (!rejectionReason.trim() || submittingReject) return;
    setSubmittingReject(true);
    try {
      const updated = await onChange(rejectingBooking._id, 'rejected', rejectionReason.trim());
      if (updated) {
        setRejectingBooking(null);
        setRejectionReason('');
      }
    } finally {
      setSubmittingReject(false);
    }
  }

  async function exportCsv() {
    if (exporting) return;
    setExporting(true);
    setExportError('');
    try {
      const token = getSession()?.token;
      const res = await fetch('/api/bookings/export', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Could not export bookings CSV');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'geardesk-bookings.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <section>
      <div className="section-header-row">
        <h2 className="section-heading"><ClipboardList size={20} />{title || (isAdmin ? 'All bookings' : 'My bookings')}</h2>
        {isAdmin && !attentionOnly && (
          <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={exporting}>
            {exporting ? 'Exporting...' : 'Export CSV'}
          </Button>
        )}
      </div>
      {exportError && <p role="alert">{exportError}</p>}
      {(isAdmin || !attentionOnly) && (
        <div className="row sort-controls">
          {isAdmin && (
            <label>Search by name
              <span className="input-with-icon">
                <Search size={16} aria-hidden="true" />
                <input
                  value={nameSearch}
                  onChange={(event) => setNameSearch(event.target.value)}
                  placeholder="Requester name"
                />
              </span>
            </label>
          )}
          {!attentionOnly && (
            <label>Status
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                {statuses.map((status) => (
                  <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {bookings.length === 0 && <p>No bookings yet.</p>}
      {bookings.length > 0 && visibleBookings.length === 0 && (
        <p>{attentionOnly ? 'No bookings need attention.' : 'No bookings match this status.'}</p>
      )}
      {visibleBookings.length > 0 && (
        <ul>
          {visibleBookings.map((b) => (
            <li key={b._id} className={`checkout-ticket ${b.overdue ? 'overdue' : b.status}`}>
              <div className="ticket-main">
                <strong>{b.item?.name}</strong>
                {b.item?.category && <span className="booking-category"><CategoryIcon category={b.item.category} />{b.item.category}</span>}
                <span>{b.days?.[0]} to {b.days?.at(-1)}</span>
                {isAdmin && b.user && (
                  <span className="booking-requester">
                    <span>{b.user.name}</span>
                    <Badge variant={b.user.userType || 'student'}>{b.user.userType || 'student'}</Badge>
                    {b.user.department && <span className="booking-department">{b.user.department}</span>}
                  </span>
                )}
                {b.purpose && <span className="booking-purpose">Purpose: {b.purpose}</span>}
              </div>
              <div className="ticket-stub">
                <Badge className="badge--stamp" variant={b.overdue ? 'overdue' : b.status}>
                  {b.overdue ? 'overdue' : b.status}
                </Badge>
                <div className="ticket-actions">
                  {actions(b.status, isAdmin).map(([status, label, Icon]) => (
                    <Button
                      key={status}
                      variant={status === 'rejected' || status === 'cancelled' ? 'danger' : 'secondary'}
                      icon={Icon}
                      onClick={() => status === 'rejected'
                        ? setRejectingBooking(b)
                        : onChange(b._id, status)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
              <details className="booking-timeline">
                <summary>Status history</summary>
                {b.history?.length ? (
                  <ol>
                    {b.history.map((entry, index) => (
                      <li key={entry._id || `${b._id}-${index}`}>
                        <strong>{entry.status}</strong>
                        <span>
                          {entry.changedBy?.name || 'Unknown user'}
                          {' · '}
                          {entry.changedAt
                            ? new Intl.DateTimeFormat('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                              timeZone: 'Asia/Kolkata',
                            }).format(new Date(entry.changedAt))
                            : 'Time unavailable'}
                        </span>
                        {entry.reason && <p>Reason: {entry.reason}</p>}
                      </li>
                    ))}
                  </ol>
                ) : <p>No status history recorded.</p>}
              </details>
            </li>
          ))}
        </ul>
      )}
      <Modal
        open={Boolean(rejectingBooking)}
        title="Reject booking"
        onClose={() => {
          setRejectingBooking(null);
          setRejectionReason('');
        }}
      >
        <form onSubmit={submitRejection}>
          <label htmlFor="rejection-reason">Reason (required)</label>
          <textarea
            id="rejection-reason"
            value={rejectionReason}
            onChange={(event) => setRejectionReason(event.target.value)}
            maxLength={500}
            required
          />
          <div className="modal-actions">
              <Button
                type="button"
                variant="secondary"
                icon={X}
              onClick={() => {
                setRejectingBooking(null);
                setRejectionReason('');
              }}
            >
              Cancel
            </Button>
            <Button type="submit" icon={X} disabled={!rejectionReason.trim() || submittingReject}>
              {submittingReject ? 'Rejecting...' : 'Reject booking'}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
