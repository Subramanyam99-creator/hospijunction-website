// Sample data for previews only (`npm run dev:demo` / `build:demo`). Never shipped in the real build.
import { addDays, todayISO, toLocalDateKey } from './format';
import type { Api, Appointment, Doctor, Status } from './types';

const doctors: Doctor[] = [
  { id: 'd1', full_name: 'Dr. Anjali Sharma', specialization: 'General Physician', avatar_url: null },
  { id: 'd2', full_name: 'Dr. Kiran Rao', specialization: 'Paediatrics', avatar_url: null },
  { id: 'd3', full_name: 'Dr. Mohammed Irfan', specialization: 'Orthopaedics', avatar_url: null },
];

const names = [
  ['Ravi Kumar', 'Male', 42], ['Lakshmi Devi', 'Female', 35], ['Suresh Reddy', 'Male', 58],
  ['Priya Nair', 'Female', 29], ['Arjun Varma', 'Male', 8], ['Fatima Begum', 'Female', 64],
  ['Venkat Rao', 'Male', 47], ['Sneha Patil', 'Female', 31], ['Rahul Jain', 'Male', 23],
  ['Meena Iyer', 'Female', 52], ['Kavya Shetty', 'Female', 5], ['Imran Khan', 'Male', 39],
] as const;

let seq = 0;
const mk = (doctorIdx: number, nameIdx: number, date: string, slot: string, q: number, status: Status): Appointment => {
  const d = doctors[doctorIdx];
  const [full_name, gender, age] = names[nameIdx % names.length];
  seq += 1;
  return {
    id: `a${seq}`, slot_time: slot, queue_number: q, status, consultation_fee: 300 + doctorIdx * 100,
    appointment_date: date, doctor_id: d.id, patient_id: `p${nameIdx}`, for_member_id: null,
    checked_in_at: null, updated_at: new Date(Date.now() - seq * 60000).toISOString(),
    cancelled_by: status === 'cancelled' ? 'patient' : null,
    patient: { full_name, gender, age, phone: `98${String(48213000 + nameIdx * 7391).slice(0, 8)}` },
    for_member: null, doctor: { full_name: d.full_name, specialization: d.specialization },
  };
};

const t = todayISO();
const day = (n: number) => toLocalDateKey(addDays(new Date(), n));
let store: Appointment[] = [
  mk(0, 0, t, '09:00:00', 1, 'completed'), mk(0, 1, t, '09:00:00', 2, 'completed'),
  mk(0, 2, t, '09:30:00', 3, 'in_progress'), mk(0, 3, t, '09:30:00', 4, 'checked_in'),
  mk(0, 6, t, '10:00:00', 5, 'checked_in'), mk(0, 7, t, '10:00:00', 6, 'confirmed'),
  mk(0, 8, t, '10:30:00', 7, 'checked_in'), mk(0, 9, t, '11:00:00', 8, 'pending'),
  mk(1, 4, t, '10:00:00', 1, 'in_progress'), mk(1, 10, t, '10:15:00', 2, 'checked_in'),
  mk(2, 5, t, '11:00:00', 1, 'checked_in'), mk(2, 11, t, '11:30:00', 2, 'no_show'),
  mk(0, 5, day(1), '09:00:00', 1, 'confirmed'), mk(1, 3, day(1), '10:00:00', 1, 'confirmed'),
  mk(0, 11, day(-1), '09:00:00', 1, 'completed'), mk(2, 1, day(-1), '12:00:00', 1, 'cancelled'),
  mk(1, 9, day(-2), '10:30:00', 3, 'completed'),
];

const listeners = new Set<() => void>();
const emit = () => setTimeout(() => listeners.forEach((l) => l()), 50);
const update = (id: string, patch: Partial<Appointment>) => {
  store = store.map((a) => (a.id === id ? { ...a, ...patch, updated_at: new Date().toISOString() } : a));
  emit();
};
const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 120));

export const demoApi: Api = {
  getHospital: () => delay({ id: 'h1', name: 'Sri Sai Multispeciality Hospital', city: 'Hyderabad', logo_url: null, is_verified: true, is_active: true }),
  getDoctors: () => delay(doctors),
  getTodayQueue: () =>
    delay(
      store
        .filter((a) => a.appointment_date === todayISO() && ['pending', 'confirmed', 'checked_in', 'in_progress'].includes(a.status))
        .sort((a, b) =>
          (a.slot_time || '').localeCompare(b.slot_time || '') ||
          (a.checked_in_at || '').localeCompare(b.checked_in_at || '') ||
          (a.queue_number || 0) - (b.queue_number || 0)),
    ),
  getAppointments: (from, to) => delay(store.filter((a) => a.appointment_date >= from && a.appointment_date <= to)),
  getFlags: () => delay({ vitals: new Set(['a3', 'a1']), records: new Set(['a1']) }),
  async callIn(id) {
    const apt = store.find((a) => a.id === id)!;
    store.filter((a) => a.doctor_id === apt.doctor_id && a.status === 'in_progress' && a.id !== id)
      .forEach((a) => update(a.id, { status: 'completed' }));
    update(id, { status: 'in_progress' });
  },
  async skip(id) { update(id, { checked_in_at: new Date().toISOString() }); },
  async setStatus(id, status) { update(id, { status }); },
  subscribe(cb) { listeners.add(cb); return () => { listeners.delete(cb); }; },
};
