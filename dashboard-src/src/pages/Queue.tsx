import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib';
import {
  doctorInitials, formatDate, formatTime, matchesSearch, patientAge, patientGender, patientName, patientPhone,
  STATUS, todayISO,
} from '../lib/format';
import type { Appointment, Doctor, Flags } from '../lib/types';
import { Avatar, Icon, SearchBar, useLive, useUi } from '../components/ui';

interface QueueData { doctors: Doctor[]; appts: Appointment[]; flags: Flags }

export default function Queue() {
  const [params, setParams] = useSearchParams();
  const [doctorQuery, setDoctorQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const { confirm, toast } = useUi();

  const load = useCallback(async (): Promise<QueueData> => {
    const [doctors, appts] = await Promise.all([api.getDoctors(), api.getTodayQueue()]);
    const flags = await api.getFlags(appts.map((a) => a.id)).catch(() => ({ vitals: new Set<string>(), records: new Set<string>() }));
    return { doctors, appts, flags };
  }, []);
  const subscribe = useCallback((cb: () => void) => api.subscribe(cb), []);
  const { data, error, reload } = useLive(load, subscribe, 10000);

  const doctors = data?.doctors ?? [];
  const appts = data?.appts ?? [];
  const selectedId = params.get('doctor');

  const visibleDoctors = useMemo(
    () => doctors.filter((d) => matchesSearch(doctorQuery, [d.full_name, d.specialization])),
    [doctors, doctorQuery],
  );

  // Auto-select: first doctor on first load, or first search match (same as the app).
  useEffect(() => {
    if (!data) return;
    const pool = doctorQuery ? visibleDoctors : doctors;
    if (pool.length && !pool.some((d) => d.id === selectedId)) {
      setParams((p) => { p.set('doctor', pool[0].id); return p; }, { replace: true });
    }
  }, [data, doctors, visibleDoctors, doctorQuery, selectedId, setParams]);

  const doctor = doctors.find((d) => d.id === selectedId) || null;
  const mine = appts.filter((a) => a.doctor_id === selectedId);
  const inProgress = mine.find((a) => a.status === 'in_progress') || null;
  const waiting = mine.filter((a) => a.status !== 'in_progress');
  const prefix = doctorInitials(doctor?.full_name);

  const run = async (id: string, fn: () => Promise<void>, okMsg: string) => {
    setBusyId(id);
    try {
      await fn();
      toast(okMsg);
      await reload();
    } catch (e) {
      toast(`Failed: ${(e as Error).message}`, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const callIn = async (a: Appointment) => {
    const ok = await confirm(inProgress
      ? { title: 'Switch patient?', body: `${patientName(inProgress)} is currently being consulted. Calling in ${patientName(a)} will mark them as completed.`, confirm: 'Switch' }
      : { title: 'Call in patient?', body: `Call ${patientName(a)} (${prefix}-${a.queue_number}) for consultation.`, confirm: 'Call In' });
    if (ok) run(a.id, () => api.callIn(a.id), `${patientName(a)} called in`);
  };
  const skip = async (a: Appointment) => {
    if (await confirm({ title: 'Skip patient?', body: `${patientName(a)} will be moved to the bottom of the queue. Their token stays ${prefix}-${a.queue_number}.`, confirm: 'Skip' })) {
      run(a.id, () => api.skip(a.id), `${patientName(a)} moved to the end`);
    }
  };
  const noShow = async (a: Appointment) => {
    if (await confirm({ title: 'Mark as No-Show?', body: `${patientName(a)} will be marked as not attended and removed from the queue.`, confirm: 'No-Show', danger: true })) {
      run(a.id, () => api.setStatus(a.id, 'no_show'), `${patientName(a)} marked no-show`);
    }
  };
  const complete = async (a: Appointment) => {
    if (await confirm({ title: 'Complete consultation?', body: `Mark ${patientName(a)}'s OPD as completed.`, confirm: 'Complete' })) {
      run(a.id, () => api.setStatus(a.id, 'completed'), 'Consultation completed');
    }
  };

  if (!data && !error) return <div className="page"><div className="spinner" aria-label="Loading" /></div>;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>OPD Queue</h1>
          <div className="live-row">
            <span className="live-dot" /> <b>Live</b>
            <span className="muted">· {formatDate(todayISO())}, {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })} · {appts.length} patients today</span>
          </div>
        </div>
        <button className="btn btn-ghost" onClick={() => reload()} title="Refresh now">
          <Icon name="refresh" size={16} /> Refresh
        </button>
      </header>

      {error && <div className="banner banner-error">Couldn't load the queue: {error}. Retrying automatically…</div>}

      {doctors.length === 0 ? (
        <Empty icon="doctor" title="No doctors added" sub="Add doctors in the app first to manage their OPD queue." />
      ) : (
        <>
          <section className="doctor-bar">
            {doctors.length > 3 && (
              <SearchBar value={doctorQuery} onChange={setDoctorQuery} placeholder="Search doctor or specialty" />
            )}
            <div className="chips" role="tablist" aria-label="Doctors">
              {visibleDoctors.map((d) => {
                const count = appts.filter((a) => a.doctor_id === d.id).length;
                const active = d.id === selectedId;
                return (
                  <button key={d.id} role="tab" aria-selected={active} className={`chip${active ? ' active' : ''}`}
                    onClick={() => setParams((p) => { p.set('doctor', d.id); return p; })}>
                    <Avatar name={d.full_name} url={d.avatar_url} size={38} />
                    <span className="chip-text">
                      <span className="chip-name">{d.full_name}</span>
                      <span className="chip-spec">{d.specialization}</span>
                    </span>
                    <span className="chip-count">{count}</span>
                  </button>
                );
              })}
              {visibleDoctors.length === 0 && (
                <div className="muted pad">No doctor matches "{doctorQuery}". <button className="link" onClick={() => setDoctorQuery('')}>Clear search</button></div>
              )}
            </div>
          </section>

          {mine.length === 0 ? (
            <Empty icon="check" title="Queue is clear" sub="No patients waiting for this doctor today." />
          ) : (
            <div className="queue-grid">
              <section>
                <div className="section-label"><span className="live-badge"><span className="live-dot" />NOW CONSULTING</span></div>
                {inProgress ? (
                  <article className="pcard pcard-active">
                    <div className="pcard-top">
                      <Token prefix={prefix} n={inProgress.queue_number} active />
                      <PatientInfo a={inProgress} />
                      <div className="slot slot-active"><Icon name="clock" size={14} />{formatTime(inProgress.slot_time)}</div>
                    </div>
                    <button className="btn btn-primary btn-block btn-lg" disabled={busyId === inProgress.id} onClick={() => complete(inProgress)}>
                      <Icon name="check" size={18} /> Mark Complete
                    </button>
                    <div className="clin-row">
                      <ClinFlag label="Vitals" icon="pulse" done={data!.flags.vitals.has(inProgress.id)} />
                      <ClinFlag label="Records" icon="file" done={data!.flags.records.has(inProgress.id)} />
                    </div>
                    <p className="hint">Adding vitals and records on the website is coming soon. Use the app for now.</p>
                  </article>
                ) : (
                  <div className="pcard pcard-idle">
                    <p><b>No one is in consultation.</b></p>
                    <p className="muted">Press <b>Call In</b> on the next patient to start.</p>
                  </div>
                )}
              </section>

              <section>
                <div className="section-label">
                  <span className="section-title">WAITING</span>
                  <span className="count-bubble">{waiting.length}</span>
                </div>
                {waiting.length === 0 && <div className="pcard pcard-idle muted">Nobody else is waiting.</div>}
                <ol className="wait-list">
                  {waiting.map((a, i) => (
                    <li key={a.id} className={`pcard wait-row${i === 0 ? ' next' : ''}`}>
                      <Token prefix={prefix} n={a.queue_number} />
                      <PatientInfo a={a} />
                      <div className="wait-side">
                        <div className="slot"><Icon name="clock" size={14} />{formatTime(a.slot_time)}</div>
                        <span className={`pill pill-${STATUS[a.status].tone}`}>{STATUS[a.status].label}</span>
                      </div>
                      <div className="actions">
                        <button className="btn btn-primary" disabled={busyId === a.id} onClick={() => callIn(a)}>
                          <Icon name="play" size={14} /> Call In
                        </button>
                        <button className="btn btn-ghost" disabled={busyId === a.id} onClick={() => skip(a)}>
                          <Icon name="skip" size={15} /> Skip
                        </button>
                        <button className="btn btn-warn" disabled={busyId === a.id} onClick={() => noShow(a)}>
                          <Icon name="noshow" size={15} /> No-Show
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Token({ prefix, n, active }: { prefix: string; n: number | null; active?: boolean }) {
  return (
    <div className={`token${active ? ' token-active' : ''}`} aria-label={`Token ${prefix}-${n ?? ''}`}>
      <span className="token-prefix">{prefix}</span>
      <span className="token-num">{n ?? '—'}</span>
    </div>
  );
}

function PatientInfo({ a }: { a: Appointment }) {
  const age = patientAge(a);
  const gender = patientGender(a);
  const phone = patientPhone(a);
  return (
    <div className="pinfo">
      <div className="pname">{patientName(a)}</div>
      <div className="pmeta">
        {age ? `${age} yrs` : ''}{age && gender ? ' · ' : ''}{gender}
        {a.for_member_id && <span className="tag">Family member</span>}
      </div>
      {phone && <a className="pphone" href={`tel:${phone}`}><Icon name="phone" size={12} />{phone}</a>}
    </div>
  );
}

function ClinFlag({ label, icon, done }: { label: string; icon: 'pulse' | 'file'; done: boolean }) {
  return (
    <div className={`clin${done ? ' done' : ''}`}>
      <Icon name={icon} size={15} /> {label}
      {done ? <Icon name="check" size={14} /> : <span className="muted small">not added</span>}
    </div>
  );
}

export function Empty({ icon, title, sub, children }: { icon: 'doctor' | 'check' | 'calendar' | 'search'; title: string; sub: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={icon} size={36} /></div>
      <h3>{title}</h3>
      <p>{sub}</p>
      {children}
    </div>
  );
}
