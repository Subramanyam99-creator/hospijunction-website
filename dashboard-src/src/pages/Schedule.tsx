import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { manage } from '../lib';
import { formatTime } from '../lib/format';
import { DAYS, isHHMM, PATIENTS_PER_SLOT, SLOT_DURATIONS, toMin } from '../lib/constants';
import type { Break, DayKey, DoctorFull, Schedule as Sched } from '../lib/manageTypes';
import { Avatar, Dialog, Icon, useUi } from '../components/ui';

/** Bookable patients per day: same slot rule as the app's getAvailableSlots(). */
function dayCapacity(s: Sched | undefined, brks: Break[]) {
  if (!s) return { slots: 0, patients: 0 };
  const start = toMin(s.start_time), end = toMin(s.end_time), dur = s.slot_duration_minutes || 15;
  let slots = 0;
  for (let t = start; t + dur <= end; t += dur) {
    const clash = brks.some((b) => t < toMin(b.end_time) && t + dur > toMin(b.start_time));
    if (!clash) slots++;
  }
  return { slots, patients: slots * (s.max_patients_per_slot || 1) };
}

export default function Schedule() {
  const { id } = useParams();
  const { confirm, toast } = useUi();
  const [doc, setDoc] = useState<DoctorFull | null>(null);
  const [schedules, setSchedules] = useState<Sched[]>([]);
  const [breaks, setBreaks] = useState<Break[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<DayKey | null>(null);

  const load = useCallback(async () => {
    const [d, s] = await Promise.all([manage.getDoctor(id!), manage.getSchedule(id!)]);
    setDoc(d); setSchedules(s.schedules); setBreaks(s.breaks); setLoading(false);
  }, [id]);
  useEffect(() => { load().catch((e) => toast(e.message, 'error')); }, [load, toast]);

  const copyMonday = async () => {
    if (!schedules.find((s) => s.day_of_week === 'mon')) { toast('Set Monday first, then copy it to the other days.', 'error'); return; }
    if (!(await confirm({ title: 'Copy Monday to Tue–Sat?', body: 'Tuesday to Saturday get the same hours, breaks and capacity as Monday. Sunday is left unchanged. You can still edit any day afterwards.', confirm: 'Copy' }))) return;
    try { await manage.copyMondayToWeek(id!); await load(); toast('Monday copied to Tuesday–Saturday'); } catch (e) { toast((e as Error).message, 'error'); }
  };

  if (loading) return <div className="page"><div className="spinner" /></div>;
  const weekTotal = DAYS.reduce((n, d) => n + dayCapacity(schedules.find((s) => s.day_of_week === d.key), breaks.filter((b) => b.day_of_week === d.key)).patients, 0);

  return (
    <div className="page page-narrow">
      <Link className="back-link" to={`/doctors/${id}`}><Icon name="back" size={16} /> {doc?.full_name || 'Doctor'}</Link>
      <header className="page-head">
        <div className="head-with-avatar">
          <Avatar name={doc?.full_name} url={doc?.avatar_url} size={48} />
          <div><h1>Schedule</h1><div className="muted">{doc?.full_name} · up to {weekTotal} patients a week</div></div>
        </div>
        <button className="btn btn-ghost" onClick={copyMonday}><Icon name="copy" size={16} /> Copy Monday to Tue–Sat</button>
      </header>

      <div className="week">
        {DAYS.map((d) => {
          const s = schedules.find((x) => x.day_of_week === d.key);
          const b = breaks.filter((x) => x.day_of_week === d.key);
          const cap = dayCapacity(s, b);
          return (
            <button key={d.key} className={`day-row${s ? '' : ' closed'}`} onClick={() => setEditing(d.key)} aria-label={`Edit ${d.full}`}>
              <div className="day-name">{d.full}</div>
              {s ? (
                <div className="day-info">
                  <div className="day-hours">{formatTime(s.start_time)} – {formatTime(s.end_time)}</div>
                  <div className="pmeta">
                    {s.slot_duration_minutes} min slots · {s.max_patients_per_slot} per slot
                    {b.map((x) => <span key={x.id} className="tag">{x.reason || 'Break'} {formatTime(x.start_time)}–{formatTime(x.end_time)}</span>)}
                  </div>
                </div>
              ) : (
                <div className="day-info muted">Closed (no booking)</div>
              )}
              {s && <div className="day-cap"><b>{cap.patients}</b><span>patients</span></div>}
              <span className="day-edit"><Icon name="edit" size={15} /> {s ? 'Edit' : 'Set hours'}</span>
            </button>
          );
        })}
      </div>
      <p className="muted small" style={{ marginTop: 12 }}>
        Changes apply to new bookings straight away. Existing appointments are not moved. For a single day off, use <b>Set leave</b> on the doctor page.
      </p>

      {editing && (
        <DayDialog doctorId={id!} day={editing} existing={schedules.find((s) => s.day_of_week === editing)}
          existingBreaks={breaks.filter((b) => b.day_of_week === editing)}
          onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); await load(); }} />
      )}
    </div>
  );
}

function DayDialog({ doctorId, day, existing, existingBreaks, onClose, onSaved }: {
  doctorId: string; day: DayKey; existing?: Sched; existingBreaks: Break[]; onClose: () => void; onSaved: () => void;
}) {
  const { confirm, toast } = useUi();
  const full = DAYS.find((d) => d.key === day)!.full;
  const [start, setStart] = useState(existing ? existing.start_time.slice(0, 5) : '09:00');
  const [end, setEnd] = useState(existing ? existing.end_time.slice(0, 5) : '17:00');
  const [slot, setSlot] = useState(existing?.slot_duration_minutes || 15);
  const [perSlot, setPerSlot] = useState(existing?.max_patients_per_slot || 1);
  const [brks, setBrks] = useState<Break[]>(existingBreaks.map((b) => ({ start_time: b.start_time.slice(0, 5), end_time: b.end_time.slice(0, 5), reason: b.reason || '' })));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const preview = dayCapacity({ start_time: start, end_time: end, slot_duration_minutes: slot, max_patients_per_slot: perSlot } as Sched,
    brks.filter((b) => isHHMM(b.start_time) && isHHMM(b.end_time)));

  const save = async () => {
    setErr(null);
    // Same checks as the app.
    if (!isHHMM(start) || !isHHMM(end)) return setErr('Please enter valid working hours.');
    if (start >= end) return setErr('End time must be after start time.');
    for (const b of brks) {
      if (!isHHMM(b.start_time) || !isHHMM(b.end_time)) return setErr('All break times must be filled in.');
      if (b.start_time >= b.end_time) return setErr(`Break ${formatTime(b.start_time)} → ${formatTime(b.end_time)} is invalid.`);
      if (b.start_time < start || b.end_time > end) return setErr('Breaks must fall within working hours.');
    }
    setBusy(true);
    try { await manage.saveDay(doctorId, day, existing?.id || null, { start, end, slot, perSlot, breaks: brks }); toast(`${full} saved`); onSaved(); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  const clear = async () => {
    if (!existing) { onClose(); return; }
    if (!(await confirm({ title: `Mark ${full} as closed?`, body: 'Patients will not be able to book this doctor on this weekday. Existing appointments are not cancelled.', confirm: 'Mark closed', danger: true }))) return;
    try { await manage.clearDay(doctorId, day, existing.id); toast(`${full} marked closed`); onSaved(); } catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <Dialog title={full} onClose={onClose} wide footer={<>
      {existing && <button className="btn btn-ghost danger-text" onClick={clear} style={{ marginRight: 'auto' }}>Mark closed</button>}
      <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
      <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
    </>}>
      {err && <div className="banner banner-error">{err}</div>}
      <div className="form">
        <div className="grid-2">
          <label><span>Starts</span><input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <label><span>Ends</span><input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        </div>
        <div>
          <div className="field-title">Slot length</div>
          <div className="row-gap">{SLOT_DURATIONS.map((m) => <button key={m} type="button" className={`opt${slot === m ? ' on' : ''}`} onClick={() => setSlot(m)}>{m} min</button>)}</div>
        </div>
        <div>
          <div className="field-title">Patients per slot</div>
          <div className="row-gap">{PATIENTS_PER_SLOT.map((m) => <button key={m} type="button" className={`opt${perSlot === m ? ' on' : ''}`} onClick={() => setPerSlot(m)}>{m}</button>)}</div>
        </div>
        <div>
          <div className="field-title">Breaks</div>
          {brks.length === 0 && <div className="muted small">No breaks.</div>}
          {brks.map((b, i) => (
            <div key={i} className="break-row">
              <input type="time" value={b.start_time} onChange={(e) => setBrks(brks.map((x, j) => (j === i ? { ...x, start_time: e.target.value } : x)))} aria-label="Break start" />
              <span>to</span>
              <input type="time" value={b.end_time} onChange={(e) => setBrks(brks.map((x, j) => (j === i ? { ...x, end_time: e.target.value } : x)))} aria-label="Break end" />
              <input value={b.reason || ''} placeholder="Reason (e.g. Lunch)" onChange={(e) => setBrks(brks.map((x, j) => (j === i ? { ...x, reason: e.target.value } : x)))} aria-label="Break reason" />
              <button type="button" className="icon-btn" onClick={() => setBrks(brks.filter((_, j) => j !== i))} aria-label="Remove break"><Icon name="trash" size={16} /></button>
            </div>
          ))}
          <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => setBrks([...brks, { start_time: '13:00', end_time: '14:00', reason: 'Lunch' }])}>
            <Icon name="plus" size={14} /> Add break
          </button>
        </div>
        <div className="cap-preview">
          <Icon name="users" size={18} /> {preview.slots} slots → up to <b>{preview.patients} patients</b> on {full}
        </div>
      </div>
    </Dialog>
  );
}
