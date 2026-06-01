import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { deptsAPI } from '../../api'
import { LoadingPage } from '../../components/common/UI'
import toast from 'react-hot-toast'
import { Plus, Building2, Users, Trash2, X, Sparkles, BookOpen } from 'lucide-react'

/* ─── Gradient paleti (kafedra kartalar uchun) ──────────────────── */
const GRADIENTS = [
  { grad: 'linear-gradient(135deg,#6366f1,#8b5cf6)', shadow: 'rgba(99,102,241,0.3)' },
  { grad: 'linear-gradient(135deg,#3b82f6,#6366f1)',  shadow: 'rgba(59,130,246,0.3)' },
  { grad: 'linear-gradient(135deg,#10b981,#059669)',  shadow: 'rgba(16,185,129,0.3)' },
  { grad: 'linear-gradient(135deg,#f59e0b,#f97316)',  shadow: 'rgba(245,158,11,0.3)' },
  { grad: 'linear-gradient(135deg,#ec4899,#8b5cf6)',  shadow: 'rgba(236,72,153,0.3)' },
  { grad: 'linear-gradient(135deg,#0ea5e9,#6366f1)',  shadow: 'rgba(14,165,233,0.3)' },
]

function getGrad(idx) { return GRADIENTS[idx % GRADIENTS.length] }

/* ─── Modal ─────────────────────────────────────────────────────── */
function ModalWrap({ open, onClose, children }) {
  if (!open) return null
  return createPortal(
    <div style={{
      position: 'fixed', inset: 0, zIndex: 50,
      background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: 'white', borderRadius: 24, padding: '28px',
        width: '100%', maxWidth: 420,
        boxShadow: '0 24px 64px rgba(0,0,0,0.18)',
        animation: 'modalIn 0.2s ease',
      }}>
        {children}
      </div>
    </div>,
    document.body
  )
}

/* ─── Asosiy sahifa ─────────────────────────────────────────────── */
export default function AdminDepartments() {
  const [depts,    setDepts]    = useState([])
  const [modal,    setModal]    = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [form,     setForm]     = useState({ name: '', code: '' })
  const [loading,  setLoading]  = useState(true)

  const load = async () => {
    setLoading(true)
    const r = await deptsAPI.list()
    setDepts(r.data.data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const save = async () => {
    if (!form.name.trim()) return toast.error('Nom kiriting')
    try {
      await deptsAPI.create(form)
      toast.success('Kafedra yaratildi ✓')
      setModal(false)
      load()
    } catch (e) { toast.error(e.response?.data?.detail || 'Xatolik') }
  }

  const del = async (id) => {
    try {
      await deptsAPI.delete(id)
      toast.success("O'chirildi")
      setDeleting(null)
      load()
    } catch { toast.error("O'chirib bo'lmadi (o'qituvchilar bog'liq)") }
  }

  if (loading) return <LoadingPage />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Premium Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#134e4a 55%,#059669 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(16,185,129,0.3)',
        boxShadow: '0 20px 48px rgba(5,150,105,0.28)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 14,
            background: 'rgba(255,255,255,0.15)',
            border: '1px solid rgba(255,255,255,0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
          }}>
            <Building2 size={24} color="white" />
          </div>
          <div>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999,
              background: 'rgba(255,255,255,0.1)', padding: '4px 10px',
              fontSize: 11, fontWeight: 700, color: '#d1fae5', marginBottom: 8,
            }}>
              <Sparkles size={11} />
              Department Management
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0 }}>Kafedralar</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
              <span style={{ display:'flex',alignItems:'center',gap:5,fontSize:12,color:'rgba(167,243,208,0.85)',fontWeight:500 }}>
                <Building2 size={12}/> {depts.length} ta kafedra
              </span>
              <span style={{ width:3,height:3,borderRadius:'50%',background:'rgba(255,255,255,0.3)' }}/>
              <span style={{ display:'flex',alignItems:'center',gap:5,fontSize:12,color:'rgba(167,243,208,0.85)',fontWeight:500 }}>
                <Users size={12}/> {depts.reduce((s,d)=>s+(d.teacher_count||0),0)} o'qituvchi
              </span>
            </div>
          </div>
        </div>
        <button onClick={() => { setForm({ name: '', code: '' }); setModal(true) }} style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '11px 20px', borderRadius: 12, border: 'none',
          background: 'white', color: '#059669', fontWeight: 700, fontSize: 13, cursor: 'pointer',
          boxShadow: '0 2px 12px rgba(0,0,0,0.18)', transition: 'transform 0.15s',
        }}
          onMouseEnter={e=>e.currentTarget.style.transform='translateY(-1px)'}
          onMouseLeave={e=>e.currentTarget.style.transform='translateY(0)'}
        >
          <Plus size={16} /> Yangi kafedra
        </button>
      </div>

      {/* ── Kafedra kartalar ── */}
      {depts.length === 0 ? (
        <div style={{ background: 'white', borderRadius: 20, padding: '60px', border: '1.5px solid #f1f5f9', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: '#f5f3ff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Building2 size={28} color="#8b5cf6" />
          </div>
          <p style={{ fontSize: 16, fontWeight: 700, color: '#374151', margin: '0 0 6px' }}>Kafedralar yo'q</p>
          <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>Yangi kafedra qo'shing</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 16 }}>
          {depts.map((d, idx) => {
            const g = getGrad(idx)
            return (
              <div key={d.id} style={{
                background: 'white', borderRadius: 20,
                border: '1.5px solid #f1f5f9',
                boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
                overflow: 'hidden',
                transition: 'box-shadow 0.2s, transform 0.15s, border-color 0.2s',
              }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = `0 8px 28px ${g.shadow}`; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.borderColor = '#ddd6fe' }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.05)'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.borderColor = '#f1f5f9' }}
              >
                {/* Gradient top bar */}
                <div style={{ height: 5, background: g.grad }} />

                <div style={{ padding: '18px 20px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{
                        width: 46, height: 46, borderRadius: 13, flexShrink: 0,
                        background: g.grad,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: `0 4px 12px ${g.shadow}`,
                      }}>
                        <Building2 size={22} color="white" />
                      </div>
                      <div>
                        <p style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', margin: 0 }}>{d.name}</p>
                        <code style={{ fontSize: 11, color: '#94a3b8', letterSpacing: '0.5px' }}>{d.code}</code>
                      </div>
                    </div>
                    <button onClick={() => setDeleting(d)} style={{
                      width: 30, height: 30, borderRadius: 8,
                      border: '1.5px solid #fecaca', background: '#fef2f2',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      cursor: 'pointer', flexShrink: 0,
                    }}>
                      <Trash2 size={13} color="#dc2626" />
                    </button>
                  </div>

                  {/* Teacher count */}
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '10px 14px', borderRadius: 10,
                    background: '#f8fafc', border: '1px solid #f1f5f9',
                  }}>
                    <Users size={14} color="#94a3b8" />
                    <span style={{ fontSize: 13, color: '#374151', fontWeight: 600 }}>
                      {d.teacher_count ?? 0} ta o'qituvchi
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ═══ Yaratish modali ══ */}
      <ModalWrap open={modal} onClose={() => setModal(false)}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(99,102,241,0.3)' }}>
              <Building2 size={22} color="white" />
            </div>
            <div>
              <h2 style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>Yangi kafedra</h2>
              <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>Kafedra ma'lumotlarini kiriting</p>
            </div>
          </div>
          <button onClick={() => setModal(false)} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, padding: 8, cursor: 'pointer' }}>
            <X size={16} color="#64748b" />
          </button>
        </div>
        <div style={{ height: 1, background: '#f1f5f9', marginBottom: 20 }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 7 }}>
              Kafedra nomi <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="Informatika kafedrasi"
              style={{ width: '100%', boxSizing: 'border-box', padding: '11px 14px', borderRadius: 10, fontSize: 13, background: 'white', color: '#0f172a', border: '1.5px solid #e5e7eb', outline: 'none' }}
              onFocus={e => e.target.style.borderColor = '#a5b4fc'}
              onBlur={e => e.target.style.borderColor = '#e5e7eb'}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 7 }}>
              Kod
            </label>
            <input value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="INF"
              style={{ width: '100%', boxSizing: 'border-box', padding: '11px 14px', borderRadius: 10, fontSize: 13, fontFamily: 'monospace', background: 'white', color: '#0f172a', border: '1.5px solid #e5e7eb', outline: 'none' }}
              onFocus={e => e.target.style.borderColor = '#a5b4fc'}
              onBlur={e => e.target.style.borderColor = '#e5e7eb'}
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
          <button onClick={() => setModal(false)} style={{ flex: 1, padding: '12px', borderRadius: 12, border: '1.5px solid #e2e8f0', background: '#f8fafc', color: '#64748b', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
            Bekor
          </button>
          <button onClick={save} style={{ flex: 1, padding: '12px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer', boxShadow: '0 4px 14px rgba(99,102,241,0.35)' }}>
            ✓ Saqlash
          </button>
        </div>
      </ModalWrap>

      {/* ═══ O'chirish modali ══ */}
      <ModalWrap open={!!deleting} onClose={() => setDeleting(null)}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: '#fef2f2', border: '1.5px solid #fecaca', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <Trash2 size={26} color="#dc2626" />
          </div>
          <h3 style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', margin: '0 0 8px' }}>O'chirishni tasdiqlang</h3>
          <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 6px', lineHeight: 1.6 }}>
            <strong style={{ color: '#0f172a' }}>{deleting?.name}</strong> kafedrasi o'chirilsinmi?
          </p>
          <p style={{ fontSize: 12, color: '#dc2626', fontWeight: 600, margin: '0 0 22px' }}>⚠️ O'qituvchilari bo'lsa o'chirib bo'lmaydi!</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => setDeleting(null)} style={{ flex: 1, padding: '12px', borderRadius: 12, border: '1.5px solid #e2e8f0', background: '#f8fafc', color: '#64748b', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>Bekor</button>
            <button onClick={() => del(deleting?.id)} style={{ flex: 1, padding: '12px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#ef4444,#dc2626)', color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer', boxShadow: '0 4px 14px rgba(239,68,68,0.3)' }}>Ha, o'chirish</button>
          </div>
        </div>
      </ModalWrap>
    </div>
  )
}
  