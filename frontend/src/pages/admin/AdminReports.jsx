import { useEffect, useState } from 'react'
import { reportsAPI, deptsAPI } from '../../api'
import { LoadingPage, GradeBadge } from '../../components/common/UI'
import { useKpiStore, MONTHS } from '../../store/kpiStore'
import { useAuthStore } from '../../store/authStore'
import toast from 'react-hot-toast'
import {
  Download, FileSpreadsheet, Users, TrendingUp,
  Building2, ChevronDown, BarChart3, FileText, Sparkles
} from 'lucide-react'
import {
  BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from 'recharts'

/* ─── SelectBox ─────────────────────────────────────────────────── */
function SelectBox({ value, onChange, children, width = 160 }) {
  return (
    <div style={{ position: 'relative', width }}>
      <select value={value} onChange={onChange} style={{
        width: '100%', appearance: 'none',
        padding: '10px 34px 10px 14px',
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

/* ─── Stat card ─────────────────────────────────────────────────── */
const ICON_GRADS = {
  '#3b82f6': { grad: 'linear-gradient(135deg,#3b82f6,#6366f1)', glow: 'rgba(59,130,246,0.18)'  },
  '#10b981': { grad: 'linear-gradient(135deg,#10b981,#059669)', glow: 'rgba(16,185,129,0.18)' },
  '#8b5cf6': { grad: 'linear-gradient(135deg,#8b5cf6,#6d28d9)', glow: 'rgba(139,92,246,0.18)' },
  '#f59e0b': { grad: 'linear-gradient(135deg,#f59e0b,#ef4444)', glow: 'rgba(245,158,11,0.18)' },
  '#059669': { grad: 'linear-gradient(135deg,#059669,#10b981)', glow: 'rgba(5,150,105,0.18)'  },
}
function StatCard({ icon: Icon, label, value, border, bg, iconColor, delay = 0 }) {
  const ig = ICON_GRADS[iconColor] || { grad: `linear-gradient(135deg,${iconColor},${iconColor}99)`, glow: `${iconColor}22` }
  return (
    <div style={{
      background: `linear-gradient(180deg, #ffffff 0%, ${bg} 100%)`, border: `1.5px solid ${border}`,
      borderRadius: 18, padding: '22px 24px',
      display: 'flex', alignItems: 'center', gap: 16,
      boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
      transition: 'transform 0.18s, box-shadow 0.18s',
      animation: `cardEnter 0.4s cubic-bezier(0.22,1,0.36,1) ${delay}ms both`,
      position: 'relative', overflow: 'hidden',
    }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = `0 14px 34px ${ig.glow}` }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(15,23,42,0.06)' }}
    >
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: ig.grad, borderRadius: '18px 18px 0 0' }} />
      <div style={{
        width: 52, height: 52, borderRadius: 14,
        background: ig.grad,
        boxShadow: `0 4px 14px ${ig.glow}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        <Icon size={24} color="white" />
      </div>
      <div>
        <div style={{ fontSize: 32, fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{value ?? '—'}</div>
        <div style={{ fontSize: 13, color: '#64748b', marginTop: 5, fontWeight: 500 }}>{label}</div>
      </div>
    </div>
  )
}

/* ─── Custom tooltip ─────────────────────────────────────────────── */
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'white', border: '1.5px solid #e2e8f0',
      borderRadius: 12, padding: '10px 14px',
      boxShadow: '0 4px 16px rgba(0,0,0,0.1)', fontSize: 12,
    }}>
      <p style={{ fontWeight: 700, color: '#0f172a', margin: '0 0 4px' }}>{label}</p>
      <p style={{ color: '#6366f1', fontWeight: 800, margin: 0 }}>
        {payload[0].value > 0 ? `+${payload[0].value}` : payload[0].value}%
      </p>
    </div>
  )
}

const BAR_COLORS = ['#6366f1', '#8b5cf6', '#10b981', '#f59e0b', '#3b82f6', '#ec4899']

/* ─── Asosiy sahifa ─────────────────────────────────────────────── */
export default function AdminReports() {
  const { currentYear, currentMonth, setYear, setMonth } = useKpiStore()
  const { role, departmentId, departmentName } = useAuthStore()
  const isMudiri = role === 'kafedra_mudiri'

  const [depts,   setDepts]   = useState([])
  const [data,    setData]    = useState(null)
  // kafedra_mudiri uchun avtomatik o'z kafedrasi
  const [deptId,  setDeptId]  = useState(isMudiri ? String(departmentId || '') : '')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!isMudiri) deptsAPI.list().then(r => setDepts(r.data.data || []))
  }, [])

  useEffect(() => { fetchReport() }, [currentYear, currentMonth, deptId])

  const fetchReport = async () => {
    setLoading(true)
    try {
      const { data: r } = await reportsAPI.summary({
        year: currentYear, month: currentMonth,
        department_id: deptId || undefined,
      })
      setData(r.data)
    } finally { setLoading(false) }
  }

  const exportXlsx = async () => {
    try {
      const r = await reportsAPI.exportXlsx({
        year: currentYear, month: currentMonth,
        department_id: deptId || undefined,
      })
      const url = URL.createObjectURL(new Blob([r.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `kpi_${currentYear}_${String(currentMonth).padStart(2, '0')}.xlsx`
      a.click()
      toast.success('Export tayyor!')
    } catch { toast.error('Export xatolik') }
  }

  // Bar chart uchun ma'lumotlar
  const barData = (data?.departments || []).map(d => ({
    name: d.dept_name.replace(' kafedrasi', '').substring(0, 18),
    ball: parseFloat(d.avg_score) || 0,
  }))

  if (loading) return <LoadingPage />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#312e81 55%,#065f46 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(167,243,208,0.22)',
        boxShadow: '0 20px 48px rgba(49,46,129,0.34)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width:44,height:44,borderRadius:12,background:'rgba(255,255,255,0.15)',display:'flex',alignItems:'center',justifyContent:'center' }}>
            <FileText size={24} color="white" />
          </div>
          <div>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999,
              background: 'rgba(255,255,255,0.1)', padding: '5px 10px',
              fontSize: 11, fontWeight: 700, color: '#dcfce7', marginBottom: 8,
            }}>
              <Sparkles size={12} />
              Premium Reports
            </div>
            <h1 style={{ fontSize:20,fontWeight:800,color:'white',margin:0 }}>Hisobotlar</h1>
            <p style={{ fontSize:13,color:'rgba(199,210,254,0.7)',margin:0 }}>
              {MONTHS[currentMonth]} {currentYear} · KPI xulosaviy hisobot
            </p>
          </div>
        </div>
        <button onClick={exportXlsx} style={{
          display:'flex',alignItems:'center',gap:8,
          padding:'11px 20px',borderRadius:12,border:'none',
          background:'white',color:'#059669',fontWeight:700,fontSize:13,cursor:'pointer',
          boxShadow:'0 2px 8px rgba(0,0,0,0.15)',
        }}>
          <FileSpreadsheet size={16} /> XLSX Export
        </button>
      </div>

      {/* ── Filtrlar ── */}
      <div style={{
        background:'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',borderRadius:18,padding:'14px 18px',
        border:'1.5px solid #eef2ff',boxShadow:'0 10px 26px rgba(15,23,42,0.06)',
        display:'flex',alignItems:'center',flexWrap:'wrap',gap:10,
      }}>
        <BarChart3 size={16} color="#94a3b8" />

        <SelectBox width={145} value={currentMonth} onChange={e => setMonth(+e.target.value)}>
          {MONTHS.slice(1).map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
        </SelectBox>

        <SelectBox width={100} value={currentYear} onChange={e => setYear(+e.target.value)}>
          {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
        </SelectBox>

        {/* Kafedra filtr: mudiri uchun readonly badge, admin uchun dropdown */}
        {isMudiri ? (
          <div style={{
            display:'flex',alignItems:'center',gap:8,
            padding:'10px 16px',borderRadius:10,
            background:'#eff6ff',border:'1.5px solid #bfdbfe',
            fontSize:13,fontWeight:700,color:'#1d4ed8',
          }}>
            <span style={{width:8,height:8,borderRadius:'50%',background:'#3b82f6',display:'inline-block'}} />
            {departmentName || 'Sizning kafedrangiz'}
          </div>
        ) : (
          <SelectBox width={220} value={deptId} onChange={e => setDeptId(e.target.value)}>
            <option value="">Barcha kafedralar</option>
            {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </SelectBox>
        )}

        <div style={{ marginLeft:'auto',fontSize:12,color:'#94a3b8',fontWeight:500 }}>
          So'nggi yangilanish: {new Date().toLocaleTimeString('uz-UZ', { hour:'2-digit', minute:'2-digit' })}
        </div>
      </div>

      {/* ── Umumiy statistika ── */}
      {data && (
        <>
          <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))',gap:14 }}>
            <StatCard
              icon={Users} label="Jami o'qituvchilar"
              value={data.total_teachers}
              bg="#eff6ff" border="#bfdbfe" iconColor="#3b82f6" delay={0}
            />
            <StatCard
              icon={TrendingUp} label="O'rtacha KPI foiz (%)"
              value={data.overall_avg > 0 ? `+${data.overall_avg}%` : `${data.overall_avg}%`}
              bg="#f0fdf4" border="#bbf7d0" iconColor="#10b981" delay={60}
            />
            <StatCard
              icon={Building2} label="Kafedralar"
              value={data.departments?.length}
              bg="#f5f3ff" border="#ddd6fe" iconColor="#8b5cf6" delay={120}
            />
          </div>

          {/* ── Bar chart — kafedra o'rtachasi ── */}
          {barData.length > 0 && (
            <div style={{
              background:'white',borderRadius:22,border:'1.5px solid #eef2ff',
              boxShadow:'0 12px 30px rgba(15,23,42,0.07)',padding:'22px 24px',
            }}>
              <h2 style={{ fontSize:15,fontWeight:700,color:'#0f172a',margin:'0 0 20px',display:'flex',alignItems:'center',gap:8 }}>
                <BarChart3 size={16} color="#6366f1" />
                Kafedra bo'yicha o'rtacha KPI foiz (%)
              </h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={barData} margin={{ top:5,right:20,left:0,bottom:5 }}>
                  <CartesianGrid strokeDasharray="4 4" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize:11,fill:'#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize:11,fill:'#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill:'#f8fafc' }} />
                  <Bar dataKey="ball" name="O'rtacha foiz (%)" radius={[8,8,0,0]} maxBarSize={52}>
                    {barData.map((_, i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* ── Kafedra kartalar ── */}
          <div style={{ display:'flex',flexDirection:'column',gap:12 }}>
            {(data.departments || []).map((d, idx) => {
              const gradeEntries = Object.entries(d.grade_counts || {}).filter(([, cnt]) => cnt > 0)
              const score = parseFloat(d.avg_score) || 0
              const barColor = score > 0 ? '#059669' : score < 0 ? '#dc2626' : '#94a3b8'
              const scorePct = Math.min(Math.abs(score), 100)

              return (
                <div key={d.dept_id} style={{
                  background:'linear-gradient(180deg, #ffffff 0%, #fcfcff 100%)',borderRadius:18,border:'1.5px solid #eef2ff',
                  boxShadow:'0 10px 24px rgba(15,23,42,0.06)',padding:'20px 24px',
                  transition:'box-shadow 0.2s,border-color 0.2s',
                }}
                  onMouseEnter={e => { e.currentTarget.style.boxShadow='0 4px 20px rgba(99,102,241,0.1)'; e.currentTarget.style.borderColor='#c7d2fe' }}
                  onMouseLeave={e => { e.currentTarget.style.boxShadow='0 1px 4px rgba(0,0,0,0.05)'; e.currentTarget.style.borderColor='#f1f5f9' }}
                >
                  {/* Kafedra header */}
                  <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:14,flexWrap:'wrap',gap:10 }}>
                    <div style={{ display:'flex',alignItems:'center',gap:10 }}>
                      <div style={{
                        width:36,height:36,borderRadius:10,flexShrink:0,
                        background: BAR_COLORS[idx % BAR_COLORS.length] + '18',
                        display:'flex',alignItems:'center',justifyContent:'center',
                      }}>
                        <Building2 size={16} color={BAR_COLORS[idx % BAR_COLORS.length]} />
                      </div>
                      <h3 style={{ fontSize:14,fontWeight:700,color:'#0f172a',margin:0 }}>{d.dept_name}</h3>
                    </div>
                    <div style={{ display:'flex',alignItems:'center',gap:14 }}>
                      <span style={{ fontSize:12,color:'#64748b',fontWeight:500 }}>
                        <Users size={12} style={{ display:'inline',marginRight:4 }} />
                        {d.teacher_count} o'qituvchi
                      </span>
                      <span style={{
                        fontSize:15,fontWeight:800,
                        color: score > 0 ? '#059669' : score < 0 ? '#dc2626' : '#6b7280',
                        background: score > 0 ? '#f0fdf4' : score < 0 ? '#fef2f2' : '#f8fafc',
                        border: `1px solid ${score > 0 ? '#bbf7d0' : score < 0 ? '#fecaca' : '#e2e8f0'}`,
                        padding:'4px 12px',borderRadius:8,
                      }}>
                        {score > 0 ? `+${score}` : score}%
                      </span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div style={{ height:8,background:'#f1f5f9',borderRadius:4,overflow:'hidden',marginBottom:14 }}>
                    <div style={{
                      height:'100%',width:`${scorePct}%`,
                      background:`linear-gradient(90deg,${barColor},${barColor}cc)`,
                      borderRadius:4,transition:'width 0.6s ease',
                    }} />
                  </div>

                  {/* Grade badges */}
                  {gradeEntries.length > 0 && (
                    <div style={{ display:'flex',gap:8,flexWrap:'wrap' }}>
                      {gradeEntries.map(([grade, cnt]) => (
                        <div key={grade} style={{
                          display:'flex',alignItems:'center',gap:6,
                          padding:'5px 12px',borderRadius:20,
                          background:'#f8fafc',border:'1px solid #e2e8f0',
                        }}>
                          <GradeBadge grade={grade} />
                          <span style={{ fontSize:12,color:'#374151',fontWeight:600 }}>{cnt} ta</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}

      {!data && !loading && (
        <div style={{
          background:'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',borderRadius:22,padding:'60px',
          border:'1.5px solid #eef2ff',textAlign:'center', boxShadow:'0 12px 30px rgba(15,23,42,0.06)',
        }}>
          <div style={{ width:64,height:64,borderRadius:16,background:'#f5f3ff',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 16px' }}>
            <FileText size={28} color="#8b5cf6" />
          </div>
          <p style={{ fontSize:16,fontWeight:700,color:'#374151',margin:'0 0 6px' }}>Ma'lumot topilmadi</p>
          <p style={{ fontSize:13,color:'#94a3b8',margin:0 }}>Bu davr uchun hisobot mavjud emas</p>
        </div>
      )}
    </div>
  )
}
