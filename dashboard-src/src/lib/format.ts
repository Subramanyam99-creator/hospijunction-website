import type { Appointment, Status } from './types';

/** YYYY-MM-DD from LOCAL date parts (toISOString would shift IST dates before 5:30 AM). */
export const toLocalDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const todayISO = () => toLocalDateKey(new Date());

export const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export const formatTime = (t: string | null | undefined) => {
  if (!t) return '';
  const [h, m] = t.split(':');
  const hour = parseInt(h, 10);
  return `${hour % 12 || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
};

export const formatDate = (iso: string) => {
  const today = todayISO();
  if (iso === today) return 'Today';
  if (iso === toLocalDateKey(addDays(new Date(), 1))) return 'Tomorrow';
  if (iso === toLocalDateKey(addDays(new Date(), -1))) return 'Yesterday';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

/** Same as the app's doctorInitials(): "Dr. Anjali Sharma" → "AS". */
export const doctorInitials = (fullName?: string | null) => {
  if (!fullName) return 'DR';
  const parts = fullName.replace(/^Dr\.?\s*/i, '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

export const formatToken = (n: number | null | undefined, doctorName?: string | null) =>
  n == null ? '—' : `${doctorInitials(doctorName)}-${n}`;

export const patientName = (a: Appointment) => a.for_member?.full_name || a.patient?.full_name || 'Patient';
export const patientPhone = (a: Appointment) => a.for_member?.phone || a.patient?.phone || '';
export const patientGender = (a: Appointment) => a.for_member?.gender || a.patient?.gender || '';
export const patientAge = (a: Appointment) => a.for_member?.age || a.patient?.age || null;

export const STATUS: Record<Status, { label: string; tone: string }> = {
  awaiting_payment: { label: 'Awaiting payment', tone: 'grey' },
  pending: { label: 'Pending', tone: 'amber' },
  confirmed: { label: 'Confirmed', tone: 'green' },
  checked_in: { label: 'In Queue', tone: 'blue' },
  in_progress: { label: 'In OPD', tone: 'teal' },
  completed: { label: 'Completed', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'grey' },
  no_show: { label: 'No Show', tone: 'amber' },
};

export const ACTIVE_STATUSES: Status[] = ['pending', 'confirmed', 'checked_in', 'in_progress'];

/* ---------- search (same rules as the app's SearchBar.js) ---------- */
export const normalizeSearch = (s: unknown) =>
  String(s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** Every word in the query must appear in at least one field. */
export const matchesSearch = (query: string, fields: unknown[]) => {
  const q = normalizeSearch(query);
  if (!q) return true;
  const hay = fields.map(normalizeSearch).join(' ');
  return q.split(' ').every((w) => hay.includes(w));
};

/** Phone match needs at least 3 digits. */
export const matchesPhone = (query: string, phone: unknown) => {
  const d = String(query).replace(/\D/g, '');
  if (d.length < 3) return false;
  return String(phone ?? '').replace(/\D/g, '').includes(d);
};

export const matchesAppointment = (q: string, a: Appointment) => {
  if (!q.trim()) return true;
  const token = formatToken(a.queue_number, a.doctor?.full_name);
  if (normalizeSearch(q).replace(/\s/g, '') === token.toLowerCase()) return true;
  if (/^#?\d{1,3}$/.test(q.trim()) && String(a.queue_number) === q.trim().replace('#', '')) return true;
  return (
    matchesSearch(q, [patientName(a), a.doctor?.full_name, a.doctor?.specialization]) ||
    matchesPhone(q, patientPhone(a))
  );
};
