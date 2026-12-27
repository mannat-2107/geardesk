import { useEffect, useState } from 'react';
import { CalendarDays, Compass, PackagePlus, ShieldAlert } from 'lucide-react';
import { api } from './api.js';
import Availability from './Availability.jsx';
import BookingList from './BookingList.jsx';
import ItemList from './ItemList.jsx';
import Profile from './Profile.jsx';
import Stats from './Stats.jsx';
import StudentHome from './StudentHome.jsx';
import StudentList from './StudentList.jsx';
import Button from './components/Button.jsx';
import CategoryIcon from './components/CategoryIcon.jsx';
import GearImagePicker from './components/GearImagePicker.jsx';
import Toast from './components/Toast.jsx';

export default function Desk({ user, route, onLogout }) {
  const [items, setItems] = useState([]);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [range, setRange] = useState({ start: '', end: '' });
  const [purpose, setPurpose] = useState('');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const isAdmin = user.role === 'admin';
  const currentRoute = route ?? (isAdmin ? '#/admin/dashboard' : '#/student/home');
  const isAdminRoute = currentRoute.startsWith('#/admin');

  const page = currentRoute.endsWith('/equipment')
    ? 'equipment'
    : currentRoute.endsWith('/requests')
      ? 'requests'
      : currentRoute.endsWith('/students')
        ? 'students'
        : currentRoute.endsWith('/browse')
          ? 'browse'
          : currentRoute.endsWith('/bookings')
            ? 'bookings'
            : currentRoute.endsWith('/profile')
              ? 'profile'
              : isAdmin ? 'dashboard' : 'home';

  async function load() {
    const [nextItems, nextBookings] = await Promise.all([api('/items'), api('/bookings')]);
    const selectableItems = nextItems.filter((item) => !item.archived && item.status === 'available');
    setItems(nextItems);
    setSelectedItemId((current) =>
      selectableItems.some((item) => item._id === current) ? current : selectableItems[0]?._id || '');
    setBookings(nextBookings);
  }

  const selectableItems = items.filter((item) => !item.archived && item.status === 'available');

  useEffect(() => {
    setRange({ start: '', end: '' });
  }, [selectedItemId]);

  useEffect(() => {
    setLoading(true);
    load()
      .catch((err) => setNotice({ message: err.message, type: 'error' }))
      .finally(() => setLoading(false));
  }, []);

  async function run(path, options, success) {
    setBusy(true);
    try {
      await api(path, options);
      setNotice({ message: success, type: 'success' });
      await load();
      return true;
    } catch (err) {
      setNotice({ message: err.message, type: 'error' });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitBooking(event) {
    event.preventDefault();
    if (busy) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    if (!range.start || !range.end) return;
    if (await run('/bookings', { method: 'POST', body }, 'Request sent')) {
      setRange({ start: '', end: '' });
      setPurpose('');
    }
  }

  function submit(path, success) {
    return async (event) => {
      event.preventDefault();
      if (busy) return;
      const form = event.currentTarget;
      const body = Object.fromEntries(new FormData(form));
      if (await run(path, { method: 'POST', body }, success)) {
        form.reset();
      }
    };
  }

  function handleSelectFromBrowse(itemId) {
    setSelectedItemId(itemId);
    setRange({ start: '', end: '' });
    window.location.hash = '#/student/home';
  }

  if (isAdminRoute && !isAdmin) {
    return (
      <section className="access-denied">
        <h2 className="section-heading"><ShieldAlert size={20} /> Admins only</h2>
        <p>You do not have permission to view administrator pages.</p>
        <Button icon={Compass} onClick={() => { window.location.hash = '#/student/home'; }}>
          Go to Home
        </Button>
      </section>
    );
  }

  return (
    <>
      <Toast
        message={notice?.message}
        type={notice?.type}
        onDismiss={() => setNotice(null)}
      />

      {loading && (
        <section role="status">
          <p>Loading workspace data...</p>
        </section>
      )}

      {!loading && isAdmin && page === 'dashboard' && (
        <Stats
          bookings={bookings}
          onChange={(id, status, reason) =>
            run(`/bookings/${id}`, {
              method: 'PATCH',
              body: { status, ...(reason && { reason }) },
            }, `Booking ${status}`)}
        />
      )}

      {!loading && isAdmin && page === 'requests' && (
        <BookingList
          bookings={bookings}
          isAdmin
          title="Booking requests"
          onChange={(id, status, reason) =>
            run(`/bookings/${id}`, {
              method: 'PATCH',
              body: { status, ...(reason && { reason }) },
            }, `Booking ${status}`)}
        />
      )}

      {!loading && isAdmin && page === 'equipment' && (
        <>
          <section>
            <h2 className="section-heading"><PackagePlus size={20} /> Add equipment</h2>
            <form className="row" onSubmit={submit('/items', 'Equipment added')}>
              <label>Name<input name="name" minLength="2" required /></label>
              <label>Category<input name="category" minLength="2" required /></label>
              <GearImagePicker name="imageUrl" defaultValue="" />
              <label>Description<textarea name="description" maxLength="500" /></label>
              <label>Condition
                <select name="condition" defaultValue="good">
                  <option value="good">Good</option>
                  <option value="fair">Fair</option>
                  <option value="damaged">Damaged</option>
                </select>
              </label>
              <label>Status
                <select name="status" defaultValue="available">
                  <option value="available">Available</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </label>
              <label>Quantity
                <input name="quantity" type="number" min="1" max="50" defaultValue="1" required />
              </label>
              <Button type="submit" disabled={busy}>{busy ? 'Adding...' : 'Add'}</Button>
            </form>
          </section>
          <ItemList
            items={items}
            isAdmin
            onEdit={(id, body) => run(`/items/${id}`, { method: 'PATCH', body }, 'Equipment updated')}
            onArchive={(id) => run(`/items/${id}`, { method: 'DELETE' }, 'Equipment archived')}
          />
        </>
      )}

      {!loading && isAdmin && page === 'students' && <StudentList />}

      {!loading && !isAdmin && page === 'home' && (
        <>
          <StudentHome bookings={bookings} />
          <section>
            <h2 className="section-heading"><CalendarDays size={20} /> Request equipment</h2>
            {selectableItems.length === 0 ? (
              <p>{items.length === 0
                ? 'No equipment yet. An admin needs to add some.'
                : 'No equipment is currently available to request.'}</p>
            ) : (
              <form className="booking-form row" onSubmit={submitBooking}>
                <div className="item-picker" role="radiogroup" aria-label="Select equipment">
                  {selectableItems.map((item) => (
                    <label
                      key={item._id}
                      className={`item-card${selectedItemId === item._id ? ' selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="itemId"
                        value={item._id}
                        checked={selectedItemId === item._id}
                        onChange={() => {
                          setSelectedItemId(item._id);
                          setRange({ start: '', end: '' });
                        }}
                      />
                      <span className="item-card-name">{item.name}</span>
                      <span className="item-card-category"><CategoryIcon category={item.category} />{item.category}</span>
                      <span className="item-card-availability">
                        {item.freeToday ?? (item.quantity ?? 1)} of {item.quantity ?? 1} available today
                      </span>
                    </label>
                  ))}
                </div>
                <input type="hidden" name="start" value={range.start} readOnly />
                <input type="hidden" name="end" value={range.end} readOnly />
                <label>Purpose (optional)
                  <input
                    name="purpose"
                    value={purpose}
                    maxLength={300}
                    placeholder="e.g. Lab prototype testing or class presentation"
                    onChange={(event) => setPurpose(event.target.value)}
                  />
                </label>
                {selectedItemId && (
                  <Availability
                    itemId={selectedItemId}
                    refreshKey={bookings}
                    range={range}
                    onRangeChange={setRange}
                  />
                )}
                {range.start && range.end && (
                  <div className="booking-summary" aria-live="polite">
                    <strong>Confirm your request</strong>
                    <span>
                      {selectableItems.find((item) => item._id === selectedItemId)?.name}
                      {' '}from {range.start} to {range.end}
                      {' '}({(Date.parse(`${range.end}T00:00:00Z`)
                        - Date.parse(`${range.start}T00:00:00Z`)) / 86_400_000 + 1} days)
                    </span>
                    <Button type="submit" disabled={busy}>{busy ? 'Sending...' : 'Confirm request'}</Button>
                  </div>
                )}
              </form>
            )}
          </section>
        </>
      )}

      {!loading && !isAdmin && page === 'browse' && (
        <ItemList
          items={items}
          isAdmin={false}
          onSelectForBooking={handleSelectFromBrowse}
        />
      )}

      {!loading && !isAdmin && page === 'bookings' && (
        <BookingList
          bookings={bookings}
          isAdmin={false}
          onChange={(id, status, reason) =>
            run(`/bookings/${id}`, {
              method: 'PATCH',
              body: { status, ...(reason && { reason }) },
            }, `Booking ${status}`)}
        />
      )}

      {!loading && !isAdmin && page === 'profile' && (
        <Profile user={user} bookings={bookings} onLogout={onLogout} />
      )}
    </>
  );
}
