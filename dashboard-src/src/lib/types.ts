export type Status =
  | 'awaiting_payment'
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface Hospital {
  id: string;
  name: string | null;
  city: string | null;
  logo_url: string | null;
  is_verified: boolean;
  is_active: boolean;
}

export interface Doctor {
  id: string;
  full_name: string;
  specialization: string | null;
  avatar_url: string | null;
}

interface Person {
  full_name: string | null;
  phone: string | null;
  gender: string | null;
  age: number | null;
}

export interface Appointment {
  id: string;
  slot_time: string | null;
  queue_number: number | null;
  status: Status;
  consultation_fee: number | null;
  appointment_date: string;
  doctor_id: string;
  patient_id: string | null;
  for_member_id: string | null;
  checked_in_at: string | null;
  completed_at?: string | null;
  cancelled_by?: string | null;
  cancel_reason?: string | null;
  updated_at?: string | null;
  patient: Person | null;
  for_member: Person | null;
  doctor: { full_name: string; specialization: string | null } | null;
}

export interface Flags {
  vitals: Set<string>;
  records: Set<string>;
}

/** Everything a page needs from the backend. Real = Supabase, demo = sample data. */
export interface Api {
  getHospital(): Promise<Hospital | null>;
  getDoctors(): Promise<Doctor[]>;
  getTodayQueue(): Promise<Appointment[]>;
  getAppointments(fromDate: string, toDate: string): Promise<Appointment[]>;
  getFlags(ids: string[]): Promise<Flags>;
  callIn(id: string): Promise<void>;
  skip(id: string): Promise<void>;
  setStatus(id: string, status: Status): Promise<void>;
  /** Calls onChange whenever an appointment of this hospital changes. Returns unsubscribe. */
  subscribe(onChange: () => void): () => void;
}
