import type { TaskRecord } from '@/types/database'

export function normalizePrUrlList(
  urls?: (string | null | undefined)[] | null,
  fallbackUrl?: string | null,
): string[] {
  const cleaned = (urls ?? [])
    .map((url) => (typeof url === 'string' ? url.trim() : ''))
    .filter(Boolean)

  if (cleaned.length > 0) return cleaned

  const fallback = typeof fallbackUrl === 'string' ? fallbackUrl.trim() : ''
  return fallback ? [fallback] : []
}

export function getTaskPrUrls(
  task: Pick<
    TaskRecord,
    'frontend_pr_url' | 'frontend_pr_urls' | 'backend_pr_url' | 'backend_pr_urls'
  >,
  kind: 'frontend' | 'backend',
): string[] {
  if (kind === 'frontend') {
    return normalizePrUrlList(task.frontend_pr_urls, task.frontend_pr_url)
  }
  return normalizePrUrlList(task.backend_pr_urls, task.backend_pr_url)
}
