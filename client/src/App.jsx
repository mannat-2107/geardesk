import { useEffect, useState } from 'react';
import {
  Boxes, ClipboardList, Compass, Home, Inbox, LayoutDashboard,
  LogOut, Moon, Package, Sun, UserRound, Users,
} from 'lucide-react';
import AuthForm from './AuthForm.jsx';
import Desk from './Desk.jsx';
import Guide from './Guide.jsx';
import Badge from './components/Badge.jsx';
import Button from './components/Button.jsx';
import NotificationsBell from './components/NotificationsBell.jsx';
import Toast from './components/Toast.jsx';
import { getSession } from './api.js';
import './styles.css';
import './theme.css';

const navigation = {
  admin: [
    { label: 'Dashboard', href: '#/admin/dashboard', icon: LayoutDashboard },
    { label: 'Requests', href: '#/admin/requests', icon: Inbox },
    { label: 'Equipment', href: '#/admin/equipment', icon: Package },
    { label: 'Students', href: '#/admin/students', icon: Users },
  ],
  student: [
    { label: 'Home', href: '#/student/home', icon: Home },
    { label: 'Browse', href: '#/student/browse', icon: Compass },
    { label: 'My Bookings', href: '#/student/bookings', icon: ClipboardList },
    { label: 'Profile', href: '#/student/profile', icon: UserRound },
  ],
};

function NavigationLinks({ links, route }) {
  return links.map(({ label, href, icon: Icon }) => (
    <li key={href}>
      <a href={href} className={route === href ? 'active' : ''} aria-current={route === href ? 'page' : undefined}>
        <Icon size={18} aria-hidden="true" />
        <span>{label}</span>
      </a>
    </li>
  ));
}

export default function App() {
  const [session, setSession] = useState(getSession);
  const [theme, setTheme] = useState(() =>
    localStorage.getItem('geardesk-theme') === 'dark' ? 'dark' : 'light');
  const [route, setRoute] = useState(window.location.hash);
  const [accessNotice, setAccessNotice] = useState('');
  const role = session?.user?.role;
  const links = role ? navigation[role] : [];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('geardesk-theme', theme);
  }, [theme]);

  useEffect(() => {
    function syncRoute() {
      if (!role) {
        setRoute('');
        return;
      }

      const current = window.location.hash;
      if (role !== 'admin' && current.startsWith('#/admin')) {
        setAccessNotice('Access denied: admin pages are restricted to administrators.');
        const destination = navigation.student[0].href;
        window.history.replaceState(null, '', destination);
        setRoute(destination);
        return;
      }

      if (!navigation[role].some((link) => link.href === current)) {
        const destination = navigation[role][0].href;
        if (current !== destination) window.history.replaceState(null, '', destination);
        setRoute(destination);
        return;
      }
      setRoute(current);
    }

    window.addEventListener('hashchange', syncRoute);
    syncRoute();
    return () => window.removeEventListener('hashchange', syncRoute);
  }, [role]);

  function save(next) {
    setAccessNotice('');
    if (next) {
      localStorage.setItem('session', JSON.stringify(next));
      window.location.hash = navigation[next.user.role][0].href;
    } else {
      localStorage.removeItem('session');
      window.location.hash = '#/login';
    }
    setSession(next);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <a className="brand" href={role ? navigation[role][0].href : '#/login'}>
            <span className="brand-mark"><Boxes size={22} aria-hidden="true" /></span>
            <span>Gear<span className="brand-accent">Desk</span></span>
          </a>
          <p className="brand-tagline">Book the kit. Skip the clash.</p>
        </div>
        <div className="header-actions">
          <Button
            variant="secondary"
            icon={theme === 'dark' ? Sun : Moon}
            aria-pressed={theme === 'dark'}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? 'Light' : 'Dark'} mode
          </Button>
          {session && (
            <div className="who">
              <NotificationsBell role={role} />
              <Badge variant={role}>{role}</Badge>
              <span>{session.user.name}</span>
              <Button variant="secondary" icon={LogOut} onClick={() => save(null)}>Log out</Button>
            </div>
          )}
        </div>
      </header>
      <Guide role={role ?? 'student'} />
      {session ? (
        <div className="app-layout">
          <nav
            className={`sidebar sidebar--${role}`}
            aria-label={role === 'admin' ? 'Admin navigation' : 'Student navigation'}
          >
            <div className="sidebar-heading">{role === 'admin' ? 'ADMIN PORTAL' : 'STUDENT PORTAL'}</div>
            <ul className="nav-list"><NavigationLinks links={links} route={route} /></ul>
            <div className="sidebar-user">
              <span className="avatar">{session.user.name.slice(0, 1).toUpperCase()}</span>
              <span><strong>{session.user.name}</strong><small>{role} account</small></span>
            </div>
          </nav>
          <main className="page-content">
            <Toast message={accessNotice} type="error" onDismiss={() => setAccessNotice('')} />
            <section className="welcome-banner">
              <div>
                <span className="eyebrow">
                  {role === 'admin' ? 'ADMIN CONTROL CENTER' : 'YOUR GEAR, AT A GLANCE'}
                </span>
                <h1>Welcome back, {session.user.name.split(' ')[0]}.</h1>
                <p>
                  {role === 'admin'
                    ? 'Review requests, manage equipment, and keep tabs on student bookings.'
                    : 'Browse available kit, track your bookings, and reserve your dates.'}
                </p>
              </div>
              <div className="welcome-art" aria-hidden="true"><Boxes size={82} strokeWidth={1.2} /></div>
            </section>
            <Desk user={session.user} route={route || links[0].href} onLogout={() => save(null)} />
          </main>
          <nav
            className={`mobile-tabs mobile-tabs--${role}`}
            aria-label={role === 'admin' ? 'Admin mobile navigation' : 'Student mobile navigation'}
          >
            <ul className="nav-list"><NavigationLinks links={links} route={route} /></ul>
          </nav>
        </div>
      ) : (
        <main className="auth-content">
          <section className="welcome-banner auth-banner">
            <div>
              <span className="eyebrow">GEARDESK EQUIPMENT LIBRARY</span>
              <h1>Great work starts with the right gear.</h1>
              <p>Find equipment, reserve your dates, and get building.</p>
            </div>
            <div className="welcome-art" aria-hidden="true"><Boxes size={82} strokeWidth={1.2} /></div>
          </section>
          <AuthForm onLogin={save} />
        </main>
      )}
    </div>
  );
}
