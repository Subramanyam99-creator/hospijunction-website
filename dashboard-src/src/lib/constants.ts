// Same lists as the app (HospitalSettingsScreen / HospitalScheduleScreen).
import type { DayKey } from './manageTypes';

export const HOSPITAL_TYPES = [
  'Government Hospital', 'Private Hospital', 'Clinic',
  'Nursing Home', 'Diagnostic Centre', 'Speciality Hospital',
];

export const COMMON_SPECIALTIES = [
  'Cardiology', 'Neurology', 'Orthopaedics', 'Paediatrics',
  'Gynaecology', 'Dermatology', 'ENT', 'Oncology',
  'Nephrology', 'Gastroenterology', 'Ophthalmology', 'Psychiatry',
  'General Medicine', 'Dentistry', 'Pulmonology', 'Urology',
];

export const MAX_DOCTOR_SPECIALTIES = 3;

export const DAYS: { key: DayKey; label: string; full: string }[] = [
  { key: 'mon', label: 'Mon', full: 'Monday' },
  { key: 'tue', label: 'Tue', full: 'Tuesday' },
  { key: 'wed', label: 'Wed', full: 'Wednesday' },
  { key: 'thu', label: 'Thu', full: 'Thursday' },
  { key: 'fri', label: 'Fri', full: 'Friday' },
  { key: 'sat', label: 'Sat', full: 'Saturday' },
  { key: 'sun', label: 'Sun', full: 'Sunday' },
];

export const SLOT_DURATIONS = [10, 15, 20, 30, 45, 60];
export const PATIENTS_PER_SLOT = [1, 2, 3, 4, 5];

export const isHHMM = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

/** Leave range label, same as the app: "Nov 26" or "Nov 26 — Nov 30". */
export const formatLeaveRange = (from?: string | null, to?: string | null) => {
  if (!from || !to) return '';
  const f = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  return from === to ? f(from) : `${f(from)} — ${f(to)}`;
};
