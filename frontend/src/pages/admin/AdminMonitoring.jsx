import { useEffect, useState } from 'react'
import { monitoringAPI, indicatorsAPI, deptsAPI } from '../../api'
import { LoadingPage } from '../../components/common/UI'
import { useKpiStore } from '../../store/kpiStore'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, BarChart, Bar, Cell, ReferenceLine
} from 'recharts'
import {
  Brain, AlertTriangle, TrendingDown, Activity,
  ChevronDown, Zap, BarChart2, Flame, Sparkles
} from 'lucide-react'

/* ─── Konstanta ranglar ─────────────────────────────────────────── */
const LINE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#0ea5e9']

/* ─── Heatmap cell ──────────────────────────────────────────────── */
function HeatCell({ value }) {
  const pct = Math.min(Math.max(+value || 0, 0), 100)
  const { bg, text, label } =
    pct >= 80 ? { bg: 'linear-gradient(135deg,#064e3b,#065f46)', text: '#6ee7b7', label: '🟢' }
      : pct >= 60 ? { bg: 'linear-gradient(135deg,#78350f,#92400e)', text: '#fde68a', label: '🟡' }
        : pct >= 30 ? { bg: 'linear-gradient(135deg,#7c2d12,#991b1b)', text: '#fca5a5', label: '🟠' }
          : { bg: 'linear-gradient(135deg,#3b0764,#450a0a)', text: '#f9a8d4', label: '🔴' }

  return (
    <td style={{
      padding: '10px 14px', textAlign: 'center',
      background: bg, color: text, fontSize: 12, fontWeight: 700,
      borderRadius: 0,
    }}>
      {label} {pct}%
    </td>
  )
}

/* ─── Custom Tooltip ─────────────────────────────────────────────── */
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'rgba(15,23,42,0.95)', border: '1px solid rgba(99,102,241,0.3)',
      borderRadius: 12, padding: '12px 16px', backdropFilter: 'blur(8px)',
    }}>
      <p style={{ color: '#a5b4fc', fontSize: 12, fontWeight: 700, margin: '0 0 8px' }}>{label}</p>
      {payload.map((p, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: p.color }} />
          <span style={{ fontSize: 12, color: '#e2e8f0' }}>{p.name}:</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'white' }}>
            {p.value != null ? `${p.value}%` : "Yo'q"}
          </span>
        </div>
      ))}
    </div>
  )
}

/* ─── FilterSelect ──────────────────────────────────────────────── */
function FilterSelect({ value, onChange, children, width = 180 }) {
  return (
    <div style={{ position: 'relative', width }}>
      <select value={value} onChange={onChange} style={{
        width: '100%', appearance: 'none',
        padding: '9px 34px 9px 12px',
        borderRadius: 10, fontSize: 13, fontWeight: 500,
        background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.9)',
        border: '1px solid rgba(255,255,255,0.2)', outline: 'none', cursor: 'pointer',
      }}>
        {children}
      </select>
      <ChevronDown size={13} color="rgba(255,255,255,0.5)" style={{
        position: 'absolute', right: 10, top: '50%',
        transform: 'translateY(-50%)', pointerEvents: 'none',
      }} />
    </div>
  )
}

/* ─── Section Card ──────────────────────────────────────────────── */
function SectionCard({ title, icon: Icon, iconColor = '#6366f1', topRight, children }) {
  return (
    <div style={{
      background: 'linear-gradient(180deg, #ffffff 0%, #fcfcff 100%)', borderRadius: 22,
      border: '1.5px solid #eef2ff',
      boxShadow: '0 8px 28px rgba(15,23,42,0.08)',
      overflow: 'hidden',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '18px 22px', borderBottom: '1px solid #f1f5f9',
        background: 'linear-gradient(180deg,#f8fafc 0%,#f1f5f9 100%)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: `linear-gradient(135deg,${iconColor},${iconColor}bb)`,
            boxShadow: `0 3px 10px ${iconColor}33`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon size={18} color="white" />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 3, height: 16, borderRadius: 2, background: `linear-gradient(180deg,${iconColor},${iconColor}88)` }} />
            <h2 style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0 }}>{title}</h2>
          </div>
        </div>
        {topRight}
      </div>
      <div style={{ padding: '20px 22px' }}>{children}</div>
    </div>
  )
}

/* ─── Asosiy komponent ──────────────────────────────────────────── */
export default function AdminMonitoring() {
  const { currentYear, setYear } = useKpiStore()
  const [inds, setInds] = useState([])
  const [selInd, setSelInd] = useState('')
  const [depts, setDepts] = useState([])
  const [deptId, setDeptId] = useState('')
  const [series, setSeries] = useState([])
  const [allInds, setAllInds] = useState([])
  const [advice, setAdvice] = useState('')
  const [loading, setLoading] = useState(false)
  const [riskTeachers, setRiskTeachers] = useState([])

  useEffect(() => {
    indicatorsAPI.list().then(r => {
      const list = r.data.data || []
      setInds(list)
      if (list.length) setSelInd(list[0].id)
    })
    deptsAPI.list().then(r => setDepts(r.data.data || []))
  }, [])

  useEffect(() => { if (selInd) fetchByDept() }, [selInd, currentYear])
  useEffect(() => { fetchAllInds() }, [currentYear, deptId])

  const fetchByDept = async () => {
    setLoading(true)
    try {
      const { data } = await monitoringAPI.byDept({ indicator_id: selInd, year: currentYear })
      setSeries(data.data?.series || [])
      setAdvice(data.data?.ai_advice || '')
    } finally { setLoading(false) }
  }

  const fetchAllInds = async () => {
    try {
      const { data } = await monitoringAPI.allIndicators({ year: currentYear, department_id: deptId || undefined })
      setAllInds(data.data || [])
    } catch { }
  }

  const MONTHS_SHORT = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek']
  const lineData = MONTHS_SHORT.map((m, i) => {
    const row = { month: m }
    series.forEach(s => {
      const d = s.data?.find(x => x.month === i + 1)
      row[s.name.replace(' kafedrasi', '')] = d?.value
    })
    return row
  })

  // Bar chart uchun
  const barData = allInds.map(d => ({
    name: d.name?.length > 28 ? d.name.slice(0, 26) + '…' : d.name,
    fullName: d.name,
    percent: Math.round(d.percent || 0),
    sign: d.sign,
  }))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#312e81 58%,#6d28d9 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(196,181,253,0.35)',
        boxShadow: '0 20px 48px rgba(49,46,129,0.35)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'rgba(255,255,255,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Activity size={24} color="white" />
          </div>
          <div>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999,
              background: 'rgba(255,255,255,0.1)', padding: '5px 10px',
              fontSize: 11, fontWeight: 700, color: '#e0e7ff', marginBottom: 8,
            }}>
              <Sparkles size={12} />
              Premium Monitoring
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0 }}>Monitoring</h1>
            <p style={{ fontSize: 13, color: 'rgba(199,210,254,0.7)', margin: 0 }}>
              Grafik tahlil · AI monitoring · {currentYear} yil
            </p>
          </div>
        </div>
        <FilterSelect value={currentYear} onChange={e => setYear(+e.target.value)} width={110}>
          {[2024, 2025, 2026].map(y => <option style={{ color: '#000' }} key={y} value={y}>{y}</option>)}
        </FilterSelect>
      </div>

      {/* ── Xavf ostidagi o'qituvchilar ── */}
      {riskTeachers.length > 0 && (
        <div style={{
          background: 'linear-gradient(180deg, #fff7ed 0%, #fffbeb 100%)', border: '1.5px solid #fdba74',
          borderRadius: 18, padding: '18px 22px',
          boxShadow: '0 8px 22px rgba(251,146,60,0.16)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <AlertTriangle size={16} color="#ea580c" />
            <h2 style={{ fontSize: 13, fontWeight: 700, color: '#c2410c', margin: 0 }}>
              Xavf ostidagi o'qituvchilar — KPI pasaymoqda
            </h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px,1fr))', gap: 10 }}>
            {riskTeachers.map((t, i) => {
              const scores = t.history_scores || []
              const last = scores[scores.length - 1] || 0
              const first = scores[0] || 0
              const diff = last - first
              return (
                <div key={i} style={{
                  background: 'white', border: '1px solid #fecaca',
                  borderRadius: 12, padding: '12px 14px',
                  display: 'flex', alignItems: 'center', gap: 10,
                }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                    background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <TrendingDown size={16} color="#dc2626" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {t.teacher_name}
                    </p>
                    <p style={{ fontSize: 11, color: '#dc2626', margin: '2px 0 0', fontWeight: 600 }}>
                      {last}% ({diff >= 0 ? '+' : ''}{diff.toFixed(0)}%)
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Kafedra dinamikasi — Line Chart ── */}
      <SectionCard
        title="Indikator bo'yicha kafedra dinamikasi"
        icon={BarChart2}
        iconColor="#6366f1"
        topRight={
          <div style={{ position: 'relative' }}>
            <select
              value={selInd}
              onChange={e => setSelInd(e.target.value)}
              style={{
                appearance: 'none', padding: '8px 32px 8px 12px',
                borderRadius: 10, fontSize: 12, fontWeight: 500,
                background: 'white', color: '#374151',
                border: '1.5px solid #e5e7eb', outline: 'none',
                cursor: 'pointer', maxWidth: 280,
              }}
            >
              {inds.map(i => <option key={i.id} value={i.id}>{i.sign}{i.base_score} {i.name}</option>)}
            </select>
            <ChevronDown size={12} color="#94a3b8" style={{
              position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none',
            }} />
          </div>
        }
      >
        {loading ? (
          <div style={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: 14 }}>
            Yuklanmoqda...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={lineData} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
              <defs>
                {LINE_COLORS.map((color, i) => (
                  <linearGradient key={i} id={`lineGrad${i}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={color} stopOpacity={0.1} />
                    <stop offset="95%" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => `${v}%`} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="6 3" strokeWidth={1.5}
                label={{ value: "Neytral (0%)", position: 'right', fontSize: 10, fill: '#94a3b8' }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend iconType="circle" iconSize={8}
                formatter={v => <span style={{ fontSize: 12, color: '#64748b' }}>{v}</span>} />
              {series.map((s, i) => (
                <Line
                  key={s.name}
                  type="monotone"
                  dataKey={s.name.replace(' kafedrasi', '')}
                  stroke={LINE_COLORS[i % LINE_COLORS.length]}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: LINE_COLORS[i % LINE_COLORS.length], strokeWidth: 0 }}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}

        {/* AI maslahat */}
        {advice && (
          <div style={{
            marginTop: 16, background: 'linear-gradient(135deg,#eff6ff,#f5f3ff)',
            border: '1.5px solid #c7d2fe', borderRadius: 14, padding: '16px 18px',
            display: 'flex', gap: 12,
          }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8, flexShrink: 0,
              background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Brain size={16} color="#6366f1" />
            </div>
            <div>
              <p style={{ fontSize: 11, fontWeight: 700, color: '#4338ca', margin: '0 0 6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                🤖 AI tahlili
              </p>
              <p style={{ fontSize: 13, color: '#374151', lineHeight: 1.7, margin: 0 }}>{advice}</p>
            </div>
          </div>
        )}
      </SectionCard>

      {/* ── Indikatorlar issiqliq xaritasi ── */}
      <SectionCard
        title={`Indikatorlar Bajarilish Holati — ${currentYear}`}
        icon={Flame}
        iconColor="#f59e0b"
        topRight={
          <div style={{ position: 'relative' }}>
            <select value={deptId} onChange={e => setDeptId(e.target.value)} style={{
              appearance: 'none', padding: '8px 32px 8px 12px',
              borderRadius: 10, fontSize: 12, fontWeight: 500,
              background: 'white', color: '#374151',
              border: '1.5px solid #e5e7eb', outline: 'none', cursor: 'pointer',
            }}>
              <option value="">Barcha kafedralar</option>
              {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <ChevronDown size={12} color="#94a3b8" style={{
              position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none',
            }} />
          </div>
        }
      >
        {allInds.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {/* Legend */}
            <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
              {[
                { label: '80%+ — Yuqori', bg: 'linear-gradient(135deg,#064e3b,#065f46)', text: '#6ee7b7' },
                { label: '60-79% — Yaxshi', bg: 'linear-gradient(135deg,#78350f,#92400e)', text: '#fde68a' },
                { label: '30-59% — O\'rtacha', bg: 'linear-gradient(135deg,#7c2d12,#991b1b)', text: '#fca5a5' },
                { label: '0-29% — Past', bg: 'linear-gradient(135deg,#3b0764,#450a0a)', text: '#f9a8d4' },
              ].map(({ label, bg, text }) => (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <div style={{ width: 24, height: 14, borderRadius: 4, background: bg }} />
                  <span style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>{label}</span>
                </div>
              ))}
            </div>

            {/* Jadval */}
            <div style={{ overflowX: 'auto', borderRadius: 14, border: '1px solid #f1f5f9', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr style={{ background: '#f8fafc' }}>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Indikator
                    </th>
                    <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px', width: 130 }}>
                      Bajarilish %
                    </th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px', minWidth: 160 }}>
                      Progress
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {allInds.map((d, i) => {
                    const pct = Math.round(d.percent || 0)
                    const barColor = pct >= 80 ? '#059669' : pct >= 60 ? '#d97706' : pct >= 30 ? '#dc2626' : '#7c3aed'
                    return (
                      <tr key={i} style={{
                        borderTop: '1px solid #f1f5f9',
                        background: i % 2 === 0 ? 'white' : '#fafafa',
                        transition: 'background 0.1s',
                      }}
                        onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'}
                        onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? 'white' : '#fafafa'}
                      >
                        <td style={{ padding: '12px 16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{
                              fontSize: 11, fontWeight: 800, padding: '2px 6px', borderRadius: 5,
                              background: d.sign === '+' ? '#f0fdf4' : '#fef2f2',
                              color: d.sign === '+' ? '#059669' : '#dc2626',
                              border: `1px solid ${d.sign === '+' ? '#bbf7d0' : '#fecaca'}`,
                              flexShrink: 0,
                            }}>{d.sign}{d.base_score ?? 5}</span>
                            <span style={{ fontSize: 12, color: '#374151', fontWeight: 500 }}>
                              {d.name?.length > 55 ? d.name.slice(0, 53) + '…' : d.name}
                            </span>
                          </div>
                        </td>
                        <HeatCell value={pct} />
                        <td style={{ padding: '12px 20px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{
                              flex: 1, height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden',
                            }}>
                              <div style={{
                                height: '100%', width: `${Math.min(pct, 100)}%`,
                                background: `linear-gradient(90deg, ${barColor}, ${barColor}cc)`,
                                borderRadius: 4, transition: 'width 0.5s ease',
                              }} />
                            </div>
                            <span style={{ fontSize: 11, fontWeight: 700, color: barColor, minWidth: 32 }}>
                              {pct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : barData.length > 0 ? (
          <ResponsiveContainer width="100%" height={Math.max(barData.length * 36, 200)}>
            <BarChart data={barData} layout="vertical" margin={{ left: 10, right: 40, top: 5, bottom: 5 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="#f1f5f9" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} tickFormatter={v => `${v}%`}
                tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" width={200}
                tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const d = payload[0]
                  return (
                    <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 14px', boxShadow: '0 4px 16px rgba(0,0,0,0.1)', fontSize: 12 }}>
                      <p style={{ fontWeight: 600, color: '#0f172a', margin: '0 0 4px' }}>{d.payload.fullName}</p>
                      <p style={{ color: d.payload.sign === '+' ? '#059669' : '#dc2626', margin: 0, fontWeight: 700 }}>
                        {d.value}% bajarilgan
                      </p>
                    </div>
                  )
                }}
              />
              <Bar dataKey="percent" radius={[0, 6, 6, 0]} maxBarSize={20}>
                {barData.map((d, i) => (
                  <Cell key={i} fill={d.sign === '+' ? '#10b981' : '#ef4444'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
            <Zap size={32} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
            <p style={{ fontSize: 14 }}>Ma'lumot topilmadi</p>
          </div>
        )}
      </SectionCard>
    </div>
  )
}
