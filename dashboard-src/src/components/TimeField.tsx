import { useEffect, useRef, useState } from 'react';
import { Icon } from './ui';

/**
 * AM/PM time picker, same as the app's TimePickerField.
 * Stores time as 24-hour "HH:MM" for the parent; shows "9:00 AM".
 */
const HOURS_12 = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

const to12h = (hhmm: string) => {
  if (!hhmm || !/^\d{1,2}:\d{2}/.test(hhmm)) return { hour: 9, minute: 0, ampm: 'AM' as const };
  const [h, m] = hhmm.split(':').map(Number);
  return { hour: h % 12 || 12, minute: m, ampm: (h >= 12 ? 'PM' : 'AM') as 'AM' | 'PM' };
};
const to24h = (hour: number, minute: number, ampm: 'AM' | 'PM') => {
  let h = hour;
  if (ampm === 'AM' && h === 12) h = 0;
  if (ampm === 'PM' && h !== 12) h += 12;
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
};
export const displayTime12 = (hhmm: string) => {
  if (!hhmm) return '';
  const { hour, minute, ampm } = to12h(hhmm);
  return `${hour}:${String(minute).padStart(2, '0')} ${ampm}`;
};

export default function TimeField({ value, onChange, label, ariaLabel }: {
  value: string; onChange: (hhmm: string) => void; label?: string; ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);
  const [ampm, setAmpm] = useState<'AM' | 'PM'>('AM');
  const doneRef = useRef<HTMLButtonElement>(null);

  const openPicker = () => {
    const cur = to12h(value);
    setHour(cur.hour); setMinute(cur.minute); setAmpm(cur.ampm);
    setOpen(true);
  };
  const done = () => { onChange(to24h(hour, minute, ampm)); setOpen(false); };

  useEffect(() => {
    if (!open) return;
    doneRef.current?.focus();
    // Scroll the chosen hour/minute into view inside their columns.
    requestAnimationFrame(() => {
      document.querySelectorAll('.tp-col .tp-item.on').forEach((el) => (el as HTMLElement).scrollIntoView({ block: 'center' }));
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  // Keep an odd saved minute (e.g. 07) selectable.
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((a, b) => a - b);

  return (
    <div className="tf">
      {label && <span className="tf-label">{label}</span>}
      <button type="button" className={`tf-field${value ? '' : ' empty'}`} onClick={openPicker} aria-label={ariaLabel || label || 'Pick time'}>
        <Icon name="clock" size={16} />
        <span className="tf-text">{value ? displayTime12(value) : 'Pick time'}</span>
        <Icon name="chevron" size={14} className="tf-chev" />
      </button>

      {open && (
        <div className="tp-back" onMouseDown={() => setOpen(false)}>
          <div className="tp-sheet" role="dialog" aria-modal="true" aria-label={label || 'Select time'} onMouseDown={(e) => e.stopPropagation()}>
            <div className="tp-head">
              <button type="button" className="tp-cancel" onClick={() => setOpen(false)}>Cancel</button>
              <span className="tp-title">{label || 'Select time'}</span>
              <button type="button" ref={doneRef} className="tp-done" onClick={done}>Done</button>
            </div>
            <div className="tp-preview">{hour}:{String(minute).padStart(2, '0')} {ampm}</div>
            <div className="tp-wheels">
              <div className="tp-col">
                <span className="tp-col-label">Hour</span>
                <div className="tp-list" role="listbox" aria-label="Hour">
                  {HOURS_12.map((h) => (
                    <button type="button" key={h} role="option" aria-selected={hour === h}
                      className={`tp-item${hour === h ? ' on' : ''}`} onClick={() => setHour(h)}>{h}</button>
                  ))}
                </div>
              </div>
              <span className="tp-sep">:</span>
              <div className="tp-col">
                <span className="tp-col-label">Min</span>
                <div className="tp-list" role="listbox" aria-label="Minute">
                  {minutes.map((m) => (
                    <button type="button" key={m} role="option" aria-selected={minute === m}
                      className={`tp-item${minute === m ? ' on' : ''}`} onClick={() => setMinute(m)}>{String(m).padStart(2, '0')}</button>
                  ))}
                </div>
              </div>
              <div className="tp-ampm">
                <span className="tp-col-label">&nbsp;</span>
                {(['AM', 'PM'] as const).map((p) => (
                  <button type="button" key={p} aria-pressed={ampm === p}
                    className={`tp-ap${ampm === p ? ' on' : ''}`} onClick={() => setAmpm(p)}>{p}</button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
