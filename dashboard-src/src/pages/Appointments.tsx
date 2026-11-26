import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib';
import {
  ACTIVE_STATUSES, addDays, formatDate, formatTime, formatToken, matchesAppointment, patientAge, patientGender,
  patientName, patientPhone, STATUS, todayISO, toLocalDateKey,
} from '../lib/format';
import type { Appointment, Doctor, Flags, Status } from '../lib/types';
import { Avatar, Icon, SearchBar, useLive } from '../components/ui';
import { Empty } from './Queue';

// Same tabs as the app's HospitalAppointmentsScreen.
const TABS: { key: string; label: string; statuses: Status[] }[] = [
  { key: 'pending', label: 'Pending', statuses: ACTIVE_STATUSES },
  { key: 'completed', label: 'Completed', statuses: ['completed'] },
  { key: 'cancelled', label: 'Cancelled', statuses: ['cancelled', 'no_show'] },
];

interface Data { doctors: Doctor[]; appts: Appointment[]; flags: Flags }

export default function Appointments() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get('tab')) || TABS[0];
  const doctorId = params.get('doctor') || 'all';
  const [query, setQuery] = useState('');

  const set = (k: string, v: string | null) =>
    setParams((p) => { if (v) p.set(k, v); else p.delete(k); return p; }, { replace: true });

  // Same window as the app: 30 days back to 30 days ahead.
  const load = useCallback(async (): Promise<Data> => {
    const now = new Date();
    const [doctors, appts] = await Promise.all([
      api.getDoctors(),
      api.getAppointments(toLocalDateKey(addDays(now, -30)), toLocalDateKey(addDays(now, 30))),
    ]);
    const flags = await api.getFlags(appts.map((a) => a.id)).catch(() => ({ vitals: new Set<string>(), records: new Set<string>() }));
    return { doctors, appts: appts.filter((a) => a.status !== 'awaiting_payment'), flags };
  }, []);
  const subscribe = useCallback((cb: () => void) => api.subscribe(cb), []);
  const { data, error } = useLive(load, subscribe, 20000);

  const doctors = data?.doctors ?? [];
  const appts = data?.appts ?? [];

  const byDoctorAndSearch = useMemo(
    () => appts.filter((a) => (doctorId === 'all' || a.doctor_id === doctorId) && matchesAppointment(query, a)),
    [appts, doctorId, query],
  );
  const counts = Object.fromEntries(TABS.map((t) => [t.key, byDoctorAndSearch.filter((a) => t.statuses.includes(a.status)).length]));

  const rows = useMemo(() => {
    const list = byDoctorAndSearch.filter((a) => tab.statuses.includes(a.status));
    const asc = tab.key === 'pending';
    return list.sort((a, b) => {
      const k = (x: Appointment) => `${x.appointment_date} ${x.slot_time || ''} ${String(x.queue_number ?? 0).padStart(4, '0')}`;
      return asc ? k(a).localeCompare(k(b)) : k(b).localeCompare(k(a));
    });
  }, [byDoctorAndSearch, tab]);

  const groups = useMemo(() => {
    const m = new Map<string, Appointment[]>();
    rows.forEach((a) => { const g = m.get(a.appointment_date) || []; g.push(a); m.set(a.appointment_date, g); });
    return [...m.entries()];
  }, [rows]);

  // Helpful empty state (same idea as the app): results exist elsewhere?
  const allDoctorsHits = doctorId !== 'all' && query
    ? appts.filter((a) => tab.statuses.includes(a.status) && matchesAppointment(query, a)).length : 0;
  const otherTab = TABS.find((t) => t.key !== tab.key && counts[t.key] > 0);

  if (!data && !error) return <div className="page"><div className="spinner" aria-label="Loading" /></div>;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Appointments</h1>
          <div className="muted">Last 30 days and next 30 days · updates live</div>
        </div>
      </header>

      {error && <div className="banner banner-error">Couldn't load appointments: {error}. Retrying automatically…</div>}

      <div className="toolbar">
        <SearchBar value={query} onChange={setQuery} placeholder="Search patient, phone, doctor or token (e.g. AS-3)" />
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={t.key === tab.key} className={`tab${t.key === tab.key ? ' active' : ''}`}
            onClick={() => set('tab', t.key === 'pending' ? null : t.key)}>
            <span>{t.label}</span>
            <span className="tab-count">{counts[t.key]}</span>
          </button>
        ))}
      </div>

      <div className="chips chips-sm" aria-label="Filter by doctor">
        <button className={`chip chip-all${doctorId === 'all' ? ' active' : ''}`} onClick={() => set('doctor', null)}>
          <span className="chip-name">All doctors</span>
        </button>
        {doctors.map((d) => (
          <button key={d.id} className={`chip${doctorId === d.id ? ' active' : ''}`} onClick={() => set('doctor', d.id)}>
            <Avatar name={d.full_name} url={d.avatar_url} size={28} />
            <span className="chip-name">{d.full_name}</span>
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <Empty icon={query ? 'search' : 'calendar'}
          title={query ? 'No matches' : `No ${tab.label.toLowerCase()} appointments`}
          sub={query ? `Nothing in ${tab.label} matches "${query}".` : 'They will appear here as soon as patients book.'}>
          <div className="empty-actions">
            {allDoctorsHits > 0 && <button className="btn btn-ghost" onClick={() => set('doctor', null)}>Show {allDoctorsHits} results from all doctors</button>}
            {otherTab && <button className="btn btn-ghost" onClick={() => set('tab', otherTab.key === 'pending' ? null : otherTab.key)}>See {counts[otherTab.key]} in {otherTab.label}</button>}
            {query && <button className="btn btn-ghost" onClick={() => setQuery('')}>Clear search</button>}
          </div>
        </Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Token</th><th>Patient</th><th>Doctor</th><th>Time</th><th>Status</th><th>Fee</th><th>Clinical</th><th aria-label="Actions" />
              </tr>
            </thead>
            {groups.map(([date, list]) => (
              <tbody key={date}>
                <tr className="group-row"><td colSpan={8}>{formatDate(date)} <span className="muted">· {list.length}</span></td></tr>
                {list.map((a) => <Row key={a.id} a={a} flags={data!.flags} />)}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </div>
  );
}

function Row({ a, flags }: { a: Appointment; flags: Flags }) {
  const s = STATUS[a.status];
  const age = patientAge(a);
  const gender = patientGender(a);
  const inQueueToday = a.appointment_date === todayISO() && ACTIVE_STATUSES.includes(a.status);
  return (
    <tr>
      <td><span className={`tok tok-${s.tone}`}>{formatToken(a.queue_number, a.doctor?.full_name)}</span></td>
      <td>
        <div className="pname">{patientName(a)}</div>
        <div className="pmeta">
          {[age ? `${age} yrs` : '', gender, patientPhone(a)].filter(Boolean).join(' · ')}
        </div>
      </td>
      <td>
        <div>{a.doctor?.full_name}</div>
        <div className="pmeta">{a.doctor?.specialization}</div>
      </td>
      <td className="nowrap">{formatTime(a.slot_time)}</td>
      <td>
        <span className={`pill pill-${s.tone}`}>{s.label}</span>
        {a.status === 'cancelled' && a.cancelled_by && <div className="pmeta">by {a.cancelled_by}</div>}
      </td>
      <td className="nowrap">{a.consultation_fee != null ? `₹${a.consultation_fee}` : '—'}</td>
      <td className="nowrap">
        <span className={`mini${flags.vitals.has(a.id) ? ' on' : ''}`} title={flags.vitals.has(a.id) ? 'Vitals added' : 'No vitals'}><Icon name="pulse" size={14} /></span>
        <span className={`mini${flags.records.has(a.id) ? ' on' : ''}`} title={flags.records.has(a.id) ? 'Records added' : 'No records'}><Icon name="file" size={14} /></span>
      </td>
      <td className="nowrap">
        {inQueueToday && (
          <Link className="btn btn-ghost btn-sm" to={`/queue?doctor=${a.doctor_id}`}>
            Queue <Icon name="arrow" size={14} />
          </Link>
        )}
      </td>
    </tr>
  );
}
