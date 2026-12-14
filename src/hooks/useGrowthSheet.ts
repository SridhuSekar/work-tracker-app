import { useCallback, useEffect, useMemo, useState } from 'react'
import { endOfMonth, format, startOfMonth } from 'date-fns'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import {
  cleanupTaskStorageObjects,
  uploadTaskAttachments,
} from '@/services/attachments/attachmentsService'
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

export function useGrowthSheet(
  month: number,
  year: number,
  overrideStartDate?: string,
  overrideEndDate?: string,
) {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([])
  const [tasks, setTasks] = useState<TaskRecord[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const { startDate, endDate } = useMemo(() => {
    if (overrideStartDate && overrideEndDate) {
      return overrideStartDate <= overrideEndDate
        ? { startDate: overrideStartDate, endDate: overrideEndDate }
        : { startDate: overrideEndDate, endDate: overrideStartDate }
    }
    const base = new Date(year, month, 1)
    return {
      startDate: format(startOfMonth(base), 'yyyy-MM-dd'),
      endDate: format(endOfMonth(base), 'yyyy-MM-dd'),
    }
  }, [month, year, overrideStartDate, overrideEndDate])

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
    if (!user) return
    let cancelled = false

    Promise.all([
      fetchMonthlyAttendance(user.id, startDate, endDate),
      fetchMonthlyTasks(user.id, startDate, endDate),
    ])
      .then(([attData, taskData]) => {
        if (!cancelled) {
          setError(null)
          setAttendanceList(attData)
          setTasks(taskData)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Failed to load Growth Sheet data'
          setError(msg)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user, startDate, endDate])

  const attendanceByDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord>()
    for (const rec of attendanceList) {
      map.set(rec.attendance_date, rec)
    }
    return map
  }, [attendanceList])

  const setDateAttendance = useCallback(
    async (dateStr: string, status: string, notes?: string | null) => {
      if (!user) return
      try {
        if (!status) {
          await deleteAttendance(user.id, dateStr)
          setAttendanceList((prev) => prev.filter((a) => a.attendance_date !== dateStr))
          showToast({ title: 'Attendance cleared', variant: 'info' })
          return
        }
        const normalizedNotes = status.toLowerCase().includes('leave') ? (notes ?? null) : null
        const saved = await upsertAttendance({
          user_id: user.id,
          attendance_date: dateStr,
          status,
          notes: normalizedNotes,
        })
        setAttendanceList((prev) => {
          const exists = prev.some((a) => a.attendance_date === dateStr)
          return exists
            ? prev.map((a) => (a.attendance_date === dateStr ? saved : a))
            : [...prev, saved]
        })
        showToast({
          title: 'Attendance updated',
          description: normalizedNotes ? `${dateStr}: ${status} (${normalizedNotes})` : `${dateStr}: ${status}`,
          variant: 'success',
        })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update attendance'
        showToast({ title: 'Attendance update failed', description: msg, variant: 'error' })
      }
    },
    [showToast, user],
  )

  const uploadFilesForTask = useCallback(
    async (taskId: string, files: File[]) => {
      if (!user || files.length === 0) return
      const { uploaded, failed } = await uploadTaskAttachments(user.id, taskId, files)
      if (uploaded.length > 0) {
        showToast({
          title: 'Screenshots uploaded',
          description: `${uploaded.length} image(s) attached.`,
          variant: 'success',
        })
      }
      if (failed.length > 0) {
        showToast({
          title: 'Some attachments failed',
          description: failed[0],
          variant: 'error',
        })
      }
    },
    [showToast, user],
  )

  const addTask = useCallback(
    async (input: TaskInput, files: File[] = []) => {
      if (!user) return
      try {
        const created = await createTask(user.id, input)
        setTasks((prev) => [...prev, created])
        showToast({ title: 'Task added', description: created.title, variant: 'success' })
        await uploadFilesForTask(created.id, files)
        return created
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to add task'
        showToast({ title: 'Could not add task', description: msg, variant: 'error' })
        throw err
      }
    },
    [showToast, uploadFilesForTask, user],
  )

  const editTask = useCallback(
    async (taskId: string, input: Partial<TaskInput>, files: File[] = []) => {
      if (!user) return
      try {
        const updated = await updateTask(taskId, user.id, input)
        setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)))
        showToast({ title: 'Task updated', description: updated.title, variant: 'success' })
        await uploadFilesForTask(updated.id, files)
        return updated
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update task'
        showToast({ title: 'Could not update task', description: msg, variant: 'error' })
        throw err
      }
    },
    [showToast, uploadFilesForTask, user],
  )

  const removeTask = useCallback(
    async (taskId: string) => {
      if (!user) return
      try {
        await cleanupTaskStorageObjects(taskId, user.id)
        await deleteTask(taskId, user.id)
        setTasks((prev) => prev.filter((t) => t.id !== taskId))
        showToast({ title: 'Task deleted', variant: 'success' })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to delete task'
        showToast({ title: 'Could not delete task', description: msg, variant: 'error' })
        throw err
      }
    },
    [showToast, user],
  )

  const duplicateTask = useCallback(
    async (task: TaskRecord) => {
      return addTask({
        task_date: task.task_date,
        ticket_id: task.ticket_id,
        title: `${task.title} (Copy)`,
        description: task.description,
        ticket_url: task.ticket_url,
        task_type: task.task_type,
        project_name: task.project_name,
        labels: task.labels ?? [],
        frontend_pr_url: task.frontend_pr_url,
        backend_pr_url: task.backend_pr_url,
        frontend_pr_urls: task.frontend_pr_urls,
        backend_pr_urls: task.backend_pr_urls,
        status: task.status,
        comments: task.comments,
      })
    },
    [addTask],
  )

  return useMemo(
    () => ({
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
    }),
    [
      attendanceByDate,
      tasks,
      loading,
      error,
      loadMonthData,
      setDateAttendance,
      addTask,
      editTask,
      removeTask,
      duplicateTask,
    ],
  )
}
