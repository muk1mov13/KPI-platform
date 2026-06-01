import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { tasksAPI } from '../../api'
import { LoadingPage } from '../../components/common/UI'
import toast from 'react-hot-toast'
import {
  CheckSquare, Clock, CheckCircle, AlertTriangle, X, Sparkles,
  CalendarDays, Flag, ClipboardList, XCircle, UserRound,
} from 'lucide-react'

const PRIORITY = {
  high:   { label: 'Muhim',    color: '#dc2626', bg: '#fef2f2', border: '#fecaca', dot: '#ef4444' },
  medium: { label: "O'rtacha", color: '#d97706', bg: '#fffbeb', border: '#fde68a', dot: '#f59e0b' },
  low:    { label: 'Past',     color: '#15803d', bg: '#f0fdf4', border: '#bbf7d0', dot: '#22c55e' },
}
const getPriority = (p) => PRIORITY[p] || PRIORITY.medium

function ModalWrap({ open, onClose, children }) {
  if (!open) return null
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ background: 'white', borderRadius: 24, padding: '28px', width: '100%', maxWidth: 460, boxShadow: '0 24px 64px rgba(0,0,0,0.18)', animation: 'modalIn 0.2s ease' }}>
        {children}
      </div>
    </div>,
    document.body
  )
}

const SectionHeader = ({ icon: Icon, label, count, color, bg, border }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, padding: '10px 16px', borderRadius: 12, background: bg, border: `1.5px solid ${border}` }}>
    <Icon size={16} color={color} />
    <span style={{ fontSize: 14, fontWeight: 700, color, flex: 1 }}>{label}</span>
    <span style={{ fontSize: 12, fontWeight: 700, padding: '2px 10px', borderRadius: 20, background: 'white', color, border: `1px solid ${border}` }}>{count} ta</span>
  </div>
)

function TaskCard({ t, onClick, accent = '#e2e8f0', strike = false, dim = false }) {
  const pri = getPriority(t.priority)
  return (
    <div onClick={onClick}
      style={{
        background: 'white', borderRadius: 16,
        border: `1.5px solid ${accent}`, padding: '14px 18px',
        opacity: dim ? 0.75 : 1,
        position: 'relative', overflow: 'hidden',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'box-shadow 0.2s, transform 0.15s',
      }}
      onMouseEnter={e => onClick && (e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.08)')}
      onMouseLeave={e => onClick && (e.currentTarget.style.boxShadow = 'none')}
    >
      <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: 4, background: pri.dot }} />
      <div style={{ paddingLeft: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
          <p style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0,
            textDecoration: strike ? 'line-through' : 'none' }}>{t.title}</p>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 3,
            padding: '2px 8px', borderRadius: 12,
            background: pri.bg, border: `1px solid ${pri.border}`,
            fontSize: 10, fontWeight: 700, color: pri.color,
          }}>
            <Flag size={9} /> {pri.label}
          </span>
        </div>
        {t.description && <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 6px', lineHeight: 1.5 }}>{t.description}</p>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 11, color: '#64748b', flexWrap: 'wrap' }}>
          {t.due_date && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <CalendarDays size={11} /> {t.due_date}
            </span>
          )}
          {t.created_by_name && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <UserRound size={11} /> {t.created_by_name}
            </span>
          )}
        </div>
        {t.completion_note && (t.status === 'done' || t.status === 'approved' || t.status === 'rejected') && (
          <div style={{
            marginTop: 8, padding: '7px 10px', borderRadius: 9,
            background: '#f0f9ff', border: '1px solid #bae6fd',
          }}>
            <p style={{ fontSize: 10, fontWeight: 700, color: '#0369a1', margin: '0 0 2px' }}>💬 IZOHINGIZ</p>
            <p style={{ fontSize: 12, color: '#075985', margin: 0, lineHeight: 1.5 }}>{t.completion_note}</p>
          </div>
        )}
        {t.review_note && (t.status === 'approved' || t.status === 'rejected') && (
          <div style={{
            marginTop: 6, padding: '7px 10px', borderRadius: 9,
            background: t.status === 'approved' ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${t.status === 'approved' ? '#bbf7d0' : '#fecaca'}`,
          }}>
            <p style={{ fontSize: 10, fontWeight: 700,
              color: t.status === 'approved' ? '#15803d' : '#b91c1c', margin: '0 0 2px' }}>
              {t.status === 'approved' ? '✓ MUDIR TASDIG\'I' : '✗ MUDIR IZOHI'}
            </p>
            <p style={{ fontSize: 12, color: t.status === 'approved' ? '#166534' : '#991b1b',
              margin: 0, lineHeight: 1.5 }}>{t.review_note}</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function TeacherTasks() {
  const [tasks, setTasks] = useState([])
  const [sel, setSel] = useState(null)        // pending → complete modal
  const [resel, setResel] = useState(null)    // rejected → re-submit modal
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [focused, setFocused] = useState(false)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const r = await tasksAPI.my()
      setTasks(r.data.data || [])
    } catch { toast.error("Yuklab bo'lmadi") }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const complete = async () => {
    const target = sel || resel
    if (!target) return
    setSaving(true)
    try {
      await tasksAPI.complete(target.id, { completion_note: note })
      toast.success('Yuborildi! Mudir tasdig\'ini kuting ✅')
      setSel(null)
      setResel(null)
      setNote('')
      load()
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Xatolik')
    } finally { setSaving(false) }
  }

  if (loading) return <LoadingPage />

  // Statuslar bo'yicha guruhlash
  const pending  = tasks.filter(t => t.status === 'pending')
  const overdue  = tasks.filter(t => t.status === 'overdue')
  const awaiting = tasks.filter(t => t.status === 'done')      // mudir tasdig'ini kutmoqda
  const approved = tasks.filter(t => t.status === 'approved')
  const rejected = tasks.filter(t => t.status === 'rejected')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Premium Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#1c1917 55%,#d97706 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(217,119,6,0.3)',
        boxShadow: '0 20px 48px rgba(217,119,6,0.2)',
        display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap',
      }}>
        <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
          <CheckSquare size={24} color="white" />
        </div>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999, background: 'rgba(255,255,255,0.1)', padding: '4px 10px', fontSize: 11, fontWeight: 700, color: '#fde68a', marginBottom: 8 }}>
            <Sparkles size={11} /> My Tasks
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0 }}>Vazifalarim</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
            {overdue.length  > 0 && <span style={{ fontSize: 12, color: '#fca5a5', fontWeight: 600 }}>⚠️ {overdue.length} muddati o'tgan</span>}
            {pending.length  > 0 && <span style={{ fontSize: 12, color: '#fde68a', fontWeight: 600 }}>⏳ {pending.length} bajarilmagan</span>}
            {awaiting.length > 0 && <span style={{ fontSize: 12, color: '#93c5fd', fontWeight: 600 }}>📋 {awaiting.length} tasdiq kutmoqda</span>}
            {approved.length > 0 && <span style={{ fontSize: 12, color: '#86efac', fontWeight: 600 }}>✅ {approved.length} tasdiqlangan</span>}
            {rejected.length > 0 && <span style={{ fontSize: 12, color: '#fecaca', fontWeight: 600 }}>✗ {rejected.length} rad etilgan</span>}
          </div>
        </div>
      </div>

      {/* ── Info banner ── */}
      <div style={{
        background: 'linear-gradient(135deg,#eff6ff,#dbeafe)',
        border: '1.5px solid #bfdbfe', borderRadius: 14, padding: '12px 16px',
      }}>
        <p style={{ fontSize: 12, color: '#1e40af', margin: 0, lineHeight: 1.6 }}>
          🎯 <strong>Ish jarayoni:</strong> Kafedra mudiri vazifa beradi → siz bajarib "Yuborish" tugmasini bosasiz →
          mudir tasdiqlaydi yoki rad etadi → tasdiqlangan vazifa <strong>+5% kafedra ustamasi</strong> uchun hisoblanadi
        </p>
      </div>

      {/* ── Empty ── */}
      {tasks.length === 0 ? (
        <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #f1f5f9', padding: '60px', textAlign: 'center' }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: '#fffbeb', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
            <CheckSquare size={26} color="#d97706" />
          </div>
          <p style={{ fontSize: 15, fontWeight: 700, color: '#374151', margin: '0 0 6px' }}>Vazifalar yo'q</p>
          <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>Kafedra mudiri tomonidan vazifalar beriladi</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Overdue */}
          {overdue.length > 0 && (
            <div>
              <SectionHeader icon={AlertTriangle} label="Muddati o'tgan" count={overdue.length} color="#dc2626" bg="#fef2f2" border="#fca5a5" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {overdue.map(t => (
                  <div key={t.id} style={{ position: 'relative' }}>
                    <TaskCard t={t} accent="#fca5a5" onClick={() => { setSel(t); setNote('') }} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rejected — qayta yuborish mumkin */}
          {rejected.length > 0 && (
            <div>
              <SectionHeader icon={XCircle} label="Rad etilgan — qayta yuborishingiz mumkin" count={rejected.length} color="#dc2626" bg="#fef2f2" border="#fecaca" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {rejected.map(t => (
                  <div key={t.id}>
                    <TaskCard t={t} accent="#fecaca" onClick={() => { setResel(t); setNote(t.completion_note || '') }} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pending */}
          {pending.length > 0 && (
            <div>
              <SectionHeader icon={Clock} label="Bajarilmagan" count={pending.length} color="#d97706" bg="#fffbeb" border="#fde68a" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {pending.map(t => (
                  <div key={t.id}>
                    <TaskCard t={t} accent="#e2e8f0" onClick={() => { setSel(t); setNote('') }} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Awaiting review */}
          {awaiting.length > 0 && (
            <div>
              <SectionHeader icon={ClipboardList} label="Mudir tasdig'ini kutmoqda" count={awaiting.length} color="#1d4ed8" bg="#eff6ff" border="#bfdbfe" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {awaiting.map(t => (
                  <div key={t.id}>
                    <TaskCard t={t} accent="#bfdbfe" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Approved */}
          {approved.length > 0 && (
            <div>
              <SectionHeader icon={CheckCircle} label="Tasdiqlangan" count={approved.length} color="#16a34a" bg="#f0fdf4" border="#bbf7d0" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {approved.map(t => (
                  <div key={t.id}>
                    <TaskCard t={t} accent="#bbf7d0" strike dim />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Complete / Re-submit Modal ── */}
      <ModalWrap open={!!sel || !!resel} onClose={() => { setSel(null); setResel(null); setNote('') }}>
        {(sel || resel) && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#22c55e,#16a34a)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(22,163,74,0.3)' }}>
                  <CheckSquare size={20} color="white" />
                </div>
                <div>
                  <h2 style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>
                    {resel ? 'Qayta yuborish' : 'Vazifani yakunlash'}
                  </h2>
                  <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>Izoh qoldiring va yuboring</p>
                </div>
              </div>
              <button onClick={() => { setSel(null); setResel(null); setNote('') }} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, padding: 8, cursor: 'pointer' }}>
                <X size={16} color="#64748b" />
              </button>
            </div>
            <div style={{ height: 1, background: '#f1f5f9', marginBottom: 18 }} />

            <div style={{ background: '#f8fafc', borderRadius: 14, padding: '12px 16px', marginBottom: 14, border: '1.5px solid #e2e8f0' }}>
              <p style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: '0 0 4px' }}>
                {(sel || resel).title}
              </p>
              {(sel || resel).description && (
                <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>{(sel || resel).description}</p>
              )}
            </div>

            {/* Rad etilgan bo'lsa — mudir sababi */}
            {resel && resel.review_note && (
              <div style={{
                padding: '10px 13px', borderRadius: 10, marginBottom: 14,
                background: '#fef2f2', border: '1px solid #fecaca',
              }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: '#b91c1c', margin: '0 0 4px' }}>
                  ✗ MUDIR RAD ETISH SABABI
                </p>
                <p style={{ fontSize: 12, color: '#991b1b', margin: 0, lineHeight: 1.6 }}>
                  {resel.review_note}
                </p>
              </div>
            )}

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 7 }}>
                Izoh <span style={{ color: '#94a3b8', fontWeight: 400 }}>(ixtiyoriy)</span>
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder={resel ? 'Qayta bajarilgan ishlarni yozing...' : 'Vazifani qanday bajardingiz...'}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                style={{ width: '100%', boxSizing: 'border-box', padding: '10px 13px', borderRadius: 10, fontSize: 13, background: 'white', color: '#0f172a', outline: 'none', resize: 'none', border: `1.5px solid ${focused ? '#86efac' : '#e5e7eb'}`, transition: 'border-color 0.2s', lineHeight: 1.5 }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => { setSel(null); setResel(null); setNote('') }} disabled={saving} style={{
                flex: 1, padding: '13px', borderRadius: 12, border: '1.5px solid #e2e8f0',
                background: '#f8fafc', color: '#64748b', fontWeight: 600, fontSize: 13,
                cursor: saving ? 'not-allowed' : 'pointer',
              }}>Bekor</button>
              <button onClick={complete} disabled={saving} style={{
                flex: 2, padding: '13px', borderRadius: 12, border: 'none',
                background: saving ? '#e2e8f0' : 'linear-gradient(135deg,#22c55e,#16a34a)',
                color: saving ? '#94a3b8' : 'white', fontWeight: 700, fontSize: 13,
                cursor: saving ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                boxShadow: saving ? 'none' : '0 4px 14px rgba(22,163,74,0.35)',
              }}>
                <CheckCircle size={15} />
                {saving ? 'Yuborilmoqda...' : resel ? 'Qayta yuborish' : 'Bajarildi deb yuborish'}
              </button>
            </div>
          </>
        )}
      </ModalWrap>
    </div>
  )
}
