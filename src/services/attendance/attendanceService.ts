import { supabase } from '@/config/supabase'
import type { AttendanceRecord } from '@/types/database'

export async function fetchMonthlyAttendance(
  userId: string,
  startDate: string,
  endDate: string,
): Promise<AttendanceRecord[]> {
  const { data, error } = await supabase
    .from('attendance')
    .select('*')
    .eq('user_id', userId)
    .gte('attendance_date', startDate)
    .lte('attendance_date', endDate)
    .order('attendance_date', { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function upsertAttendance(payload: {
  user_id: string
  attendance_date: string
  status: string
  notes?: string | null
}): Promise<AttendanceRecord> {
  const { data, error } = await supabase
    .from('attendance')
    .upsert(
      {
        user_id: payload.user_id,
        attendance_date: payload.attendance_date,
        status: payload.status,
        notes: payload.notes ?? null,
      },
      { onConflict: 'user_id,attendance_date' },
    )
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function deleteAttendance(userId: string, attendanceDate: string): Promise<void> {
  const { error } = await supabase
    .from('attendance')
    .delete()
    .eq('user_id', userId)
    .eq('attendance_date', attendanceDate)

  if (error) throw error
}
