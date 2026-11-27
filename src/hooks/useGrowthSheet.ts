import { useCallback, useEffect, useMemo, useState } from 'react'
import { endOfMonth, format, startOfMonth } from 'date-fns'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import {
  deleteAttendance,
  fetchMonthlyAttendance,
  upsertAttendance,
} from '@/services/attendance/attendanceService'
import {
  createTask,
  deleteTask,
  fetchMonthlyTasks,
  updateTask,
  type TaskInput,
} from '@/services/tasks/tasksService'
import type { AttendanceRecord, TaskRecord } from '@/types/database'

export function useGrowthSheet(month: number, year: number) {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([])
  const [tasks, setTasks] = useState<TaskRecord[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const { startDate, endDate } = useMemo(() => {
    const base = new Date(year, month, 1)
    return {
      startDate: format(startOfMonth(base), 'yyyy-MM-dd'),
      endDate: format(endOfMonth(base), 'yyyy-MM-dd'),
    }
  }, [month, year])

  const loadMonthData = useCallback(async () => {
    if (!user) {
      setAttendanceList([])
      setTasks([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [attData, taskData] = await Promise.all([
        fetchMonthlyAttendance(user.id, startDate, endDate),
        fetchMonthlyTasks(user.id, startDate, endDate),
      ])
      setAttendanceList(attData)
      setTasks(taskData)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load Growth Sheet data'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [user, startDate, endDate])

  useEffect(() => {
    void loadMonthData()
  }, [loadMonthData])

  const attendanceByDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord>()
    for (const rec of attendanceList) {
      map.set(rec.attendance_date, rec)
    }
    return map
  }, [attendanceList])

  const setDateAttendance = async (dateStr: string, status: string) => {
    if (!user) return
    try {
      if (!status) {
        await deleteAttendance(user.id, dateStr)
        setAttendanceList((prev) => prev.filter((a) => a.attendance_date !== dateStr))
        showToast({ title: 'Attendance cleared', variant: 'info' })
        return
      }
      const saved = await upsertAttendance({
        user_id: user.id,
        attendance_date: dateStr,
        status,
      })
      setAttendanceList((prev) => {
        const exists = prev.some((a) => a.attendance_date === dateStr)
        return exists
          ? prev.map((a) => (a.attendance_date === dateStr ? saved : a))
          : [...prev, saved]
      })
      showToast({ title: 'Attendance updated', description: `${dateStr}: ${status}`, variant: 'success' })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update attendance'
      showToast({ title: 'Attendance update failed', description: msg, variant: 'error' })
    }
  }

  const addTask = async (input: TaskInput) => {
    if (!user) return
    try {
      const created = await createTask(user.id, input)
      setTasks((prev) => [...prev, created])
      showToast({ title: 'Task added', description: created.title, variant: 'success' })
      return created
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to add task'
      showToast({ title: 'Could not add task', description: msg, variant: 'error' })
      throw err
    }
  }

  const editTask = async (taskId: string, input: Partial<TaskInput>) => {
    if (!user) return
    try {
      const updated = await updateTask(taskId, user.id, input)
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)))
      showToast({ title: 'Task updated', description: updated.title, variant: 'success' })
      return updated
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update task'
      showToast({ title: 'Could not update task', description: msg, variant: 'error' })
      throw err
    }
  }

  const removeTask = async (taskId: string) => {
    if (!user) return
    try {
      await deleteTask(taskId, user.id)
      setTasks((prev) => prev.filter((t) => t.id !== taskId))
      showToast({ title: 'Task deleted', variant: 'success' })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete task'
      showToast({ title: 'Could not delete task', description: msg, variant: 'error' })
      throw err
    }
  }

  const duplicateTask = async (task: TaskRecord) => {
    return addTask({
      task_date: task.task_date,
      ticket_id: task.ticket_id,
      title: `${task.title} (Copy)`,
      description: task.description,
      ticket_url: task.ticket_url,
      status: task.status,
      comments: task.comments,
    })
  }

  return {
    attendanceByDate,
    tasks,
    loading,
    error,
    reload: loadMonthData,
    setDateAttendance,
    addTask,
    editTask,
    removeTask,
    duplicateTask,
  }
}
