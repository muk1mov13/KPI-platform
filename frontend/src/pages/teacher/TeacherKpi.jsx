import { useEffect, useState } from 'react'
import { kpiAPI, aiAPI } from '../../api'
import { LoadingPage } from '../../components/common/UI'
import toast from 'react-hot-toast'
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, ReferenceLine
} from 'recharts'
import { TrendingUp, Award, BarChart2, Activity, AlertTriangle, Sparkles } from 'lucide-react'

const MONTHS = ['', 'Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek']

const GRADE_META = {
  "Ustama":  { color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0', pct: '> 0%' },
  "Neytral": { color: '#6b7280', bg: '#f8fafc', border: '#e2e8f0', pct: '= 0%' },
  "Jarima":  { color: '#dc2626', bg: '#fef2f2', border: '#fecaca', pct: '< 0%' },
}

export default function TeacherKpi() {
  const [results, setResults] = useState([])
  const [myResult, setMyResult] = useState(null)
  const [records, setRecords] = useState([])
  const [forecast, setForecast] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selYear] = useState(new Date().getFullYear())

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true)
      try {
        const month = new Date().getMonth() + 1

        // Joriy oy natijasi (indicators ham shu javobda keladi)
        const r1 = await kpiAPI.myResult({ year: selYear, month })
        const currentResult = r1.data?.data || null
        setMyResult(currentResult)
        // indicators myResult ichida qaytadi
        setRecords(currentResult?.indicators || [])

        // Oylik tarix (trend uchun)
        const allResults = []
        for (let m = 1; m <= month; m++) {
          try {
            const r = await kpiAPI.myResult({ year: selYear, month: m })
            if (r.data?.data) allResults.push({ ...r.data.data, monthLabel: MONTHS[m] })
          } catch { }
        }
        setResults(allResults)

        // Bashorat: /ai/forecast-all — barcha o'qituvchilar uchun,
        // biz current user natijasini history dan o'zimiz hisoblashimiz mumkin
        const fc = await aiAPI.forecastAll().catch(() => ({ data: { data: [] } }))
        // forecastAll massiv qaytaradi, birinchi element o'qituvchining o'zi
        const myForecast = Array.isArray(fc.data?.data) ? fc.data.data[0] : null
        setForecast(myForecast)
      } catch {
        toast.error("Ma'lumot yuklab bo'lmadi")
      } finally { setLoading(false) }
    }
    fetchAll()
  }, [])

  const radarData = myResult?.details?.categories?.length
    ? myResult.details.categories.map(cat => {
        const offset = Math.abs(cat.min_pct || 0)
        return {
          subject: cat.cat_code || cat.cat_name,
          value: Math.max(0, (cat.total_pct || 0) + offset),
          fullMark: (cat.max_pct || 10) + offset,
        }
      })
    : [
      { subject: 'W1', value: 30, fullMark: 60 },
      { subject: 'W2', value: 10, fullMark: 15 },
      { subject: 'W3', value: 15, fullMark: 20 },
    ]

  // Trend data + bashorat (forecastAll dan kelgan forecast_score)
  const trendData = results.map(r => ({ month: r.monthLabel, ball: parseFloat(r.total_score || 0) }))
  if (forecast?.forecast_score) {
    const nextMonth = new Date().getMonth() + 2
    if (nextMonth <= 12) trendData.push({ month: MONTHS[nextMonth], forecast: forecast.forecast_score })
  }

  const grade = myResult?.grade
  const gradeMeta = grade ? (GRADE_META[grade] || { color: '#94a3b8', bg: '#f8fafc', border: '#e2e8f0', pct: '' }) : null
  const totalScore = myResult ? parseFloat(myResult.total_score || 0) : null

  if (loading) return <LoadingPage />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Premium Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#1e3a5f 55%,#0ea5e9 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(14,165,233,0.3)',
        boxShadow: '0 20px 48px rgba(14,165,233,0.2)',
        display: 'flex', alignItems: 'center', gap: 14,
      }}>
        <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
          <TrendingUp size={24} color="white" />
        </div>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999, background: 'rgba(255,255,255,0.1)', padding: '4px 10px', fontSize: 11, fontWeight: 700, color: '#bae6fd', marginBottom: 8 }}>
            <Sparkles size={11} /> KPI Analytics
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0 }}>Mening KPI</h1>
          <p style={{ fontSize: 12, color: 'rgba(186,230,253,0.8)', margin: '4px 0 0' }}>{selYear} yil — joriy holat</p>
        </div>
      </div>

      {/* ── Score cards ── */}
      {myResult ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 12 }}>
          {[
            { label: 'Foiz (%)', val: totalScore !== null ? (totalScore > 0 ? `+${totalScore.toFixed(1)}` : totalScore.toFixed(1)) + '%' : '—', bg: gradeMeta?.bg || '#f8fafc', border: gradeMeta?.border || '#e2e8f0', color: gradeMeta?.color || '#64748b', sub: null },
            { label: 'Baho', val: grade || '—', bg: gradeMeta?.bg || '#f8fafc', border: gradeMeta?.border || '#e2e8f0', color: gradeMeta?.color || '#64748b', sub: gradeMeta?.pct },
            { label: "O'quv-uslubiy", val: parseFloat(myResult.w1_score || 0).toFixed(0), bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8', sub: 'W1' },
            { label: 'Ilmiy', val: parseFloat(myResult.w2_score || 0).toFixed(0), bg: '#faf5ff', border: '#ddd6fe', color: '#7c3aed', sub: 'W2' },
            { label: 'Ustoz-shogird', val: parseFloat(myResult.w3_score || 0).toFixed(0), bg: '#f0fdf4', border: '#bbf7d0', color: '#15803d', sub: 'W3' },
          ].map((c, i) => (
            <div key={c.label} style={{
              background: c.bg, borderRadius: 16, padding: '18px 20px',
              border: `1.5px solid ${c.border}`, textAlign: 'center',
              boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
              animation: `cardEnter 0.4s cubic-bezier(0.22,1,0.36,1) ${i*60}ms both`,
              transition: 'transform 0.18s',
              position: 'relative', overflow: 'hidden',
            }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <div style={{ position:'absolute', top:0, left:0, right:0, height:3, background:`linear-gradient(90deg,${c.color},${c.color}88)`, borderRadius:'16px 16px 0 0' }} />
              <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 6px', fontWeight: 600 }}>{c.label}</p>
              <p style={{ fontSize: i < 2 ? 32 : 28, fontWeight: 800, margin: 0, color: c.color }}>{c.val}</p>
              {c.sub && <p style={{ fontSize: 11, color: '#94a3b8', margin: '4px 0 0' }}>{c.sub}</p>}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #f1f5f9', padding: '40px', textAlign: 'center' }}>
          <p style={{ fontSize: 14, color: '#94a3b8', margin: 0 }}>Joriy oy uchun KPI hisoblanmagan</p>
        </div>
      )}

      {/* ── Charts ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(320px,1fr))', gap: 16 }}>
        <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', padding: '20px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <Activity size={16} color="#0ea5e9" />
            <h2 style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0 }}>Indikatorlar Profili</h2>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 11 }} />
              <PolarRadiusAxis angle={30} tick={{ fill: '#94a3b8', fontSize: 9 }} />
              <Radar name="Foiz" dataKey="value" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} strokeWidth={2} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', padding: '20px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <BarChart2 size={16} color="#10b981" />
            <h2 style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0 }}>KPI Dinamikasi & Prognoz</h2>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trendData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: 'Neytral', fill: '#94a3b8', fontSize: 10 }} />
              <Line type="monotone" dataKey="ball" name="Foiz (%)" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6', r: 4 }} connectNulls />
              <Line type="monotone" dataKey="forecast" name="Prognoz" stroke="#f59e0b" strokeWidth={2} strokeDasharray="6 3" dot={{ fill: '#f59e0b', r: 3 }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Records table ── */}
      {records.length > 0 && (
        <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', overflow: 'hidden' }}>
          <div style={{ padding: '16px 22px', borderBottom: '1.5px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Award size={16} color="#f59e0b" />
            <h2 style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0 }}>Joriy Oy Indikatorlari</h2>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                  {['Indikator', 'Foiz', 'Holat'].map(h => (
                    <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {records.map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px 16px', color: '#374151' }}>{r.indicator_name || r.indicator_id}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ fontWeight: 700, color: r.score > 0 ? '#16a34a' : '#dc2626' }}>{r.score > 0 ? `+${r.score}%` : `${r.score}%`}</span>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20, background: r.is_done ? '#f0fdf4' : '#fef2f2', color: r.is_done ? '#16a34a' : '#dc2626', border: `1px solid ${r.is_done ? '#bbf7d0' : '#fecaca'}` }}>
                        {r.is_done ? '✅ Bajarildi' : '❌ Bajarilmadi'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Forecast alert ── */}
      {forecast?.trend === 'down' && (
        <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', borderRadius: 16, padding: '16px 20px', display: 'flex', gap: 12 }}>
          <AlertTriangle size={18} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <p style={{ fontSize: 13, fontWeight: 700, color: '#991b1b', margin: '0 0 4px' }}>Pasayish tendensiyasi aniqlandi</p>
            <p style={{ fontSize: 12, color: '#b91c1c', margin: 0 }}>{forecast.risk_message || 'KPIingiz pasaymoqda. Tavsiyalarga amal qiling.'}</p>
          </div>
        </div>
      )}
    </div>
  )
}
