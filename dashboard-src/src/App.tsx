import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import Layout from './components/Layout';
import { UiProvider } from './components/ui';
import Appointments from './pages/Appointments';
import { Login, Pending, SetPassword } from './pages/Login';
import Queue from './pages/Queue';
import { DoctorDetail, DoctorForm, DoctorsList } from './pages/Doctors';
import Schedule from './pages/Schedule';
import { SettingsHome, SettingsSection } from './pages/Settings';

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
          <Route path="/doctors" element={<DoctorsList />} />
          <Route path="/doctors/new" element={<DoctorForm />} />
          <Route path="/doctors/:id" element={<DoctorDetail />} />
          <Route path="/doctors/:id/edit" element={<DoctorForm key="edit" />} />
          <Route path="/doctors/:id/schedule" element={<Schedule />} />
          <Route path="/settings" element={<SettingsHome />} />
          <Route path="/settings/:section" element={<SettingsSection />} />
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
