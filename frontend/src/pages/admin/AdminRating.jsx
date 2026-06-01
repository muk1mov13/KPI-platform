import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { teachersAPI, deptsAPI } from '../../api'
import { useKpiStore, MONTHS } from '../../store/kpiStore'
import { useAuthStore } from '../../store/authStore'
import { LoadingPage, GradeBadge, ScoreDial } from '../../components/common/UI'
import {
  Award, Filter, TrendingUp, TrendingDown, Minus,
  Calendar, Globe, BarChart3, ChevronDown, X,
  Medal, Trophy, Sparkles
} from 'lucide-react'

/* ─── Rank badge ─────────────────────────────────────────────────── */
function RankBadge({ rank }) {
  if (rank === 1) return (
    <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg,#f59e0b,#fbbf24)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(245,158,11,0.4)' }}>
      <Trophy size={14} color="white" />
    </div>
  )
  if (rank === 2) return (
    <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg,#94a3b8,#cbd5e1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Medal size={14} color="white" />
    </div>
  )
  if (rank === 3) return (
    <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg,#f97316,#fb923c)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Medal size={14} color="white" />
    </div>
  )
  return (
    <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: '#64748b' }}>
      {rank}
    </div>
  )
}

/* ─── Trend tugma ────────────────────────────────────────────────── */
function TrendBtn({ trend, onShow, trend_text }) {
  const cfg = {
    up:     { icon: TrendingUp,   bg: '#f0fdf4', border: '#bbf7d0', color: '#059669', label: 'O\'sish' },
    down:   { icon: TrendingDown, bg: '#fef2f2', border: '#fecaca', color: '#dc2626', label: 'Pasayish' },
    stable: { icon: Minus,        bg: '#f8fafc', border: '#e2e8f0', color: '#64748b', label: 'Barqaror' },
  }
  const c = cfg[trend] || cfg.stable
  const Icon = c.icon
  return (
    <button
      onClick={() => onShow({ trend, trend_text })}
      title="Bosing — izoh ko'rish"
      style={{
        display: 'flex', alignItems: 'center', gap: 5,
        padding: '5px 10px', borderRadius: 8, border: `1.5px solid ${c.border}`,
        background: c.bg, color: c.color, cursor: 'pointer',
        fontSize: 11, fontWeight: 700, transition: 'opacity 0.15s',
      }}
      onMouseEnter={e => e.currentTarget.style.opacity = '0.8'}
      onMouseLeave={e => e.currentTarget.style.opacity = '1'}
    >
      <Icon size={12} />
      {c.label}
    </button>
  )
}

/* ─── Score kolonnasi ────────────────────────────────────────────── */
function ScoreCell({ value, max = 50 }) {
  const v = value || 0
  const color = v > 0 ? '#059669' : v < 0 ? '#dc2626' : '#94a3b8'
  const barPct = Math.min(100, (Math.abs(v) / max) * 100)
  const label = v > 0 ? `+${v.toFixed(1)}%` : `${v.toFixed(1)}%`
  return (
    <div style={{ minWidth: 64 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color, marginBottom: 4 }}>
        {label}
      </div>
      <div style={{ height: 4, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${barPct}%`, background: color, borderRadius: 2, transition: 'width 0.4s' }} />
      </div>
    </div>
  )
}

/* ─── Trend Modal ────────────────────────────────────────────────── */
function TrendModal({ data, onClose }) {
  if (!data) return null
  const cfg = {
    up:     { icon: TrendingUp,   bg: '#f0fdf4', border: '#bbf7d0', color: '#059669', title: "Ko'tarilish tendensiyasi" },
    down:   { icon: TrendingDown, bg: '#fef2f2', border: '#fecaca', color: '#dc2626', title: 'Pasayish tendensiyasi' },
    stable: { icon: Minus,        bg: '#f8fafc', border: '#e2e8f0', color: '#64748b', title: 'Barqaror holat' },
  }
  const c = cfg[data.trend] || cfg.stable
  const Icon = c.icon

  return createPortal(
    <div style={{
      position: 'fixed', inset: 0, zIndex: 50,
      background: 'rgba(15,23,42,0.5)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }} onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'white', borderRadius: 20, padding: '28px',
          maxWidth: 440, width: '100%',
          boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
          animation: 'modalIn 0.2s ease',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h3 style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>📊 Trend tahlili</h3>
          <button onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, padding: 8, cursor: 'pointer' }}>
            <X size={16} color="#64748b" />
          </button>
        </div>

        <div style={{
          display: 'flex', alignItems: 'center', gap: 14,
          padding: '16px', borderRadius: 14,
          background: c.bg, border: `1.5px solid ${c.border}`,
          marginBottom: 16,
        }}>
          <div style={{
            width: 48, height: 48, borderRadius: 12,
            background: 'white', border: `1px solid ${c.border}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon size={22} color={c.color} />
          </div>
          <div>
            <p style={{ fontSize: 15, fontWeight: 800, color: c.color, margin: 0 }}>{c.title}</p>
            <p style={{ fontSize: 12, color: '#64748b', margin: '2px 0 0' }}>AI tahlili asosida</p>
          </div>
        </div>

        <p style={{
          fontSize: 14, color: '#374151', lineHeight: 1.7,
          background: '#f8fafc', borderRadius: 12, padding: '14px 16px',
          margin: '0 0 20px',
        }}>
          {data.trend_text || "Bu o'qituvchi uchun trend ma'lumoti mavjud emas."}
        </p>

        <button
          onClick={onClose}
          style={{
            width: '100%', padding: '12px', borderRadius: 12, border: 'none',
            background: 'linear-gradient(135deg,#1e1b4b,#312e81)',
            color: 'white', fontWeight: 700, fontSize: 14, cursor: 'pointer',
          }}
        >
          Yopish
        </button>
      </div>
    </div>,
    document.body
  )
}

/* ─── FilterSelect ───────────────────────────────────────────────── */
function FilterSelect({ value, onChange, children, width = 160 }) {
  return (
    <div style={{ position: 'relative', width }}>
      <select value={value} onChange={onChange} style={{
        width: '100%', appearance: 'none',
        padding: '9px 34px 9px 12px',
        borderRadius: 12, fontSize: 13, fontWeight: 600,
        background: 'white', color: '#334155',
        border: '1.5px solid #dbe3f1', outline: 'none', cursor: 'pointer',
      }}>
        {children}
      </select>
      <ChevronDown size={13} color="#94a3b8" style={{
        position: 'absolute', right: 10, top: '50%',
        transform: 'translateY(-50%)', pointerEvents: 'none',
      }} />
    </div>
  )
}

/* ─── Asosiy sahifa ──────────────────────────────────────────────── */
export default function AdminRating() {
  const { currentYear, currentMonth, setYear, setMonth } = useKpiStore()
  const { role, departmentId, departmentName } = useAuthStore()
  const isMudiri = role === 'kafedra_mudiri'

  const [data,        setData]       = useState([])
  const [depts,       setDepts]      = useState([])
  const [deptId,      setDeptId]     = useState(isMudiri ? String(departmentId || '') : '')
  const [ttype,       setTtype]      = useState('')
  const [loading,     setLoading]    = useState(true)
  const [mode,        setMode]       = useState('monthly')
  const [trendModal,  setTrendModal] = useState(null)

  useEffect(() => { if (!isMudiri) deptsAPI.list().then(r => setDepts(r.data.data || [])) }, [])
  useEffect(() => { fetchRating() }, [currentYear, currentMonth, deptId, ttype, mode])

  const fetchRating = async () => {
    setLoading(true)
    try {
      const params = { department_id: deptId || undefined, teacher_type: ttype || undefined }
      let res
      if (mode === 'monthly')      res = await teachersAPI.ratingList({ ...params, year: currentYear, month: currentMonth })
      else if (mode === 'yearly')  res = await teachersAPI.ratingYearly({ ...params, year: currentYear })
      else                         res = await teachersAPI.ratingOverall(params)
      setData(res.data.data || [])
    } finally { setLoading(false) }
  }

  const MODES = [
    { key: 'monthly', label: 'Oylik',  icon: Calendar  },
    { key: 'yearly',  label: 'Yillik', icon: BarChart3  },
    { key: 'overall', label: 'Umumiy', icon: Globe      },
  ]

  const subtitle =
    mode === 'monthly' ? `${MONTHS[currentMonth]} ${currentYear}`
    : mode === 'yearly' ? `${currentYear} yil`
    : 'Barcha davrlar'

  if (loading) return <LoadingPage />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#312e81 55%,#7c3aed 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(196,181,253,0.35)',
        boxShadow: '0 20px 48px rgba(49,46,129,0.34)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'rgba(255,255,255,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Award size={24} color="white" />
          </div>
          <div>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999,
              background: 'rgba(255,255,255,0.1)', padding: '5px 10px',
              fontSize: 11, fontWeight: 700, color: '#e0e7ff', marginBottom: 8,
            }}>
              <Sparkles size={12} />
              Premium Rating
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0 }}>Reyting</h1>
            <p style={{ fontSize: 13, color: 'rgba(199,210,254,0.7)', margin: 0 }}>{subtitle} · {data.length} ta o'qituvchi</p>
          </div>
        </div>

        {/* Mode tabs */}
        <div style={{ display: 'flex', gap: 6, background: 'rgba(0,0,0,0.2)', borderRadius: 12, padding: 4 }}>
          {MODES.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setMode(key)}
              style={{
                display: 'flex', alignItems: 'center', gap: 7,
                padding: '8px 16px', borderRadius: 9, border: 'none',
                background: mode === key ? 'white' : 'transparent',
                color: mode === key ? '#4f46e5' : 'rgba(255,255,255,0.7)',
                fontWeight: 700, fontSize: 13, cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: mode === key ? '0 2px 8px rgba(0,0,0,0.1)' : 'none',
              }}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Filtrlar ── */}
      <div style={{
        background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)', borderRadius: 18, padding: '14px 18px',
        border: '1.5px solid #eef2ff',
        boxShadow: '0 10px 26px rgba(15,23,42,0.06)',
        display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10,
      }}>
        <Filter size={15} color="#94a3b8" />

        {mode === 'monthly' && (
          <FilterSelect width={140} value={currentMonth} onChange={e => setMonth(+e.target.value)}>
            {MONTHS.slice(1).map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
          </FilterSelect>
        )}
        {mode !== 'overall' && (
          <FilterSelect width={100} value={currentYear} onChange={e => setYear(+e.target.value)}>
            {[2024,2025,2026].map(y => <option key={y} value={y}>{y}</option>)}
          </FilterSelect>
        )}
        {isMudiri ? (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '9px 14px', borderRadius: 10,
            background: '#eff6ff', border: '1.5px solid #bfdbfe',
            fontSize: 13, fontWeight: 700, color: '#1d4ed8',
          }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#3b82f6', display: 'inline-block' }} />
            {departmentName || 'Kafedrangiz'}
          </div>
        ) : (
          <FilterSelect width={210} value={deptId} onChange={e => setDeptId(e.target.value)}>
            <option value="">Barcha kafedralar</option>
            {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </FilterSelect>
        )}
        <FilterSelect width={140} value={ttype} onChange={e => setTtype(e.target.value)}>
          <option value="">Barcha tur</option>
          <option value="shtat">Shtat</option>
          <option value="soatbay">Soatbay</option>
        </FilterSelect>

        {/* Mode badge */}
        <div style={{
          marginLeft: 'auto', padding: '6px 14px', borderRadius: 8,
          background: '#f5f3ff', border: '1px solid #ddd6fe',
          fontSize: 12, fontWeight: 700, color: '#6d28d9',
        }}>
          {MODES.find(m => m.key === mode)?.label} reyting
        </div>
      </div>

      {/* ── Bo'sh holat ── */}
      {data.length === 0 ? (
        <div style={{
          background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)', borderRadius: 22, padding: '60px 20px',
          border: '1.5px solid #eef2ff', textAlign: 'center',
          boxShadow: '0 12px 30px rgba(15,23,42,0.06)',
        }}>
          <div style={{
            width: 64, height: 64, borderRadius: 16, background: '#f5f3ff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px',
          }}>
            <Award size={28} color="#8b5cf6" />
          </div>
          <p style={{ fontSize: 16, fontWeight: 700, color: '#374151', margin: '0 0 6px' }}>Natijalar yo'q</p>
          <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>Bu davr uchun KPI hisoblanmagan</p>
        </div>
      ) : (

        /* ── Jadval ── */
        <div style={{
          background: 'white', borderRadius: 22,
          border: '1.5px solid #eef2ff',
          boxShadow: '0 12px 30px rgba(15,23,42,0.07)',
          overflow: 'hidden',
        }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                  {[
                    { label: '#',               w: 50,  center: true  },
                    { label: 'O\'qituvchi',      w: 200, center: false },
                    { label: 'Kafedra',          w: 160, center: false },
                    { label: 'Tur',              w: 90,  center: true  },
                    { label: 'W1 (O\'quv)',      w: 90,  center: true  },
                    { label: 'W2 (Ilmiy)',       w: 90,  center: true  },
                    { label: 'W3 (Ustoz)',       w: 90,  center: true  },
                    { label: 'Jami foiz (%)',     w: 110, center: true  },
                    { label: 'Baho',             w: 90,  center: true  },
                    { label: 'Trend',            w: 100, center: true  },
                    ...(mode !== 'monthly' ? [{ label: 'Oylar', w: 70, center: true }] : []),
                  ].map(({ label, w, center }) => (
                    <th key={label} style={{
                      padding: '13px 14px', textAlign: center ? 'center' : 'left',
                      fontSize: 11, fontWeight: 700, color: '#64748b',
                      textTransform: 'uppercase', letterSpacing: '0.5px',
                      whiteSpace: 'nowrap', minWidth: w,
                    }}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((r, idx) => (
                  <tr key={r.teacher_id} style={{
                    borderBottom: '1px solid #f1f5f9',
                    background: idx % 2 === 0 ? 'white' : '#fafafa',
                    transition: 'background 0.12s',
                  }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'}
                    onMouseLeave={e => e.currentTarget.style.background = idx % 2 === 0 ? 'white' : '#fafafa'}
                  >
                    {/* Rank */}
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', justifyContent: 'center' }}>
                        <RankBadge rank={r.rank} />
                      </div>
                    </td>

                    {/* Ism */}
                    <td style={{ padding: '12px 14px' }}>
                      <p style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', margin: 0, maxWidth: 190, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.full_name}
                      </p>
                    </td>

                    {/* Kafedra */}
                    <td style={{ padding: '12px 14px' }}>
                      <p style={{ fontSize: 12, color: '#64748b', margin: 0, maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.department_name}
                      </p>
                    </td>

                    {/* Tur */}
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <span style={{
                        fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 6,
                        background: r.teacher_type === 'shtat' ? '#eff6ff' : '#fdf4ff',
                        color:      r.teacher_type === 'shtat' ? '#1d4ed8' : '#7e22ce',
                        border:     `1px solid ${r.teacher_type === 'shtat' ? '#bfdbfe' : '#e9d5ff'}`,
                      }}>
                        {r.teacher_type === 'shtat' ? 'Shtat' : 'Soatbay'}
                      </span>
                    </td>

                    {/* W1 */}
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <ScoreCell value={r.w1_score} max={35} />
                    </td>

                    {/* W2 */}
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <ScoreCell value={r.w2_score} max={10} />
                    </td>

                    {/* W3 */}
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <ScoreCell value={r.w3_score} max={20} />
                    </td>

                    {/* Jami */}
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                        <ScoreDial score={r.total_score} size={36} />
                        <span style={{
                          fontSize: 15, fontWeight: 800,
                          color: r.total_score > 0 ? '#059669' : r.total_score < 0 ? '#dc2626' : '#6b7280'
                        }}>
                          {r.total_score > 0 ? `+${r.total_score?.toFixed(1)}` : r.total_score?.toFixed(1)}%
                        </span>
                      </div>
                    </td>

                    {/* Baho */}
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <GradeBadge grade={r.grade} />
                    </td>

                    {/* Trend */}
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <TrendBtn trend={r.trend} trend_text={r.trend_text} onShow={setTrendModal} />
                    </td>

                    {/* Oylar */}
                    {mode !== 'monthly' && (
                      <td style={{ padding: '12px 14px', textAlign: 'center', fontSize: 12, color: '#64748b' }}>
                        {r.months_count || r.total_months || '—'} ta
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Trend Modal ── */}
      <TrendModal data={trendModal} onClose={() => setTrendModal(null)} />
    </div>
  )
}
