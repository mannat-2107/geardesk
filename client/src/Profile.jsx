import { useEffect, useState } from 'react';
import { Building2, CalendarCheck2, Clock3, LogOut, Mail, ShieldAlert, UserRound } from 'lucide-react';
import { api } from './api.js';
import { isBorrowed, isOverdue } from './bookingUtils.js';
import Badge from './components/Badge.jsx';
import Button from './components/Button.jsx';
import Card from './components/Card.jsx';

export default function Profile({ user, bookings, onLogout }) {
  const [profile, setProfile] = useState(user);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api('/auth/me')
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const activeCount = bookings.filter((b) => ['pending', 'approved'].includes(b.status)).length;
  const borrowedCount = bookings.filter((b) => isBorrowed(b)).length;
  const overdueCount = bookings.filter((b) => isOverdue(b)).length;

  return (
    <section className="profile-section">
      <h2 className="section-heading"><UserRound size={20} /> My Profile</h2>
      {loading && <p role="status">Loading profile details...</p>}
      {error && <p role="alert">{error}</p>}
      <div className="profile-grid">
        <Card className="profile-card">
          <div className="profile-header">
            <span className="avatar avatar--lg">{profile.name.slice(0, 1).toUpperCase()}</span>
            <div>
              <h3>{profile.name}</h3>
              <div className="item-badges">
                <Badge variant={profile.role}>{profile.role}</Badge>
                {profile.userType && <Badge variant="student">{profile.userType}</Badge>}
              </div>
            </div>
          </div>
          <dl className="profile-details">
            <div>
              <dt><Mail size={15} aria-hidden="true" /> Email</dt>
              <dd>{profile.email || 'Not available'}</dd>
            </div>
            <div>
              <dt><Building2 size={15} aria-hidden="true" /> Department</dt>
              <dd>{profile.department || 'Not specified'}</dd>
            </div>
            <div>
              <dt><CalendarCheck2 size={15} aria-hidden="true" /> Member since</dt>
              <dd>
                {profile.createdAt
                  ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(profile.createdAt))
                  : 'Active account'}
              </dd>
            </div>
          </dl>
          <div className="profile-actions">
            <Button variant="secondary" icon={LogOut} onClick={onLogout}>Log out</Button>
          </div>
        </Card>

        <Card className="profile-card">
          <h3>Booking allowance</h3>
          <p className="profile-note">
            Students can hold up to 3 active (pending or approved) bookings at a time.
          </p>
          <div className="profile-metrics">
            <div className="profile-metric">
              <span><Clock3 size={16} aria-hidden="true" /> Active</span>
              <strong>{activeCount} / 3</strong>
            </div>
            <div className="profile-metric">
              <span><CalendarCheck2 size={16} aria-hidden="true" /> Borrowed</span>
              <strong>{borrowedCount}</strong>
            </div>
            <div className="profile-metric">
              <span><ShieldAlert size={16} aria-hidden="true" /> Overdue</span>
              <strong>{overdueCount}</strong>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
