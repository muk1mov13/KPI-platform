import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { indicatorsAPI } from '../../api'
import { LoadingPage, Modal } from '../../components/common/UI'
import toast from 'react-hot-toast'
import {
  ListChecks, Plus, Pencil, Trash2,
  ToggleLeft, ToggleRight, X, Check, Sparkles
} from 'lucide-react'

/* ─── Kategoriya rang paleti ────────────────────────────────────── */
const CAT_PALETTE = {
  W1: { bg: '#eff6ff', border: '#bfdbfe', text: '#1d4ed8', dot: '#3b82f6', light: '#dbeafe', badgeBg: 'linear-gradient(135deg,#3b82f6,#6366f1)' },
  W2: { bg: '#f5f3ff', border: '#ddd6fe', text: '#5b21b6', dot: '#8b5cf6', light: '#ede9fe', badgeBg: 'linear-gradient(135deg,#8b5cf6,#a855f7)' },
  W3: { bg: '#fffbeb', border: '#fde68a', text: '#92400e', dot: '#f59e0b', light: '#fef3c7', badgeBg: 'linear-gradient(135deg,#f59e0b,#f97316)' },
}
const DEFAULT_PAL = { bg: '#f8fafc', border: '#e2e8f0', text: '#475569', dot: '#94a3b8', light: '#f1f5f9', badgeBg: 'linear-gradient(135deg,#94a3b8,#64748b)' }

const getPal = (code) => CAT_PALETTE[code] || DEFAULT_PAL

/* ─── ModalWrap ─────────────────────────────────────────────────── */
function ModalWrap({ open, onClose, children, maxWidth = 480 }) {
  if (!open) return null
  return createPortal(
    <div style={{
      position: 'fixed', inset: 0, zIndex: 50,
      background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: 'white', borderRadius: 24, padding: '28px',
        width: '100%', maxWidth, maxHeight: '90vh', overflowY: 'auto',
        boxShadow: '0 24px 64px rgba(0,0,0,0.18)',
        animation: 'modalIn 0.2s ease',
      }}>
        {children}
      </div>
    </div>,
    document.body
  )
}

/* ─── StyledField ────────────────────────────────────────────────── */
function Field({ label, hint, children }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 7 }}>
        {label}
      </label>
      {children}
      {hint && <p style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>{hint}</p>}
    </div>
  )
}

const iStyle = {
  width: '100%', boxSizing: 'border-box',
  padding: '11px 14px', borderRadius: 12, fontSize: 13,
  background: 'white', color: '#0f172a',
  border: '1.5px solid #dbe3f1', outline: 'none',
}

/* ─── Asosiy komponent ─────────────────────────────────────────── */
export default function AdminIndicators() {
  const [cats,       setCats]       = useState([])
  const [inds,       setInds]       = useState([])
  const [loading,    setLoading]    = useState(true)
  const [modal,      setModal]      = useState(null)
  const [delConfirm, setDelConfirm] = useState(null)
  const [form, setForm] = useState({
    category_id: '', name: '', code: '', sign: '+', base_score: 5, description: ''
  })

  const load = async () => {
    setLoading(true)
    const [c, i] = await Promise.all([
      indicatorsAPI.categories(),
      indicatorsAPI.list({ active_only: false }),
    ])
    setCats(c.data.data || [])
    setInds(i.data.data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const openCreate = () => {
    setForm({ category_id: cats[0]?.id || '', name: '', code: '', sign: '+', base_score: 5, description: '' })
    setModal({ mode: 'create' })
  }
  const openEdit = (ind) => {
    setForm({
      category_id: ind.category_id, name: ind.name, code: ind.code,
      sign: ind.sign, base_score: ind.base_score, description: ind.description || ''
    })
    setModal({ mode: 'edit', id: ind.id })
  }

  const save = async () => {
    if (!form.name.trim()) return toast.error('Nomi kiriting')
    if (!form.code.trim()) return toast.error('Kodi kiriting')
    try {
      if (modal.mode === 'create') {
        await indicatorsAPI.create({ ...form, base_score: +form.base_score, category_id: +form.category_id })
        toast.success('Indikator yaratildi ✓')
      } else {
        await indicatorsAPI.update(modal.id, {
          name: form.name, base_score: +form.base_score, description: form.description
        })
        toast.success('Yangilandi ✓')
      }
      setModal(null); load()
    } catch (e) { toast.error(e.response?.data?.detail || 'Xatolik') }
  }

  const toggle = async (ind) => {
    await indicatorsAPI.update(ind.id, { is_active: !ind.is_active })
    toast.success(ind.is_active ? 'Nofaol qilindi' : 'Faol qilindi')
    load()
  }

  const deleteInd = async (id) => {
    try {
      await indicatorsAPI.delete(id)
      toast.success("O'chirildi")
      setDelConfirm(null); load()
    } catch (e) { toast.error(e.response?.data?.detail || 'Xatolik') }
  }

  if (loading) return <LoadingPage />

  const grouped = cats.map(c => ({ ...c, indicators: inds.filter(i => i.category_id === c.id) }))
  const totalActive = inds.filter(i => i.is_active).length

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
            <ListChecks size={24} color="white" />
          </div>
          <div>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999,
              background: 'rgba(255,255,255,0.1)', padding: '5px 10px',
              fontSize: 11, fontWeight: 700, color: '#ede9fe', marginBottom: 8,
            }}>
              <Sparkles size={12} />
              Premium Indicators
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0 }}>Indikatorlar</h1>
            <p style={{ fontSize: 13, color: 'rgba(199,210,254,0.7)', margin: 0 }}>
              Jami {inds.length} ta · {totalActive} ta faol · {cats.length} ta kategoriya
            </p>
          </div>
        </div>
        <button onClick={openCreate} style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '11px 20px', borderRadius: 12, border: 'none',
          background: 'white', color: '#4f46e5',
          fontWeight: 700, fontSize: 13, cursor: 'pointer',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
        }}>
          <Plus size={16} /> Yangi indikator
        </button>
      </div>

      {/* ── Kategoriya guruhlari ── */}
      {grouped.map(cat => {
        const p = getPal(cat.code)
        const activeCount = cat.indicators.filter(i => i.is_active).length

        return (
          <div key={cat.id} style={{
            background: 'linear-gradient(180deg, #ffffff 0%, #fcfcff 100%)', borderRadius: 22,
            border: `2px solid ${p.border}`,
            boxShadow: '0 12px 28px rgba(15,23,42,0.07)',
            overflow: 'hidden',
          }}>
            {/* Kategoriya header */}
            <div style={{
              background: p.bg, borderBottom: `2px solid ${p.border}`,
              padding: '16px 22px',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  padding: '6px 14px', borderRadius: 10,
                  background: p.badgeBg,
                  color: 'white', fontSize: 13, fontWeight: 800,
                  letterSpacing: '0.5px',
                  boxShadow: `0 3px 10px ${p.dot}40`,
                }}>
                  {cat.code}
                </div>
                <div>
                  <h2 style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', margin: 0 }}>
                    {cat.name}
                  </h2>
                  <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>
                    &nbsp;·&nbsp;{activeCount}/{cat.indicators.length} ta faol
                  </p>
                </div>
              </div>
            </div>

            {/* Indikatorlar ro'yxati */}
            <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {cat.indicators.length === 0 && (
                <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: 13, padding: '24px 0' }}>
                  Bu kategoriyada indikator yo'q
                </p>
              )}

              {cat.indicators.map((ind, idx) => {
                const isPlus = ind.sign === '+'
                return (
                  <div key={ind.id} style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '12px 16px', borderRadius: 14,
                    border: `1.5px solid ${ind.is_active ? p.border : '#f1f5f9'}`,
                    background: ind.is_active ? p.bg : '#fafafa',
                    opacity: ind.is_active ? 1 : 0.65,
                    transition: 'all 0.15s',
                  }}
                    onMouseEnter={e => { if (ind.is_active) e.currentTarget.style.boxShadow = `0 4px 16px ${p.dot}20` }}
                    onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
                  >
                    {/* Tartib raqami */}
                    <span style={{ fontSize: 11, color: '#94a3b8', width: 20, flexShrink: 0, fontWeight: 600 }}>
                      {idx + 1}.
                    </span>

                    {/* Sign + ball badge */}
                    <span style={{
                      fontSize: 12, fontWeight: 800, padding: '4px 10px', borderRadius: 8,
                      flexShrink: 0,
                      background: isPlus ? '#f0fdf4' : '#fef2f2',
                      color: isPlus ? '#059669' : '#dc2626',
                      border: `1.5px solid ${isPlus ? '#bbf7d0' : '#fecaca'}`,
                    }}>
                      {ind.sign}{ind.base_score}%
                    </span>

                    {/* Nomi + kod */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{
                        fontSize: 13, fontWeight: 600, margin: 0, color: '#0f172a',
                        textDecoration: ind.is_active ? 'none' : 'line-through',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>
                        {ind.name}
                      </p>
                      {ind.description && (
                        <p style={{ fontSize: 11, color: '#94a3b8', margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {ind.description}
                        </p>
                      )}
                      <code style={{ fontSize: 10, color: '#cbd5e1', letterSpacing: '0.3px' }}>{ind.code}</code>
                    </div>

                    {/* Holat badge */}
                    <span style={{
                      fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20,
                      flexShrink: 0,
                      background: ind.is_active ? '#f0fdf4' : '#f8fafc',
                      border: `1px solid ${ind.is_active ? '#bbf7d0' : '#e2e8f0'}`,
                      color: ind.is_active ? '#059669' : '#94a3b8',
                    }}>
                      {ind.is_active ? 'Faol' : 'Nofaol'}
                    </span>

                    {/* Amallar */}
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button onClick={() => openEdit(ind)} style={{
                        width: 32, height: 32, borderRadius: 8,
                        border: '1.5px solid #bfdbfe', background: '#eff6ff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                      }} title="Tahrirlash">
                        <Pencil size={13} color="#1d4ed8" />
                      </button>
                      <button onClick={() => toggle(ind)} style={{
                        width: 32, height: 32, borderRadius: 8,
                        border: `1.5px solid ${ind.is_active ? '#fde68a' : '#bbf7d0'}`,
                        background: ind.is_active ? '#fffbeb' : '#f0fdf4',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                      }} title={ind.is_active ? 'Nofaol qilish' : 'Faol qilish'}>
                        {ind.is_active
                          ? <ToggleRight size={15} color="#d97706" />
                          : <ToggleLeft size={15} color="#059669" />
                        }
                      </button>
                      <button onClick={() => setDelConfirm(ind.id)} style={{
                        width: 32, height: 32, borderRadius: 8,
                        border: '1.5px solid #fecaca', background: '#fef2f2',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                      }} title="O'chirish">
                        <Trash2 size={13} color="#dc2626" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}

      {/* ═══ Yaratish / Tahrirlash modali ════════════════════════ */}
      <ModalWrap open={!!modal} onClose={() => setModal(null)}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 12, flexShrink: 0,
              background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(99,102,241,0.3)',
            }}>
              <ListChecks size={22} color="white" />
            </div>
            <div>
              <h2 style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>
                {modal?.mode === 'create' ? 'Yangi indikator' : 'Indikatorni tahrirlash'}
              </h2>
              <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>
                {modal?.mode === 'create' ? 'KPI matritsaga yangi indikator' : `#${form.code}`}
              </p>
            </div>
          </div>
          <button onClick={() => setModal(null)} style={{
            background: '#f1f5f9', border: 'none', borderRadius: 8, padding: 8, cursor: 'pointer',
          }}>
            <X size={16} color="#64748b" />
          </button>
        </div>

        <div style={{ height: 1, background: '#f1f5f9', marginBottom: 20 }} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Create-only fields */}
          {modal?.mode === 'create' && (
            <>
              {/* Kategoriya */}
              <Field label="Kategoriya *">
                <div style={{ position: 'relative' }}>
                  <select
                    value={form.category_id}
                    onChange={e => setForm({ ...form, category_id: e.target.value })}
                    style={{ ...iStyle, appearance: 'none', paddingRight: 32, cursor: 'pointer' }}
                  >
                    {cats.map(c => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
                  </select>
                </div>
              </Field>

              {/* Kod */}
              <Field label="Kod *" hint="Lotin harflar, katta. Masalan: W1_DARS_SIFATI">
                <input
                  value={form.code}
                  onChange={e => setForm({ ...form, code: e.target.value.toUpperCase().replace(/\s/g, '_') })}
                  placeholder="W1_YANGI_KOD"
                  style={{ ...iStyle, fontFamily: 'monospace', letterSpacing: '0.5px' }}
                />
              </Field>

              {/* Ishora */}
              <Field label="Ishora (sign) *">
                <div style={{ display: 'flex', gap: 10 }}>
                  {['+', '-'].map(sign => (
                    <button key={sign} onClick={() => setForm({ ...form, sign })} style={{
                      flex: 1, padding: '12px', borderRadius: 12, cursor: 'pointer',
                      fontSize: 13, fontWeight: 700,
                      border: `2px solid ${form.sign === sign ? (sign === '+' ? '#10b981' : '#ef4444') : '#e5e7eb'}`,
                      background: form.sign === sign
                        ? (sign === '+' ? '#f0fdf4' : '#fef2f2')
                        : 'white',
                      color: form.sign === sign
                        ? (sign === '+' ? '#059669' : '#dc2626')
                        : '#94a3b8',
                      transition: 'all 0.15s',
                    }}>
                      {sign === '+' ? '＋ Mukofot (+foiz)' : '－ Jarima (-foiz)'}
                    </button>
                  ))}
                </div>
              </Field>
            </>
          )}

          {/* Nomi */}
          <Field label="Nomi *">
            <textarea
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              rows={2}
              placeholder="Indikator nomini kiriting..."
              style={{ ...iStyle, resize: 'none', lineHeight: 1.6 }}
            />
          </Field>

          {/* Ball */}
          <Field label="Ball miqdori *">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {[5, 10, 15].map(v => (
                <button key={v} onClick={() => setForm({ ...form, base_score: v })} style={{
                  padding: '9px 18px', borderRadius: 10, cursor: 'pointer',
                  fontSize: 13, fontWeight: 700,
                  border: `2px solid ${+form.base_score === v ? '#6366f1' : '#e5e7eb'}`,
                  background: +form.base_score === v ? '#f5f3ff' : 'white',
                  color: +form.base_score === v ? '#4f46e5' : '#64748b',
                  transition: 'all 0.15s',
                }}>
                  {v}%
                </button>
              ))}
              <input
                type="number" min={1} max={20}
                value={form.base_score}
                onChange={e => setForm({ ...form, base_score: e.target.value })}
                style={{ ...iStyle, width: 80 }}
              />
            </div>
          </Field>

          {/* Tavsif */}
          <Field label="Izoh / Tavsif">
            <textarea
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              rows={3}
              placeholder="Qo'shimcha izoh yoki baholash mezoni..."
              style={{ ...iStyle, resize: 'none', lineHeight: 1.6 }}
            />
          </Field>
        </div>

        {/* Tugmalar */}
        <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
          <button onClick={() => setModal(null)} style={{
            flex: 1, padding: '13px', borderRadius: 12,
            border: '1.5px solid #e2e8f0', background: '#f8fafc',
            color: '#64748b', fontWeight: 600, fontSize: 13, cursor: 'pointer',
          }}>
            Bekor qilish
          </button>
          <button onClick={save} style={{
            flex: 1, padding: '13px', borderRadius: 12, border: 'none',
            background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
            color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            boxShadow: '0 4px 14px rgba(99,102,241,0.35)',
          }}>
            <Check size={15} />
            {modal?.mode === 'create' ? "Qo'shish" : 'Saqlash'}
          </button>
        </div>
      </ModalWrap>

      {/* ═══ O'chirish tasdiqlash modali ═══════════════════════════ */}
      <ModalWrap open={!!delConfirm} onClose={() => setDelConfirm(null)} maxWidth={400}>
        <div style={{ textAlign: 'center', padding: '4px 0' }}>
          <div style={{
            width: 56, height: 56, borderRadius: 16, background: '#fef2f2',
            border: '1.5px solid #fecaca',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px',
          }}>
            <Trash2 size={26} color="#dc2626" />
          </div>
          <h3 style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', margin: '0 0 8px' }}>
            O'chirishni tasdiqlang
          </h3>
          <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 6px', lineHeight: 1.6 }}>
            Bu indikatorni o'chirsangiz, unga bog'liq barcha yozuvlar ham o'chiriladi.
          </p>
          <p style={{ fontSize: 12, color: '#dc2626', fontWeight: 600, margin: '0 0 22px' }}>
            ⚠️ Bu amalni ortga qaytarib bo'lmaydi!
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => setDelConfirm(null)} style={{
              flex: 1, padding: '13px', borderRadius: 12,
              border: '1.5px solid #e2e8f0', background: '#f8fafc',
              color: '#64748b', fontWeight: 600, fontSize: 13, cursor: 'pointer',
            }}>
              Bekor qilish
            </button>
            <button onClick={() => deleteInd(delConfirm)} style={{
              flex: 1, padding: '13px', borderRadius: 12, border: 'none',
              background: 'linear-gradient(135deg,#ef4444,#dc2626)',
              color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(239,68,68,0.3)',
            }}>
              Ha, o'chirish
            </button>
          </div>
        </div>
      </ModalWrap>
    </div>
  )
}
