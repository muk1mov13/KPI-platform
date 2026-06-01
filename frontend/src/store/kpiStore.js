import { create } from 'zustand'

export const useKpiStore = create((set, get) => ({
  currentYear:  new Date().getFullYear(),
  currentMonth: new Date().getMonth() + 1,
  selectedDeptId: null,
  selectedTeacherType: null,

  setYear:         (y) => set({ currentYear: y }),
  setMonth:        (m) => set({ currentMonth: m }),
  setDept:         (id) => set({ selectedDeptId: id }),
  setTeacherType:  (t) => set({ selectedTeacherType: t }),

  // Helpers
  getYearMonth: () => ({
    year:  get().currentYear,
    month: get().currentMonth,
  }),
}))

export const MONTHS = [
  '', 'Yanvar','Fevral','Mart','Aprel','May','Iyun',
  'Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr',
]

export const YEARS = [2023, 2024, 2025, 2026]

export const GRADE_BADGE = {
  'Ustama':  'badge-alo',
  'Neytral': 'badge-qoniq',
  'Jarima':  'badge-pastq',
}

export const GRADE_COLOR = {
  'Ustama':  '#10b981',
  'Neytral': '#6b7280',
  'Jarima':  '#ef4444',
}

export const CHART_COLORS = [
  '#3b82f6','#10b981','#f59e0b','#ef4444',
  '#8b5cf6','#06b6d4','#f97316','#84cc16',
]
