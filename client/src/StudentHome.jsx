import { AlertTriangle, CalendarCheck2, CalendarClock, ClipboardList, Compass, Package } from 'lucide-react';
import { isOverdue, today } from './bookingUtils.js';
import Badge from './components/Badge.jsx';
import Button from './components/Button.jsx';
import Card from './components/Card.jsx';
import CategoryIcon from './components/CategoryIcon.jsx';

function formatReturnDate(date) {
  if (!date) return 'None';
  if (date === today()) return 'Today';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${date}T00:00:00Z`));
}

export default function StudentHome({ bookings }) {
  const activeBookings = bookings.filter((b) => ['pending', 'approved'].includes(b.status));
  const overdueBookings = activeBookings.filter((b) => isOverdue(b));
  const upcomingReturns = activeBookings
    .filter((b) => b.status === 'approved' && !isOverdue(b))
    .map((b) => b.days.at(-1))
    .sort();
  const nextReturnDate = upcomingReturns[0] || '';

  return (
    <div className="student-home">
      {overdueBookings.length > 0 && (
        <section className="overdue-warning" role="alert">
          <div className="overdue-warning-header">
            <AlertTriangle size={20} aria-hidden="true" />
            <div>
              <h2>Overdue equipment warning</h2>
              <p>
                You have {overdueBookings.length} overdue {overdueBookings.length === 1 ? 'booking' : 'bookings'}.
                Return overdue gear before requesting new equipment.
              </p>
            </div>
          </div>
          <ul className="overdue-warning-list">
            {overdueBookings.map((booking) => (
              <li key={booking._id}>
                <strong>{booking.item?.name || 'Equipment'}</strong>
                <span>Due {booking.days.at(-1)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="student-summary">
        <div className="stats-grid">
          <Card className="stat-card pending">
            <span><ClipboardList size={16} /> Active bookings</span>
            <strong>{activeBookings.length}</strong>
          </Card>
          <Card className="stat-card approved">
            <span><CalendarClock size={16} /> Next return</span>
            <strong>{formatReturnDate(nextReturnDate)}</strong>
          </Card>
          <Card className="stat-card overdue">
            <span><AlertTriangle size={16} /> Overdue</span>
            <strong>{overdueBookings.length}</strong>
          </Card>
        </div>
      </section>

      <section>
        <div className="section-header-row">
          <h2 className="section-heading"><CalendarCheck2 size={20} /> Active bookings</h2>
          {activeBookings.length > 0 && (
            <Button variant="link" onClick={() => { window.location.hash = '#/student/bookings'; }}>
              View all
            </Button>
          )}
        </div>
        {activeBookings.length === 0 ? (
          <div className="empty-state">
            <Package size={32} aria-hidden="true" />
            <h3>No active bookings</h3>
            <p>You have no pending or approved bookings right now. Reserve an item below or browse the catalog.</p>
            <Button variant="secondary" icon={Compass} onClick={() => { window.location.hash = '#/student/browse'; }}>
              Browse equipment
            </Button>
          </div>
        ) : (
          <ul className="active-booking-list">
            {activeBookings.map((booking) => {
              const overdue = isOverdue(booking);
              return (
                <li key={booking._id} className={`checkout-ticket ${overdue ? 'overdue' : booking.status}`}>
                  <div className="ticket-main">
                    <strong>{booking.item?.name || 'Equipment'}</strong>
                    {booking.item?.category && (
                      <span className="booking-category">
                        <CategoryIcon category={booking.item.category} />
                        {booking.item.category}
                      </span>
                    )}
                    <span>{booking.days[0]} to {booking.days.at(-1)}</span>
                    {booking.purpose && <span className="booking-purpose">Purpose: {booking.purpose}</span>}
                  </div>
                  <div className="ticket-stub">
                    <Badge className="badge--stamp" variant={overdue ? 'overdue' : booking.status}>
                      {overdue ? 'overdue' : booking.status}
                    </Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
