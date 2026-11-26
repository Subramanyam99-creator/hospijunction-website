import { supabase } from './supabase';
import { todayISO } from './format';
import type { Api, Appointment, Status } from './types';

// Same columns and joins as the app's HospitalQueueScreen / HospitalAppointmentsScreen.
const APPT_SELECT = `
  id, slot_time, queue_number, status, consultation_fee, appointment_date,
  doctor_id, patient_id, for_member_id, checked_in_at, completed_at,
  cancelled_by, cancel_reason, updated_at,
  patient:patient_profiles(full_name, phone, gender, age),
  for_member:family_members(full_name, age, gender, phone),
  doctor:doctors(full_name, specialization)
`;

async function uid(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Not signed in');
  return id;
}

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export const realApi: Api = {
  async getHospital() {
    const id = await uid();
    const res = await supabase
      .from('hospital_profiles')
      .select('id, name, city, logo_url, is_verified, is_active')
      .eq('id', id)
      .maybeSingle();
    return check(res);
  },

  async getDoctors() {
    const id = await uid();
    const res = await supabase
      .from('doctors')
      .select('id, full_name, specialization, avatar_url')
      .eq('hospital_id', id)
      .eq('is_active', true)
      .order('full_name');
    return check(res) || [];
  },

  async getTodayQueue() {
    const id = await uid();
    const res = await supabase
      .from('appointments')
      .select(APPT_SELECT)
      .eq('hospital_id', id)
      .eq('appointment_date', todayISO())
      .in('status', ['pending', 'confirmed', 'checked_in', 'in_progress'])
      // Same order as the app: slot, then skipped patients last within the slot, then token.
      .order('slot_time', { ascending: true })
      .order('checked_in_at', { ascending: true, nullsFirst: true })
      .order('queue_number', { ascending: true, nullsFirst: false });
    return (check(res) || []) as unknown as Appointment[];
  },

  async getAppointments(fromDate, toDate) {
    const id = await uid();
    const res = await supabase
      .from('appointments')
      .select(APPT_SELECT)
      .eq('hospital_id', id)
      .gte('appointment_date', fromDate)
      .lte('appointment_date', toDate)
      .order('updated_at', { ascending: false })
      .limit(2000);
    return (check(res) || []) as unknown as Appointment[];
  },

  async getFlags(ids) {
    const list = ids.filter(Boolean);
    if (!list.length) return { vitals: new Set(), records: new Set() };
    const id = await uid();
    const [v, r] = await Promise.all([
      supabase.from('patient_vitals').select('appointment_id').eq('hospital_id', id).in('appointment_id', list),
      supabase.from('medical_records').select('appointment_id').eq('hospital_id', id).in('appointment_id', list),
    ]);
    return {
      vitals: new Set((v.data || []).map((x: { appointment_id: string }) => x.appointment_id)),
      records: new Set((r.data || []).map((x: { appointment_id: string }) => x.appointment_id)),
    };
  },

  async callIn(appointmentId) {
    // Same as the app's callInPatient(): finish whoever is in OPD with this doctor, then call this one.
    const apt = check(
      await supabase.from('appointments').select('doctor_id, appointment_date').eq('id', appointmentId).single(),
    ) as { doctor_id: string; appointment_date: string };
    const done = await supabase
      .from('appointments')
      .update({ status: 'completed' })
      .eq('doctor_id', apt.doctor_id)
      .eq('appointment_date', apt.appointment_date)
      .eq('status', 'in_progress')
      .neq('id', appointmentId);
    if (done.error) throw new Error(done.error.message);
    const res = await supabase.from('appointments').update({ status: 'in_progress' }).eq('id', appointmentId);
    if (res.error) throw new Error(res.error.message);
  },

  async skip(appointmentId) {
    // Token stays the same; only the sort position moves (same as the app).
    const res = await supabase
      .from('appointments')
      .update({ checked_in_at: new Date().toISOString() })
      .eq('id', appointmentId);
    if (res.error) throw new Error(res.error.message);
  },

  async setStatus(appointmentId, status: Status) {
    const res = await supabase.from('appointments').update({ status }).eq('id', appointmentId);
    if (res.error) throw new Error(res.error.message);
  },

  subscribe(onChange) {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let stopped = false;
    uid()
      .then((id) => {
        if (stopped) return;
        channel = supabase
          .channel(`web-hospital-${id}-${Date.now()}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments', filter: `hospital_id=eq.${id}` }, onChange)
          .subscribe();
      })
      .catch(() => {});
    return () => {
      stopped = true;
      if (channel) supabase.removeChannel(channel);
    };
  },
};
