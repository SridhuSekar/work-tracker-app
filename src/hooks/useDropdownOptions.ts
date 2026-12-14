import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import {
  createDropdownOption,
  deleteDropdownOption,
  ensureDefaultDropdownOptions,
  updateDropdownOption,
} from '@/services/settings/dropdownOptionsService'
import type { DropdownCategory, DropdownOption } from '@/types/database'

export function useDropdownOptions() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [options, setOptions] = useState<DropdownOption[]>([])
  const [loading, setLoading] = useState<boolean>(Boolean(user))
  const [error, setError] = useState<string | null>(null)

  const loadOptions = useCallback(async () => {
    if (!user) {
      setOptions([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await ensureDefaultDropdownOptions(user.id)
      setOptions(data)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load dropdown options'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!user) return
    let cancelled = false

    ensureDefaultDropdownOptions(user.id)
      .then((data) => {
        if (!cancelled) {
          setError(null)
          setOptions(data)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Failed to load dropdown options'
          setError(msg)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user])

  const attendanceOptions = useMemo(
    () =>
      options
        .filter((o) => o.category === 'attendance')
        .sort((a, b) => a.sort_order - b.sort_order),
    [options],
  )

  const taskStatusOptions = useMemo(
    () =>
      options
        .filter((o) => o.category === 'task_status')
        .sort((a, b) => a.sort_order - b.sort_order),
    [options],
  )

  const taskTypeOptions = useMemo(
    () =>
      options
        .filter((o) => o.category === 'task_type')
        .sort((a, b) => a.sort_order - b.sort_order),
    [options],
  )

  const projectOptions = useMemo(
    () =>
      options
        .filter((o) => o.category === 'project')
        .sort((a, b) => a.sort_order - b.sort_order),
    [options],
  )

  const addOption = useCallback(
    async (category: DropdownCategory, label: string, color: string) => {
      if (!user) return
      const list =
        category === 'attendance'
          ? attendanceOptions
          : category === 'task_status'
            ? taskStatusOptions
            : category === 'task_type'
              ? taskTypeOptions
              : projectOptions
      const nextOrder = list.length > 0 ? Math.max(...list.map((o) => o.sort_order)) + 1 : 1
      try {
        const created = await createDropdownOption(user.id, {
          category,
          label,
          color,
          sort_order: nextOrder,
        })
        setOptions((prev) => [...prev, created])
        showToast({ title: 'Option added', description: `"${created.label}" saved.`, variant: 'success' })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to add option'
        showToast({ title: 'Could not add option', description: msg, variant: 'error' })
        throw err
      }
    },
    [attendanceOptions, projectOptions, showToast, taskStatusOptions, taskTypeOptions, user],
  )

  const editOption = useCallback(
    async (
      id: string,
      payload: Partial<Pick<DropdownOption, 'label' | 'color' | 'sort_order'>>,
    ) => {
      if (!user) return
      try {
        const updated = await updateDropdownOption(id, user.id, payload)
        setOptions((prev) => prev.map((item) => (item.id === id ? updated : item)))
        showToast({ title: 'Option updated', variant: 'success' })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update option'
        showToast({ title: 'Could not update option', description: msg, variant: 'error' })
        throw err
      }
    },
    [showToast, user],
  )

  const removeOption = useCallback(
    async (id: string) => {
      if (!user) return
      try {
        await deleteDropdownOption(id, user.id)
        setOptions((prev) => prev.filter((item) => item.id !== id))
        showToast({ title: 'Option removed', variant: 'success' })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to delete option'
        showToast({ title: 'Could not remove option', description: msg, variant: 'error' })
        throw err
      }
    },
    [showToast, user],
  )

  const optionColorMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const opt of options) {
      map.set(`${opt.category}:${opt.label.toLowerCase()}`, opt.color)
    }
    return map
  }, [options])

  const getOptionColor = useCallback(
    (category: DropdownCategory, label: string): string => {
      return optionColorMap.get(`${category}:${label.toLowerCase()}`) ?? '#64748b'
    },
    [optionColorMap],
  )

  return useMemo(
    () => ({
      options,
      attendanceOptions,
      taskStatusOptions,
      taskTypeOptions,
      projectOptions,
      loading,
      error,
      reload: loadOptions,
      addOption,
      editOption,
      removeOption,
      getOptionColor,
    }),
    [
      options,
      attendanceOptions,
      taskStatusOptions,
      taskTypeOptions,
      projectOptions,
      loading,
      error,
      loadOptions,
      addOption,
      editOption,
      removeOption,
      getOptionColor,
    ],
  )
}
