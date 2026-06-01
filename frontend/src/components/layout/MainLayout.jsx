import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import {
  LayoutDashboard, Users, Table2, BarChart3, Building2,
  FileText, MessageSquare, Star, Activity, Download,
  CheckSquare, BookOpen, ClipboardList, Settings, LogOut,
  TrendingUp, Award, ChevronRight, Brain, Link2,
  GraduationCap, Zap, Crown,
} from 'lucide-react'
import { messagesAPI } from '../../api'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

/* ─── Nav tuzilmasi ──────────────────────────────────────────────── */
const NAV = {
  admin: [
    {
      section: 'Asosiy',
      items: [
        { to: '/admin', icon: LayoutDashboard, label: 'Bosh sahifa', exact: true },
      ]
    },
    {
      section: 'Monitoring',
      items: [
        { to: '/admin/matrix',    icon: Table2,       label: 'KPI Matritsa' },
        { to: '/admin/teachers',  icon: Users,        label: "O'qituvchilar" },
        { to: '/admin/rating',    icon: Award,        label: 'Reyting' },
        { to: '/admin/monitoring',icon: Activity,     label: 'Monitoring' },
      ]
    },
    {
      section: 'Kontent',
      items: [
        { to: '/admin/surveys',              icon: ClipboardList, label: "So'rovnomalar" },
        { to: '/admin/quizzes',              icon: BookOpen,      label: 'Testlar' },
        { to: '/admin/applications/ochiq',   icon: ClipboardList, label: 'Arizalar' },
        { to: '/admin/articles',             icon: FileText,      label: 'Maqolalar' },
      ]
    },
    {
      section: 'Boshqaruv',
      items: [
        { to: '/admin/reports',     icon: Download,      label: 'Hisobotlar' },
        { to: '/admin/indicators',  icon: CheckSquare,   label: 'Indikatorlar' },
        { to: '/admin/departments', icon: Building2,     label: 'Kafedralar' },
        { to: '/admin/users',       icon: Settings,      label: 'Foydalanuvchilar' },
      ]
    },
    {
      section: 'Muloqot & Hisob',
      items: [
        { to: '/admin/messages', icon: MessageSquare, label: 'Xabarlar', badge: true },
        { to: '/admin/profile',  icon: Settings,      label: 'Profil' },
      ]
    },
  ],

  kafedra_mudiri: [
    {
      section: 'Asosiy',
      items: [
        { to: '/kafedra', icon: LayoutDashboard, label: 'Bosh sahifa', exact: true },
      ]
    },
    {
      section: 'Monitoring',
      items: [
        { to: '/kafedra/matrix',   icon: Table2, label: 'KPI Matritsa' },
        { to: '/kafedra/teachers', icon: Users,  label: "O'qituvchilar" },
        { to: '/kafedra/rating',   icon: Award,  label: 'Reyting' },
      ]
    },
    {
      section: 'Faoliyat',
      items: [
        { to: '/kafedra/tasks',  icon: Crown,     label: 'Kafedra ustamasi' },
        { to: '/kafedra/report', icon: BarChart3, label: 'Hisobot' },
      ]
    },
    {
      section: 'Muloqot & Hisob',
      items: [
        { to: '/kafedra/messages', icon: MessageSquare, label: 'Xabarlar', badge: true },
        { to: '/kafedra/profile',  icon: Settings,      label: 'Profil' },
      ]
    },
  ],

  teacher: [
    {
      section: 'Asosiy',
      items: [
        { to: '/teacher', icon: LayoutDashboard, label: 'Bosh sahifa', exact: true },
      ]
    },
    {
      section: 'KPI',
      items: [
        { to: '/teacher/kpi',   icon: TrendingUp, label: 'Mening KPI' },
        { to: '/teacher/bonus', icon: Star,       label: 'Bonus indikatorlar' },
      ]
    },
    {
      section: 'Faoliyat',
      items: [
        { to: '/teacher/apps',     icon: ClipboardList, label: 'Arizalarim' },
        { to: '/teacher/articles', icon: BookOpen,      label: 'Maqolalarim' },
        { to: '/teacher/quizzes',  icon: Brain,         label: 'Testlarim' },
        { to: '/teacher/tasks',    icon: CheckSquare,   label: 'Vazifalarim' },
      ]
    },
    {
      section: 'Muloqot & Hisob',
      items: [
        { to: '/teacher/messages', icon: MessageSquare, label: 'Xabarlar', badge: true },
        { to: '/teacher/profile',  icon: Settings,      label: 'Profil' },
      ]
    },
  ],
}

const ROLE_META = {
  admin:          { label: "Ta'lim sifat xodimi", color: '#ef4444', bg: 'rgba(239,68,68,0.15)',  dot: '#ef4444' },
  kafedra_mudiri: { label: 'Kafedra mudiri',       color: '#3b82f6', bg: 'rgba(59,130,246,0.15)', dot: '#3b82f6' },
  teacher:        { label: "O'qituvchi",           color: '#10b981', bg: 'rgba(16,185,129,0.15)', dot: '#10b981' },
}

const DAYS_UZ = ['Yakshanba','Dushanba','Seshanba','Chorshanba','Payshanba','Juma','Shanba']
const MONTHS_UZ = ['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr']

/* ─── Sidebar styles ─────────────────────────────────────────────── */
const SB_STYLES = `
  .sb-nav::-webkit-scrollbar { width: 4px; }
  .sb-nav::-webkit-scrollbar-track { background: transparent; }
  .sb-nav::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.25); border-radius: 10px; }
  .sb-nav::-webkit-scrollbar-thumb:hover { background: rgba(99,102,241,0.45); }

  .nav-item {
    display: flex; align-items: center; gap: 10px;
    padding: 9px 12px; border-radius: 11px;
    font-size: 13.5px; font-weight: 500;
    text-decoration: none; cursor: pointer;
    transition: background 0.18s, color 0.18s, transform 0.12s;
    color: rgba(148,163,184,0.85);
    position: relative;
  }
  .nav-item:hover {
    background: rgba(255,255,255,0.07);
    color: rgba(226,232,240,0.95);
    transform: translateX(2px);
  }
  .nav-item-active {
    background: linear-gradient(135deg,rgba(99,102,241,0.22),rgba(139,92,246,0.14)) !important;
    color: white !important;
    border: 1px solid rgba(99,102,241,0.28);
    box-shadow: 0 2px 12px rgba(99,102,241,0.18), inset 0 1px 0 rgba(255,255,255,0.06);
  }
  .nav-item-active::before {
    content:'';
    position:absolute; left:-1px; top:20%; height:60%;
    width:3px; border-radius:0 3px 3px 0;
    background:linear-gradient(180deg,#818cf8,#a78bfa);
    box-shadow: 0 0 8px rgba(129,140,248,0.7);
  }
  .nav-item:active { transform: translateX(1px) scale(0.99); }

  .topbar-search:focus {
    outline: none;
    border-color: #818cf8 !important;
    box-shadow: 0 0 0 3px rgba(129,140,248,0.15) !important;
  }
  .topbar-search { transition: border-color 0.2s, box-shadow 0.2s; }

  .collapse-btn:hover { background: rgba(99,102,241,0.1) !important; color: #818cf8 !important; }
  .collapse-btn { transition: background 0.15s, color 0.15s; }

  .logout-btn:hover { background: rgba(239,68,68,0.1) !important; color: #f87171 !important; }
  .logout-btn { transition: background 0.18s, color 0.18s, transform 0.12s; }
  .logout-btn:hover { transform: translateX(2px); }

  @keyframes badgePulse {
    0%,100% { box-shadow: 0 0 0 0 rgba(239,68,68,0.5); }
    50%      { box-shadow: 0 0 0 4px rgba(239,68,68,0); }
  }
  @keyframes sbFadeIn {
    from { opacity:0; transform:translateX(-8px); }
    to   { opacity:1; transform:translateX(0); }
  }
`

/* ═══════════════════════════════════════════════════════════════════
   ASOSIY LAYOUT
══════════════════════════════════════════════════════════════════ */
export default function MainLayout({ role }) {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [unread,    setUnread]    = useState(0)
  const [collapsed, setCollapsed] = useState(false)
  const [now,       setNow]       = useState(new Date())

  useEffect(() => {
    messagesAPI.unreadCount().then(r => setUnread(r.data?.data?.count || 0)).catch(() => {})
    const ti = setInterval(() => {
      messagesAPI.unreadCount().then(r => setUnread(r.data?.data?.count || 0)).catch(() => {})
    }, 30000)
    return () => clearInterval(ti)
  }, [])

  useEffect(() => {
    const ti = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(ti)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
    toast.success("Tizimdan chiqildi")
  }

  const navSections  = NAV[role] || []
  const initials     = user?.full_name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'U'
  const roleMeta     = ROLE_META[role] || ROLE_META.teacher
  const dateStr      = `${DAYS_UZ[now.getDay()]}, ${now.getDate()} ${MONTHS_UZ[now.getMonth()]}`

  return (
    <div style={{ display:'flex', height:'100vh', background:'#eef0f7', fontFamily:"'Inter','Segoe UI',sans-serif", overflow:'hidden' }}>
      <style>{SB_STYLES}</style>

      {/* ══════════════════════════════════════════════
          SIDEBAR
      ══════════════════════════════════════════════ */}
      <aside style={{
        width: collapsed ? 68 : 252,
        minWidth: collapsed ? 68 : 252,
        display: 'flex', flexDirection: 'column',
        background: 'linear-gradient(180deg,#0d1117 0%,#0f1525 50%,#0d1020 100%)',
        borderRight: '1px solid rgba(255,255,255,0.06)',
        boxShadow: '4px 0 24px rgba(0,0,0,0.22)',
        transition: 'width 0.28s cubic-bezier(0.4,0,0.2,1), min-width 0.28s cubic-bezier(0.4,0,0.2,1)',
        overflow: 'hidden',
        zIndex: 40,
      }}>

        {/* ── Logo ── */}
        <div style={{
          padding: collapsed ? '20px 14px' : '20px 18px',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          display: 'flex', alignItems: 'center', gap: 12,
          background: 'rgba(99,102,241,0.06)',
        }}>
          <div style={{
            width: 38, height: 38, borderRadius: 12, flexShrink: 0,
            background: 'linear-gradient(135deg,#4f46e5,#7c3aed)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 14px rgba(99,102,241,0.5)',
          }}>
            <GraduationCap size={19} color="white" />
          </div>
          {!collapsed && (
            <div style={{ animation: 'sbFadeIn 0.22s ease' }}>
              <div style={{ color: 'white', fontWeight: 800, fontSize: 15, letterSpacing: '-0.3px', lineHeight: 1 }}>KPI</div>
              <div style={{ color: 'rgba(167,139,250,0.75)', fontSize: 10, fontWeight: 600, letterSpacing: '0.8px', textTransform: 'uppercase', marginTop: 2 }}>Platform</div>
            </div>
          )}
        </div>

        {/* ── User info ── */}
        <div style={{
          padding: collapsed ? '14px 15px' : '14px 16px',
          borderBottom: '1px solid rgba(255,255,255,0.05)',
          display: 'flex', alignItems: 'center', gap: 10,
          background: 'rgba(255,255,255,0.02)',
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10, flexShrink: 0,
            background: `linear-gradient(135deg,${roleMeta.color}cc,${roleMeta.color}88)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 800, color: 'white',
            boxShadow: `0 3px 10px ${roleMeta.color}44`,
            border: `1px solid ${roleMeta.color}44`,
          }}>
            {initials}
          </div>
          {!collapsed && (
            <div style={{ flex: 1, minWidth: 0, animation: 'sbFadeIn 0.22s ease' }}>
              <div style={{ color: 'rgba(241,245,249,0.92)', fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.full_name}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3 }}>
                <div style={{ width: 5, height: 5, borderRadius: '50%', background: roleMeta.dot, flexShrink: 0 }} />
                <span style={{ color: 'rgba(148,163,184,0.7)', fontSize: 10, fontWeight: 600 }}>{roleMeta.label}</span>
              </div>
            </div>
          )}
        </div>

        {/* ── Navigation ── */}
        <nav className="sb-nav" style={{ flex: 1, overflowY: 'auto', padding: collapsed ? '10px 8px' : '10px 10px' }}>
          {navSections.map((section, si) => (
            <div key={si} style={{ marginBottom: 8 }}>
              {!collapsed && (
                <div style={{
                  padding: '8px 12px 4px',
                  fontSize: 10, fontWeight: 700, letterSpacing: '0.9px', textTransform: 'uppercase',
                  color: 'rgba(100,116,139,0.6)',
                }}>
                  {section.section}
                </div>
              )}
              {collapsed && si > 0 && (
                <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', margin: '8px 0' }} />
              )}
              {section.items.map(({ to, icon: Icon, label, exact, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={exact}
                  className={({ isActive }) =>
                    isActive ? 'nav-item nav-item-active' : 'nav-item'
                  }
                  title={collapsed ? label : undefined}
                  style={{ justifyContent: collapsed ? 'center' : 'flex-start' }}
                >
                  <Icon size={17} style={{ flexShrink: 0 }} />
                  {!collapsed && (
                    <>
                      <span style={{ flex: 1 }}>{label}</span>
                      {badge && unread > 0 && (
                        <span style={{
                          background: '#ef4444', color: 'white',
                          fontSize: 10, fontWeight: 800, borderRadius: 999,
                          minWidth: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center',
                          padding: '0 5px',
                          animation: 'badgePulse 2s infinite',
                        }}>
                          {unread > 9 ? '9+' : unread}
                        </span>
                      )}
                    </>
                  )}
                  {collapsed && badge && unread > 0 && (
                    <div style={{
                      position: 'absolute', top: 6, right: 6,
                      width: 7, height: 7, borderRadius: '50%', background: '#ef4444',
                      animation: 'badgePulse 2s infinite',
                    }} />
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        {/* ── Logout ── */}
        <div style={{
          padding: collapsed ? '12px 15px' : '12px 16px',
          borderTop: '1px solid rgba(255,255,255,0.05)',
          background: 'rgba(0,0,0,0.15)',
        }}>
          <button
            className="logout-btn"
            onClick={handleLogout}
            title={collapsed ? 'Chiqish' : undefined}
            style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 10,
              justifyContent: collapsed ? 'center' : 'flex-start',
              padding: '9px 12px', borderRadius: 11, border: 'none', cursor: 'pointer',
              background: 'rgba(239,68,68,0.06)', color: 'rgba(148,163,184,0.7)',
              fontSize: 13.5, fontWeight: 500,
            }}
          >
            <LogOut size={17} style={{ flexShrink: 0 }} />
            {!collapsed && <span>Chiqish</span>}
          </button>
        </div>
      </aside>

      {/* ══════════════════════════════════════════════
          MAIN AREA
      ══════════════════════════════════════════════ */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>

        {/* ── TOPBAR ── */}
        <header style={{
          height: 60, flexShrink: 0,
          background: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(226,232,240,0.8)',
          boxShadow: '0 1px 12px rgba(15,23,42,0.06)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 24px',
          position: 'sticky', top: 0, zIndex: 30,
        }}>

          {/* Sol: Collapse tugma + sana */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button
              className="collapse-btn"
              onClick={() => setCollapsed(!collapsed)}
              style={{
                width: 34, height: 34, borderRadius: 9, border: 'none', cursor: 'pointer',
                background: 'rgba(99,102,241,0.07)', color: '#6366f1',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <ChevronRight size={18} style={{ transition: 'transform 0.28s', transform: collapsed ? 'rotate(0deg)' : 'rotate(180deg)' }} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 999, background: 'rgba(241,245,249,0.8)', border: '1px solid #e2e8f0' }}>
              <Zap size={12} color="#8b5cf6" />
              <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>{dateStr}</span>
            </div>
          </div>

          {/* O'ng: xabarlar + avatar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>

            {/* Unread bell */}
            {unread > 0 && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '5px 12px', borderRadius: 999,
                background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)',
                cursor: 'pointer',
              }}
                onClick={() => navigate(`/${role}/messages`)}
              >
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#ef4444', animation: 'badgePulse 2s infinite' }} />
                <span style={{ fontSize: 12, fontWeight: 700, color: '#ef4444' }}>{unread} yangi xabar</span>
              </div>
            )}

            {/* Rol badge */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 7,
              padding: '5px 12px', borderRadius: 999,
              background: roleMeta.bg, border: `1px solid ${roleMeta.color}33`,
            }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: roleMeta.dot }} />
              <span style={{ fontSize: 12, fontWeight: 700, color: roleMeta.color }}>{roleMeta.label}</span>
            </div>

            {/* Avatar */}
            <div style={{
              width: 36, height: 36, borderRadius: 11, flexShrink: 0,
              background: `linear-gradient(135deg,${roleMeta.color}dd,${roleMeta.color}99)`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 13, fontWeight: 800, color: 'white',
              boxShadow: `0 3px 10px ${roleMeta.color}33`,
              border: `2px solid white`,
              cursor: 'pointer',
            }}
              onClick={() => navigate(`/${role}/profile`)}
              title={user?.full_name}
            >
              {initials}
            </div>
          </div>
        </header>

        {/* ── Page content ── */}
        <main style={{ flex: 1, overflowY: 'auto', padding: '24px' }}>
          <div key={location.pathname} style={{ animation: 'pageEnter 0.42s cubic-bezier(0.22,1,0.36,1) both' }}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
