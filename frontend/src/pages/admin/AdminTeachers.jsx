import { useEffect, useState } from 'react'
import { teachersAPI, deptsAPI } from '../../api'
import { LoadingPage } from '../../components/common/UI'
import { Users, Search, UserCheck, UserX, GraduationCap, Building2, ChevronDown, SlidersHorizontal, Sparkles } from 'lucide-react'

/* ─── Avatar initials ──────────────────────────────────────────────── */
const AVATAR_GRADIENTS = [
  'linear-gradient(135deg,#6366f1,#8b5cf6)',
  'linear-gradient(135deg,#3b82f6,#6366f1)',
  'linear-gradient(135deg,#10b981,#059669)',
  'linear-gradient(135deg,#f59e0b,#ef4444)',
  'linear-gradient(135deg,#8b5cf6,#ec4899)',
  'linear-gradient(135deg,#0ea5e9,#6366f1)',
]

function getGradient(name = '') {
  let hash = 0
  for (const c of name) hash = c.charCodeAt(0) + ((hash << 5) - hash)
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length]
}

function initials(name = '') {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
}

/* ─── Kichik komponentlar ─────────────────────────────────────────── */
function StatBadge({ icon: Icon, label, value, color, delay = 0 }) {
  const colors = {
    blue:   { bg: '#eff6ff', border: '#bfdbfe', glow: 'rgba(59,130,246,0.16)',  grad: 'linear-gradient(135deg,#3b82f6,#6366f1)' },
    green:  { bg: '#f0fdf4', border: '#bbf7d0', glow: 'rgba(16,185,129,0.16)', grad: 'linear-gradient(135deg,#10b981,#059669)' },
    purple: { bg: '#f5f3ff', border: '#ddd6fe', glow: 'rgba(139,92,246,0.16)', grad: 'linear-gradient(135deg,#8b5cf6,#6d28d9)' },
  }
  const p = colors[color] || colors.blue
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)', border: `1.5px solid ${p.border}`,
      borderRadius: 16, padding: '14px 18px', flex: 1, minWidth: 120,
      boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
      transition: 'transform 0.18s, box-shadow 0.18s',
      animation: `cardEnter 0.4s cubic-bezier(0.22,1,0.36,1) ${delay}ms both`,
    }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 10px 28px ${p.glow}` }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(15,23,42,0.06)' }}
    >
      <div style={{
        width: 42, height: 42, borderRadius: 11,
        background: p.grad,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: `0 4px 12px ${p.glow}`,
        flexShrink: 0,
      }}>
        <Icon size={20} color="white" />
      </div>
      <div>
        <div style={{ fontSize: 26, fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 3, fontWeight: 500 }}>{label}</div>
      </div>
    </div>
  )
}

function SelectBox({ value, onChange, children, width = 180 }) {
  return (
    <div style={{ position: 'relative', width }}>
      <select value={value} onChange={onChange} style={{
        width: '100%', appearance: 'none',
        padding: '10px 36px 10px 14px',
        borderRadius: 12, fontSize: 13, fontWeight: 600,
        background: 'white', color: '#334155',
        border: '1.5px solid #dbe3f1', outline: 'none', cursor: 'pointer',
      }}>
        {children}
      </select>
      <ChevronDown size={14} color="#94a3b8" style={{
        position: 'absolute', right: 10, top: '50%',
        transform: 'translateY(-50%)', pointerEvents: 'none',
      }} />
    </div>
  )
}

function TeacherCard({ t }) {
  const isShtat = t.teacher_type === 'shtat'

  return (
    <div style={{
      background: 'white', borderRadius: 18,
      border: '1.5px solid #f1f5f9',
      padding: '20px', cursor: 'default',
      transition: 'box-shadow 0.2s, transform 0.15s, border-color 0.2s',
      boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
    }}
      onMouseEnter={e => {
        e.currentTarget.style.boxShadow = '0 8px 28px rgba(99,102,241,0.12)'
        e.currentTarget.style.borderColor = '#c7d2fe'
        e.currentTarget.style.transform = 'translateY(-2px)'
      }}
      onMouseLeave={e => {
        e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.05)'
        e.currentTarget.style.borderColor = '#f1f5f9'
        e.currentTarget.style.transform = 'translateY(0)'
      }}
    >
      {/* Top row */}
      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', marginBottom: 14 }}>
        {/* Avatar */}
        <div style={{
          width: 52, height: 52, borderRadius: 14, flexShrink: 0,
          background: getGradient(t.full_name),
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 17, fontWeight: 800, color: 'white',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        }}>
          {initials(t.full_name)}
        </div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{
            fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>{t.full_name}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 3 }}>
            <Building2 size={11} color="#94a3b8" />
            <p style={{ fontSize: 11, color: '#94a3b8', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {t.department_name}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            <span style={{
              fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 6,
              background: isShtat ? '#eff6ff' : '#fdf4ff',
              color: isShtat ? '#1d4ed8' : '#7e22ce',
              border: `1px solid ${isShtat ? '#bfdbfe' : '#e9d5ff'}`,
            }}>
              {isShtat ? 'Shtat' : 'Soatbay'}
            </span>
            {t.academic_degree && (
              <span style={{
                fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 6,
                background: '#f8fafc', color: '#475569',
                border: '1px solid #e2e8f0',
              }}>
                {t.academic_degree}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Divider */}
      <div style={{ height: 1, background: '#f1f5f9', marginBottom: 12 }} />

      {/* Bottom row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div style={{
          background: '#f8fafc', borderRadius: 10, padding: '10px 12px',
        }}>
          <p style={{ fontSize: 10, color: '#94a3b8', margin: '0 0 2px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Xodim ID
          </p>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#374151', margin: 0 }}>
            {t.employee_id || '—'}
          </p>
        </div>
      </div>
    </div>
  )
}

/* ─── Asosiy sahifa ───────────────────────────────────────────────── */
export default function AdminTeachers() {
  const [teachers, setTeachers] = useState([])
  const [depts, setDepts] = useState([])
  const [deptId, setDeptId] = useState('')
  const [ttype, setTtype] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => { deptsAPI.list().then(r => setDepts(r.data.data || [])) }, [])
  useEffect(() => { fetchTeachers() }, [deptId, ttype])

  const fetchTeachers = async () => {
    setLoading(true)
    try {
      const { data } = await teachersAPI.list({
        department_id: deptId || undefined,
        teacher_type: ttype || undefined,
      })
      setTeachers(Array.isArray(data) ? data : (data?.data || []))
    } finally { setLoading(false) }
  }

  const filtered = teachers.filter(t =>
    !search || t.full_name?.toLowerCase().includes(search.toLowerCase())
  )

  const shtat = teachers.filter(t => t.teacher_type === 'shtat').length
  const soatbay = teachers.filter(t => t.teacher_type === 'soatbay').length

  if (loading) return <LoadingPage />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Header ── */}
      <div style={{
        background: 'linear-gradient(130deg, #0f172a 0%, #312e81 55%, #7c3aed 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(196,181,253,0.35)',
        boxShadow: '0 20px 48px rgba(49,46,129,0.34)',
        display: 'flex', alignItems: 'center', gap: 14,
      }}>
        <div style={{
          width: 44, height: 44, borderRadius: 12,
          background: 'rgba(255,255,255,0.15)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <GraduationCap size={24} color="white" />
        </div>
        <div>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999,
            background: 'rgba(255,255,255,0.1)', padding: '5px 10px',
            fontSize: 11, fontWeight: 700, color: '#e0e7ff', marginBottom: 8,
          }}>
            <Sparkles size={12} />
            Premium Teachers
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0 }}>O'qituvchilar</h1>
          <p style={{ fontSize: 13, color: 'rgba(199,210,254,0.7)', margin: 0 }}>
            Jami {teachers.length} ta o'qituvchi
          </p>
        </div>
      </div>

      {/* ── Stat badges ── */}
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <StatBadge icon={Users}     label="Jami"    value={teachers.length} color="blue"   delay={0}   />
        <StatBadge icon={UserCheck} label="Shtat"   value={shtat}           color="green"  delay={60}  />
        <StatBadge icon={UserX}     label="Soatbay" value={soatbay}         color="purple" delay={120} />
      </div>

      {/* ── Filtr panel ── */}
      <div style={{
        background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)', borderRadius: 18, padding: '14px 18px',
        border: '1.5px solid #eef2ff',
        boxShadow: '0 10px 26px rgba(15,23,42,0.06)',
        display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10,
      }}>
        <SlidersHorizontal size={16} color="#94a3b8" />

        {/* Search */}
        <div style={{ position: 'relative', flex: '1 1 200px' }}>
          <Search size={14} color="#94a3b8" style={{
            position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
          }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Ism bo'yicha qidirish..."
            style={{
              width: '100%', boxSizing: 'border-box',
              padding: '10px 14px 10px 36px',
              borderRadius: 12, fontSize: 13,
              background: '#f8fafc', color: '#0f172a',
              border: '1.5px solid #dbe3f1', outline: 'none',
            }}
            onFocus={e => e.target.style.borderColor = '#a5b4fc'}
            onBlur={e => e.target.style.borderColor = '#dbe3f1'}
          />
        </div>

        <SelectBox value={deptId} onChange={e => setDeptId(e.target.value)} width={220}>
          <option value="">Barcha kafedralar</option>
          {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </SelectBox>

        <SelectBox value={ttype} onChange={e => setTtype(e.target.value)} width={140}>
          <option value="">Barcha tur</option>
          <option value="shtat">Shtat</option>
          <option value="soatbay">Soatbay</option>
        </SelectBox>

        {(search || deptId || ttype) && (
          <button
            onClick={() => { setSearch(''); setDeptId(''); setTtype('') }}
            style={{
              padding: '10px 14px', borderRadius: 10, border: '1.5px solid #fecaca',
              background: '#fef2f2', color: '#dc2626', fontSize: 12, fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Tozalash ✕
          </button>
        )}

        <div style={{ marginLeft: 'auto', fontSize: 13, color: '#64748b', fontWeight: 500 }}>
          {filtered.length} ta ko'rsatilmoqda
        </div>
      </div>

      {/* ── Teachers grid ── */}
      {filtered.length === 0 ? (
        <div style={{
          background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)', borderRadius: 22, padding: '60px 20px',
          border: '1.5px solid #eef2ff', textAlign: 'center',
          boxShadow: '0 12px 30px rgba(15,23,42,0.06)',
        }}>
          <div style={{
            width: 64, height: 64, borderRadius: 16, background: '#f1f5f9',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px',
          }}>
            <Users size={28} color="#94a3b8" />
          </div>
          <p style={{ fontSize: 16, fontWeight: 700, color: '#374151', margin: '0 0 6px' }}>
            O'qituvchi topilmadi
          </p>
          <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>
            Filtr yoki qidiruv parametrlarini o'zgartiring
          </p>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: 16,
        }}>
          {filtered.map(t => <TeacherCard key={t.id} t={t} />)}
        </div>
      )}
    </div>
  )
}
