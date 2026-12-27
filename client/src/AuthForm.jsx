import { useState } from 'react';
import { LogIn, UserPlus } from 'lucide-react';
import { api } from './api.js';
import Button from './components/Button.jsx';
import Toast from './components/Toast.jsx';

export default function AuthForm({ onLogin }) {
  const [isNew, setIsNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    const body = Object.fromEntries(new FormData(event.target));
    try {
      onLogin(await api(`/auth/${isNew ? 'register' : 'login'}`, { method: 'POST', body }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="auth" onSubmit={submit}>
      <h2>{isNew ? 'Create account' : 'Log in'}</h2>
      {isNew && (
        <>
          <label>Name<input name="name" minLength="2" required /></label>
          <label>User type
            <select name="userType" defaultValue="student">
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
            </select>
          </label>
          <label>Department
            <input name="department" minLength="2" maxLength="100" placeholder="e.g. Computer Science" required />
          </label>
        </>
      )}
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" minLength="8" required /></label>
      <Toast message={error} type="error" onDismiss={() => setError('')} />
      <Button type="submit" icon={isNew ? UserPlus : LogIn} disabled={submitting}>
        {submitting ? (isNew ? 'Creating account...' : 'Logging in...') : (isNew ? 'Create account' : 'Log in')}
      </Button>
      <Button variant="link" icon={isNew ? LogIn : UserPlus} onClick={() => { setIsNew(!isNew); setError(''); }}>
        {isNew ? 'I already have an account' : 'I need an account'}
      </Button>
    </form>
  );
}
