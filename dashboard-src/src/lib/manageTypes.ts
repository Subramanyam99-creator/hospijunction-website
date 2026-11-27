// Types + API contract for Doctors, Schedule, Leave and Settings (same tables/RPCs as the app).

export interface DoctorFull {
  id: string;
  hospital_id: string;
  full_name: string;
  specialization: string | null;
  specializations: string[] | null;
  qualification: string | null;
  experience_years: number | null;
  consultation_fee: number | null;
  bio: string | null;
  avatar_url: string | null;
  is_active: boolean;
  leave_from: string | null;
  leave_to: string | null;
  leave_reason: string | null;
}

export interface DoctorInput {
  full_name: string;
  specializations: string[];
  qualification: string;
  experience_years: number;
  consultation_fee: number;
  bio: string;
}

export interface Schedule {
  id: string;
  doctor_id: string;
  day_of_week: DayKey;
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
  max_patients_per_slot: number;
  is_active: boolean;
}

export interface Break {
  id?: string;
  doctor_id?: string;
  day_of_week?: DayKey | null;
  break_date?: string | null;
  start_time: string;
  end_time: string;
  reason: string | null;
}

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface DayStats { total: number; completed: number; pending: number; cancelled: number }

export interface HospitalProfile {
  id: string;
  name: string | null;
  hospital_type: string | null;
  registration_number: string | null;
  beds: number | null;
  consultation_fee: number | null;
  about: string | null;
  address: string | null;
  city: string | null;
  pincode: string | null;
  map_link: string | null;
  phone: string | null;
  email: string | null;
  admin_name: string | null;
  admin_role: string | null;
  specialties: string[] | null;
  logo_url: string | null;
  is_verified: boolean;
  is_active: boolean;
}

export interface ExportRow {
  [col: string]: string | number;
}

export interface ManageApi {
  listDoctors(): Promise<{ doctors: DoctorFull[]; hospitalSpecialties: string[]; stats: Record<string, DayStats> }>;
  getDoctor(id: string): Promise<DoctorFull | null>;
  addDoctor(input: DoctorInput): Promise<DoctorFull>;
  updateDoctor(id: string, input: DoctorInput): Promise<void>;
  deleteDoctor(id: string): Promise<void>;
  uploadDoctorPhoto(id: string, file: File): Promise<string>;
  deleteDoctorPhoto(id: string): Promise<void>;
  deactivateDoctor(id: string): Promise<number>;
  activateDoctor(id: string): Promise<void>;

  countAffected(doctorId: string, from: string, to: string, startTime?: string, endTime?: string): Promise<number>;
  setLeave(doctorId: string, from: string, to: string, reason: string, cancel: boolean): Promise<number>;
  setUnavailableHours(doctorId: string, date: string, start: string, end: string, reason: string, cancel: boolean): Promise<number>;
  clearLeave(doctorId: string): Promise<void>;
  listHourBlocks(doctorId: string): Promise<Break[]>;
  removeHourBlock(id: string): Promise<void>;

  getSchedule(doctorId: string): Promise<{ schedules: Schedule[]; breaks: Break[] }>;
  saveDay(doctorId: string, day: DayKey, existingId: string | null,
    v: { start: string; end: string; slot: number; perSlot: number; breaks: Break[] }): Promise<void>;
  clearDay(doctorId: string, day: DayKey, existingId: string): Promise<void>;
  copyMondayToWeek(doctorId: string): Promise<void>;

  getProfile(): Promise<HospitalProfile | null>;
  updateProfile(updates: Partial<HospitalProfile>): Promise<void>;
  uploadLogo(file: File): Promise<string>;
  deleteLogo(): Promise<void>;
  exportAppointments(from: string, to: string): Promise<ExportRow[]>;
  deleteAccount(): Promise<void>;
}
