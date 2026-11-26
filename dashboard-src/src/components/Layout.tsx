import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';
import { IS_DEMO } from '../lib';
import { Avatar, Icon, useUi } from './ui';

const NAV = [
  { to: '/queue', label: 'Queue', icon: 'queue' },
  { to: '/appointments', label: 'Appointments', icon: 'calendar' },
  { to: '/doctors', label: 'Doctors', icon: 'doctor' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
] as const;

export default function Layout() {
  const { state, signOut } = useAuth();
  const { confirm } = useUi();
  if (state.kind !== 'ready') return null;
  const h = state.hospital;

  const onSignOut = async () => {
    if (await confirm({ title: 'Sign out?', body: 'You will need to sign in again to manage the queue.', confirm: 'Sign out' })) {
      signOut();
    }
  };

  return (
    <div className="shell">
      <aside className="side">
        <a className="brand" href="/" aria-label="HospiJunction home">
          <img src="/logo-mark.png" alt="" width={34} height={34} />
          <span>HospiJunction</span>
        </a>

        <div className="side-hosp">
          <Avatar name={h.name} url={h.logo_url} size={40} className="avatar-hosp" />
          <div className="side-hosp-text">
            <strong title={h.name || ''}>{h.name || 'Your hospital'}</strong>
            <span>{h.city || 'Hospital dashboard'}</span>
          </div>
        </div>

        <nav className="nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
              <Icon name={n.icon} size={20} />
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="side-foot">
          {IS_DEMO && <div className="demo-flag">Preview · sample data</div>}
          <div className="side-user" title={state.email}>{state.email}</div>
          <button className="nav-item nav-signout" onClick={onSignOut}>
            <Icon name="logout" size={20} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
