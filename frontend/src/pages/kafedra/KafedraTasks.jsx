import { useEffect, useState, useMemo } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import {
  Award, Sparkles, CheckCircle, Plus, X, UserRound,
  Calendar, Search, Undo2, Crown, ChevronDown, ClipboardList,
  Flag, Check, XCircle, Clock, Trash2, AlertTriangle,
} from 'lucide-react'
import { kafedraAPI, tasksAPI, teachersAPI } from '../../api'
import { useAuthStore } from '../../store/authStore'
import { LoadingPage } from '../../components/common/UI'

const MONTHS = ['', 'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
                'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr']
const now = new Date()

const PRIORITY = {
  high:   { label: 'Muhim',    color: '#dc2626', bg: '#fef2f2', border: '#fecaca', dot: '#ef4444' },
  medium: { label: "O'rtacha", color: '#d97706', bg: '#fffbeb', border: '#fde68a', dot: '#f59e0b' },
  low:    { label: 'Past',     color: '#15803d', bg: '#f0fdf4', border: '#bbf7d0', dot: '#22c55e' },
}
const getPriority = (p) => PRIORITY[p] || PRIORITY.medium

const STATUS_META = {
  pending:  { label: 'Bajarilmagan', color: '#92400e', bg: '#fffbeb', border: '#fde68a', icon: Clock },
  done:     { label: 'Tasdiq kutilmoqda', color: '#1d4ed8', bg: '#eff6ff', border: '#bfdbfe', icon: ClipboardList },
  approved: { label: 'Tasdiqlangan', color: '#15803d', bg: '#f0fdf4', border: '#bbf7d0', icon: CheckCircle },
  rejected: { label: 'Rad etildi',    color: '#b91c1c', bg: '#fef2f2', border: '#fecaca', icon: XCircle },
  overdue:  { label: 'Muddati o\'tdi', color: '#7c2d12', bg: '#fff7ed', border: '#fed7aa', icon: AlertTriangle },
}
const getStatus = (s) => STATUS_META[s] || STATUS_META.pending

/* ── Modal wrapper ─────────────────────────────────────────────── */
function ModalWrap({ open, onClose, children, maxWidth = 480 }) {
  if (!open) return null
  return createPortal(
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, zIndex: 50,
      background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background: 'white', borderRadius: 22, padding: 26,
        width: '100%', maxWidth, maxHeight: '90vh', overflowY: 'auto',
        boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
        animation: 'modalIn 0.2s ease',
      }}>
        {children}
      </div>
    </div>,
    document.body
  )
}

/* ── Select ────────────────────────────────────────────────────── */
function Select({ value, onChange, children, minWidth = 110 }) {
  return (
    <div style={{ position: 'relative', minWidth }}>
      <select value={value} onChange={onChange} style={{
        width: '100%', appearance: 'none',
        padding: '9px 32px 9px 12px', borderRadius: 10, fontSize: 13, fontWeight: 600,
        background: 'white', color: '#334155',
        border: '1.5px solid #dbe3f1', outline: 'none', cursor: 'pointer',
      }}>{children}</select>
      <ChevronDown size={13} color="#94a3b8" style={{
        position: 'absolute', right: 10, top: '50%',
        transform: 'translateY(-50%)', pointerEvents: 'none',
      }} />
    </div>
  )
}

/* ═════════════════════════════════════════════════════════════════
   Asosiy sahifa
   ═════════════════════════════════════════════════════════════════ */
export default function KafedraTasks() {
  const departmentId = useAuthStore(s => s.departmentId)
  const [year,  setYear]  = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [tab,   setTab]   = useState('tasks')   // 'tasks' | 'ustama'
  const [loading, setLoading] = useState(true)

  // Vazifalar (tasks)
  const [tasks,    setTasks]    = useState([])
  const [teachers, setTeachers] = useState([])

  // Ustama
  const [ustamaItems, setUstamaItems] = useState([])
  const [indicator,   setIndicator]   = useState(null)

  // Filters
  const [filterTeacher, setFilterTeacher] = useState('')
  const [filterStatus,  setFilterStatus]  = useState('all')

  // Modal state — vazifa yaratish
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({ teacher_id: '', title: '', description: '', due_date: '', priority: 'medium' })

  // Modal state — review (approve/reject)
  const [reviewModal, setReviewModal] = useState(null)  // { task, action: 'approve'|'reject' }
  const [reviewNote, setReviewNote]   = useState('')

  // Modal state — ustama berish
  const [ustamaModal, setUstamaModal] = useState(null)  // { teacher, action }
  const [ustamaNote, setUstamaNote]   = useState('')

  const [saving, setSaving] = useState(false)

  // ── Yuklash ──
  const load = async () => {
    setLoading(true)
    try {
      const [tRes, ustRes, tcRes] = await Promise.all([
        tasksAPI.list({ year, month }),
        kafedraAPI.listUstama(year, month),
        teachersAPI.list({ department_id: departmentId }).catch(() => ({ data: { data: [] } })),
      ])
      setTasks(tRes.data?.data || [])
      setUstamaItems(ustRes.data?.data || [])
      setIndicator(ustRes.data?.indicator || null)
      const td = tcRes.data?.data || tcRes.data || []
      // Faqat o'z kafedra teacherlari
      const ownDept = Array.isArray(td)
        ? td.filter(t => !departmentId || t.department_id === departmentId)
        : []
      setTeachers(ownDept)
    } catch (e) {
      toast.error(e.response?.data?.detail || "Yuklab bo'lmadi")
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [year, month])

  // ── Yangi vazifa yaratish ──
  const createTask = async () => {
    if (!form.teacher_id) return toast.error("O'qituvchini tanlang")
    if (!form.title.trim()) return toast.error('Sarlavha majburiy')
    setSaving(true)
    try {
      await tasksAPI.create({
        teacher_id:  form.teacher_id,
        title:       form.title.trim(),
        description: form.description.trim() || undefined,
        due_date:    form.due_date || undefined,
        priority:    form.priority,
      })
      toast.success('Vazifa yaratildi')
      setCreateOpen(false)
      setForm({ teacher_id: '', title: '', description: '', due_date: '', priority: 'medium' })
      load()
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Xatolik')
    } finally { setSaving(false) }
  }

  // ── Vazifa o'chirish ──
  const deleteTask = async (id) => {
    if (!confirm("Vazifani o'chirishni tasdiqlaysizmi?")) return
    try {
      await tasksAPI.delete(id)
      toast.success("O'chirildi")
      load()
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Xatolik')
    }
  }

  // ── Review (tasdiqlash / rad etish) ──
  const submitReview = async () => {
    if (!reviewModal) return
    if (reviewModal.action === 'reject' && !reviewNote.trim()) {
      return toast.error('Rad etish uchun sabab majburiy')
    }
    setSaving(true)
    try {
      await tasksAPI.review(reviewModal.task.id, {
        action: reviewModal.action,
        review_note: reviewNote.trim() || undefined,
      })
      toast.success(reviewModal.action === 'approve' ? '✓ Vazifa tasdiqlandi' : '✗ Vazifa rad etildi')
      setReviewModal(null)
      setReviewNote('')
      load()
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Xatolik')
    } finally { setSaving(false) }
  }

  // ── Ustama berish / qaytarib olish ──
  const submitUstama = async () => {
    if (!ustamaModal) return
    setSaving(true)
    try {
      if (ustamaModal.action === 'give') {
        await kafedraAPI.giveUstama({
          teacher_id: ustamaModal.teacher.teacher_id,
          year, month,
          note: ustamaNote.trim() || undefined,
        })
        toast.success(`+${indicator?.base_score || 5}% ustama berildi`)
      } else {
        await kafedraAPI.revokeUstama(ustamaModal.teacher.teacher_id, year, month)
        toast.success('Ustama qaytarib olindi')
      }
      setUstamaModal(null)
      setUstamaNote('')
      load()
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Xatolik')
    } finally { setSaving(false) }
  }

  // ── Filterlangan vazifalar ──
  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      if (filterTeacher && t.teacher_id !== filterTeacher) return false
      if (filterStatus !== 'all' && t.status !== filterStatus) return false
      return true
    })
  }, [tasks, filterTeacher, filterStatus])

  const taskStats = useMemo(() => ({
    total:    tasks.length,
    pending:  tasks.filter(t => t.status === 'pending').length,
    done:     tasks.filter(t => t.status === 'done').length,
    approved: tasks.filter(t => t.status === 'approved').length,
    rejected: tasks.filter(t => t.status === 'rejected').length,
  }), [tasks])

  const ustamaStats = useMemo(() => ({
    total:     ustamaItems.length,
    given:     ustamaItems.filter(i => i.given).length,
    eligible:  ustamaItems.filter(i => i.eligible && !i.given).length,
    notReady:  ustamaItems.filter(i => !i.eligible && !i.given).length,
  }), [ustamaItems])

  if (loading) return <LoadingPage />

  const baseScore = indicator?.base_score || 5

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, paddingBottom: 32 }}>
      {/* ── Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#1e3a8a 55%,#7c3aed 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(196,181,253,0.35)',
        boxShadow: '0 20px 48px rgba(124,58,237,0.32)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 46, height: 46, borderRadius: 13,
            background: 'rgba(255,255,255,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Crown size={24} color="white" />
          </div>
          <div>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999,
              background: 'rgba(255,255,255,0.1)', padding: '5px 11px',
              fontSize: 11, fontWeight: 700, color: '#ddd6fe', marginBottom: 8,
            }}>
              <Sparkles size={11} /> Kafedra mudiri paneli
            </div>
            <h1 style={{ fontSize: 21, fontWeight: 800, color: 'white', margin: 0 }}>
              Vazifalar va Kafedra ustamasi
            </h1>
            <p style={{ fontSize: 13, color: 'rgba(221,214,254,0.85)', margin: '2px 0 0' }}>
              Vazifa bering · Teacher bajaradi · Siz tasdiqlaysiz · <strong>+{baseScore}%</strong> ustama tayinlanadi
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <Select value={month} onChange={e => setMonth(+e.target.value)} minWidth={120}>
            {MONTHS.slice(1).map((m, i) => (
              <option key={i + 1} value={i + 1}>{m}</option>
            ))}
          </Select>
          <Select value={year} onChange={e => setYear(+e.target.value)} minWidth={90}>
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </Select>
        </div>
      </div>

      {/* ── Tab switcher ── */}
      <div style={{
        display: 'flex', gap: 4, background: '#f1f5f9',
        borderRadius: 14, padding: 4,
      }}>
        {[
          { id: 'tasks',  label: 'Vazifalar', icon: ClipboardList, count: taskStats.total },
          { id: 'ustama', label: 'Kafedra ustamasi', icon: Award, count: ustamaStats.given },
        ].map(t => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              flex: 1, padding: '11px 18px', borderRadius: 10, border: 'none',
              background: active ? 'linear-gradient(135deg,#6366f1,#8b5cf6)' : 'transparent',
              color: active ? 'white' : '#64748b',
              fontWeight: 700, fontSize: 13, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              transition: 'all 0.2s',
            }}>
              <Icon size={15} /> {t.label}
              <span style={{
                padding: '1px 8px', borderRadius: 10, fontSize: 11, fontWeight: 800,
                background: active ? 'rgba(255,255,255,0.25)' : '#e2e8f0',
                color: active ? 'white' : '#64748b',
              }}>{t.count}</span>
            </button>
          )
        })}
      </div>

      {/* ═════════════════════════════════════════════
          TAB 1: Vazifalar
          ═════════════════════════════════════════════ */}
      {tab === 'tasks' && (
        <>
          {/* Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: 12 }}>
            {[
              { label: 'Jami',          val: taskStats.total,    grad: 'linear-gradient(135deg,#3b82f6,#6366f1)', border: '#bfdbfe' },
              { label: 'Bajarilmagan',  val: taskStats.pending,  grad: 'linear-gradient(135deg,#f59e0b,#d97706)', border: '#fde68a' },
              { label: 'Tasdiq kutmoq', val: taskStats.done,     grad: 'linear-gradient(135deg,#3b82f6,#1e40af)', border: '#bfdbfe' },
              { label: 'Tasdiqlangan',  val: taskStats.approved, grad: 'linear-gradient(135deg,#10b981,#059669)', border: '#bbf7d0' },
              { label: 'Rad etilgan',   val: taskStats.rejected, grad: 'linear-gradient(135deg,#ef4444,#dc2626)', border: '#fecaca' },
            ].map(({ label, val, grad, border }) => (
              <div key={label} style={{
                background: 'white', border: `1.5px solid ${border}`,
                borderRadius: 14, padding: '13px 16px',
                display: 'flex', alignItems: 'center', gap: 11,
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)', position: 'relative', overflow: 'hidden',
              }}>
                <div style={{
                  position: 'absolute', top: 0, left: 0, right: 0, height: 3,
                  background: grad, borderRadius: '14px 14px 0 0',
                }} />
                <p style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', margin: 0, flex: 1 }}>{val}</p>
                <p style={{ fontSize: 11, color: '#64748b', margin: 0, fontWeight: 600, textAlign: 'right' }}>{label}</p>
              </div>
            ))}
          </div>

          {/* Filters + Create button */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <Select value={filterTeacher} onChange={e => setFilterTeacher(e.target.value)} minWidth={200}>
              <option value="">Barcha o'qituvchilar</option>
              {teachers.map(t => <option key={t.id} value={t.id}>{t.full_name}</option>)}
            </Select>
            <Select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} minWidth={160}>
              <option value="all">Barcha holatlar</option>
              <option value="pending">Bajarilmagan</option>
              <option value="done">Tasdiq kutmoqda</option>
              <option value="approved">Tasdiqlangan</option>
              <option value="rejected">Rad etilgan</option>
              <option value="overdue">Muddati o'tgan</option>
            </Select>
            <div style={{ flex: 1 }} />
            <button onClick={() => setCreateOpen(true)} style={{
              display: 'flex', alignItems: 'center', gap: 7,
              padding: '10px 18px', borderRadius: 12, border: 'none',
              background: 'linear-gradient(135deg,#10b981,#059669)',
              color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(16,185,129,0.3)',
            }}>
              <Plus size={15} /> Yangi vazifa
            </button>
          </div>

          {/* Tasks list */}
          {filteredTasks.length === 0 ? (
            <div style={{
              background: 'white', borderRadius: 20, padding: '50px',
              border: '1.5px dashed #e2e8f0', textAlign: 'center',
            }}>
              <div style={{ width: 50, height: 50, borderRadius: 14, background: '#f1f5f9',
                display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                <ClipboardList size={24} color="#94a3b8" />
              </div>
              <p style={{ fontSize: 14, fontWeight: 700, color: '#475569', margin: '0 0 4px' }}>
                Vazifalar topilmadi
              </p>
              <p style={{ fontSize: 12, color: '#94a3b8', margin: 0 }}>
                Birinchi vazifani yarating yoki filtrni o'zgartiring
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filteredTasks.map(t => {
                const pri = getPriority(t.priority)
                const st  = getStatus(t.status)
                const StIcon = st.icon
                const due = t.due_date ? new Date(t.due_date) : null
                const today = new Date()
                today.setHours(0,0,0,0)
                const daysLeft = due ? Math.round((due - today) / 86400000) : null

                return (
                  <div key={t.id} style={{
                    background: 'white', borderRadius: 16,
                    border: `1.5px solid ${st.border}`,
                    padding: '14px 18px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                    display: 'flex', alignItems: 'flex-start', gap: 12,
                    position: 'relative', overflow: 'hidden',
                  }}>
                    <div style={{
                      position: 'absolute', top: 0, left: 0, bottom: 0, width: 4,
                      background: pri.dot,
                    }} />

                    <div style={{ flex: 1, minWidth: 0, paddingLeft: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                        <p style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0 }}>{t.title}</p>
                        {/* Priority chip */}
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '2px 8px', borderRadius: 12,
                          background: pri.bg, border: `1px solid ${pri.border}`,
                          fontSize: 10, fontWeight: 700, color: pri.color,
                        }}>
                          <Flag size={10} /> {pri.label}
                        </span>
                        {/* Status chip */}
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '2px 8px', borderRadius: 12,
                          background: st.bg, border: `1px solid ${st.border}`,
                          fontSize: 10, fontWeight: 700, color: st.color,
                        }}>
                          <StIcon size={10} /> {st.label}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: '#64748b', flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <UserRound size={12} /> {t.teacher_name}
                        </span>
                        {due && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4,
                            color: daysLeft < 0 ? '#dc2626' : daysLeft <= 2 ? '#d97706' : '#64748b' }}>
                            <Calendar size={12} /> {due.toLocaleDateString()}
                            {daysLeft != null && t.status === 'pending' && (
                              <span style={{ fontWeight: 700 }}>
                                {daysLeft < 0 ? ` (${Math.abs(daysLeft)} kun o'tdi)` : daysLeft === 0 ? ' (bugun)' : ` (${daysLeft} kun qoldi)`}
                              </span>
                            )}
                          </span>
                        )}
                      </div>

                      {t.description && (
                        <p style={{ fontSize: 12, color: '#475569', margin: '8px 0 0', lineHeight: 1.5 }}>
                          {t.description}
                        </p>
                      )}

                      {/* Teacher's completion note */}
                      {t.completion_note && (t.status === 'done' || t.status === 'approved' || t.status === 'rejected') && (
                        <div style={{
                          marginTop: 8, padding: '8px 11px', borderRadius: 9,
                          background: '#f0f9ff', border: '1px solid #bae6fd',
                        }}>
                          <p style={{ fontSize: 10, fontWeight: 700, color: '#0369a1', margin: '0 0 3px' }}>
                            💬 O'QITUVCHI IZOHI
                          </p>
                          <p style={{ fontSize: 12, color: '#075985', margin: 0, lineHeight: 1.5 }}>
                            {t.completion_note}
                          </p>
                        </div>
                      )}

                      {/* Mudir's review note */}
                      {t.review_note && (t.status === 'approved' || t.status === 'rejected') && (
                        <div style={{
                          marginTop: 6, padding: '8px 11px', borderRadius: 9,
                          background: t.status === 'approved' ? '#f0fdf4' : '#fef2f2',
                          border: `1px solid ${t.status === 'approved' ? '#bbf7d0' : '#fecaca'}`,
                        }}>
                          <p style={{ fontSize: 10, fontWeight: 700,
                            color: t.status === 'approved' ? '#15803d' : '#b91c1c', margin: '0 0 3px' }}>
                            {t.status === 'approved' ? '✓ MUDIR TASDIG\'I' : '✗ RAD ETISH SABABI'}
                          </p>
                          <p style={{ fontSize: 12,
                            color: t.status === 'approved' ? '#166534' : '#991b1b',
                            margin: 0, lineHeight: 1.5 }}>
                            {t.review_note}
                          </p>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
                      {/* Approve/Reject buttons for 'done' status */}
                      {t.status === 'done' && (
                        <>
                          <button onClick={() => { setReviewModal({ task: t, action: 'approve' }); setReviewNote('') }} style={{
                            display: 'flex', alignItems: 'center', gap: 5,
                            padding: '6px 12px', borderRadius: 9, border: 'none',
                            background: 'linear-gradient(135deg,#10b981,#059669)',
                            color: 'white', fontWeight: 700, fontSize: 11, cursor: 'pointer',
                            boxShadow: '0 2px 6px rgba(16,185,129,0.3)',
                          }}>
                            <Check size={12} /> Tasdiqlash
                          </button>
                          <button onClick={() => { setReviewModal({ task: t, action: 'reject' }); setReviewNote('') }} style={{
                            display: 'flex', alignItems: 'center', gap: 5,
                            padding: '6px 12px', borderRadius: 9,
                            border: '1.5px solid #fecaca', background: '#fef2f2',
                            color: '#dc2626', fontWeight: 700, fontSize: 11, cursor: 'pointer',
                          }}>
                            <XCircle size={12} /> Rad etish
                          </button>
                        </>
                      )}
                      {/* Delete (pending/rejected/overdue uchun) */}
                      {(t.status === 'pending' || t.status === 'rejected' || t.status === 'overdue') && (
                        <button onClick={() => deleteTask(t.id)} title="Vazifani o'chirish" style={{
                          padding: '6px 10px', borderRadius: 9,
                          border: '1px solid #fecaca', background: '#fef2f2',
                          color: '#dc2626', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', gap: 4,
                          fontSize: 11, fontWeight: 600,
                        }}>
                          <Trash2 size={11} /> O'chirish
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* ═════════════════════════════════════════════
          TAB 2: Kafedra ustamasi
          ═════════════════════════════════════════════ */}
      {tab === 'ustama' && (
        <>
          {/* Info banner */}
          <div style={{
            background: 'linear-gradient(135deg,#fffbeb,#fef3c7)',
            border: '1.5px solid #fde68a', borderRadius: 14, padding: '14px 18px',
            display: 'flex', alignItems: 'flex-start', gap: 10,
          }}>
            <span style={{ fontSize: 20 }}>💡</span>
            <div>
              <p style={{ fontSize: 13, fontWeight: 700, color: '#92400e', margin: '0 0 4px' }}>
                Ustama berish qoidasi
              </p>
              <p style={{ fontSize: 12, color: '#78350f', margin: 0, lineHeight: 1.6 }}>
                Avval o'qituvchiga vazifa bering · Teacher bajarib chiqsin · Siz tasdiqlang · <strong>so'ng shu oy uchun +{baseScore}% ustama berish mumkin bo'ladi</strong>
                <br />
                Bir oyga 1 marta · Faqat bergan mudir qaytarib olishi mumkin
              </p>
            </div>
          </div>

          {/* Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 12 }}>
            {[
              { label: "Jami o'qituvchi",   val: ustamaStats.total,    grad: 'linear-gradient(135deg,#3b82f6,#6366f1)', border: '#bfdbfe' },
              { label: 'Ustama berildi',    val: ustamaStats.given,    grad: 'linear-gradient(135deg,#10b981,#059669)', border: '#bbf7d0' },
              { label: 'Berishga tayyor',   val: ustamaStats.eligible, grad: 'linear-gradient(135deg,#f59e0b,#d97706)', border: '#fde68a' },
              { label: 'Vazifa kutmoqda',   val: ustamaStats.notReady, grad: 'linear-gradient(135deg,#94a3b8,#64748b)', border: '#e2e8f0' },
            ].map(({ label, val, grad, border }) => (
              <div key={label} style={{
                background: 'white', border: `1.5px solid ${border}`,
                borderRadius: 14, padding: '14px 18px',
                display: 'flex', alignItems: 'center', gap: 12,
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)', position: 'relative', overflow: 'hidden',
              }}>
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3,
                  background: grad, borderRadius: '14px 14px 0 0' }} />
                <p style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', margin: 0, flex: 1 }}>{val}</p>
                <p style={{ fontSize: 11, color: '#64748b', margin: 0, fontWeight: 600, textAlign: 'right' }}>{label}</p>
              </div>
            ))}
          </div>

          {/* Teachers grid */}
          {ustamaItems.length === 0 ? (
            <div style={{
              background: 'white', borderRadius: 20, padding: '50px',
              border: '1.5px dashed #e2e8f0', textAlign: 'center',
            }}>
              <p style={{ fontSize: 14, fontWeight: 700, color: '#475569', margin: 0 }}>
                Kafedrangizda o'qituvchilar yo'q
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(340px,1fr))', gap: 12 }}>
              {ustamaItems.map(t => {
                const given     = t.given
                const eligible  = t.eligible
                return (
                  <div key={t.teacher_id} style={{
                    background: 'white', borderRadius: 18,
                    border: `1.5px solid ${given ? '#bbf7d0' : eligible ? '#fde68a' : '#e2e8f0'}`,
                    padding: '16px 18px',
                    boxShadow: given
                      ? '0 2px 12px rgba(16,185,129,0.08)'
                      : '0 2px 8px rgba(0,0,0,0.04)',
                    display: 'flex', flexDirection: 'column', gap: 12,
                  }}>
                    {/* Header */}
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <div style={{
                        width: 42, height: 42, borderRadius: 11, flexShrink: 0,
                        background: given
                          ? 'linear-gradient(135deg,#10b981,#059669)'
                          : eligible
                            ? 'linear-gradient(135deg,#f59e0b,#d97706)'
                            : 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: 'white', fontWeight: 800, fontSize: 16,
                      }}>
                        {(t.full_name || '?')[0]}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: 14, fontWeight: 700, color: '#0f172a',
                          margin: '0 0 2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {t.full_name}
                        </p>
                        <p style={{ fontSize: 11, color: '#64748b', margin: 0 }}>
                          {t.academic_title || t.position || '—'}
                        </p>
                      </div>
                      {given && (
                        <span style={{
                          padding: '3px 9px', borderRadius: 20, flexShrink: 0,
                          background: '#dcfce7', color: '#15803d',
                          fontSize: 11, fontWeight: 700, border: '1px solid #bbf7d0',
                        }}>+{baseScore}%</span>
                      )}
                    </div>

                    {/* Task progress */}
                    <div style={{
                      padding: '10px 12px', borderRadius: 11,
                      background: '#f8fafc', border: '1px solid #e2e8f0',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>
                          Tasdiqlangan vazifalar
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 800,
                          color: t.approved_tasks > 0 ? '#15803d' : '#94a3b8' }}>
                          {t.approved_tasks} / {t.total_tasks}
                        </span>
                      </div>
                      <div style={{ height: 6, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
                        <div style={{
                          height: '100%',
                          width: t.total_tasks > 0 ? `${(t.approved_tasks / t.total_tasks) * 100}%` : '0%',
                          background: 'linear-gradient(90deg,#10b981,#059669)',
                          borderRadius: 99, transition: 'width 0.5s',
                        }} />
                      </div>
                      {(t.pending_tasks > 0 || t.done_tasks > 0 || t.rejected_tasks > 0) && (
                        <div style={{ display: 'flex', gap: 8, marginTop: 6, fontSize: 10, color: '#94a3b8', flexWrap: 'wrap' }}>
                          {t.done_tasks > 0 && <span>📋 {t.done_tasks} tasdiq kutmoqda</span>}
                          {t.pending_tasks > 0 && <span>⏳ {t.pending_tasks} bajarilmagan</span>}
                          {t.rejected_tasks > 0 && <span>✗ {t.rejected_tasks} rad etilgan</span>}
                        </div>
                      )}
                    </div>

                    {/* Status banner */}
                    {given ? (
                      <div style={{ padding: '8px 12px', borderRadius: 10,
                        background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                        <p style={{ fontSize: 11, color: '#15803d', margin: 0, lineHeight: 1.5 }}>
                          <strong>Bergan:</strong> {t.given_by_name || '—'}
                          {t.given_at && <> · {new Date(t.given_at).toLocaleDateString()}</>}
                        </p>
                        {t.note && (
                          <p style={{ fontSize: 11, color: '#166534', margin: '4px 0 0', fontStyle: 'italic' }}>
                            "{t.note}"
                          </p>
                        )}
                      </div>
                    ) : eligible ? (
                      <div style={{ padding: '8px 12px', borderRadius: 10,
                        background: '#fffbeb', border: '1px solid #fde68a' }}>
                        <p style={{ fontSize: 11, color: '#92400e', margin: 0, lineHeight: 1.5 }}>
                          ✨ <strong>Ustama berishga tayyor</strong> — {t.approved_tasks} ta vazifa tasdiqlangan
                        </p>
                      </div>
                    ) : (
                      <div style={{ padding: '8px 12px', borderRadius: 10,
                        background: '#f8fafc', border: '1px dashed #e2e8f0' }}>
                        <p style={{ fontSize: 11, color: '#94a3b8', margin: 0, textAlign: 'center' }}>
                          Hali tasdiqlangan vazifa yo'q — avval vazifa bering va tasdiqlang
                        </p>
                      </div>
                    )}

                    {/* Action button */}
                    {given ? (
                      <button
                        disabled={!t.can_revoke}
                        onClick={() => { setUstamaModal({ teacher: t, action: 'revoke' }); setUstamaNote('') }}
                        title={!t.can_revoke ? "Faqat ustamani bergan mudir qaytarib olishi mumkin" : ""}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                          padding: '9px', borderRadius: 10, border: '1.5px solid #fecaca',
                          background: t.can_revoke ? '#fef2f2' : '#f8fafc',
                          color: t.can_revoke ? '#dc2626' : '#cbd5e1',
                          fontWeight: 700, fontSize: 12,
                          cursor: t.can_revoke ? 'pointer' : 'not-allowed',
                          opacity: t.can_revoke ? 1 : 0.6,
                        }}>
                        <Undo2 size={13} /> Ustamani qaytarib olish
                      </button>
                    ) : eligible ? (
                      <button onClick={() => { setUstamaModal({ teacher: t, action: 'give' }); setUstamaNote('') }} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                        padding: '10px', borderRadius: 10, border: 'none',
                        background: 'linear-gradient(135deg,#10b981,#059669)',
                        color: 'white', fontWeight: 800, fontSize: 12, cursor: 'pointer',
                        boxShadow: '0 3px 10px rgba(16,185,129,0.3)',
                      }}>
                        <Plus size={13} /> +{baseScore}% ustama berish
                      </button>
                    ) : (
                      <button disabled title="Avval vazifa berib, tasdiqlang" style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                        padding: '10px', borderRadius: 10, border: '1.5px solid #e2e8f0',
                        background: '#f8fafc', color: '#cbd5e1',
                        fontWeight: 700, fontSize: 12, cursor: 'not-allowed',
                      }}>
                        <Plus size={13} /> Ustama berib bo'lmaydi
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* ═══ Yangi vazifa modal ═══ */}
      <ModalWrap open={createOpen} onClose={() => !saving && setCreateOpen(false)}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'linear-gradient(135deg,#10b981,#059669)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Plus size={22} color="white" />
          </div>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', margin: 0 }}>Yangi vazifa</h2>
            <p style={{ fontSize: 12, color: '#64748b', margin: '3px 0 0' }}>
              O'qituvchiga vazifa berish
            </p>
          </div>
          <button onClick={() => !saving && setCreateOpen(false)} style={{
            background: '#f1f5f9', border: 'none', borderRadius: 8, padding: 7, cursor: 'pointer',
          }}>
            <X size={15} color="#64748b" />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 6 }}>
              O'qituvchi <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <select value={form.teacher_id} onChange={e => setForm({ ...form, teacher_id: e.target.value })} style={{
              width: '100%', boxSizing: 'border-box',
              padding: '10px 13px', borderRadius: 10, fontSize: 13, fontWeight: 600,
              background: 'white', color: '#0f172a',
              border: '1.5px solid #e5e7eb', outline: 'none', cursor: 'pointer',
            }}>
              <option value="">Tanlang...</option>
              {teachers.map(t => <option key={t.id} value={t.id}>{t.full_name}</option>)}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 6 }}>
              Sarlavha <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="Masalan: Kafedra yig'inida ishtirok etish" style={{
                width: '100%', boxSizing: 'border-box',
                padding: '10px 13px', borderRadius: 10, fontSize: 13,
                background: 'white', color: '#0f172a',
                border: '1.5px solid #e5e7eb', outline: 'none',
              }} />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 6 }}>
              Tavsif <span style={{ color: '#94a3b8', fontWeight: 400 }}>(ixtiyoriy)</span>
            </label>
            <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
              rows={3} placeholder="Vazifa haqida batafsil..." style={{
                width: '100%', boxSizing: 'border-box',
                padding: '10px 13px', borderRadius: 10, fontSize: 13,
                background: 'white', color: '#0f172a', resize: 'none',
                border: '1.5px solid #e5e7eb', outline: 'none', lineHeight: 1.5,
              }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 6 }}>
                Muddat
              </label>
              <input type="date" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} style={{
                width: '100%', boxSizing: 'border-box',
                padding: '10px 13px', borderRadius: 10, fontSize: 13,
                background: 'white', color: '#0f172a',
                border: '1.5px solid #e5e7eb', outline: 'none',
              }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 6 }}>
                Muhimligi
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 5 }}>
                {['high', 'medium', 'low'].map(p => {
                  const pri = getPriority(p)
                  const active = form.priority === p
                  return (
                    <button key={p} type="button" onClick={() => setForm({ ...form, priority: p })} style={{
                      padding: '8px 4px', borderRadius: 9, cursor: 'pointer',
                      border: `1.5px solid ${active ? pri.color : '#e5e7eb'}`,
                      background: active ? pri.bg : 'white',
                      color: active ? pri.color : '#64748b',
                      fontWeight: 700, fontSize: 11,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                    }}>
                      <Flag size={10} /> {pri.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <button onClick={() => setCreateOpen(false)} disabled={saving} style={{
            flex: 1, padding: '11px', borderRadius: 12,
            border: '1.5px solid #e2e8f0', background: 'white',
            color: '#64748b', fontWeight: 700, fontSize: 13,
            cursor: saving ? 'not-allowed' : 'pointer',
          }}>Bekor qilish</button>
          <button onClick={createTask} disabled={saving} style={{
            flex: 1, padding: '11px', borderRadius: 12, border: 'none',
            background: saving ? '#e2e8f0' : 'linear-gradient(135deg,#10b981,#059669)',
            color: saving ? '#94a3b8' : 'white',
            fontWeight: 800, fontSize: 13,
            cursor: saving ? 'not-allowed' : 'pointer',
            boxShadow: saving ? 'none' : '0 4px 14px rgba(16,185,129,0.3)',
          }}>{saving ? 'Saqlanmoqda...' : 'Vazifa yaratish'}</button>
        </div>
      </ModalWrap>

      {/* ═══ Review modal ═══ */}
      <ModalWrap open={!!reviewModal} onClose={() => !saving && setReviewModal(null)}>
        {reviewModal && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: reviewModal.action === 'approve'
                  ? 'linear-gradient(135deg,#10b981,#059669)'
                  : 'linear-gradient(135deg,#ef4444,#dc2626)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {reviewModal.action === 'approve'
                  ? <Check size={22} color="white" />
                  : <XCircle size={22} color="white" />}
              </div>
              <div style={{ flex: 1 }}>
                <h2 style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  {reviewModal.action === 'approve' ? 'Vazifani tasdiqlash' : 'Vazifani rad etish'}
                </h2>
                <p style={{ fontSize: 12, color: '#64748b', margin: '3px 0 0' }}>
                  {reviewModal.task.title}
                </p>
              </div>
              <button onClick={() => !saving && setReviewModal(null)} style={{
                background: '#f1f5f9', border: 'none', borderRadius: 8, padding: 7, cursor: 'pointer',
              }}>
                <X size={15} color="#64748b" />
              </button>
            </div>

            {reviewModal.task.completion_note && (
              <div style={{ padding: '10px 13px', borderRadius: 10, marginBottom: 14,
                background: '#f0f9ff', border: '1px solid #bae6fd' }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: '#0369a1', margin: '0 0 4px' }}>
                  💬 O'QITUVCHI IZOHI
                </p>
                <p style={{ fontSize: 12, color: '#075985', margin: 0, lineHeight: 1.6 }}>
                  {reviewModal.task.completion_note}
                </p>
              </div>
            )}

            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 6 }}>
              {reviewModal.action === 'approve' ? 'Izoh' : 'Rad etish sababi'}
              {reviewModal.action === 'reject' && <span style={{ color: '#ef4444' }}> *</span>}
              {reviewModal.action === 'approve' && <span style={{ color: '#94a3b8', fontWeight: 400 }}> (ixtiyoriy)</span>}
            </label>
            <textarea value={reviewNote} onChange={e => setReviewNote(e.target.value)}
              rows={3}
              placeholder={reviewModal.action === 'approve' ? "Maqtov yoki sharh..." : "Nima uchun rad etilyapti?"}
              style={{
                width: '100%', boxSizing: 'border-box',
                padding: '10px 13px', borderRadius: 10, fontSize: 13,
                background: 'white', color: '#0f172a', resize: 'none',
                border: '1.5px solid #e5e7eb', outline: 'none', lineHeight: 1.5,
              }} />

            <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
              <button onClick={() => setReviewModal(null)} disabled={saving} style={{
                flex: 1, padding: '11px', borderRadius: 12,
                border: '1.5px solid #e2e8f0', background: 'white',
                color: '#64748b', fontWeight: 700, fontSize: 13,
                cursor: saving ? 'not-allowed' : 'pointer',
              }}>Bekor qilish</button>
              <button onClick={submitReview} disabled={saving} style={{
                flex: 1, padding: '11px', borderRadius: 12, border: 'none',
                background: saving ? '#e2e8f0'
                  : reviewModal.action === 'approve'
                    ? 'linear-gradient(135deg,#10b981,#059669)'
                    : 'linear-gradient(135deg,#ef4444,#dc2626)',
                color: saving ? '#94a3b8' : 'white',
                fontWeight: 800, fontSize: 13,
                cursor: saving ? 'not-allowed' : 'pointer',
              }}>
                {saving ? 'Saqlanmoqda...'
                  : reviewModal.action === 'approve' ? '✓ Tasdiqlash' : '✗ Rad etish'}
              </button>
            </div>
          </>
        )}
      </ModalWrap>

      {/* ═══ Ustama modal ═══ */}
      <ModalWrap open={!!ustamaModal} onClose={() => !saving && setUstamaModal(null)}>
        {ustamaModal && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: ustamaModal.action === 'give'
                  ? 'linear-gradient(135deg,#10b981,#059669)'
                  : 'linear-gradient(135deg,#ef4444,#dc2626)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {ustamaModal.action === 'give'
                  ? <Award size={22} color="white" />
                  : <Undo2 size={22} color="white" />}
              </div>
              <div style={{ flex: 1 }}>
                <h2 style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  {ustamaModal.action === 'give' ? 'Ustama berish' : 'Ustamani qaytarib olish'}
                </h2>
                <p style={{ fontSize: 12, color: '#64748b', margin: '3px 0 0' }}>
                  {ustamaModal.teacher.full_name} · {MONTHS[month]} {year}
                </p>
              </div>
              <button onClick={() => !saving && setUstamaModal(null)} style={{
                background: '#f1f5f9', border: 'none', borderRadius: 8, padding: 7, cursor: 'pointer',
              }}>
                <X size={15} color="#64748b" />
              </button>
            </div>

            {ustamaModal.action === 'give' ? (
              <>
                {ustamaModal.teacher.approved_titles?.length > 0 && (
                  <div style={{ padding: '11px 14px', borderRadius: 11, marginBottom: 14,
                    background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                    <p style={{ fontSize: 11, fontWeight: 700, color: '#15803d', margin: '0 0 6px' }}>
                      ✅ TASDIQLANGAN VAZIFALAR ({ustamaModal.teacher.approved_tasks})
                    </p>
                    {ustamaModal.teacher.approved_titles.map((tt, i) => (
                      <p key={i} style={{ fontSize: 12, color: '#166534', margin: '3px 0', lineHeight: 1.5 }}>
                        • {tt}
                      </p>
                    ))}
                  </div>
                )}
                <div style={{ padding: '11px 14px', borderRadius: 11, marginBottom: 14,
                  background: '#eff6ff', border: '1px solid #bfdbfe' }}>
                  <p style={{ fontSize: 12, color: '#1e40af', margin: 0, lineHeight: 1.6 }}>
                    Bu o'qituvchining <strong>{MONTHS[month]} {year}</strong> oyiga{' '}
                    <strong>+{baseScore}% kafedra ustamasi</strong> beriladi. KPI darhol qayta hisoblanadi.
                  </p>
                </div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 6 }}>
                  Izoh <span style={{ color: '#94a3b8', fontWeight: 400 }}>(ixtiyoriy)</span>
                </label>
                <textarea value={ustamaNote} onChange={e => setUstamaNote(e.target.value)}
                  rows={3}
                  placeholder="Masalan: Kafedra yig'inida faol ishtirok, vazifalarni vaqtida bajardi..."
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    padding: '10px 13px', borderRadius: 10, fontSize: 13,
                    background: 'white', color: '#0f172a', resize: 'none',
                    border: '1.5px solid #e5e7eb', outline: 'none', lineHeight: 1.5,
                  }} />
              </>
            ) : (
              <div style={{ padding: '12px 14px', borderRadius: 11,
                background: '#fef2f2', border: '1px solid #fecaca' }}>
                <p style={{ fontSize: 13, color: '#b91c1c', margin: 0, lineHeight: 1.6 }}>
                  ⚠️ Bu o'qituvchidan <strong>{MONTHS[month]} {year}</strong> oyi uchun berilgan{' '}
                  <strong>+{baseScore}% ustama</strong> olib tashlanadi va KPI qayta hisoblanadi.
                </p>
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
              <button onClick={() => setUstamaModal(null)} disabled={saving} style={{
                flex: 1, padding: '11px', borderRadius: 12,
                border: '1.5px solid #e2e8f0', background: 'white',
                color: '#64748b', fontWeight: 700, fontSize: 13,
                cursor: saving ? 'not-allowed' : 'pointer',
              }}>Bekor qilish</button>
              <button onClick={submitUstama} disabled={saving} style={{
                flex: 1, padding: '11px', borderRadius: 12, border: 'none',
                background: saving ? '#e2e8f0'
                  : ustamaModal.action === 'give'
                    ? 'linear-gradient(135deg,#10b981,#059669)'
                    : 'linear-gradient(135deg,#ef4444,#dc2626)',
                color: saving ? '#94a3b8' : 'white',
                fontWeight: 800, fontSize: 13,
                cursor: saving ? 'not-allowed' : 'pointer',
              }}>
                {saving ? 'Saqlanmoqda...'
                  : ustamaModal.action === 'give' ? `+${baseScore}% berish` : 'Qaytarib olish'}
              </button>
            </div>
          </>
        )}
      </ModalWrap>
    </div>
  )
}
