import axios from 'axios'

// ─── BITTA JOY: API base URL ───────────────────────────────────────────────
export const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1'

const api = axios.create({ baseURL: BASE_URL })

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('access_token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

// Auth store'ni import qilish uchun — circular muammo bo'lmasligi uchun getter
let _authStore = null
export function setAuthStore(store) { _authStore = store }

function forceLogout() {
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
  // Zustand persist storage ham tozalanadi
  localStorage.removeItem('auth-store')
  if (_authStore) {
    _authStore.getState().logout()
  }
  // React Router mavjud bo'lmasa ham ishlaydi
  if (window.location.pathname !== '/login') {
    window.location.replace('/login')
  }
}

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    if (err.response?.status === 401) {
      const refresh = localStorage.getItem('refresh_token')
      // Original so'rov refresh so'rov emas (loop oldini olish)
      const isRefreshCall = err.config?.url?.includes('/auth/refresh')
      if (refresh && !isRefreshCall) {
        try {
          const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refresh_token: refresh })
          localStorage.setItem('access_token', data.access_token)
          localStorage.setItem('refresh_token', data.refresh_token)
          err.config.headers.Authorization = `Bearer ${data.access_token}`
          return api.request(err.config)
        } catch {
          forceLogout()
        }
      } else {
        forceLogout()
      }
    }
    return Promise.reject(err)
  }
)

// ─── AUTH ────────────────────────────────────────────────────────────────────
export const authAPI = {
  login:   (d) => api.post('/auth/login', d),
  me:      ()  => api.get('/auth/me'),
  refresh: (d) => api.post('/auth/refresh', d),
}

// ─── USERS ───────────────────────────────────────────────────────────────────
export const usersAPI = {
  list:           (p) => api.get('/users', { params: p }),
  create:         (d) => api.post('/users', d),
  update:         (id, d) => api.put(`/users/${id}`, d),
  deactivate:     (id) => api.delete(`/users/${id}`),
  changePassword: (d)  => api.post('/users/change-password', d),
}

// ─── DEPARTMENTS ─────────────────────────────────────────────────────────────
export const deptsAPI = {
  list:   ()       => api.get('/departments'),
  create: (d)      => api.post('/departments', d),
  update: (id, d)  => api.put(`/departments/${id}`, d),
  delete: (id)     => api.delete(`/departments/${id}`),
}

// ─── TEACHERS ────────────────────────────────────────────────────────────────
export const teachersAPI = {
  list:         (p)     => api.get('/teachers', { params: p }),
  get:          (id)    => api.get(`/teachers/${id}`),
  my:           ()      => api.get('/teachers/my'),
  update:       (id, d) => api.put(`/teachers/${id}`, d),
  matrixData:   (p)     => api.get('/teachers/matrix/data', { params: p }),
  matrixSave:   (d)     => api.post('/teachers/matrix/save', d),
  ratingList:    (p) => api.get('/teachers/rating/list', { params: p }),
  ratingYearly:  (p) => api.get('/teachers/rating/yearly', { params: p }),
  ratingOverall: (p) => api.get('/teachers/rating/overall', { params: p }),
}

// ─── INDICATORS ──────────────────────────────────────────────────────────────
export const indicatorsAPI = {
  categories: ()     => api.get('/categories'),
  list:       (p)    => api.get('/indicators', { params: p }),
  create:     (d)    => api.post('/indicators', d),
  update:     (id,d) => api.put(`/indicators/${id}`, d),
  delete:     (id)   => api.delete(`/indicators/${id}`),
}

// ─── KPI ─────────────────────────────────────────────────────────────────────
export const kpiAPI = {
  results:     (p) => api.get('/kpi/results', { params: p }),
  myResult:    (p) => api.get('/kpi/my-result', { params: p }),   // indicators ham shu yerda
  myHistory:   ()  => api.get('/kpi/my-history'),
  calculate:   (d) => api.post('/kpi/calculate', d),
  bonusStatus: (p) => api.get('/kpi/bonus-status', { params: p }),
}

// ─── APPLICATIONS ────────────────────────────────────────────────────────────
export const appsAPI = {
  list:             (p)          => api.get('/applications', { params: p }),
  my:               ()           => api.get('/applications/my'),
  create:           (d)          => api.post('/applications', d),
  review:           (id, d)      => api.post(`/applications/${id}/review`, d),
  uploadReport:     (id, fd)     => api.post(`/applications/${id}/report`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteReportFile: (id, fname)  => api.delete(`/applications/${id}/report/${fname}`),
}

// ─── ARTICLES ────────────────────────────────────────────────────────────────
export const articlesAPI = {
  list:   (p)     => api.get('/articles', { params: p }),
  getAll: (p)     => api.get('/articles', { params: p }),
  my:     ()      => api.get('/articles/my'),
  submit: (fd)    => api.post('/articles', fd, { headers: { 'Content-Type': 'multipart/form-data' } }),
  review: (id, d) => api.post(`/articles/${id}/review`, d),
}

// ─── TASKS ───────────────────────────────────────────────────────────────────
export const tasksAPI = {
  list:     (p)     => api.get('/tasks', { params: p }),
  my:       ()      => api.get('/tasks/my'),
  create:   (d)     => api.post('/tasks', d),
  complete: (id, d) => api.post(`/tasks/${id}/complete`, d),
  review:   (id, d) => api.post(`/tasks/${id}/review`, d),
  delete:   (id)    => api.delete(`/tasks/${id}`),
}

// ─── MESSAGES ────────────────────────────────────────────────────────────────
export const messagesAPI = {
  inbox:       ()     => api.get('/messages/inbox'),
  sent:        ()     => api.get('/messages/sent'),
  send:        (d)    => api.post('/messages', d),
  markRead:    (id)   => api.post(`/messages/${id}/read`),
  unreadCount: ()     => api.get('/messages/unread-count'),
}

// ─── MONITORING ──────────────────────────────────────────────────────────────
export const monitoringAPI = {
  byDept:        (p) => api.get('/monitoring/departments', { params: p }),
  allIndicators: (p) => api.get('/monitoring/all-indicators', { params: p }),
  byTeacher:     (p) => api.get('/monitoring/teacher', { params: p }),
  my:            (p) => api.get('/monitoring/my', { params: p }),
}

// ─── REPORTS ─────────────────────────────────────────────────────────────────
export const reportsAPI = {
  summary:        (p) => api.get('/reports/summary', { params: p }),
  teacherDetail:  (p) => api.get('/reports/teacher-detail', { params: p }),
  exportXlsx:     (p) => api.get('/reports/export-xlsx', { params: p, responseType: 'blob' }),
}

// ─── AI ──────────────────────────────────────────────────────────────────────
export const aiAPI = {
  teacherAnalysis: (p) => api.get('/ai/teacher-analysis', { params: p }),
  deptRanking:     (p) => api.get('/ai/department-ranking', { params: p }),
  forecastAll:     (p) => api.get('/ai/forecast-all', { params: p }),
  // teacherForecast — /ai/forecast-all orqali amalga oshiriladi (TeacherKpi.jsx da)
}

// ─── SO'ROVNOMALAR ───────────────────────────────────────────────────────────
export const surveysAPI = {
  list:       (p)   => api.get('/surveys', { params: p }),
  my:         ()    => api.get('/surveys/my'),
  create:     (d)   => api.post('/surveys', d),
  close:      (id)  => api.patch(`/surveys/${id}/close`),
  analyze:    (id)  => api.post(`/surveys/${id}/analyze`),
  exportXlsx: ()    => api.get('/surveys/export', { responseType: 'blob' }),
  // Public (login shart emas) — axios to'g'ridan to'g'ri
  getPublic:     (token) => axios.get(`${BASE_URL}/public/survey/${token}`),
  respondPublic: (token, d) => axios.post(`${BASE_URL}/public/survey/${token}/respond`, d),
}

// ─── TESTLAR ─────────────────────────────────────────────────────────────────
export const quizzesAPI = {
  list:             (p)         => api.get('/quizzes', { params: p }),
  my:               ()          => api.get('/quizzes/my'),
  upload:           (fd)        => api.post('/quizzes/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } }),
  aiCheck:          (id)        => api.post(`/quizzes/${id}/ai-check`),
  review:           (id,d)      => api.patch(`/quizzes/${id}/review`, d),
  questions:        (id)        => api.get(`/quizzes/${id}/questions`),
  submit:           (id,d)      => api.post(`/quizzes/${id}/submit`, d),
  submissions:      (id)        => api.get(`/quizzes/${id}/submissions`),
  submissionDetail: (qid, sid)  => api.get(`/quizzes/${qid}/submissions/${sid}`),
  mySubmission:     (id)        => api.get(`/quizzes/${id}/my-submission`),
}

// ─── INTEGRATSIYALAR (Hemis / LMS) ───────────────────────────────────────────
export const integrationsAPI = {
  status:       ()      => api.get('/integrations/status'),
  monthlyCheck: (d)     => api.post('/integrations/monthly-check', d),
  checkTeacher: (id, d) => api.post(`/integrations/check-teacher/${id}`, d),
}

// ─── KAFEDRA — Kafedra mudiri ustamasi ───────────────────────────────────────
export const kafedraAPI = {
  listUstama:   (year, month) => api.get('/kafedra/ustama', { params: { year, month } }),
  giveUstama:   (d)           => api.post('/kafedra/ustama', d),
  revokeUstama: (teacher_id, year, month) =>
    api.delete('/kafedra/ustama', { params: { teacher_id, year, month } }),
}

export default api
