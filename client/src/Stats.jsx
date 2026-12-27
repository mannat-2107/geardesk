import { useEffect, useState } from 'react';
import {
  AlertTriangle, BarChart3, Check, Clock3, Layers3, Package,
  PackageCheck, RotateCcw, Search, TrendingUp, X,
} from 'lucide-react';
import { api } from './api.js';
import { isOverdue } from './bookingUtils.js';
import Badge from './components/Badge.jsx';
import Button from './components/Button.jsx';
import Card from './components/Card.jsx';
import CategoryIcon from './components/CategoryIcon.jsx';
import Modal from './components/Modal.jsx';

const statuses = ['all', 'pending', 'approved', 'overdue', 'returned', 'rejected', 'cancelled'];

function Chart({ title, rows, labelKey }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  const Icon = labelKey === 'category' ? Layers3 : TrendingUp;

  return (
    <Card className="dashboard-chart">
      <h3 className="section-heading">
        <Icon size={18} />
        {title}
      </h3>
      {rows.length === 0 ? (
        <div className="empty-state">
          <Icon size={28} aria-hidden="true" />
          <p>No booking data yet. Charts will populate as requests come in.</p>
        </div>
      ) : (
        <ul className="chart-list">
          {rows.map((row) => (
            <li key={row.itemId || row[labelKey]}>
              <span className="chart-label">
                {labelKey === 'category' && <CategoryIcon category={row[labelKey]} />}
                {row[labelKey]}
              </span>
              <span className="chart-track" aria-label={`${row.count} bookings`}>
                <span className="chart-fill" style={{ width: `${(row.count / max) * 100}%` }} />
              </span>
              <strong>{row.count}</strong>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function Stats({ bookings, onChange }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [rejectingBooking, setRejectingBooking] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [submittingReject, setSubmittingReject] = useState(false);

  useEffect(() => {
    let active = true;
    api('/stats')
      .then((result) => {
        if (active) {
          setData(result);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [bookings]);

  const query = search.trim().toLowerCase();
  const visibleBookings = bookings
    .map((booking) => ({
      ...booking,
      overdue: isOverdue(booking),
    }))
    .filter((booking) => {
      const matchesStatus = statusFilter === 'all'
        || (statusFilter === 'overdue' ? booking.overdue : booking.status === statusFilter);
      const userType = booking.user?.userType || 'student';
      const matchesType = typeFilter === 'all' || userType === typeFilter;
      const matchesSearch = !query
        || (booking.user?.name || '').toLowerCase().includes(query)
        || (booking.item?.name || '').toLowerCase().includes(query);
      return matchesStatus && matchesType && matchesSearch;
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

  return (
    <div className="admin-dashboard">
      <section className="booking-stats">
        <h2 className="section-heading"><BarChart3 size={20} /> Overview</h2>
        {error && <p role="alert">Could not load dashboard statistics: {error}</p>}
        {!data && !error && <p role="status">Loading dashboard statistics...</p>}
        {data && (
          <div className="stats-grid stats-grid--admin">
            <Card className="stat-card total">
              <span><Package size={16} /> Total units</span>
              <strong>{data.totalUnits ?? 0}</strong>
            </Card>
            <Card className="stat-card approved">
              <span><PackageCheck size={16} /> Units borrowed now</span>
              <strong>{data.counts.borrowed}</strong>
            </Card>
            <Card className="stat-card pending">
              <span><Clock3 size={16} /> Pending requests</span>
              <strong>{data.counts.pending}</strong>
            </Card>
            <Card className="stat-card overdue">
              <span><AlertTriangle size={16} /> Overdue bookings</span>
              <strong>{data.counts.overdue}</strong>
            </Card>
          </div>
        )}
      </section>

      {data && (
        <div className="dashboard-charts">
          <Chart title="Most requested equipment" rows={data.topItems} labelKey="name" />
          <Chart title="Bookings by category" rows={data.categories} labelKey="category" />
        </div>
      )}

      <section>
        <h2 className="section-heading"><Clock3 size={20} /> Bookings management</h2>
        <div className="row sort-controls">
          <label>Search
            <span className="input-with-icon">
              <Search size={16} aria-hidden="true" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Requester or item name"
              />
            </span>
          </label>
          <label>Status
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              {statuses.map((status) => (
                <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>
              ))}
            </select>
          </label>
          <label>Type
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="all">All types</option>
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
            </select>
          </label>
        </div>

        {visibleBookings.length === 0 ? (
          <div className="empty-state">
            <Package size={28} aria-hidden="true" />
            <p>{bookings.length === 0 ? 'No bookings yet.' : 'No bookings match your filters.'}</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="bookings-table">
              <thead>
                <tr>
                  <th>Requester</th>
                  <th>Type</th>
                  <th>Item</th>
                  <th>Dates</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleBookings.map((b) => (
                  <tr key={b._id}>
                    <td>
                      <div className="table-requester">
                        <strong>{b.user?.name || 'Unknown'}</strong>
                        {b.user?.department && <small>{b.user.department}</small>}
                      </div>
                    </td>
                    <td>
                      <Badge variant="student">{b.user?.userType || 'student'}</Badge>
                    </td>
                    <td>
                      <div className="table-item">
                        <strong>{b.item?.name || 'Equipment'}</strong>
                        {b.item?.category && <small>{b.item.category}</small>}
                      </div>
                    </td>
                    <td>{b.days?.[0]} to {b.days?.at(-1)}</td>
                    <td>
                      <Badge variant={b.overdue ? 'overdue' : b.status}>
                        {b.overdue ? 'overdue' : b.status}
                      </Badge>
                    </td>
                    <td>
                      <div className="table-actions">
                        {b.status === 'pending' && (
                          <>
                            <Button
                              variant="secondary"
                              icon={Check}
                              onClick={() => onChange(b._id, 'approved')}
                            >
                              Approve
                            </Button>
                            <Button
                              variant="danger"
                              icon={X}
                              onClick={() => setRejectingBooking(b)}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        {b.status === 'approved' && (
                          <Button
                            variant="secondary"
                            icon={RotateCcw}
                            onClick={() => onChange(b._id, 'returned')}
                          >
                            Return
                          </Button>
                        )}
                        {!['pending', 'approved'].includes(b.status) && (
                          <span className="table-muted">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(rejectingBooking)}
        title="Reject booking"
        onClose={() => {
          setRejectingBooking(null);
          setRejectionReason('');
        }}
      >
        <form onSubmit={submitRejection}>
          <label htmlFor="dashboard-rejection-reason">Reason (required)</label>
          <textarea
            id="dashboard-rejection-reason"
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
    </div>
  );
}
