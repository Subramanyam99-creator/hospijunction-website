// Sample data for previews only (demo build). Never used by the real dashboard.
import { addDays, todayISO, toLocalDateKey } from './format';
import type { Break, DayKey, DoctorFull, HospitalProfile, ManageApi, Schedule } from './manageTypes';

const wait = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 100));
let n = 100;
const nid = () => `x${++n}`;

const base = (o: Partial<DoctorFull>): DoctorFull => ({
  id: nid(), hospital_id: 'h1', full_name: '', specialization: null, specializations: null, qualification: null,
  experience_years: 0, consultation_fee: 0, bio: null, avatar_url: null, is_active: true,
  leave_from: null, leave_to: null, leave_reason: null, ...o,
});

let doctors: DoctorFull[] = [
  base({ id: 'd1', full_name: 'Dr. Anjali Sharma', specialization: 'General Medicine', specializations: ['General Medicine', 'Diabetology'], qualification: 'MBBS, MD (General Medicine)', experience_years: 12, consultation_fee: 300, bio: 'Treats fever, diabetes, BP and general health problems.' }),
  base({ id: 'd2', full_name: 'Dr. Kiran Rao', specialization: 'Paediatrics', specializations: ['Paediatrics'], qualification: 'MBBS, DCH', experience_years: 8, consultation_fee: 400,
    leave_from: toLocalDateKey(addDays(new Date(), 3)), leave_to: toLocalDateKey(addDays(new Date(), 5)), leave_reason: 'Conference' }),
  base({ id: 'd3', full_name: 'Dr. Mohammed Irfan', specialization: 'Orthopaedics', specializations: ['Orthopaedics'], qualification: 'MBBS, MS (Ortho)', experience_years: 15, consultation_fee: 500 }),
  base({ id: 'd4', full_name: 'Dr. Swathi Reddy', specialization: 'Gynaecology', specializations: ['Gynaecology'], qualification: 'MBBS, DGO', experience_years: 6, consultation_fee: 400, is_active: false }),
];

const days: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
let schedules: Schedule[] = days.map((d) => ({
  id: `s-${d}`, doctor_id: 'd1', day_of_week: d, start_time: '09:00:00', end_time: d === 'sat' ? '13:00:00' : '17:00:00',
  slot_duration_minutes: 15, max_patients_per_slot: 2, is_active: true,
}));
let breaks: Break[] = days.filter((d) => d !== 'sat').map((d) => ({
  id: `b-${d}`, doctor_id: 'd1', day_of_week: d, break_date: null, start_time: '13:00:00', end_time: '14:00:00', reason: 'Lunch',
}));

let profile: HospitalProfile = {
  id: 'h1', name: 'Sri Sai Multispeciality Hospital', hospital_type: 'Private Hospital', registration_number: 'AP/HYD/2019/0412',
  beds: 40, consultation_fee: 300, about: 'A 40-bed multispeciality hospital serving Kukatpally since 2019.',
  address: 'Plot 12, KPHB Phase 3', city: 'Hyderabad', pincode: '500072', map_link: null, phone: '9848012345',
  email: 'care@example.com', admin_name: null, admin_role: null,
  specialties: ['General Medicine', 'Paediatrics', 'Orthopaedics', 'Gynaecology', 'Diabetology'],
  logo_url: null, is_verified: true, is_active: true,
};

export const demoManage: ManageApi = {
  listDoctors: () => wait({
    doctors: [...doctors].sort((a, b) => a.full_name.localeCompare(b.full_name)),
    hospitalSpecialties: profile.specialties || [],
    stats: { d1: { total: 12, completed: 5, pending: 6, cancelled: 1 }, d2: { total: 4, completed: 2, pending: 2, cancelled: 0 }, d3: { total: 3, completed: 0, pending: 2, cancelled: 1 } },
  }),
  getDoctor: (id) => wait(doctors.find((d) => d.id === id) || null),
  async addDoctor(v) {
    const d = base({ full_name: v.full_name, specialization: v.specializations[0], specializations: v.specializations, qualification: v.qualification || null, experience_years: v.experience_years, consultation_fee: v.consultation_fee, bio: v.bio || null });
    doctors.push(d); return wait(d);
  },
  async updateDoctor(id, v) {
    doctors = doctors.map((d) => (d.id === id ? { ...d, full_name: v.full_name, specialization: v.specializations[0], specializations: v.specializations, qualification: v.qualification || null, experience_years: v.experience_years, consultation_fee: v.consultation_fee, bio: v.bio || null } : d));
  },
  async deleteDoctor(id) { doctors = doctors.filter((d) => d.id !== id); },
  async uploadDoctorPhoto(id, file) { const url = URL.createObjectURL(file); doctors = doctors.map((d) => (d.id === id ? { ...d, avatar_url: url } : d)); return url; },
  async deleteDoctorPhoto(id) { doctors = doctors.map((d) => (d.id === id ? { ...d, avatar_url: null } : d)); },
  async deactivateDoctor(id) { doctors = doctors.map((d) => (d.id === id ? { ...d, is_active: false } : d)); return 2; },
  async activateDoctor(id) { doctors = doctors.map((d) => (d.id === id ? { ...d, is_active: true } : d)); },

  countAffected: (_d, from) => wait(from === todayISO() ? 6 : 1),
  async setLeave(id, from, to, reason) { doctors = doctors.map((d) => (d.id === id ? { ...d, leave_from: from, leave_to: to, leave_reason: reason } : d)); return 1; },
  async setUnavailableHours(id, date, start, end, reason) { breaks.push({ id: nid(), doctor_id: id, break_date: date, day_of_week: null, start_time: `${start}:00`, end_time: `${end}:00`, reason }); return 0; },
  async clearLeave(id) { doctors = doctors.map((d) => (d.id === id ? { ...d, leave_from: null, leave_to: null, leave_reason: null } : d)); },
  listHourBlocks: (id) => wait(breaks.filter((b) => b.doctor_id === id && b.break_date)),
  async removeHourBlock(id) { breaks = breaks.filter((b) => b.id !== id); },

  getSchedule: (id) => wait({ schedules: schedules.filter((s) => s.doctor_id === id), breaks: breaks.filter((b) => b.doctor_id === id && !b.break_date) }),
  async saveDay(id, day, existingId, v) {
    const row = { start_time: `${v.start}:00`, end_time: `${v.end}:00`, slot_duration_minutes: v.slot, max_patients_per_slot: v.perSlot, is_active: true };
    if (existingId) schedules = schedules.map((s) => (s.id === existingId ? { ...s, ...row } : s));
    else schedules.push({ id: nid(), doctor_id: id, day_of_week: day, ...row });
    breaks = breaks.filter((b) => !(b.doctor_id === id && b.day_of_week === day && !b.break_date));
    v.breaks.forEach((b) => breaks.push({ ...b, id: nid(), doctor_id: id, day_of_week: day, break_date: null }));
  },
  async clearDay(id, day, existingId) {
    schedules = schedules.filter((s) => s.id !== existingId);
    breaks = breaks.filter((b) => !(b.doctor_id === id && b.day_of_week === day && !b.break_date));
  },
  async copyMondayToWeek(id) {
    const mon = schedules.find((s) => s.doctor_id === id && s.day_of_week === 'mon');
    if (!mon) throw new Error('Set Monday first, then copy it to the other days.');
    const t: DayKey[] = ['tue', 'wed', 'thu', 'fri', 'sat'];
    const mb = breaks.filter((b) => b.doctor_id === id && b.day_of_week === 'mon' && !b.break_date);
    schedules = schedules.filter((s) => !(s.doctor_id === id && t.includes(s.day_of_week)));
    breaks = breaks.filter((b) => !(b.doctor_id === id && b.day_of_week && t.includes(b.day_of_week) && !b.break_date));
    t.forEach((k) => { schedules.push({ ...mon, id: nid(), day_of_week: k }); mb.forEach((b) => breaks.push({ ...b, id: nid(), day_of_week: k })); });
  },

  getProfile: () => wait({ ...profile }),
  async updateProfile(u) { profile = { ...profile, ...u }; },
  async uploadLogo(file) { profile.logo_url = URL.createObjectURL(file); return profile.logo_url; },
  async deleteLogo() { profile.logo_url = null; },
  exportAppointments: () => wait([{ Date: todayISO(), Time: '09:30', Token: 'AS-3', Patient: 'Sample Patient', Phone: '9800000000', Doctor: 'Dr. Anjali Sharma', Status: 'completed', 'Fee (₹)': 300 }]),
  async deleteAccount() { throw new Error('Not available in the preview.'); },
};
