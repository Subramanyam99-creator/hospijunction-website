// Real Supabase implementation. Every query mirrors the app's HospitalDoctorsScreen,
// HospitalScheduleScreen, HospitalSettingsScreen and services/profilePhotos.ts.
import { supabase } from './supabase';
import { formatToken, todayISO } from './format';
import type { Break, DayKey, DayStats, DoctorFull, ExportRow, HospitalProfile, ManageApi } from './manageTypes';

const BUCKET = 'profile-photos';
const WEEK_TARGETS: DayKey[] = ['tue', 'wed', 'thu', 'fri', 'sat'];

async function uid(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Not signed in');
  return id;
}

function ok<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

const extOf = (f: File) => (f.type.includes('png') || f.name.toLowerCase().endsWith('.png') ? 'png' : 'jpg');

function checkImage(f: File) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error('Please choose a JPG or PNG image.');
  if (f.size > 5 * 1024 * 1024) throw new Error('Image is larger than 5 MB. Please choose a smaller one.');
}

async function removeOld(folder: string, prefix: string, keepPath: string) {
  const { data: files } = await supabase.storage.from(BUCKET).list(folder);
  const paths = (files || [])
    .filter((f) => f.name.startsWith(prefix))
    .map((f) => `${folder}/${f.name}`)
    .filter((p) => p !== keepPath);
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
}

const firstCount = (data: unknown) =>
  (Array.isArray(data) ? (data[0] as { cancelled_count?: number })?.cancelled_count : 0) || 0;

export const realManage: ManageApi = {
  /* ---------------- doctors ---------------- */
  async listDoctors() {
    const id = await uid();
    const [docs, hosp, appts] = await Promise.all([
      supabase.from('doctors').select('*').eq('hospital_id', id).order('full_name'),
      supabase.from('hospital_profiles').select('specialties').eq('id', id).maybeSingle(),
      supabase.from('appointments').select('doctor_id, status').eq('hospital_id', id).eq('appointment_date', todayISO()),
    ]);
    const stats: Record<string, DayStats> = {};
    (appts.data || []).forEach((a: { doctor_id: string; status: string }) => {
      const s = (stats[a.doctor_id] ||= { total: 0, completed: 0, pending: 0, cancelled: 0 });
      s.total++;
      if (a.status === 'completed') s.completed++;
      else if (['pending', 'confirmed', 'checked_in', 'in_progress'].includes(a.status)) s.pending++;
      else if (['cancelled', 'no_show'].includes(a.status)) s.cancelled++;
    });
    return {
      doctors: ok(docs) as DoctorFull[],
      hospitalSpecialties: (hosp.data?.specialties as string[]) || [],
      stats,
    };
  },

  async getDoctor(id) {
    return ok(await supabase.from('doctors').select('*').eq('id', id).maybeSingle()) as DoctorFull | null;
  },

  async addDoctor(v) {
    const hospital_id = await uid();
    return ok(
      await supabase.from('doctors').insert({
        hospital_id,
        full_name: v.full_name.trim(),
        specialization: v.specializations[0], // primary (back-compat)
        specializations: v.specializations, // full set, primary first
        qualification: v.qualification.trim() || null,
        experience_years: v.experience_years || 0,
        consultation_fee: v.consultation_fee || 0,
        bio: v.bio.trim() || null,
      }).select().single(),
    ) as DoctorFull;
  },

  async updateDoctor(id, v) {
    ok(await supabase.from('doctors').update({
      full_name: v.full_name.trim(),
      specialization: v.specializations[0],
      specializations: v.specializations,
      qualification: v.qualification.trim() || null,
      experience_years: v.experience_years || 0,
      consultation_fee: v.consultation_fee || 0,
      bio: v.bio.trim() || null,
    }).eq('id', id));
  },

  async deleteDoctor(id) {
    try { await realManage.deleteDoctorPhoto(id); } catch { /* ignore */ }
    await supabase.from('doctor_breaks').delete().eq('doctor_id', id);
    await supabase.from('doctor_schedules').delete().eq('doctor_id', id);
    const res = await supabase.from('doctors').delete().eq('id', id);
    if (res.error) {
      throw new Error(/foreign key|violates/i.test(res.error.message)
        ? 'This doctor has appointment history, so they cannot be deleted. Use Deactivate instead.'
        : res.error.message);
    }
  },

  async uploadDoctorPhoto(doctorId, file) {
    checkImage(file);
    const hid = await uid();
    const ext = extOf(file);
    const path = `doctors/${hid}/${doctorId}_${Date.now()}.${ext}`;
    const up = await supabase.storage.from(BUCKET).upload(path, file, {
      contentType: ext === 'png' ? 'image/png' : 'image/jpeg', upsert: true,
    });
    if (up.error) throw new Error(`Upload failed: ${up.error.message}`);
    const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(path);
    await removeOld(`doctors/${hid}`, `${doctorId}_`, path);
    ok(await supabase.from('doctors').update({ avatar_url: publicUrl }).eq('id', doctorId).eq('hospital_id', hid));
    return publicUrl;
  },

  async deleteDoctorPhoto(doctorId) {
    const hid = await uid();
    await removeOld(`doctors/${hid}`, `${doctorId}_`, '');
    ok(await supabase.from('doctors').update({ avatar_url: null }).eq('id', doctorId).eq('hospital_id', hid));
  },

  async deactivateDoctor(id) {
    const res = await supabase.rpc('deactivate_doctor', { p_doctor_id: id, p_cancel_appointments: true });
    return firstCount(ok(res));
  },

  async activateDoctor(id) {
    ok(await supabase.rpc('activate_doctor', { p_doctor_id: id }));
  },

  /* ---------------- leave ---------------- */
  async countAffected(doctorId, from, to, startTime, endTime) {
    let q = supabase.from('appointments').select('id', { count: 'exact', head: true })
      .eq('doctor_id', doctorId).in('status', ['pending', 'confirmed', 'checked_in']);
    if (startTime && endTime) {
      q = q.eq('appointment_date', from).gte('slot_time', `${startTime}:00`).lt('slot_time', `${endTime}:00`);
    } else {
      q = q.gte('appointment_date', from).lte('appointment_date', to);
    }
    const { count } = await q;
    return count || 0;
  },

  async setLeave(doctorId, from, to, reason, cancel) {
    const res = await supabase.rpc('set_doctor_leave', {
      p_doctor_id: doctorId, p_from_date: from, p_to_date: to,
      p_reason: reason || 'Doctor on leave', p_cancel_appointments: cancel,
    });
    return firstCount(ok(res));
  },

  async setUnavailableHours(doctorId, date, start, end, reason, cancel) {
    const res = await supabase.rpc('set_doctor_unavailable_hours', {
      p_doctor_id: doctorId, p_date: date, p_start_time: `${start}:00`, p_end_time: `${end}:00`,
      p_reason: reason || 'Doctor unavailable', p_cancel_appointments: cancel,
    });
    return firstCount(ok(res));
  },

  async clearLeave(doctorId) {
    ok(await supabase.rpc('clear_doctor_leave', { p_doctor_id: doctorId }));
  },

  async listHourBlocks(doctorId) {
    return (ok(await supabase.from('doctor_breaks')
      .select('id, break_date, start_time, end_time, reason')
      .eq('doctor_id', doctorId).not('break_date', 'is', null).gte('break_date', todayISO())
      .order('break_date').order('start_time')) || []) as Break[];
  },

  async removeHourBlock(id) {
    ok(await supabase.from('doctor_breaks').delete().eq('id', id));
  },

  /* ---------------- schedule ---------------- */
  async getSchedule(doctorId) {
    const [s, b] = await Promise.all([
      supabase.from('doctor_schedules').select('*').eq('doctor_id', doctorId).order('day_of_week'),
      supabase.from('doctor_breaks').select('*').eq('doctor_id', doctorId).is('break_date', null)
        .order('day_of_week').order('start_time'),
    ]);
    return { schedules: ok(s) || [], breaks: ok(b) || [] };
  },

  async saveDay(doctorId, day, existingId, v) {
    const row = {
      start_time: `${v.start}:00`, end_time: `${v.end}:00`,
      slot_duration_minutes: v.slot, max_patients_per_slot: v.perSlot, is_active: true,
    };
    if (existingId) ok(await supabase.from('doctor_schedules').update(row).eq('id', existingId));
    else ok(await supabase.from('doctor_schedules').insert({ doctor_id: doctorId, day_of_week: day, ...row }));
    // Replace this day's recurring breaks (same as the app).
    await supabase.from('doctor_breaks').delete().eq('doctor_id', doctorId).eq('day_of_week', day).is('break_date', null);
    if (v.breaks.length) {
      ok(await supabase.from('doctor_breaks').insert(v.breaks.map((b) => ({
        doctor_id: doctorId, day_of_week: day, break_date: null,
        start_time: `${b.start_time.slice(0, 5)}:00`, end_time: `${b.end_time.slice(0, 5)}:00`, reason: b.reason || null,
      }))));
    }
  },

  async clearDay(doctorId, day, existingId) {
    ok(await supabase.from('doctor_schedules').delete().eq('id', existingId));
    await supabase.from('doctor_breaks').delete().eq('doctor_id', doctorId).eq('day_of_week', day).is('break_date', null);
  },

  async copyMondayToWeek(doctorId) {
    const { schedules, breaks } = await realManage.getSchedule(doctorId);
    const mon = schedules.find((s) => s.day_of_week === 'mon');
    if (!mon) throw new Error('Set Monday first, then copy it to the other days.');
    const monBreaks = breaks.filter((b) => b.day_of_week === 'mon');
    await supabase.from('doctor_schedules').delete().eq('doctor_id', doctorId).in('day_of_week', WEEK_TARGETS);
    await supabase.from('doctor_breaks').delete().eq('doctor_id', doctorId).is('break_date', null).in('day_of_week', WEEK_TARGETS);
    ok(await supabase.from('doctor_schedules').insert(WEEK_TARGETS.map((k) => ({
      doctor_id: doctorId, day_of_week: k, start_time: mon.start_time, end_time: mon.end_time,
      slot_duration_minutes: mon.slot_duration_minutes, max_patients_per_slot: mon.max_patients_per_slot, is_active: true,
    }))));
    if (monBreaks.length) {
      ok(await supabase.from('doctor_breaks').insert(WEEK_TARGETS.flatMap((k) => monBreaks.map((b) => ({
        doctor_id: doctorId, day_of_week: k, break_date: null, start_time: b.start_time, end_time: b.end_time, reason: b.reason || null,
      })))));
    }
  },

  /* ---------------- settings ---------------- */
  async getProfile() {
    const id = await uid();
    return ok(await supabase.from('hospital_profiles').select('*').eq('id', id).maybeSingle()) as HospitalProfile | null;
  },

  async updateProfile(updates) {
    const id = await uid();
    // Approval flags are never sent from here (the database also blocks them).
    const { is_verified: _v, is_active: _a, id: _i, ...safe } = updates;
    void _v; void _a; void _i;
    ok(await supabase.from('hospital_profiles').update(safe).eq('id', id));
  },

  async uploadLogo(file) {
    checkImage(file);
    const id = await uid();
    const ext = extOf(file);
    const path = `hospitals/${id}/logo_${Date.now()}.${ext}`;
    const up = await supabase.storage.from(BUCKET).upload(path, file, {
      contentType: ext === 'png' ? 'image/png' : 'image/jpeg', upsert: true,
    });
    if (up.error) throw new Error(`Upload failed: ${up.error.message}`);
    const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(path);
    await removeOld(`hospitals/${id}`, '', path);
    ok(await supabase.from('hospital_profiles').update({ logo_url: publicUrl }).eq('id', id));
    return publicUrl;
  },

  async deleteLogo() {
    const id = await uid();
    await removeOld(`hospitals/${id}`, '', '');
    ok(await supabase.from('hospital_profiles').update({ logo_url: null }).eq('id', id));
  },

  async exportAppointments(from, to) {
    const id = await uid();
    const rows = ok(await supabase.from('appointments')
      .select(`appointment_date, slot_time, queue_number, status, consultation_fee, symptoms,
        checked_in_at, completed_at, cancel_reason, cancelled_by, created_at,
        patient:patient_profiles(full_name, phone, gender, age),
        for_member:family_members(full_name, phone, gender, age),
        doctor:doctors(full_name, specialization)`)
      .eq('hospital_id', id).gte('appointment_date', from).lte('appointment_date', to)
      .neq('status', 'awaiting_payment')
      .order('appointment_date', { ascending: false }).order('slot_time').limit(10000)) as unknown as Array<Record<string, any>>;
    const t = (s?: string | null) => (s ? new Date(s).toLocaleString('en-IN') : '');
    return (rows || []).map((a) => {
      const p = a.for_member || a.patient || {};
      return {
        Date: a.appointment_date,
        Time: (a.slot_time || '').slice(0, 5),
        Token: formatToken(a.queue_number, a.doctor?.full_name),
        Patient: p.full_name || '',
        'Booked by': a.for_member ? `${a.patient?.full_name || ''} (family)` : '',
        Phone: p.phone || '',
        Gender: p.gender || '',
        Age: p.age ?? '',
        Doctor: a.doctor?.full_name || '',
        Specialty: a.doctor?.specialization || '',
        Status: a.status,
        'Fee (₹)': a.consultation_fee ?? '',
        Symptoms: a.symptoms || '',
        'Checked in': t(a.checked_in_at),
        Completed: t(a.completed_at),
        'Cancelled by': a.cancelled_by || '',
        'Cancel reason': a.cancel_reason || '',
        'Booked on': t(a.created_at),
      } as ExportRow;
    });
  },

  async deleteAccount() {
    const { error } = await supabase.functions.invoke('delete-hospital');
    if (error) throw new Error(error.message);
  },
};
