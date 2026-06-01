export const getGradeBadgeClass = (grade) => {
  const map = {
    'Ustama':  'badge-alo',
    'Neytral': 'badge-qoniq',
    'Jarima':  'badge-notq',
  }
  return map[grade] || 'badge-notq'
}

export const getGradeColor = (grade) => {
  const map = {
    'Ustama':  '#16a34a',
    'Neytral': '#6b7280',
    'Jarima':  '#dc2626',
  }
  return map[grade] || '#6b7280'
}

export const getScoreColor = (score) => {
  if (score > 0)  return 'text-green-600'
  if (score < 0)  return 'text-red-600'
  return 'text-gray-500'
}

export const getProgressColor = (score) => {
  if (score > 0)  return 'bg-green-500'
  if (score < 0)  return 'bg-red-500'
  return 'bg-gray-400'
}

export const formatScore = (score) => {
  if (score === null || score === undefined) return '—'
  const v = Number(score).toFixed(1)
  return Number(score) > 0 ? `+${v}%` : `${v}%`
}

export const academicYears = ['2022-2023', '2023-2024', '2024-2025', '2025-2026']

export const CATEGORY_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6',
  '#ef4444', '#06b6d4', '#f97316', '#84cc16'
]
