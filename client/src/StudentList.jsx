import { useEffect, useState } from 'react';
import { Mail, Search, Users } from 'lucide-react';
import { api } from './api.js';
import Badge from './components/Badge.jsx';
import Card from './components/Card.jsx';

export default function StudentList() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api('/students')
      .then((data) => {
        if (active) {
          setStudents(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const query = search.trim().toLowerCase();
  const filtered = students.filter((student) =>
    student.name.toLowerCase().includes(query)
    || student.email.toLowerCase().includes(query));

  return (
    <section>
      <h2 className="section-heading"><Users size={20} /> Students</h2>
      <div className="row sort-controls">
        <label>Search students
          <span className="input-with-icon">
            <Search size={16} aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name or email"
            />
          </span>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading students...</p>}
      {!loading && !error && filtered.length === 0 && (
        <p>{students.length === 0 ? 'No students registered yet.' : 'No matching students.'}</p>
      )}
      {filtered.length > 0 && (
        <ul className="student-grid">
          {filtered.map((student) => {
            const standing = student.overdueBookings > 0
              ? { variant: 'overdue', label: `${student.overdueBookings} overdue` }
              : student.activeBookings >= 3
                ? { variant: 'pending', label: 'At limit (3/3)' }
                : { variant: 'available', label: 'Good standing' };

            return (
              <li key={student._id}>
                <Card className="student-card">
                  <div className="student-card-header">
                    <span className="avatar">{student.name.slice(0, 1).toUpperCase()}</span>
                    <div className="student-identity">
                      <h3>{student.name}</h3>
                      <span className="student-email"><Mail size={14} aria-hidden="true" /> {student.email}</span>
                      <div className="student-meta">
                        <Badge variant="student">{student.userType || 'student'}</Badge>
                        {student.department && <span>{student.department}</span>}
                      </div>
                    </div>
                    <Badge variant={standing.variant}>{standing.label}</Badge>
                  </div>
                  <div className="student-stats">
                    <div><span>Active</span><strong>{student.activeBookings} / 3</strong></div>
                    <div><span>Pending</span><strong>{student.pendingBookings}</strong></div>
                    <div><span>Returned</span><strong>{student.returnedBookings}</strong></div>
                    <div><span>Total</span><strong>{student.totalBookings}</strong></div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
