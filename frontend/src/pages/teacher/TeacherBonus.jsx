import { useEffect, useState } from 'react'
import { kpiAPI } from '../../api'
import { useKpiStore, MONTHS } from '../../store/kpiStore'
import { LoadingPage } from '../../components/common/UI'
import { Star, TrendingUp, TrendingDown, Sparkles, ChevronDown } from 'lucide-react'

const iStyle = { padding: '8px 12px', borderRadius: 8, fontSize: 13, background: 'rgba(255,255,255,0.12)', color: 'white', border: '1px solid rgba(255,255,255,0.22)', outline: 'none', cursor: 'pointer' }

export default function TeacherBonus() {
  const { currentYear, currentMonth, setYear, setMonth } = useKpiStore()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => { fetchBonus() }, [currentYear, currentMonth])

  const fetchBonus = async () => {
    setLoading(true)
    try {
      const { data: r } = await kpiAPI.bonusStatus({ year: currentYear, month: currentMonth })
      setData(r.data)
    } finally { setLoading(false) }
  }

  if (loading) return <LoadingPage />

  const positive = data?.indicators?.filter(i => i.sign === '+') || []
  const negative = data?.indicators?.filter(i => i.sign === '-') || []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Premium Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#14532d 55%,#16a34a 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(22,163,74,0.3)',
        boxShadow: '0 20px 48px rgba(22,163,74,0.2)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
            <Star size={24} color="white" />
          </div>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999, background: 'rgba(255,255,255,0.1)', padding: '4px 10px', fontSize: 11, fontWeight: 700, color: '#bbf7d0', marginBottom: 8 }}>
              <Sparkles size={11} /> Bonus Indicators
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0 }}>Bonus Indikatorlar</h1>
            <p style={{ fontSize: 12, color: 'rgba(187,247,208,0.8)', margin: '4px 0 0' }}>
              {MONTHS[currentMonth]} {currentYear} — plus/minus holati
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

      {/* ── Total Score Banner ── */}
      {data?.total_score != null && (
        <div style={{
          background: data.total_score >= 0
            ? 'linear-gradient(135deg,#f0fdf4,#dcfce7)'
            : 'linear-gradient(135deg,#fef2f2,#fee2e2)',
          border: `1.5px solid ${data.total_score >= 0 ? '#86efac' : '#fca5a5'}`,
          borderRadius: 20, padding: '20px 24px',
          display: 'flex', alignItems: 'center', gap: 16,
          boxShadow: data.total_score >= 0 ? '0 4px 16px rgba(22,163,74,0.1)' : '0 4px 16px rgba(220,38,38,0.1)',
        }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14, flexShrink: 0,
            background: data.total_score >= 0 ? 'linear-gradient(135deg,#22c55e,#16a34a)' : 'linear-gradient(135deg,#ef4444,#dc2626)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: data.total_score >= 0 ? '0 4px 12px rgba(22,163,74,0.4)' : '0 4px 12px rgba(220,38,38,0.4)',
          }}>
            {data.total_score >= 0 ? <TrendingUp size={24} color="white" /> : <TrendingDown size={24} color="white" />}
          </div>
          <div>
            <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 4px', fontWeight: 600 }}>Joriy oy jami foiz (%)</p>
            <p style={{ fontSize: 36, fontWeight: 800, margin: 0, color: data.total_score >= 0 ? '#16a34a' : '#dc2626' }}>
              {data.total_score > 0 ? '+' : ''}{data.total_score}%
            </p>
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <span style={{ fontSize: 11, fontWeight: 700, padding: '4px 12px', borderRadius: 20, background: data.total_score >= 0 ? '#f0fdf4' : '#fef2f2', color: data.total_score >= 0 ? '#16a34a' : '#dc2626', border: `1px solid ${data.total_score >= 0 ? '#bbf7d0' : '#fecaca'}` }}>
              {data.total_score >= 0 ? '✅ Ijobiy holat' : '⚠️ Salbiy holat'}
            </span>
          </div>
        </div>
      )}

      {/* ── Indicator columns ── */}
      {!data?.indicators?.length ? (
        <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #f1f5f9', padding: '60px', textAlign: 'center' }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: '#fef9c3', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
            <Star size={26} color="#ca8a04" />
          </div>
          <p style={{ fontSize: 15, fontWeight: 700, color: '#374151', margin: '0 0 6px' }}>Indikator ma'lumotlari yo'q</p>
          <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>Bu oy uchun bonus indikatorlar kiritilmagan</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(320px,1fr))', gap: 16 }}>

          {/* Plus */}
          <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', background: 'linear-gradient(135deg,#f0fdf4,#dcfce7)', borderBottom: '1.5px solid #bbf7d0', display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: '#22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <TrendingUp size={14} color="white" />
              </div>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: '#14532d', margin: 0 }}>✅ Plus indikatorlar (+foiz)</h2>
              <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: '#16a34a' }}>{positive.length} ta</span>
            </div>
            <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {positive.length === 0 ? (
                <p style={{ fontSize: 13, color: '#94a3b8', textAlign: 'center', padding: '16px 0', margin: 0 }}>Plus indikator yo'q</p>
              ) : positive.map(ind => (
                <div key={ind.indicator_id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 14px', borderRadius: 12,
                  background: ind.is_done === true ? '#f0fdf4' : '#f8fafc',
                  border: `1.5px solid ${ind.is_done === true ? '#bbf7d0' : '#e2e8f0'}`,
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', margin: '0 0 2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ind.name}</p>
                    <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>{ind.category_name}</p>
                  </div>
                  <div style={{ flexShrink: 0, marginLeft: 10 }}>
                    {ind.has_record ? (
                      <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: ind.is_done ? '#dcfce7' : '#f1f5f9', color: ind.is_done ? '#16a34a' : '#94a3b8', border: `1px solid ${ind.is_done ? '#86efac' : '#e2e8f0'}` }}>
                        {ind.is_done ? `+${ind.base_score}` : '0'}
                      </span>
                    ) : (
                      <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20, background: '#f1f5f9', color: '#94a3b8', border: '1px solid #e2e8f0' }}>Kiritilmagan</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Minus */}
          <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', background: 'linear-gradient(135deg,#fef2f2,#fee2e2)', borderBottom: '1.5px solid #fca5a5', display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <TrendingDown size={14} color="white" />
              </div>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: '#7f1d1d', margin: 0 }}>❌ Minus indikatorlar (-foiz)</h2>
              <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: '#dc2626' }}>{negative.length} ta</span>
            </div>
            <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {negative.length === 0 ? (
                <p style={{ fontSize: 13, color: '#94a3b8', textAlign: 'center', padding: '16px 0', margin: 0 }}>Minus indikator yo'q</p>
              ) : negative.map(ind => (
                <div key={ind.indicator_id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 14px', borderRadius: 12,
                  background: ind.is_done === true ? '#fef2f2' : '#f8fafc',
                  border: `1.5px solid ${ind.is_done === true ? '#fca5a5' : '#e2e8f0'}`,
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', margin: '0 0 2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ind.name}</p>
                    <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>{ind.category_name}</p>
                  </div>
                  <div style={{ flexShrink: 0, marginLeft: 10 }}>
                    {ind.has_record ? (
                      <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: ind.is_done ? '#fee2e2' : '#f0fdf4', color: ind.is_done ? '#dc2626' : '#16a34a', border: `1px solid ${ind.is_done ? '#fca5a5' : '#bbf7d0'}` }}>
                        {ind.is_done ? `-${ind.base_score}` : '0'}
                      </span>
                    ) : (
                      <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20, background: '#f1f5f9', color: '#94a3b8', border: '1px solid #e2e8f0' }}>Kiritilmagan</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
