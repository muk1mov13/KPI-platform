import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useEffect } from 'react'
import { useAuthStore } from './store/authStore'
import { setAuthStore } from './api'

// Layout
import MainLayout from './components/layout/MainLayout'

// Pages — Auth
import LoginPage from './pages/LoginPage'

// Pages — Admin
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminTeachers from './pages/admin/AdminTeachers'
import AdminMatrix from './pages/admin/AdminMatrix'
import AdminIndicators from './pages/admin/AdminIndicators'
import AdminDepartments from './pages/admin/AdminDepartments'
import AdminUsers from './pages/admin/AdminUsers'
import AdminReports from './pages/admin/AdminReports'
import AdminMonitoring from './pages/admin/AdminMonitoring'
import AdminRating from './pages/admin/AdminRating'
import AdminApplicationsPage from './pages/admin/ApplicationsPage'
import AdminArticlesPage from './pages/admin/ArticlesPage'

// Pages — Kafedra Mudiri
import KafedraDashboard from './pages/kafedra/KafedraDashboard'
import KafedraMatrix from './pages/kafedra/KafedraMatrix'
import KafedraTeachers from './pages/kafedra/KafedraTeachers'
// import KafedraApps from './pages/kafedra/KafedraApps'
// import KafedraArticles from './pages/kafedra/KafedraArticles'
import KafedraTasks from './pages/kafedra/KafedraTasks'
import KafedraReport from './pages/kafedra/KafedraReport'
import KafedraRating from './pages/kafedra/KafedraRating'

// Pages — Teacher
import TeacherDashboard from './pages/teacher/TeacherDashboard'
import TeacherKpi from './pages/teacher/TeacherKpi'
import TeacherBonus from './pages/teacher/TeacherBonus'
import TeacherApps from './pages/teacher/TeacherApps'
import TeacherArticles from './pages/teacher/TeacherArticles'
import TeacherTasks from './pages/teacher/TeacherTasks'

// Pages — Admin (new)
import SurveysPage from './pages/admin/SurveysPage'
import QuizzesAdminPage from './pages/admin/QuizzesAdminPage'
// import IntegrationsPage from './pages/admin/IntegrationsPage'

// Pages — Teacher (new)
import TeacherQuizzes from './pages/teacher/TeacherQuizzes'

// Shared pages
import MessagesPage from './pages/shared/MessagesPage'
import ProfilePage from './pages/shared/ProfilePage'
import PublicSurveyPage from './pages/shared/PublicSurveyPage'

function RequireAuth({ children, roles }) {
  const { isAuthenticated, role } = useAuthStore()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (roles && !roles.includes(role)) return <Navigate to="/" replace />
  return children
}

export default function App() {
  const { isAuthenticated, fetchMe } = useAuthStore()

  useEffect(() => {
    // API interceptor uchun store reference berish (circular import oldini olish)
    setAuthStore(useAuthStore)
    if (localStorage.getItem('access_token')) fetchMe()
  }, [])

  return (
    <BrowserRouter>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <Routes>
        <Route path="/login" element={!isAuthenticated ? <LoginPage /> : <Navigate to="/" />} />

        {/* ─ ADMIN ─ */}
        <Route path="/admin" element={
          <RequireAuth roles={['admin']}>
            <MainLayout role="admin" />
          </RequireAuth>
        }>
          <Route index element={<AdminDashboard />} />
          <Route path="teachers" element={<AdminTeachers />} />
          <Route path="matrix" element={<AdminMatrix />} />
          <Route path="indicators" element={<AdminIndicators />} />
          <Route path="departments" element={<AdminDepartments />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="rating" element={<AdminRating />} />
          <Route path="monitoring" element={<AdminMonitoring />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="applications" element={<AdminApplicationsPage />} />
          <Route path="applications/:type" element={<AdminApplicationsPage />} />
          <Route path="articles" element={<AdminArticlesPage />} />
          <Route path="surveys" element={<SurveysPage />} />
          <Route path="quizzes" element={<QuizzesAdminPage />} />
          {/* <Route path="integrations" element={<IntegrationsPage />} /> */}
          <Route path="messages" element={<MessagesPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        {/* ─ KAFEDRA MUDIRI ─ */}
        <Route path="/kafedra" element={
          <RequireAuth roles={['kafedra_mudiri']}>
            <MainLayout role="kafedra_mudiri" />
          </RequireAuth>
        }>
          <Route index element={<KafedraDashboard />} />
          <Route path="matrix" element={<KafedraMatrix />} />
          <Route path="teachers" element={<KafedraTeachers />} />
          <Route path="rating" element={<KafedraRating />} />
          {/* <Route path="apps" element={<KafedraApps />} /> */}
          {/* <Route path="articles" element={<KafedraArticles />} /> */}
          <Route path="tasks" element={<KafedraTasks />} />
          <Route path="report" element={<KafedraReport />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        {/* ─ TEACHER ─ */}
        <Route path="/teacher" element={
          <RequireAuth roles={['teacher']}>
            <MainLayout role="teacher" />
          </RequireAuth>
        }>
          <Route index element={<TeacherDashboard />} />
          <Route path="kpi" element={<TeacherKpi />} />
          <Route path="bonus" element={<TeacherBonus />} />
          <Route path="apps" element={<TeacherApps />} />
          <Route path="articles" element={<TeacherArticles />} />
          <Route path="tasks" element={<TeacherTasks />} />
          <Route path="quizzes" element={<TeacherQuizzes />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        {/* ─ PUBLIC (no auth required) ─ */}
        <Route path="/survey/:token" element={<PublicSurveyPage />} />

        {/* Default redirect */}
        <Route path="/" element={<RoleRedirect />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

function RoleRedirect() {
  const { role, isAuthenticated } = useAuthStore()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (role === 'admin') return <Navigate to="/admin" replace />
  if (role === 'kafedra_mudiri') return <Navigate to="/kafedra" replace />
  return <Navigate to="/teacher" replace />
}
