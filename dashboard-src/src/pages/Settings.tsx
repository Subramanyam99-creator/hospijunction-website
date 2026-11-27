import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { manage } from '../lib';
import { addDays, todayISO, toLocalDateKey } from '../lib/format';
import { COMMON_SPECIALTIES, HOSPITAL_TYPES } from '../lib/constants';
import type { HospitalProfile } from '../lib/manageTypes';
import { Avatar, Dialog, Icon, useUi } from '../components/ui';

type P = HospitalProfile | null;
const join = (...xs: (string | null | undefined | false)[]) => xs.filter(Boolean).join(' · ');

// Same groups, summaries and "missing" rules as the app's SETTINGS_GROUPS.
const GROUPS: { title: string; rows: { key: string; title: string; icon: Parameters<typeof Icon>[0]['name']; summary: (p: P) => string; missing?: (p: P) => boolean; badge?: (p: P) => { text: string; tone: 'ok' | 'warn' } }[] }[] = [
  { title: 'Hospital profile', rows: [
    { key: 'basic', title: 'Hospital info', icon: 'building',
      summary: (p) => join(p?.hospital_type, p?.beds ? `${p.beds} beds` : null, p?.consultation_fee ? `₹${p.consultation_fee} fee` : null) || 'Name, type, registration',
      missing: (p) => !p?.name || !p?.hospital_type || !p?.registration_number },
    { key: 'about', title: 'About hospital', icon: 'reader', summary: (p) => p?.about || 'Describe your hospital for patients', missing: (p) => !p?.about },
    { key: 'specialties', title: 'Specialties', icon: 'medkit',
      summary: (p) => { const l = p?.specialties || []; return !l.length ? 'Add the specialties you offer' : l.length > 3 ? `${l.slice(0, 3).join(', ')} +${l.length - 3} more` : l.join(', '); },
      missing: (p) => !(p?.specialties || []).length },
  ] },
  { title: 'Location & contact', rows: [
    { key: 'location', title: 'Address & map', icon: 'map',
      summary: (p) => join(p?.address, p?.city ? `${p.city}${p?.pincode ? ` ${p.pincode}` : ''}` : null) || 'Add your address',
      badge: (p) => (p?.map_link ? { text: 'Maps linked', tone: 'ok' } : { text: 'No map link', tone: 'warn' }),
      missing: (p) => !p?.address || !p?.city },
    { key: 'contact', title: 'Phone & email', icon: 'phone', summary: (p) => join(p?.phone, p?.email) || 'Add phone and email', missing: (p) => !p?.phone || !p?.email },
  ] },
  { title: 'Account', rows: [
    { key: 'admin', title: 'Admin details', icon: 'users', summary: (p) => join(p?.admin_name, p?.admin_role) || 'Owner or manager name', missing: (p) => !p?.admin_name },
    { key: 'export', title: 'Export appointments', icon: 'download', summary: () => 'Download as a spreadsheet (Excel / CSV)' },
  ] },
];

// Same 8 checks as the app's PROFILE_CHECKS.
const CHECKS: { label: string; section: string; ok: (p: P) => boolean }[] = [
  { label: 'Hospital photo', section: 'photo', ok: (p) => !!p?.logo_url },
  { label: 'Registration number', section: 'basic', ok: (p) => !!p?.registration_number },
  { label: 'About section', section: 'about', ok: (p) => !!p?.about },
  { label: 'Specialties', section: 'specialties', ok: (p) => (p?.specialties || []).length > 0 },
  { label: 'Address', section: 'location', ok: (p) => !!p?.address && !!p?.city },
  { label: 'Google Maps link', section: 'location', ok: (p) => !!p?.map_link },
  { label: 'Phone and email', section: 'contact', ok: (p) => !!p?.phone && !!p?.email },
  { label: 'Admin name', section: 'admin', ok: (p) => !!p?.admin_name },
];

function useProfile() {
  const [p, setP] = useState<P>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => { setP(await manage.getProfile()); setLoading(false); }, []);
  useEffect(() => { reload().catch(() => setLoading(false)); }, [reload]);
  return { p, loading, reload };
}

/* ============================== HOME ============================== */
export function SettingsHome() {
  const { p, loading, reload } = useProfile();
  const { signOut, refresh } = useAuth();
  const { confirm, toast } = useUi();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (loading) return <div className="page"><div className="spinner" /></div>;
  const done = CHECKS.filter((c) => c.ok(p));
  const next = CHECKS.find((c) => !c.ok(p));
  const pct = Math.round((done.length / CHECKS.length) * 100);

  const pickLogo = async (file?: File) => {
    if (!file) return;
    setLogoBusy(true);
    try { await manage.uploadLogo(file); await reload(); refresh(); toast('Photo updated. Patients will see your new hospital photo.'); }
    catch (e) { toast((e as Error).message, 'error'); }
    finally { setLogoBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  const removeLogo = async () => {
    if (!(await confirm({ title: 'Remove photo?', body: 'Patients will see your hospital initials instead.', confirm: 'Remove', danger: true }))) return;
    setLogoBusy(true);
    try { await manage.deleteLogo(); await reload(); refresh(); } catch (e) { toast((e as Error).message, 'error'); } finally { setLogoBusy(false); }
  };
  const openStep = (section: string) => (section === 'photo' ? fileRef.current?.click() : navigate(`/settings/${section}`));

  return (
    <div className="page page-narrow">
      <header className="page-head"><h1>Settings</h1></header>

      <section className="card profile-card">
        <div className="logo-wrap">
          <Avatar name={p?.name} url={p?.logo_url} size={88} />
          <button className="logo-btn" onClick={() => fileRef.current?.click()} disabled={logoBusy} aria-label="Change hospital photo"><Icon name="camera" size={16} /></button>
        </div>
        <div className="profile-text">
          <h1>{p?.name || 'Your hospital'}</h1>
          <div className="pmeta">{join(p?.hospital_type, p?.city)}</div>
          <div className="row-gap" style={{ marginTop: 6 }}>
            <span className="pill pill-green"><Icon name="check" size={12} /> Verified</span>
            {p?.logo_url && <button className="link small" onClick={removeLogo} disabled={logoBusy}>Remove photo</button>}
            {logoBusy && <span className="muted small">Uploading…</span>}
          </div>
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png" hidden onChange={(e) => pickLogo(e.target.files?.[0])} />
      </section>

      <section className="card">
        <div className="progress-head">
          <div><b>Profile {pct}% complete</b><div className="muted small">A complete profile gets more bookings.</div></div>
          <span className="count-bubble">{done.length}/{CHECKS.length}</span>
        </div>
        <div className="progress"><span style={{ width: `${pct}%` }} /></div>
        {next ? (
          <button className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={() => openStep(next.section)}>Next: {next.label} <Icon name="arrow" size={14} /></button>
        ) : <div className="banner banner-ok" style={{ marginTop: 12, marginBottom: 0 }}>Your profile is complete.</div>}
      </section>

      {GROUPS.map((g) => (
        <section key={g.title} className="settings-group">
          <div className="section-title">{g.title.toUpperCase()}</div>
          <div className="card rows">
            {g.rows.map((r) => {
              const miss = r.missing?.(p);
              const badge = r.badge?.(p);
              return (
                <Link key={r.key} to={`/settings/${r.key}`} className="srow">
                  <span className="srow-icon"><Icon name={r.icon} size={18} /></span>
                  <span className="srow-text"><b>{r.title}</b><span className="muted">{r.summary(p)}</span></span>
                  {badge && <span className={`pill ${badge.tone === 'ok' ? 'pill-green' : 'pill-amber'}`}>{badge.text}</span>}
                  {miss && <span className="pill pill-amber">Add</span>}
                  <Icon name="chevron" size={16} className="muted" />
                </Link>
              );
            })}
          </div>
        </section>
      ))}

      <section className="settings-group">
        <div className="card rows">
          <button className="srow" onClick={async () => { if (await confirm({ title: 'Sign out?', body: 'You will be signed out of this browser only. Your phone stays signed in.', confirm: 'Sign out' })) signOut(); }}>
            <span className="srow-icon"><Icon name="logout" size={18} /></span><span className="srow-text"><b>Sign out</b><span className="muted">This browser only</span></span>
          </button>
        </div>
      </section>

      <section className="danger-zone">
        <button className="btn btn-ghost danger-text" onClick={() => setDeleteOpen(true)}><Icon name="trash" size={15} /> Delete hospital account</button>
      </section>
      {deleteOpen && <DeleteAccount onClose={() => setDeleteOpen(false)} />}
    </div>
  );
}

function DeleteAccount({ onClose }: { onClose: () => void }) {
  const { signOut } = useAuth();
  const { toast } = useUi();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await manage.deleteAccount(); toast('Your hospital account has been permanently removed.'); await signOut(); window.location.href = '/'; }
    catch (e) { toast(`Could not delete account: ${(e as Error).message}. Please contact support@hospijunction.com.`, 'error'); setBusy(false); }
  };
  return (
    <Dialog title="Delete hospital account?" onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
      <button className="btn btn-danger" disabled={text !== 'DELETE' || busy} onClick={go}>{busy ? 'Deleting…' : 'Delete permanently'}</button>
    </>}>
      <p>This permanently deletes your account, profile, doctors and schedules, and cancels all upcoming appointments (patients are notified). Past GST invoice records are kept as required by tax law. <b>This cannot be undone.</b></p>
      <label className="form"><span>Type <b>DELETE</b> to confirm</span><input value={text} onChange={(e) => setText(e.target.value)} autoFocus /></label>
    </Dialog>
  );
}

/* ============================== SECTION EDIT ============================== */
type Fields = Record<string, string>;
const toFields = (p: P): Fields => ({
  name: p?.name || '', hospital_type: p?.hospital_type || '', registration_number: p?.registration_number || '',
  beds: p?.beds?.toString() || '', consultation_fee: p?.consultation_fee?.toString() || '', about: p?.about || '',
  address: p?.address || '', city: p?.city || '', pincode: p?.pincode || '', map_link: p?.map_link || '',
  phone: p?.phone || '', email: p?.email || '', admin_name: p?.admin_name || '', admin_role: p?.admin_role || '',
});

const SECTION_TITLES: Record<string, string> = {
  basic: 'Hospital info', about: 'About hospital', specialties: 'Specialties', location: 'Address & map',
  contact: 'Phone & email', admin: 'Admin details', export: 'Export appointments',
};

export function SettingsSection() {
  const { section = '' } = useParams();
  const { p, loading, reload } = useProfile();
  const { refresh } = useAuth();
  const { toast } = useUi();
  const navigate = useNavigate();
  const [f, setF] = useState<Fields>({});
  const [specs, setSpecs] = useState<string[]>([]);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { if (p) { setF(toFields(p)); setSpecs(p.specialties || []); } }, [p]);
  if (!SECTION_TITLES[section]) return <div className="page"><Link className="back-link" to="/settings"><Icon name="back" size={16} /> Settings</Link><p>Unknown section.</p></div>;
  if (loading) return <div className="page"><div className="spinner" /></div>;
  if (section === 'export') return <ExportPage />;

  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  // Same conversions as the app's saveSection().
  const save = async (fields: string[]) => {
    setErr(null);
    const u: Record<string, unknown> = {};
    for (const k of fields) {
      if (k === 'beds') u[k] = f[k] ? parseInt(f[k]) : null;
      else if (k === 'consultation_fee') u[k] = f[k] ? parseFloat(f[k]) : null;
      else u[k] = f[k]?.trim() || null;
    }
    if (fields.includes('name') && !u.name) return setErr('Hospital name is required.');
    if (fields.includes('phone') && u.phone && !/^\d{10}$/.test(String(u.phone))) return setErr('Enter a 10-digit phone number.');
    if (fields.includes('email') && u.email && !/^\S+@\S+\.\S+$/.test(String(u.email))) return setErr('Enter a valid email address.');
    if (fields.includes('pincode') && u.pincode && !/^\d{6}$/.test(String(u.pincode))) return setErr('Pincode must be 6 digits.');
    if (fields.includes('map_link') && u.map_link && !/^https:\/\//i.test(String(u.map_link))) {
      return setErr('Please paste the full Google Maps link. It starts with https://');
    }
    setBusy(true);
    try { await manage.updateProfile(u as Partial<HospitalProfile>); await reload(); refresh(); toast('Your changes have been saved'); navigate('/settings'); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  const saveSpecs = async () => {
    setBusy(true);
    try { await manage.updateProfile({ specialties: specs }); await reload(); toast('Specialties updated'); navigate('/settings'); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };
  const addCustom = () => {
    const t = custom.trim();
    if (!t) return;
    if (specs.some((s) => s.toLowerCase() === t.toLowerCase())) { toast('This specialty is already in your list.', 'error'); return; }
    setSpecs([...specs, t]); setCustom('');
  };

  let body: ReactNode = null;
  let fields: string[] = [];
  if (section === 'basic') {
    fields = ['name', 'hospital_type', 'registration_number', 'beds', 'consultation_fee'];
    body = <>
      <label><span>Hospital name *</span><input value={f.name} onChange={set('name')} /></label>
      <div><div className="field-title">Hospital type</div>
        <div className="row-gap">{HOSPITAL_TYPES.map((t) => <button key={t} type="button" className={`opt${f.hospital_type === t ? ' on' : ''}`} onClick={() => setF({ ...f, hospital_type: t })}>{t}</button>)}</div></div>
      <label><span>Registration number *</span><input value={f.registration_number} onChange={set('registration_number')} placeholder="State / clinical establishment reg. number" /></label>
      <div className="grid-2">
        <label><span>Number of beds</span><input inputMode="numeric" value={f.beds} onChange={(e) => setF({ ...f, beds: e.target.value.replace(/\D/g, '').slice(0, 5) })} /></label>
        <label><span>Default consultation fee (₹)</span><input inputMode="decimal" value={f.consultation_fee} onChange={(e) => setF({ ...f, consultation_fee: e.target.value.replace(/[^\d.]/g, '').slice(0, 7) })} /></label>
      </div>
    </>;
  } else if (section === 'about') {
    fields = ['about'];
    body = <label><span>About your hospital</span><textarea rows={6} maxLength={1000} value={f.about} onChange={set('about')} placeholder="Facilities, timings, what you are known for…" /><span className="muted small">{(f.about || '').length}/1000</span></label>;
  } else if (section === 'location') {
    fields = ['address', 'city', 'pincode', 'map_link'];
    body = <>
      <label><span>Street address *</span><input value={f.address} onChange={set('address')} placeholder="Door no, street name" /></label>
      <div className="grid-2">
        <label><span>City *</span><input value={f.city} onChange={set('city')} /></label>
        <label><span>Pincode</span><input inputMode="numeric" value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} /></label>
      </div>
      <label><span>Google Maps link</span><input value={f.map_link} onChange={set('map_link')} placeholder="https://maps.app.goo.gl/…" autoCapitalize="none" /></label>
      <div className="banner banner-info">
        <b>How to get the link:</b> open Google Maps → search your hospital → <b>Share</b> → <b>Copy link</b> → paste it here.
        <div className="row-gap" style={{ marginTop: 6 }}>
          <a className="btn btn-ghost btn-sm" href="https://www.google.com/maps" target="_blank" rel="noopener noreferrer">Open Google Maps</a>
          {/^https:\/\//i.test(f.map_link || '') && <a className="btn btn-ghost btn-sm" href={f.map_link} target="_blank" rel="noopener noreferrer">Test my link</a>}
        </div>
      </div>
    </>;
  } else if (section === 'contact') {
    fields = ['phone', 'email'];
    body = <>
      <label><span>Phone number * (shown to patients)</span><input inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').replace(/^(91(?=\d{10}$)|0(?=\d{10}$))/, '').slice(0, 10) })} placeholder="10-digit mobile" /></label>
      <label><span>Email *</span><input type="email" value={f.email} onChange={set('email')} /></label>
      <p className="muted small">This is the contact email shown to patients. It does not change your login email.</p>
    </>;
  } else if (section === 'admin') {
    fields = ['admin_name', 'admin_role'];
    body = <>
      <label><span>Admin full name</span><input value={f.admin_name} onChange={set('admin_name')} placeholder="Owner / manager name" /></label>
      <label><span>Admin role</span><input value={f.admin_role} onChange={set('admin_role')} placeholder="e.g. Owner, Medical Director" /></label>
    </>;
  } else if (section === 'specialties') {
    const opts = Array.from(new Set([...COMMON_SPECIALTIES, ...specs]));
    body = <>
      <div className="muted">Pick everything your hospital offers. Doctors can then be given these specialties.</div>
      <div className="spec-grid">
        {opts.map((s) => <button key={s} type="button" className={`spec${specs.includes(s) ? ' on' : ''}`} aria-pressed={specs.includes(s)}
          onClick={() => setSpecs(specs.includes(s) ? specs.filter((x) => x !== s) : [...specs, s])}>{specs.includes(s) && <Icon name="check" size={13} />}{s}</button>)}
      </div>
      <div className="row-gap">
        <input className="grow-input" value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }} placeholder="Add another specialty (e.g. Diabetology)" />
        <button type="button" className="btn btn-ghost" onClick={addCustom}><Icon name="plus" size={15} /> Add</button>
      </div>
    </>;
  }

  return (
    <div className="page page-narrow">
      <Link className="back-link" to="/settings"><Icon name="back" size={16} /> Settings</Link>
      <header className="page-head"><h1>{SECTION_TITLES[section]}</h1></header>
      {err && <div className="banner banner-error">{err}</div>}
      <section className="card form-card"><div className="form">{body}</div></section>
      <div className="sticky-actions">
        <button className="btn btn-ghost btn-lg" onClick={() => navigate('/settings')}>Cancel</button>
        <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => (section === 'specialties' ? saveSpecs() : save(fields))}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </div>
  );
}

/* ============================== EXPORT ============================== */
function csvCell(v: unknown) {
  const s = String(v ?? '');
  // Stop spreadsheet formula injection from patient-entered text.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function ExportPage() {
  const { toast } = useUi();
  const today = todayISO();
  const [from, setFrom] = useState(toLocalDateKey(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [to, setTo] = useState(today);
  const [busy, setBusy] = useState(false);

  const quick = (k: 'week' | 'month' | 'last' | 'all') => {
    const now = new Date();
    if (k === 'week') { setFrom(toLocalDateKey(addDays(now, -6))); setTo(today); }
    if (k === 'month') { setFrom(toLocalDateKey(new Date(now.getFullYear(), now.getMonth(), 1))); setTo(today); }
    if (k === 'last') { setFrom(toLocalDateKey(new Date(now.getFullYear(), now.getMonth() - 1, 1))); setTo(toLocalDateKey(new Date(now.getFullYear(), now.getMonth(), 0))); }
    if (k === 'all') { setFrom('2024-01-01'); setTo(toLocalDateKey(addDays(now, 60))); }
  };

  const download = async () => {
    if (!from || !to || from > to) { toast('Please choose a valid date range.', 'error'); return; }
    setBusy(true);
    try {
      const rows = await manage.exportAppointments(from, to);
      if (!rows.length) { toast('No appointments in this period.', 'error'); return; }
      const cols = Object.keys(rows[0]);
      const csv = '﻿' + [cols.map(csvCell).join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url; a.download = `hospijunction-appointments_${from}_to_${to}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast(`Downloaded ${rows.length} appointment${rows.length === 1 ? '' : 's'}`);
    } catch (e) { toast((e as Error).message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="page page-narrow">
      <Link className="back-link" to="/settings"><Icon name="back" size={16} /> Settings</Link>
      <header className="page-head"><h1>Export appointments</h1></header>
      <section className="card form-card">
        <div className="form">
          <div className="row-gap">
            <button className="btn btn-ghost btn-sm" onClick={() => quick('week')}>Last 7 days</button>
            <button className="btn btn-ghost btn-sm" onClick={() => quick('month')}>This month</button>
            <button className="btn btn-ghost btn-sm" onClick={() => quick('last')}>Last month</button>
            <button className="btn btn-ghost btn-sm" onClick={() => quick('all')}>All time</button>
          </div>
          <div className="grid-2">
            <label><span>From</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label><span>To</span><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
          <div className="banner banner-warn">
            This file contains patients' names, phone numbers and health details. Keep it on a secure computer and don't share it on WhatsApp or email.
          </div>
          <button className="btn btn-primary btn-lg" disabled={busy} onClick={download}><Icon name="download" size={18} /> {busy ? 'Preparing…' : 'Download spreadsheet'}</button>
          <p className="muted small">Opens in Excel or Google Sheets. Includes token, patient, doctor, status, fee and times.</p>
        </div>
      </section>
    </div>
  );
}
