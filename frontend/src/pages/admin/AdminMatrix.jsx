import { useEffect, useState, useCallback } from 'react'
import { teachersAPI, indicatorsAPI, deptsAPI } from '../../api'
import { useKpiStore, MONTHS } from '../../store/kpiStore'
import { useAuthStore } from '../../store/authStore'
import { LoadingPage } from '../../components/common/UI'
import toast from 'react-hot-toast'
import {
  Save, RefreshCw, CheckSquare, MinusSquare,
  Filter, ChevronDown, Loader2, LayoutGrid, Sparkles
} from 'lucide-react'

/* ─── Rang palette ─────────────────────────────────────────────────── */
const CAT_PALETTE = {
  W1: { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe', dot: '#3b82f6' },
  W2: { bg: '#f0fdf4', text: '#065f46', border: '#bbf7d0', dot: '#10b981' },
  W3: { bg: '#fdf4ff', text: '#6b21a8', border: '#e9d5ff', dot: '#9333ea' },
}
const defaultPalette = { bg: '#f8fafc', text: '#475569', border: '#e2e8f0', dot: '#94a3b8' }

function getPalette(code) {
  const w = code?.split('_')[0]
  return CAT_PALETTE[w] || defaultPalette
}

/* ─── Avtomatik / ariza orqali tasdiqlanadigan indikatorlar ────────── */
/* Bular qo'lda checkbox bilan o'zgartirilmaydi — admin ham bosa olmaydi */
const AUTO_INDICATORS = [
  'W1_OQUV_QOLLANMA',
  'W1_OCHIQ_DARS',
  'W1_OCHIQ_YOQ',
  'W1_TEST_SIFAT',
  'W1_TEST_PAST',
  'W2_MAQOLA',
  'W2_PHD_DSC',
  'W2_SOROVNOMA',
  'W3_IQTIDORLI',
  'W3_TADBIR',
  'W3_USTAMASI',
]
const AUTO_TOOLTIP = "Avtomatik yoki ariza orqali tasdiqlanadi. Qo'lda o'zgartirish taqiqlangan!"

/* ─── FilterSelect ─────────────────────────────────────────────────── */
function FilterSelect({ value, onChange, children, width = 160 }) {
  return (
    <div style={{ position: 'relative', width }}>
      <select
        value={value}
        onChange={onChange}
        style={{
          width: '100%', appearance: 'none',
          padding: '9px 36px 9px 14px',
          borderRadius: 12, fontSize: 13, fontWeight: 600,
          background: '#ffffff', color: '#334155',
          border: '1.5px solid #dbe3f1',
          outline: 'none', cursor: 'pointer',
          boxShadow: '0 1px 2px rgba(15,23,42,0.03)',
        }}
      >
        {children}
      </select>
      <ChevronDown size={14} color="#94a3b8" style={{
        position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
        pointerEvents: 'none',
      }} />
    </div>
  )
}

/* ─── Asosiy komponent ─────────────────────────────────────────────── */
export default function AdminMatrix() {
  const { currentYear, currentMonth, setYear, setMonth } = useKpiStore()
  const { role, departmentId, departmentName } = useAuthStore()
  const isMudiri = role === 'kafedra_mudiri'

  const [indicators, setIndicators] = useState([])
  const [teachers,   setTeachers]   = useState([])
  const [records,    setRecords]    = useState({})
  const [changes,    setChanges]    = useState({})
  const [depts,      setDepts]      = useState([])
  // kafedra_mudiri uchun deptId avtomatik o'rnatiladi
  const [deptId,     setDeptId]     = useState(isMudiri ? String(departmentId || '') : '')
  const [ttype,      setTtype]      = useState('')
  const [loading,    setLoading]    = useState(true)
  const [saving,     setSaving]     = useState(false)

  const fetchMatrix = useCallback(async () => {
    setLoading(true)
    setChanges({})
    try {
      const { data } = await teachersAPI.matrixData({
        year: currentYear, month: currentMonth,
        department_id: deptId || undefined,
        teacher_type: ttype || undefined,
      })
      const d = data.data
      setIndicators(d.indicators)
      setTeachers(d.teachers)
      setRecords(d.records)
    } catch { toast.error('Ma\'lumot yuklanmadi') }
    finally { setLoading(false) }
  }, [currentYear, currentMonth, deptId, ttype])

  useEffect(() => {
    if (!isMudiri) deptsAPI.list().then(r => setDepts(r.data.data || []))
    fetchMatrix()
  }, [fetchMatrix])

  const toggle = (teacherId, indId, code) => {
    // Mudiri hech qanday holatda o'zgartira olmaydi
    if (isMudiri) return
    // AUTO indikatorlar (avtomatik / ariza orqali tasdiqlanadi) — qo'lda taqiqlangan
    if (AUTO_INDICATORS.includes(code)) return
    const key = `${teacherId}__${indId}`
    const current = changes[key] ?? records[key]?.is_done ?? false
    setChanges(prev => ({ ...prev, [key]: !current }))
  }

  const isChecked = (teacherId, indId) => {
    const key = `${teacherId}__${indId}`
    return changes[key] ?? records[key]?.is_done ?? false
  }

  const hasChange = (teacherId, indId) => `${teacherId}__${indId}` in changes

  const saveMatrix = async () => {
    const recs = Object.entries(changes).map(([key, is_done]) => {
      const [teacher_id, indicator_id] = key.split('__')
      return { teacher_id, indicator_id: parseInt(indicator_id), is_done }
    })
    if (!recs.length) { toast("O'zgarish yo'q"); return }
    setSaving(true)
    try {
      await teachersAPI.matrixSave({ year: currentYear, month: currentMonth, records: recs })
      toast.success(`${recs.length} ta yozuv saqlandi ✓`)
      fetchMatrix()
    } catch { toast.error('Saqlashda xatolik') }
    finally { setSaving(false) }
  }

  const calcTotal = (teacher) =>
    indicators.reduce((sum, ind) => {
      const key = `${teacher.id}__${ind.id}`
      if (AUTO_INDICATORS.includes(ind.code)) {
        // Avto / ariza orqali — DB dagi haqiqiy score
        return sum + (parseFloat(records[key]?.score) || 0)
      }
      const done = isChecked(teacher.id, ind.id)
      return sum + (done ? (ind.sign === '+' ? ind.base_score : -ind.base_score) : 0)
    }, 0)

  const cats = [...new Map(
    indicators.map(i => [i.category_code, { code: i.category_code, name: i.category_name }])
  ).values()]

  const changeCount = Object.keys(changes).length

  if (loading) return <LoadingPage />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Header ── */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: 12,
        background: 'linear-gradient(130deg, #0f172a 0%, #312e81 56%, #6d28d9 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(196,181,253,0.35)',
        boxShadow: '0 20px 50px rgba(49,46,129,0.35)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'rgba(255,255,255,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <LayoutGrid size={22} color="white" />
          </div>
          <div>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.22)',
              borderRadius: 999, color: '#e0e7ff', fontSize: 11, fontWeight: 700,
              padding: '5px 10px', marginBottom: 8,
            }}>
              <Sparkles size={12} />
              Premium Matrix
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0, letterSpacing: '-0.4px' }}>
              KPI Matritsa
            </h1>
            <p style={{ fontSize: 13, color: 'rgba(199,210,254,0.7)', margin: 0 }}>
              {MONTHS[currentMonth]} {currentYear}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {isMudiri ? (
            <div style={{
              background: 'rgba(148,163,184,0.15)', border: '1px solid rgba(148,163,184,0.3)',
              borderRadius: 8, padding: '6px 14px', fontSize: 12, fontWeight: 700, color: 'rgba(203,213,225,0.85)',
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#94a3b8', display: 'inline-block' }} />
              Ko'rish rejimi
            </div>
          ) : (
            <>
              {changeCount > 0 && (
                <div style={{
                  background: 'rgba(251,191,36,0.2)', border: '1px solid rgba(251,191,36,0.4)',
                  borderRadius: 8, padding: '6px 14px', fontSize: 12, fontWeight: 700, color: '#fbbf24',
                }}>
                  {changeCount} ta o'zgarish
                </div>
              )}
              <button
                onClick={saveMatrix}
                disabled={saving}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '10px 20px', borderRadius: 12, border: 'none',
                  background: saving ? 'rgba(255,255,255,0.3)' : 'white',
                  color: saving ? 'white' : '#4f46e5',
                  fontWeight: 700, fontSize: 13, cursor: saving ? 'not-allowed' : 'pointer',
                  boxShadow: '0 10px 24px rgba(15,23,42,0.2)',
                }}
              >
                {saving ? <Loader2 size={15} style={{ animation: 'spin 0.7s linear infinite' }} /> : <Save size={15} />}
                {saving ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </>
          )}
          <button
            onClick={fetchMatrix}
            disabled={saving}
            style={{
              width: 40, height: 40, borderRadius: 10, border: 'none', cursor: 'pointer',
              background: 'rgba(255,255,255,0.15)', color: 'white',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* ── Filtrlar ── */}
      <div style={{
        background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)', borderRadius: 18, padding: '16px 20px',
        border: '1.5px solid #eef2ff',
        display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10,
        boxShadow: '0 10px 26px rgba(15,23,42,0.06)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginRight: 4 }}>
          <Filter size={14} color="#94a3b8" />
          <span style={{ fontSize: 13, fontWeight: 600, color: '#64748b' }}>Filtr:</span>
        </div>

        <FilterSelect width={140} value={currentMonth} onChange={e => setMonth(+e.target.value)}>
          {MONTHS.slice(1).map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
        </FilterSelect>

        <FilterSelect width={100} value={currentYear} onChange={e => setYear(+e.target.value)}>
          {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
        </FilterSelect>

        {/* Kafedra filter: mudiri uchun readonly, admin uchun dropdown */}
        {isMudiri ? (
          <div style={{
            display:'flex',alignItems:'center',gap:8,
            padding:'9px 14px',borderRadius:10,
            background:'#eff6ff',border:'1.5px solid #bfdbfe',
            fontSize:13,fontWeight:700,color:'#1d4ed8',
          }}>
            <span style={{width:8,height:8,borderRadius:'50%',background:'#3b82f6',display:'inline-block'}} />
            {departmentName || 'Kafedrangiz'}
          </div>
        ) : (
          <FilterSelect width={200} value={deptId} onChange={e => setDeptId(e.target.value)}>
            <option value="">Barcha kafedralar</option>
            {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </FilterSelect>
        )}

        <FilterSelect width={140} value={ttype} onChange={e => setTtype(e.target.value)}>
          <option value="">Barcha tur</option>
          <option value="shtat">Shtat</option>
          <option value="soatbay">Soatbay</option>
        </FilterSelect>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          {cats.map(c => {
            const p = getPalette(c.code + '_')
            return (
              <div key={c.code} style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', borderRadius: 8,
                background: p.bg, border: `1px solid ${p.border}`,
              }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: p.dot }} />
                <span style={{ fontSize: 12, fontWeight: 600, color: p.text }}>{c.code}: {c.name}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Matritsa jadvali ── */}
      <div style={{
        background: 'white', borderRadius: 22,
        border: '1.5px solid #eef2ff',
        boxShadow: '0 12px 30px rgba(15,23,42,0.07)',
        overflow: 'hidden',
      }}>
        <div style={{ overflowX: 'auto', maxHeight: 'calc(100vh - 340px)', overflowY: 'auto' }}>
          <table style={{
            width: '100%', borderCollapse: 'collapse',
            minWidth: `${indicators.length * 64 + 260}px`,
            fontSize: 12,
          }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 20 }}>

              {/* Kategoriya qatori */}
              <tr>
                <th style={{
                  position: 'sticky', left: 0, zIndex: 30,
                  background: '#f8fafc', padding: '14px 20px',
                  textAlign: 'left', fontSize: 12, fontWeight: 700, color: '#475569',
                  borderBottom: '2px solid #e2e8f0', minWidth: 240,
                  borderRight: '2px solid #e2e8f0',
                }} rowSpan={2}>
                  O'qituvchi / Indikator
                </th>
                {cats.map(c => {
                  const catInds = indicators.filter(i => i.category_code === c.code)
                  const p = getPalette(c.code + '_')
                  return (
                    <th key={c.code} colSpan={catInds.length} style={{
                      background: p.bg, color: p.text,
                      borderBottom: `2px solid ${p.border}`,
                      borderLeft: `2px solid ${p.border}`,
                      padding: '10px 6px', fontSize: 11, fontWeight: 700,
                      textAlign: 'center', letterSpacing: '0.3px',
                    }}>
                      {c.code} · {c.name}
                    </th>
                  )
                })}
                <th style={{
                  position: 'sticky', right: 0, zIndex: 30,
                  background: '#f5f3ff', color: '#6d28d9',
                  borderBottom: '2px solid #ddd6fe',
                  borderLeft: '2px solid #ddd6fe',
                  padding: '10px 14px', fontSize: 12, fontWeight: 700,
                  textAlign: 'center', minWidth: 72,
                }} rowSpan={2}>
                  Foiz (%)
                </th>
              </tr>

              {/* Indikator qatori */}
              <tr>
                {indicators.map(ind => {
                  const p = getPalette(ind.category_code + '_')
                  const isPlus = ind.sign === '+'
                  const isAiManaged = AUTO_INDICATORS.includes(ind.code)
                  const isMaqola = ind.code === 'W2_MAQOLA'
                  const accentColor = isPlus ? '#047857' : '#b91c1c'
                  const accentBg = isPlus ? '#dcfce7' : '#fee2e2'
                  const accentBorder = isPlus ? '#86efac' : '#fca5a5'
                  return (
                    <th key={ind.id} style={{
                      background: isAiManaged
                        ? 'linear-gradient(180deg, #fffbeb 0%, #fef3c7 100%)'
                        : `linear-gradient(180deg, ${p.bg} 0%, #ffffff 100%)`,
                      borderLeft: `1px solid ${isAiManaged ? '#fde68a' : p.border}`,
                      borderBottom: `2px solid ${isAiManaged ? '#f59e0b' : p.border}`,
                      padding: '14px 6px 14px',
                      textAlign: 'center',
                      minWidth: 64,
                      height: 200,
                      verticalAlign: 'bottom',
                      position: 'relative',
                    }}
                      title={isAiManaged ? `${ind.name} — ${AUTO_TOOLTIP}` : ind.name}
                    >
                      <div style={{
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', gap: 8,
                        height: '100%', justifyContent: 'flex-end',
                      }}>
                        {/* Foiz badge — pill */}
                        <div style={{
                          display: 'inline-flex', alignItems: 'center',
                          padding: '4px 10px', borderRadius: 999,
                          background: accentBg,
                          color: accentColor,
                          fontSize: 10.5, fontWeight: 800,
                          letterSpacing: '0.2px',
                          border: `1px solid ${accentBorder}`,
                          boxShadow: '0 1px 2px rgba(15,23,42,0.06)',
                          whiteSpace: 'nowrap',
                        }}>
                          {isMaqola ? '+5/10/15%' : `${isPlus ? '+' : '−'}${ind.base_score}%`}
                        </div>

                        {/* AVTO micro-badge — faqat avtomatik indikatorlar uchun */}
                        {isAiManaged && (
                          <div style={{
                            display: 'inline-flex', alignItems: 'center', gap: 3,
                            fontSize: 8.5, fontWeight: 900,
                            padding: '2px 7px', borderRadius: 5,
                            background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                            color: 'white',
                            letterSpacing: '0.9px',
                            boxShadow: '0 2px 4px rgba(217,119,6,0.35)',
                          }}>
                            <span style={{
                              width: 4, height: 4, borderRadius: '50%',
                              background: 'white', display: 'inline-block',
                            }} />
                            AVTO
                          </div>
                        )}

                        {/* Indikator to'liq nomi — vertikal */}
                        <div style={{
                          writingMode: 'vertical-rl',
                          transform: 'rotate(180deg)',
                          fontSize: 11.5,
                          fontWeight: 600,
                          color: isAiManaged ? '#78350f' : p.text,
                          whiteSpace: 'nowrap',
                          maxHeight: 130,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          letterSpacing: '0.2px',
                          marginTop: 4,
                          lineHeight: 1.25,
                          textShadow: '0 1px 0 rgba(255,255,255,0.5)',
                        }}>
                          {ind.name}
                        </div>
                      </div>
                    </th>
                  )
                })}
              </tr>
            </thead>

            <tbody>
              {teachers.length === 0 ? (
                <tr>
                  <td colSpan={indicators.length + 2} style={{
                    textAlign: 'center', padding: '48px',
                    color: '#94a3b8', fontSize: 14,
                  }}>
                    O'qituvchilar topilmadi
                  </td>
                </tr>
              ) : teachers.map((teacher, ti) => {
                const total = calcTotal(teacher)
                const isPos = total >= 0

                return (
                  <tr key={teacher.id} style={{
                    background: ti % 2 === 0 ? 'white' : '#fafafa',
                    transition: 'background 0.1s',
                  }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f0f9ff'}
                    onMouseLeave={e => e.currentTarget.style.background = ti % 2 === 0 ? 'white' : '#fafafa'}
                  >
                    {/* O'qituvchi nomi */}
                    <td style={{
                      position: 'sticky', left: 0, zIndex: 10,
                      background: 'inherit',
                      padding: '12px 20px',
                      borderRight: '2px solid #e2e8f0',
                      borderBottom: '1px solid #f1f5f9',
                    }}>
                      <p style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', margin: 0, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {teacher.full_name}
                      </p>
                      <p style={{ fontSize: 11, color: '#94a3b8', margin: '2px 0 0' }}>
                        {teacher.department_name}
                      </p>
                    </td>

                    {/* Checkbox tugmalar */}
                    {indicators.map(ind => {
                      const checked = isChecked(teacher.id, ind.id)
                      const changed = hasChange(teacher.id, ind.id)
                      const isPlus  = ind.sign === '+'
                      const isAiManaged = AUTO_INDICATORS.includes(ind.code)
                      const recKey = `${teacher.id}__${ind.id}`
                      const actualScore = parseFloat(records[recKey]?.score) || 0
                      const isPositive = actualScore > 0
                      const isNegative = actualScore < 0
                      const hasScore = actualScore !== 0

                      return (
                        <td key={ind.id} style={{
                          textAlign: 'center', padding: '8px 4px',
                          borderLeft: `1px solid ${isAiManaged ? '#fde68a' : '#f1f5f9'}`,
                          borderBottom: '1px solid #f1f5f9',
                          background: isAiManaged ? '#fffdf0' : undefined,
                        }}>
                          {isAiManaged ? (
                            <div
                              title={hasScore
                                ? `${ind.name}: ${isPositive ? '+' : ''}${actualScore}%. ${AUTO_TOOLTIP}`
                                : `${ind.name} — hali yozuv yo'q. ${AUTO_TOOLTIP}`}
                              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}
                            >
                              <div style={{
                                width: 38, height: 34, borderRadius: 8,
                                border: `1.5px solid ${
                                  isPositive ? '#86efac' :
                                  isNegative ? '#fca5a5' : '#e2e8f0'
                                }`,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                margin: '0 auto',
                                background: isPositive ? '#d1fae5' :
                                            isNegative ? '#fee2e2' : '#f8fafc',
                                fontSize: 12, fontWeight: 800,
                                color: isPositive ? '#059669' :
                                       isNegative ? '#dc2626' : '#cbd5e1',
                                cursor: 'not-allowed',
                              }}>
                                {isPositive ? `+${actualScore}%` :
                                 isNegative ? `${actualScore}%` : '—'}
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={!isMudiri ? () => toggle(teacher.id, ind.id, ind.code) : undefined}
                              title={isMudiri ? `${ind.name} — faqat ko'rish rejimi` : ind.name}
                              disabled={isMudiri}
                              style={{
                                width: 34, height: 34, borderRadius: 8,
                                border: changed ? '2px solid #f59e0b' : '1.5px solid transparent',
                                cursor: isMudiri ? 'not-allowed' : 'pointer',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                margin: '0 auto',
                                transition: 'all 0.15s',
                                background: checked
                                  ? isPlus ? '#d1fae5' : '#fee2e2'
                                  : '#f1f5f9',
                                color: checked
                                  ? isPlus ? '#059669' : '#dc2626'
                                  : '#cbd5e1',
                                boxShadow: changed ? '0 0 0 3px rgba(245,158,11,0.15)' : 'none',
                                opacity: isMudiri ? 0.85 : 1,
                              }}
                            >
                              {checked
                                ? isPlus
                                  ? <CheckSquare size={15} />
                                  : <MinusSquare size={15} />
                                : <span style={{
                                    width: 12, height: 12, borderRadius: 3,
                                    border: '2px solid currentColor',
                                    display: 'inline-block',
                                  }} />
                              }
                            </button>
                          )}
                        </td>
                      )
                    })}

                    {/* Jami ball */}
                    <td style={{
                      position: 'sticky', right: 0, zIndex: 10,
                      background: isPos ? '#f0fdf4' : '#fef2f2',
                      borderLeft: '2px solid',
                      borderLeftColor: isPos ? '#bbf7d0' : '#fecaca',
                      borderBottom: '1px solid #f1f5f9',
                      textAlign: 'center',
                      fontSize: 15, fontWeight: 800,
                      color: isPos ? '#059669' : '#dc2626',
                      padding: '0 14px',
                    }}>
                      {total > 0 ? `+${total}%` : `${total}%`}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Legend ── */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 20,
        fontSize: 12, color: '#94a3b8',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 20, height: 20, background: '#d1fae5', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CheckSquare size={12} color="#059669" />
          </div>
          Bajarildi (+%)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 20, height: 20, background: '#fee2e2', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MinusSquare size={12} color="#dc2626" />
          </div>
          Jarima (−%)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 20, height: 20, background: '#fef3c7', border: '2px solid #f59e0b', borderRadius: 4 }} />
          O'zgartirilgan
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
