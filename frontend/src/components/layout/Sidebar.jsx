import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import {
  LayoutDashboard, Users, BarChart3, FileText,
  LogOut, GraduationCap, ClipboardList, TrendingUp,
  User, Building2, BookOpen, MessageSquare, CheckSquare,
  Activity, ChevronDown, ChevronRight, Layers
} from 'lucide-react'
import clsx from 'clsx'
import { useState } from 'react'

const adminNav = [
  { to: '/admin', icon: LayoutDashboard, label: 'Dashboard' },
  {
    label: "O'qituvchilar", icon: GraduationCap, children: [
      { to: '/admin/teachers/dashboard', label: 'Dashboard' },
      { to: '/admin/teachers/soatbay', label: 'Soatbay' },
      { to: '/admin/teachers/shtat', label: 'Shtat' },
      { to: '/admin/teachers/reyting', label: 'Reyting (AI)' },
    ]
  },
  { to: '/admin/departments', icon: Building2, label: 'Kafedralar' },
  { to: '/admin/users', icon: Users, label: 'Foydalanuvchilar' },
  { to: '/admin/indicators', icon: ClipboardList, label: 'Indikatorlar' },
  {
    label: 'Arizalar', icon: BookOpen, children: [
      { to: '/admin/applications/ochiq', label: 'Ochiq dars' },
      { to: '/admin/applications/sayyor', label: 'Sayyor dars' },
    ]
  },
  { to: '/admin/articles', icon: FileText, label: 'Maqolalar' },
  { to: '/admin/reports', icon: BarChart3, label: 'Hisobot' },
  { to: '/admin/monitoring', icon: Activity, label: 'Monitoring' },
  { to: '/admin/messages', icon: MessageSquare, label: 'Xabarlar' },
]

const navMap = { admin: adminNav }

function NavItem({ item }) {
  const [open, setOpen] = useState(false)

  if (item.children) {
    return (
      <li>
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
        >
          <item.icon size={18} />
          <span className="flex-1 text-left">{item.label}</span>
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
        {open && (
          <ul className="ml-7 mt-1 space-y-0.5 border-l border-gray-700 pl-3">
            {item.children.map((child) => (
              <li key={child.to}>
                <NavLink
                  to={child.to}
                  className={({ isActive }) =>
                    clsx(
                      'block px-2 py-1.5 rounded-lg text-xs transition-colors',
                      isActive ? 'bg-primary-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-700'
                    )
                  }
                >
                  {child.label}
                </NavLink>
              </li>
            ))}
          </ul>
        )}
      </li>
    )
  }

  return (
    <li>
      <NavLink
        to={item.to}
        end={item.to?.split('/').length === 2}
        className={({ isActive }) =>
          clsx(
            'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors',
            isActive ? 'bg-primary-600 text-white' : 'text-gray-300 hover:bg-gray-800 hover:text-white'
          )
        }
      >
        <item.icon size={18} />
        <span className="flex-1">{item.label}</span>
      </NavLink>
    </li>
  )
}

export default function Sidebar() {
  const { user, logout, getRole } = useAuthStore()
  const navigate = useNavigate()
  const role = getRole()
  const navItems = navMap[role] || professorNav

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-gray-900 text-white flex flex-col z-40">
      <div className="p-5 border-b border-gray-700">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-primary-600 rounded-lg flex items-center justify-center">
            <TrendingUp size={20} />
          </div>
          <div>
            <p className="font-bold text-sm leading-tight">KPI Platform</p>
            <p className="text-xs text-gray-400">Oliy Ta'lim</p>
          </div>
        </div>
      </div>

      <div className="p-4 border-b border-gray-700">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-primary-700 rounded-full flex items-center justify-center text-sm font-bold">
            {user?.full_name?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{user?.full_name}</p>
            <p className="text-xs text-gray-400 capitalize">{role}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3 overflow-y-auto">
        <ul className="space-y-0.5">
          {navItems.map((item, i) => (
            <NavItem key={item.to || i} item={item} />
          ))}
        </ul>
      </nav>

      <div className="p-3 border-t border-gray-700">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm text-gray-300 hover:bg-red-900/40 hover:text-red-400 transition-colors"
        >
          <LogOut size={18} />
          <span>Chiqish</span>
        </button>
      </div>
    </aside>
  )
}
