import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { authAPI } from '../api'

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      role: null,
      extraRoles: [],
      departmentId: null,
      departmentName: null,
      isAuthenticated: false,
      loading: false,

      // Multi-rol tekshirish: asosiy rol yoki extra_roles ichida
      hasRole: (...roles) => {
        const s = get()
        return roles.some(r => r === s.role || (s.extraRoles || []).includes(r))
      },

      login: async (email, password) => {
        set({ loading: true })
        try {
          const { data } = await authAPI.login({ email, password })
          localStorage.setItem('access_token', data.access_token)
          localStorage.setItem('refresh_token', data.refresh_token)

          const { data: me } = await authAPI.me()
          set({
            user: me,
            role: me.role_name,
            extraRoles: me.extra_roles || [],
            departmentId: me.department_id || null,
            departmentName: me.department_name || null,
            isAuthenticated: true,
            loading: false,
          })
          return { success: true }
        } catch (err) {
          set({ loading: false })
          return { success: false, message: err.response?.data?.detail || 'Login xatolik' }
        }
      },

      logout: () => {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        localStorage.removeItem('auth-store')
        set({ user: null, role: null, extraRoles: [], departmentId: null, departmentName: null, isAuthenticated: false })
      },

      fetchMe: async () => {
        try {
          const { data: me } = await authAPI.me()
          set({
            user: me,
            role: me.role_name,
            extraRoles: me.extra_roles || [],
            departmentId: me.department_id || null,
            departmentName: me.department_name || null,
            isAuthenticated: true,
          })
        } catch {
          localStorage.removeItem('access_token')
          localStorage.removeItem('refresh_token')
          localStorage.removeItem('auth-store')
          set({ user: null, role: null, extraRoles: [], departmentId: null, isAuthenticated: false })
          if (window.location.pathname !== '/login') {
            window.location.replace('/login')
          }
        }
      },
    }),
    {
      name: 'auth-store',
      partialize: (s) => ({
        user: s.user,
        role: s.role,
        extraRoles: s.extraRoles,
        departmentId: s.departmentId,
        departmentName: s.departmentName,
        isAuthenticated: s.isAuthenticated,
      }),
    }
  )
)
