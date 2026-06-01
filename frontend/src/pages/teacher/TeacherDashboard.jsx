import { useEffect, useState } from 'react'
import { kpiAPI, monitoringAPI, quizzesAPI, surveysAPI } from '../../api'
import { useKpiStore, MONTHS } from '../../store/kpiStore'
import { LoadingPage, GradeBadge, ScoreDial } from '../../components/common/UI'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis
} from 'recharts'
import {
  TrendingUp, Star, Brain, BookOpen, ClipboardList,
  CheckCircle, XCircle, Clock, ChevronRight, Sparkles,
  BarChart2, LayoutDashboard
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const QUIZ_STATUS = {
  pending: { label: 'Kutilmoqda', bg: '#fefce8', border: '#fde68a', color: '#92400e', icon: Clock },
  approved: { label: 'Tasdiqlangan', bg: '#f0fdf4', border: '#bbf7d0', color: '#065f46', icon: CheckCircle },
  rejected: { label: 'Rad etildi', bg: '#fef2f2', border: '#fecaca', color: '#991b1b', icon: XCircle },
  solved: { label: 'Yechildi', bg: '#eff6ff', border: '#bfdbfe', color: '#1e40af', icon: CheckCircle },
}

const iStyle = { width: '100%', boxSizing: 'border-box', padding: '8px 12px', borderRadius: 8, fontSize: 13, background: 'rgba(255,255,255,0.12)', color: 'white', border: '1px solid rgba(255,255,255,0.22)', outline: 'none', cursor: 'pointer' }

export default function TeacherDashboard() {
  const { currentYear, currentMonth, setYear, setMonth } = useKpiStore()
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [monitor, setMonitor] = useState(null)
  const [loading, setLoading] = useState(true)
  const [quizzes, setQuizzes] = useState([])
  const [surveys, setSurveys] = useState([])
  const navigate = useNavigate()

  useEffect(() => { fetchData() }, [currentYear, currentMonth])

  const fetchData = async () => {
    setLoading(true)
    try {
      const [r1, r2, r3] = await Promise.all([
        kpiAPI.myResult({ year: currentYear, month: currentMonth }),
        kpiAPI.myHistory(),
        monitoringAPI.my({ year: currentYear }),
      ])
      setResult(r1.data.data)
      setHistory(r2.data.data || [])
      setMonitor(r3.data.data)
      const [qz, sv] = await Promise.all([
        quizzesAPI.my().catch(() => ({ data: { data: [] } })),
        surveysAPI.my().catch(() => ({ data: { data: [] } })),
      ])
      setQuizzes((qz.data?.data || []).slice(0, 3))
      setSurveys((sv.data?.data || []).slice(0, 3))
    } finally { setLoading(false) }
  }

  if (loading) return <LoadingPage />

  const chartData = history.map(h => ({ label: MONTHS[h.month].slice(0, 3), ball: h.total_score }))
  const radar = result ? [
    { cat: "O'quv", val: result.w1_score },
    { cat: 'Ilmiy', val: result.w2_score },
    { cat: 'Tashkiliy', val: result.w3_score },
    { cat: 'Innovatsion', val: result.w4_score },
  ] : []
  const pendingQuiz = quizzes.find(q => q.status === 'approved')
  const rejectedQuiz = quizzes.find(q => q.status === 'rejected')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Premium Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#1e3a5f 50%,#3b82f6 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(59,130,246,0.3)',
        boxShadow: '0 20px 48px rgba(30,58,95,0.35)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
            <LayoutDashboard size={24} color="white" />
          </div>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999, background: 'rgba(255,255,255,0.1)', padding: '4px 10px', fontSize: 11, fontWeight: 700, color: '#bfdbfe', marginBottom: 8 }}>
              <Sparkles size={11} /> My KPI Dashboard
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0 }}>Mening KPI</h1>
            <p style={{ fontSize: 12, color: 'rgba(191,219,254,0.8)', margin: '4px 0 0' }}>
              {MONTHS[currentMonth]} {currentYear} — joriy holat
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select style={iStyle} value={currentMonth} onChange={e => setMonth(+e.target.value)}>
            {MONTHS.slice(1).map((m, i) => <option style={{ color: '#000' }} key={i + 1} value={i + 1}>{m}</option>)}
          </select>
          <select style={iStyle} value={currentYear} onChange={e => setYear(+e.target.value)}>
            {[2024, 2025, 2026].map(y => <option style={{ color: '#000' }} key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* ── Alert banners ── */}
      {pendingQuiz && (
        <div onClick={() => navigate('/teacher/quizzes')} style={{
          background: 'linear-gradient(135deg,#f0fdf4,#dcfce7)', border: '1.5px solid #86efac',
          borderRadius: 16, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 12,
          cursor: 'pointer', boxShadow: '0 2px 8px rgba(34,197,94,0.15)', transition: 'transform 0.15s',
        }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
        >
          <CheckCircle size={20} color="#16a34a" />
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 13, fontWeight: 700, color: '#166534', margin: 0 }}>Tasdiqlangan test sizni kutmoqda!</p>
            <p style={{ fontSize: 12, color: '#15803d', margin: '2px 0 0' }}>"{pendingQuiz.title}" — Yechish uchun bosing</p>
          </div>
          <ChevronRight size={18} color="#16a34a" />
        </div>
      )}
      {rejectedQuiz && (
        <div style={{
          background: '#fef2f2', border: '1.5px solid #fca5a5',
          borderRadius: 16, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <XCircle size={20} color="#dc2626" />
          <div>
            <p style={{ fontSize: 13, fontWeight: 700, color: '#991b1b', margin: 0 }}>Test rad etildi</p>
            <p style={{ fontSize: 12, color: '#b91c1c', margin: '2px 0 0' }}>"{rejectedQuiz.title}" — {rejectedQuiz.review_note || 'Qayta yuklang'}</p>
          </div>
        </div>
      )}

      {/* ── Score card ── */}
      {result ? (
        <>
          <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', padding: '22px 24px', display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
            <ScoreDial score={result.total_score} size={120} />
            <div>
              <p style={{ fontSize: 13, color: '#64748b', margin: 0 }}>{MONTHS[currentMonth]} {currentYear} natijasi</p>
              <p style={{ fontSize: 40, fontWeight: 800, color: '#0f172a', margin: '4px 0' }}>{result.total_score?.toFixed(1)}</p>
              <GradeBadge grade={result.grade} />
            </div>
            <div style={{ marginLeft: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {[
                { label: "O'quv-uslubiy", val: result.w1_score, color: '#3b82f6', bg: '#eff6ff', border: '#bfdbfe' },
                { label: 'Ilmiy',         val: result.w2_score, color: '#10b981', bg: '#f0fdf4', border: '#bbf7d0' },
                { label: 'Tashkiliy',     val: result.w3_score, color: '#f59e0b', bg: '#fffbeb', border: '#fde68a' },
                { label: 'Innovatsion',   val: result.w4_score, color: '#8b5cf6', bg: '#faf5ff', border: '#ddd6fe' },
              ].map((c, i) => (
                <div key={c.label} style={{
                  textAlign: 'center', padding: '12px 14px', borderRadius: 14,
                  background: c.bg, border: `1.5px solid ${c.border}`,
                  animation: `cardEnter 0.4s cubic-bezier(0.22,1,0.36,1) ${i*60}ms both`,
                  transition: 'transform 0.18s',
                }}
                  onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                  onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                >
                  <p style={{ fontSize: 22, fontWeight: 800, color: c.color, margin: 0 }}>{c.val?.toFixed(1) ?? '—'}</p>
                  <p style={{ fontSize: 11, color: '#64748b', margin: '4px 0 0', fontWeight: 600 }}>{c.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── Charts ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(320px,1fr))', gap: 16 }}>
            {history.length > 0 && (
              <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', padding: '20px 22px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  <BarChart2 size={16} color="#3b82f6" />
                  <h2 style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0 }}>KPI Tarixim</h2>
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={v => `${v}%`} />
                    <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Line type="monotone" dataKey="ball" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4, fill: '#3b82f6' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
            {radar.length > 0 && (
              <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', padding: '20px 22px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  <TrendingUp size={16} color="#8b5cf6" />
                  <h2 style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0 }}>Yo'nalishlar bo'yicha</h2>
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <RadarChart data={radar}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="cat" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Radar dataKey="val" fill="#3b82f6" fillOpacity={0.25} stroke="#3b82f6" strokeWidth={2} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </>
      ) : (
        <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #f1f5f9', padding: '60px', textAlign: 'center' }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: '#fef9c3', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
            <Star size={26} color="#ca8a04" />
          </div>
          <p style={{ fontSize: 16, fontWeight: 700, color: '#374151', margin: '0 0 6px' }}>Bu oy uchun natija mavjud emas</p>
          <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>Kafedra mudiri KPI ni kiritishi kerak</p>
        </div>
      )}

      {/* ── Quizzes & Surveys ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(320px,1fr))', gap: 16 }}>
        {/* Testlar */}
        <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', padding: '20px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: 9, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BookOpen size={16} color="#3b82f6" />
              </div>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0 }}>Testlarim</h2>
            </div>
            <button onClick={() => navigate('/teacher/quizzes')} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#3b82f6', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>
              Barchasi <ChevronRight size={14} />
            </button>
          </div>
          {quizzes.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <BookOpen size={28} color="#cbd5e1" style={{ margin: '0 auto 8px' }} />
              <p style={{ fontSize: 13, color: '#94a3b8', margin: '0 0 8px' }}>Test yuklanmagan</p>
              <button onClick={() => navigate('/teacher/quizzes')} style={{ fontSize: 12, color: '#3b82f6', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>Test yuklash →</button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {quizzes.map(q => {
                const meta = QUIZ_STATUS[q.status] || QUIZ_STATUS.pending
                const Icon = meta.icon
                return (
                  <div key={q.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, background: meta.bg, border: `1.5px solid ${meta.border}` }}>
                    <Icon size={15} color={meta.color} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{q.title}</p>
                      <p style={{ fontSize: 11, color: '#64748b', margin: 0 }}>{q.subject}</p>
                    </div>
                    <span style={{ fontSize: 10, fontWeight: 700, color: meta.color, padding: '2px 8px', borderRadius: 20, background: 'white', border: `1px solid ${meta.border}`, flexShrink: 0 }}>{meta.label}</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* So'rovnomalar */}
        <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', padding: '20px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <div style={{ width: 32, height: 32, borderRadius: 9, background: '#faf5ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ClipboardList size={16} color="#8b5cf6" />
            </div>
            <h2 style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0 }}>So'rovnoma natijalarim</h2>
          </div>
          {surveys.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <ClipboardList size={28} color="#cbd5e1" style={{ margin: '0 auto 8px' }} />
              <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>So'rovnoma natijasi yo'q</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {surveys.map(s => (
                <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 12, background: '#f8fafc', border: '1.5px solid #f1f5f9' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.title}</p>
                    <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>{s.response_count} ta javob</p>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <p style={{ fontSize: 18, fontWeight: 800, color: s.avg_rating >= 4 ? '#16a34a' : s.avg_rating >= 3 ? '#ca8a04' : '#dc2626', margin: 0 }}>{s.avg_rating > 0 ? `${s.avg_rating}⭐` : '—'}</p>
                    <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 20, background: s.status === 'active' ? '#f0fdf4' : '#f1f5f9', color: s.status === 'active' ? '#16a34a' : '#94a3b8', border: `1px solid ${s.status === 'active' ? '#bbf7d0' : '#e2e8f0'}` }}>{s.status === 'active' ? 'Faol' : 'Yopilgan'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── AI Advice ── */}
      {monitor?.ai_advice && (
        <div style={{ background: 'linear-gradient(135deg,#eff6ff,#f5f3ff)', border: '1.5px solid #bfdbfe', borderRadius: 20, padding: '18px 22px', display: 'flex', gap: 14 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#3b82f6,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Brain size={18} color="white" />
          </div>
          <div>
            <p style={{ fontSize: 13, fontWeight: 700, color: '#1e40af', margin: '0 0 6px' }}>AI Tahlil va Bashorat</p>
            <pre style={{ fontSize: 12, color: '#3730a3', whiteSpace: 'pre-wrap', fontFamily: 'inherit', margin: 0 }}>{monitor.ai_advice}</pre>
          </div>
        </div>
      )}
    </div>
  )
}
