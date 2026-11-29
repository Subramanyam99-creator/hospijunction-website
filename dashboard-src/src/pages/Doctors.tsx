import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { manage } from '../lib';
import { addDays, matchesSearch, todayISO, toLocalDateKey } from '../lib/format';
import { formatLeaveRange, isHHMM, MAX_DOCTOR_SPECIALTIES } from '../lib/constants';
import type { Break, DayStats, DoctorFull, DoctorInput } from '../lib/manageTypes';
import { Avatar, Dialog, Icon, SearchBar, useUi } from '../components/ui';
import TimeField, { displayTime12 } from '../components/TimeField';
import { Empty } from './Queue';

type Avail = 'inactive' | 'on_leave' | 'leave_scheduled' | 'active';

/** Same rules as the app's getAvailabilityState(). */
export const availability = (d?: DoctorFull | null): Avail => {
  if (!d) return 'active';
  if (!d.is_active) return 'inactive';
  if (d.leave_from && d.leave_to) {
    const t = todayISO();
    if (t >= d.leave_from && t <= d.leave_to) return 'on_leave';
    if (t < d.leave_from) return 'leave_scheduled';
  }
  return 'active';
};

const AVAIL_PILL: Record<Avail, { label: string; tone: string }> = {
  active: { label: 'Available', tone: 'green' },
  on_leave: { label: 'On leave', tone: 'amber' },
  leave_scheduled: { label: 'Leave scheduled', tone: 'blue' },
  inactive: { label: 'Inactive', tone: 'grey' },
};

const specsOf = (d: DoctorFull) => (d.specializations?.length ? d.specializations : d.specialization ? [d.specialization] : []);

/* ============================== LIST ============================== */
export function DoctorsList() {
  const [data, setData] = useState<{ doctors: DoctorFull[]; stats: Record<string, DayStats> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    manage.listDoctors().then(setData).catch((e) => setError(e.message));
  }, []);

  const list = useMemo(
    () => (data?.doctors || []).filter((d) => matchesSearch(q, [d.full_name, ...specsOf(d), d.qualification])),
    [data, q],
  );
  const active = list.filter((d) => d.is_active);
  const inactive = list.filter((d) => !d.is_active);

  if (!data && !error) return <div className="page"><div className="spinner" /></div>;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Doctors</h1>
          <div className="muted">{data?.doctors.filter((d) => d.is_active).length ?? 0} active · tap a doctor for schedule and leave</div>
        </div>
        <button className="btn btn-primary btn-lg" onClick={() => navigate('/doctors/new')}><Icon name="plus" size={18} /> Add doctor</button>
      </header>
      {error && <div className="banner banner-error">{error}</div>}
      {(data?.doctors.length || 0) > 0 && (
        <div className="toolbar"><SearchBar value={q} onChange={setQ} placeholder="Search name, specialty or qualification" /></div>
      )}

      {data && data.doctors.length === 0 ? (
        <Empty icon="doctor" title="No doctors yet" sub="Add your first doctor so patients can book.">
          <div className="empty-actions"><button className="btn btn-primary" onClick={() => navigate('/doctors/new')}><Icon name="plus" size={16} /> Add doctor</button></div>
        </Empty>
      ) : list.length === 0 ? (
        <Empty icon="search" title="No matches" sub={`No doctor matches "${q}".`}>
          <div className="empty-actions"><button className="btn btn-ghost" onClick={() => setQ('')}>Clear search</button></div>
        </Empty>
      ) : (
        <>
          <div className="doc-grid">{active.map((d) => <DoctorCard key={d.id} d={d} s={data!.stats[d.id]} />)}</div>
          {inactive.length > 0 && (
            <>
              <div className="section-label" style={{ marginTop: 26 }}><span className="section-title">INACTIVE</span><span className="count-bubble">{inactive.length}</span></div>
              <div className="doc-grid">{inactive.map((d) => <DoctorCard key={d.id} d={d} s={data!.stats[d.id]} />)}</div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function DoctorCard({ d, s }: { d: DoctorFull; s?: DayStats }) {
  const a = availability(d);
  return (
    <Link to={`/doctors/${d.id}`} className={`doc-card${a === 'inactive' ? ' dim' : ''}`}>
      <div className="doc-card-top">
        <Avatar name={d.full_name} url={d.avatar_url} size={54} />
        <div className="doc-card-text">
          <div className="pname">{d.full_name}</div>
          <div className="pmeta">{specsOf(d).join(' · ') || '—'}</div>
          <span className={`pill pill-${AVAIL_PILL[a].tone}`}>{AVAIL_PILL[a].label}</span>
        </div>
        <Icon name="chevron" size={18} className="muted" />
      </div>
      {(a === 'on_leave' || a === 'leave_scheduled') && (
        <div className="leave-mini"><Icon name="plane" size={14} /> {formatLeaveRange(d.leave_from, d.leave_to)}</div>
      )}
      <div className="doc-stats">
        <span><b>{s?.total || 0}</b> today</span>
        <span><b>{s?.pending || 0}</b> waiting</span>
        <span><b>{s?.completed || 0}</b> done</span>
        <span>₹{d.consultation_fee ?? 0}</span>
      </div>
    </Link>
  );
}

/* ============================== ADD / EDIT ============================== */
export function DoctorForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { toast } = useUi();
  const fileRef = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [hospitalSpecs, setHospitalSpecs] = useState<string[]>([]);
  const [f, setF] = useState({ name: '', qualification: '', experience: '', fee: '', bio: '' });
  const [specs, setSpecs] = useState<string[]>([]);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [{ hospitalSpecialties }, doc] = await Promise.all([manage.listDoctors(), id ? manage.getDoctor(id) : Promise.resolve(null)]);
      setHospitalSpecs(hospitalSpecialties);
      if (doc) {
        setF({ name: doc.full_name, qualification: doc.qualification || '', experience: doc.experience_years ? String(doc.experience_years) : '', fee: doc.consultation_fee ? String(doc.consultation_fee) : '', bio: doc.bio || '' });
        setSpecs(specsOf(doc));
        setPhotoUrl(doc.avatar_url);
      }
      setLoaded(true);
    })().catch((e) => { setErr(e.message); setLoaded(true); });
  }, [id]);

  const options = Array.from(new Set([...hospitalSpecs, ...specs]));
  const toggle = (s: string) => {
    setSpecs((p) => {
      if (p.includes(s)) return p.filter((x) => x !== s);
      if (p.length >= MAX_DOCTOR_SPECIALTIES) { toast(`A doctor can have up to ${MAX_DOCTOR_SPECIALTIES} specialties. Remove one first.`, 'error'); return p; }
      return [...p, s];
    });
  };

  const onPick = async (file?: File) => {
    if (!file) return;
    if (!isEdit) { setPendingFile(file); setPhotoUrl(URL.createObjectURL(file)); return; }
    setPhotoBusy(true);
    try { setPhotoUrl(await manage.uploadDoctorPhoto(id!, file)); toast('Photo updated'); }
    catch (e) { toast((e as Error).message, 'error'); }
    finally { setPhotoBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  const onRemovePhoto = async () => {
    if (!isEdit) { setPendingFile(null); setPhotoUrl(null); return; }
    setPhotoBusy(true);
    try { await manage.deleteDoctorPhoto(id!); setPhotoUrl(null); toast('Photo removed'); }
    catch (e) { toast((e as Error).message, 'error'); }
    finally { setPhotoBusy(false); }
  };

  const save = async () => {
    setErr(null);
    if (!f.name.trim() || specs.length === 0) { setErr('Please fill in the name and at least one specialty.'); return; }
    const input: DoctorInput = {
      full_name: f.name, specializations: specs, qualification: f.qualification,
      experience_years: parseInt(f.experience) || 0, consultation_fee: parseFloat(f.fee) || 0, bio: f.bio,
    };
    setBusy(true);
    try {
      if (isEdit) {
        await manage.updateDoctor(id!, input);
        toast('Doctor profile updated');
        navigate(`/doctors/${id}`);
      } else {
        const d = await manage.addDoctor(input);
        if (pendingFile) {
          try { await manage.uploadDoctorPhoto(d.id, pendingFile); } catch (e) { toast(`Doctor added, but photo failed: ${(e as Error).message}`, 'error'); }
        }
        toast(`${f.name.trim()} added. Now set their schedule.`);
        navigate(`/doctors/${d.id}/schedule`);
      }
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  if (!loaded) return <div className="page"><div className="spinner" /></div>;

  return (
    <div className="page page-narrow">
      <Link className="back-link" to={isEdit ? `/doctors/${id}` : '/doctors'}><Icon name="back" size={16} /> {isEdit ? 'Back to doctor' : 'Doctors'}</Link>
      <header className="page-head"><h1>{isEdit ? 'Edit doctor' : 'Add doctor'}</h1></header>
      {err && <div className="banner banner-error">{err}</div>}

      <section className="card form-card">
        <div className="photo-row">
          <Avatar name={f.name || 'Dr'} url={photoUrl} size={84} />
          <div>
            <div className="field-title">Doctor photo</div>
            <div className="muted small">JPG or PNG, up to 5 MB. Patients see this when booking.</div>
            <div className="row-gap">
              <button type="button" className="btn btn-ghost btn-sm" disabled={photoBusy} onClick={() => fileRef.current?.click()}>
                <Icon name="camera" size={15} /> {photoBusy ? 'Uploading…' : photoUrl ? 'Change photo' : 'Add photo'}
              </button>
              {photoUrl && <button type="button" className="btn btn-ghost btn-sm" disabled={photoBusy} onClick={onRemovePhoto}>Remove</button>}
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png" hidden onChange={(e) => onPick(e.target.files?.[0])} />
          </div>
        </div>

        <div className="form">
          <label><span>Full name *</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Dr. Full Name" /></label>

          <div>
            <div className="field-title">Specialties * <span className="muted small">(up to {MAX_DOCTOR_SPECIALTIES}; the first is shown on cards)</span></div>
            {options.length === 0 ? (
              <div className="banner banner-warn">Add your hospital's specialties in <Link to="/settings/specialties">Settings → Specialties</Link> first.</div>
            ) : (
              <div className="spec-grid">
                {options.map((s) => {
                  const i = specs.indexOf(s);
                  return (
                    <button type="button" key={s} className={`spec${i >= 0 ? ' on' : ''}`} onClick={() => toggle(s)} aria-pressed={i >= 0}>
                      {i >= 0 && <span className="spec-n">{i === 0 ? 'Primary' : i + 1}</span>}{s}
                    </button>
                  );
                })}
              </div>
            )}
            {hospitalSpecs.length > 0 && <div className="muted small" style={{ marginTop: 6 }}>Missing one? Add it in <Link to="/settings/specialties">Settings → Specialties</Link>.</div>}
          </div>

          <label><span>Qualification</span><input value={f.qualification} onChange={(e) => setF({ ...f, qualification: e.target.value })} placeholder="e.g. MBBS, MD" /></label>
          <div className="grid-2">
            <label><span>Experience (years)</span><input inputMode="numeric" value={f.experience} onChange={(e) => setF({ ...f, experience: e.target.value.replace(/\D/g, '').slice(0, 2) })} placeholder="e.g. 10" /></label>
            <label><span>Consultation fee (₹)</span><input inputMode="decimal" value={f.fee} onChange={(e) => setF({ ...f, fee: e.target.value.replace(/[^\d.]/g, '').slice(0, 7) })} placeholder="e.g. 300" /></label>
          </div>
          <label><span>About the doctor</span><textarea rows={3} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} placeholder="What they treat, languages spoken…" /></label>
        </div>
      </section>

      <div className="sticky-actions">
        <button className="btn btn-ghost btn-lg" onClick={() => navigate(isEdit ? `/doctors/${id}` : '/doctors')}>Cancel</button>
        <button className="btn btn-primary btn-lg" disabled={busy} onClick={save}>{busy ? 'Saving…' : isEdit ? 'Save changes' : 'Add doctor'}</button>
      </div>
    </div>
  );
}

/* ============================== DETAIL ============================== */
export function DoctorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { confirm, toast } = useUi();
  const [doc, setDoc] = useState<DoctorFull | null>(null);
  const [stats, setStats] = useState<DayStats | undefined>();
  const [missing, setMissing] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [hasSchedule, setHasSchedule] = useState(true);

  const reload = useCallback(async () => {
    const [{ doctors, stats: st }, sch] = await Promise.all([manage.listDoctors(), manage.getSchedule(id!)]);
    const d = doctors.find((x) => x.id === id) || null;
    setDoc(d); setMissing(!d); setStats(st[id!]); setHasSchedule(sch.schedules.length > 0);
  }, [id]);
  useEffect(() => { reload().catch((e) => toast(e.message, 'error')); }, [reload, toast]);

  if (missing) return <div className="page"><Empty icon="doctor" title="Doctor not found" sub="They may have been deleted."><div className="empty-actions"><Link className="btn btn-ghost" to="/doctors">Back to doctors</Link></div></Empty></div>;
  if (!doc) return <div className="page"><div className="spinner" /></div>;

  const a = availability(doc);
  const endLeave = async () => {
    if (!(await confirm({ title: 'End leave?', body: 'Patients will be able to book this doctor again immediately.', confirm: 'End leave' }))) return;
    try { await manage.clearLeave(doc.id); toast('Leave ended'); reload(); } catch (e) { toast((e as Error).message, 'error'); }
  };
  const deactivate = async () => {
    if (!(await confirm({ title: 'Deactivate doctor?', body: `${doc.full_name} will be hidden from patients. All upcoming appointments will be cancelled and patients notified.`, confirm: 'Deactivate', danger: true }))) return;
    try { const n = await manage.deactivateDoctor(doc.id); toast(n > 0 ? `${n} upcoming appointment${n === 1 ? '' : 's'} cancelled` : 'Doctor is now inactive'); reload(); }
    catch (e) { toast((e as Error).message, 'error'); }
  };
  const reactivate = async () => {
    try { await manage.activateDoctor(doc.id); toast('Doctor is active again'); reload(); } catch (e) { toast((e as Error).message, 'error'); }
  };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete doctor?', body: `Permanently delete ${doc.full_name}, their schedule and photo? This cannot be undone.`, confirm: 'Delete', danger: true }))) return;
    try { await manage.deleteDoctor(doc.id); toast(`${doc.full_name} removed`); navigate('/doctors'); } catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <div className="page page-narrow">
      <Link className="back-link" to="/doctors"><Icon name="back" size={16} /> Doctors</Link>

      <section className="card profile-card">
        <Avatar name={doc.full_name} url={doc.avatar_url} size={88} />
        <div className="profile-text">
          <h1>{doc.full_name}</h1>
          <div className="spec-chips">{specsOf(doc).map((s, i) => <span key={s} className={`tag ${i === 0 ? 'tag-green' : ''}`}>{s}</span>)}</div>
          <div className="pmeta">{[doc.qualification, doc.experience_years ? `${doc.experience_years} yrs exp` : null, `₹${doc.consultation_fee ?? 0} fee`].filter(Boolean).join(' · ')}</div>
        </div>
        <div className="profile-side">
          <span className={`pill pill-${AVAIL_PILL[a].tone}`}>{AVAIL_PILL[a].label}</span>
          <Link className="btn btn-ghost btn-sm" to={`/doctors/${doc.id}/edit`}><Icon name="edit" size={14} /> Edit</Link>
        </div>
      </section>

      {(a === 'on_leave' || a === 'leave_scheduled') && (
        <div className="leave-banner">
          <Icon name="plane" size={20} />
          <div className="grow">
            <b>{a === 'on_leave' ? 'On leave' : 'Leave scheduled'}: {formatLeaveRange(doc.leave_from, doc.leave_to)}</b>
            {doc.leave_reason && <div className="small">{doc.leave_reason}</div>}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={endLeave}>End leave</button>
        </div>
      )}
      {!hasSchedule && a !== 'inactive' && (
        <div className="banner banner-warn">No schedule yet, so patients can't book {doc.full_name}. <Link to={`/doctors/${doc.id}/schedule`}>Set days and timings</Link>.</div>
      )}

      <div className="quick-grid">
        <Link className="quick quick-green" to={`/doctors/${doc.id}/schedule`}>
          <Icon name="calendar" size={26} /><span><b>Schedule</b><small>Days and timings</small></span>
        </Link>
        {a === 'inactive' ? (
          <button className="quick quick-green" onClick={reactivate}><Icon name="power" size={26} /><span><b>Reactivate</b><small>Show to patients again</small></span></button>
        ) : (
          <button className="quick quick-leave" onClick={() => setLeaveOpen(true)}>
            <Icon name="plane" size={26} /><span><b>{doc.leave_from ? 'Change leave' : 'Set leave'}</b><small>Days off or blocked hours</small></span>
          </button>
        )}
      </div>

      <section className="card">
        <div className="card-title">Today</div>
        <div className="stat-row">
          <div><b>{stats?.total || 0}</b><span>Booked</span></div>
          <div><b>{stats?.pending || 0}</b><span>Waiting</span></div>
          <div><b>{stats?.completed || 0}</b><span>Completed</span></div>
          <div><b>{stats?.cancelled || 0}</b><span>Cancelled</span></div>
        </div>
        <div className="link-rows">
          <Link to={`/queue?doctor=${doc.id}`}><Icon name="queue" size={18} /> Live queue <Icon name="chevron" size={16} /></Link>
          <Link to={`/appointments?doctor=${doc.id}`}><Icon name="calendar" size={18} /> Appointments <Icon name="chevron" size={16} /></Link>
        </div>
      </section>

      {doc.bio && <section className="card"><div className="card-title">About</div><p className="bio">{doc.bio}</p></section>}

      <section className="danger-zone">
        {a !== 'inactive' && <button className="btn btn-warn" onClick={deactivate}><Icon name="power" size={15} /> Deactivate doctor</button>}
        <button className="btn btn-ghost danger-text" onClick={remove}><Icon name="trash" size={15} /> Delete doctor</button>
      </section>

      {leaveOpen && <LeaveDialog doc={doc} onClose={() => setLeaveOpen(false)} onSaved={() => { setLeaveOpen(false); reload(); }} />}
    </div>
  );
}

/* ============================== LEAVE DIALOG ============================== */
function LeaveDialog({ doc, onClose, onSaved }: { doc: DoctorFull; onClose: () => void; onSaved: () => void }) {
  const { confirm, toast } = useUi();
  const today = todayISO();
  const [mode, setMode] = useState<'full' | 'hours'>('full');
  const [from, setFrom] = useState(doc.leave_from && doc.leave_to && doc.leave_to >= today ? doc.leave_from : today);
  const [to, setTo] = useState(doc.leave_from && doc.leave_to && doc.leave_to >= today ? doc.leave_to : today);
  const [reason, setReason] = useState(doc.leave_reason || '');
  const [date, setDate] = useState(today);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('13:00');
  const [cancel, setCancel] = useState(false); // must be ticked to save
  const [affected, setAffected] = useState(0);
  const [blocks, setBlocks] = useState<Break[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const maxDate = toLocalDateKey(addDays(new Date(), 365));

  const loadBlocks = useCallback(() => { manage.listHourBlocks(doc.id).then(setBlocks).catch(() => {}); }, [doc.id]);
  useEffect(loadBlocks, [loadBlocks]);

  useEffect(() => {
    let off = false;
    const set = (n: number) => { if (!off) setAffected(n); };
    if (mode === 'full') {
      if (!from || !to || from > to) set(0);
      else manage.countAffected(doc.id, from, to).then(set).catch(() => {});
    } else if (!date || !isHHMM(start) || !isHHMM(end) || start >= end) {
      set(0);
    } else {
      manage.countAffected(doc.id, date, date, start, end).then(set).catch(() => {});
    }
    return () => { off = true; };
  }, [mode, from, to, date, start, end, doc.id]);

  const preset = (p: 'today' | 'tomorrow' | '3days' | 'week') => {
    const s = new Date(); const e = new Date();
    if (p === 'tomorrow') { s.setDate(s.getDate() + 1); e.setDate(e.getDate() + 1); }
    if (p === '3days') e.setDate(e.getDate() + 2);
    if (p === 'week') e.setDate(e.getDate() + 6);
    setFrom(toLocalDateKey(s)); setTo(toLocalDateKey(e));
  };

  const save = async () => {
    setErr(null);
    if (!cancel) { setErr('Please tick "Cancel booked appointments" to save.'); return; }
    setBusy(true);
    try {
      if (mode === 'full') {
        if (!from || !to || from > to) throw new Error('End date must be on or after the start date.');
        const n = await manage.setLeave(doc.id, from, to, reason, true);
        toast(cancel && n > 0 ? `Leave set. ${n} appointment${n === 1 ? '' : 's'} cancelled and patients notified.` : 'Leave saved. Patients cannot book during this period.');
      } else {
        if (!isHHMM(start) || !isHHMM(end)) throw new Error('Please enter valid times.');
        if (start >= end) throw new Error('End time must be after start time.');
        const n = await manage.setUnavailableHours(doc.id, date, start, end, reason, true);
        toast(cancel && n > 0 ? `Hours blocked. ${n} appointment${n === 1 ? '' : 's'} cancelled and patients notified.` : 'These hours are now blocked for booking.');
      }
      onSaved();
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  const removeBlock = async (b: Break) => {
    if (!(await confirm({ title: 'Remove blocked hours?', body: `This reopens ${displayTime12(b.start_time.slice(0, 5))}–${displayTime12(b.end_time.slice(0, 5))} on ${b.break_date} for booking. Already-cancelled appointments stay cancelled.`, confirm: 'Remove' }))) return;
    try { await manage.removeHourBlock(b.id!); loadBlocks(); toast('Hours reopened'); } catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <Dialog title={`Leave · ${doc.full_name}`} onClose={onClose} wide
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-leave" disabled={busy || !cancel} onClick={save}>{busy ? 'Saving…' : mode === 'full' ? 'Save leave' : 'Block these hours'}</button>
      </>}>
      {err && <div className="banner banner-error">{err}</div>}
      <div className="seg" role="tablist">
        <button role="tab" aria-selected={mode === 'full'} className={mode === 'full' ? 'on' : ''} onClick={() => setMode('full')}>Whole day(s)</button>
        <button role="tab" aria-selected={mode === 'hours'} className={mode === 'hours' ? 'on' : ''} onClick={() => setMode('hours')}>Specific hours</button>
      </div>

      {mode === 'full' ? (
        <div className="form">
          <div className="row-gap">
            {(['today', 'tomorrow', '3days', 'week'] as const).map((p) => (
              <button key={p} type="button" className="btn btn-ghost btn-sm" onClick={() => preset(p)}>
                {{ today: 'Today', tomorrow: 'Tomorrow', '3days': 'Next 3 days', week: '1 week' }[p]}
              </button>
            ))}
          </div>
          <div className="grid-2">
            <label><span>From</span><input type="date" min={today} max={maxDate} value={from} onChange={(e) => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }} /></label>
            <label><span>To</span><input type="date" min={from || today} max={maxDate} value={to} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
        </div>
      ) : (
        <div className="form">
          <div className="grid-3">
            <label><span>Date</span><input type="date" min={today} max={maxDate} value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <TimeField label="From" value={start} onChange={setStart} />
            <TimeField label="To" value={end} onChange={setEnd} />
          </div>
          {blocks.length > 0 && (
            <div>
              <div className="field-title">Already blocked</div>
              <ul className="block-list">
                {blocks.map((b) => (
                  <li key={b.id}><span>{b.break_date} · {displayTime12(b.start_time.slice(0, 5))}–{displayTime12(b.end_time.slice(0, 5))}{b.reason ? ` · ${b.reason}` : ''}</span>
                    <button className="link" onClick={() => removeBlock(b)}>Remove</button></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="form" style={{ marginTop: 14 }}>
        <label><span>Reason (shown to patients)</span><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={mode === 'full' ? 'e.g. Conference, personal leave' : 'e.g. Surgery, meeting'} /></label>
        <label className={`check check-required${cancel ? '' : ' unticked'}`}>
          <input type="checkbox" checked={cancel} onChange={(e) => setCancel(e.target.checked)} />
          <span>
            Cancel booked appointments in this period and notify patients <b className="req">(required)</b>
            {affected > 0 && <b> · {affected} appointment{affected === 1 ? '' : 's'} affected</b>}
          </span>
        </label>
        {!cancel && <div className="banner banner-warn">Tick this box to save. Patients must be told when their doctor is not available.</div>}
      </div>
    </Dialog>
  );
}
