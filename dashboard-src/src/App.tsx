import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import Layout from './components/Layout';
import { Icon, UiProvider } from './components/ui';
import Appointments from './pages/Appointments';
import { Login, Pending, SetPassword } from './pages/Login';
import Queue from './pages/Queue';

function ComingSoon({ title, what }: { title: string; what: string }) {
  return (
    <div className="page">
      <header className="page-head"><h1>{title}</h1></header>
      <div className="empty">
        <div className="empty-icon"><Icon name="settings" size={36} /></div>
        <h3>Coming to the website soon</h3>
        <p>{what} You can do this in the HospiJunction app today.</p>
      </div>
    </div>
  );
}

function Gate() {
  const { state } = useAuth();
  if (state.kind === 'loading') return <div className="boot"><div className="spinner" aria-label="Loading" /></div>;
  if (state.kind === 'recovery') return <SetPassword />;
  if (state.kind === 'signed_out') return <Login />;
  if (state.kind === 'pending') return <Pending />;
  return (
    // HashRouter: GitHub Pages has no server rewrites, so /#/queue style URLs never 404.
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/queue" element={<Queue />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/doctors" element={<ComingSoon title="Doctors" what="Doctor details, schedules and leave are being added next." />} />
          <Route path="/settings" element={<ComingSoon title="Settings" what="Hospital profile and settings are being added next." />} />
          <Route path="*" element={<Navigate to="/queue" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export default function App() {
  return (
    <UiProvider>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </UiProvider>
  );
}
