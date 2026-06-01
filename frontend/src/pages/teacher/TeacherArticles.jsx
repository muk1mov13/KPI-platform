import { useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { articlesAPI } from '../../api'
import { LoadingPage } from '../../components/common/UI'
import toast from 'react-hot-toast'
import { BookOpen, Plus, Upload, X, CheckCircle, Clock, XCircle, Sparkles, ExternalLink, Bot } from 'lucide-react'

const STATUS_META = {
  pending: { label: 'Kutilmoqda', bg: '#fffbeb', border: '#fde68a', color: '#92400e', icon: Clock },
  accepted: { label: 'Tasdiqlangan', bg: '#f0fdf4', border: '#bbf7d0', color: '#065f46', icon: CheckCircle },
  rejected: { label: 'Rad etildi', bg: '#fef2f2', border: '#fecaca', color: '#991b1b', icon: XCircle },
}

const LEVELS = {
  'Scopus/WoS': { bg: '#faf5ff', border: '#ddd6fe', color: '#6d28d9', emoji: '🌐', label: 'Scopus/WoS' },
  'OAK': { bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8', emoji: '📋', label: 'OAK' },
  'Mahalliy': { bg: '#f0fdf4', border: '#bbf7d0', color: '#065f46', emoji: '🏫', label: 'Mahalliy' },
  'default': { bg: '#f8fafc', border: '#e2e8f0', color: '#64748b', emoji: '❓', label: 'Aniqlanmagan' },
}
const getLevel = (l) => LEVELS[l] || LEVELS.default

const KPI_COLORS = {
  15: { bg: '#faf5ff', border: '#ddd6fe', color: '#6d28d9' },
  10: { bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8' },
  5: { bg: '#f0fdf4', border: '#bbf7d0', color: '#065f46' },
}

function ModalWrap({ open, onClose, children }) {
  if (!open) return null
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ background: 'white', borderRadius: 24, padding: '28px', width: '100%', maxWidth: 520, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 24px 64px rgba(0,0,0,0.18)', animation: 'modalIn 0.2s ease' }}>
        {children}
      </div>
    </div>,
    document.body
  )
}

const inputSt = (focused, name) => ({
  width: '100%', boxSizing: 'border-box', padding: '10px 13px', borderRadius: 10, fontSize: 13,
  background: 'white', color: '#0f172a', outline: 'none', transition: 'border-color 0.2s',
  border: `1.5px solid ${focused === name ? '#a5b4fc' : '#e5e7eb'}`,
})

export default function TeacherArticles() {
  const [arts, setArts] = useState([])
  const [modal, setModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ title: '', url: '', content: '' })
  const [file, setFile] = useState(null)
  const [focused, setFocused] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const fileRef = useRef()

  const load = async () => { setLoading(true); const r = await articlesAPI.my(); setArts(r.data.data || []); setLoading(false) }
  useEffect(() => { load() }, [])

  const submit = async () => {
    if (!form.title) return toast.error('Sarlavha kiriting')
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('title', form.title)
      if (form.url) fd.append('url', form.url)
      if (form.content) fd.append('content', form.content)
      if (file) fd.append('pdf', file)
      await articlesAPI.submit(fd)
      toast.success('Maqola yuborildi — AI tahlil bajarildi')
      setModal(false); setForm({ title: '', url: '', content: '' }); setFile(null); load()
    } catch (e) { toast.error(e.response?.data?.detail || 'Xatolik') }
    finally { setSubmitting(false) }
  }

  if (loading) return <LoadingPage />

  const scopusCount = arts.filter(a => a.ai_level === 'Scopus/WoS').length
  const oakCount = arts.filter(a => a.ai_level === 'OAK').length
  const accepted = arts.filter(a => a.status === 'accepted').length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Premium Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#4c1d95 55%,#7c3aed 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(124,58,237,0.3)',
        boxShadow: '0 20px 48px rgba(124,58,237,0.25)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
            <BookOpen size={24} color="white" />
          </div>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999, background: 'rgba(255,255,255,0.1)', padding: '4px 10px', fontSize: 11, fontWeight: 700, color: '#e9d5ff', marginBottom: 8 }}>
              <Sparkles size={11} /> Scientific Articles
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0 }}>Maqolalarim</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
              <span style={{ fontSize: 12, color: 'rgba(233,213,255,0.85)', fontWeight: 500 }}>Jami: {arts.length}</span>
              {scopusCount > 0 && <><span style={{ width: 3, height: 3, borderRadius: '50%', background: 'rgba(255,255,255,0.3)', display: 'inline-block' }} /><span style={{ fontSize: 12, color: '#c4b5fd', fontWeight: 600 }}>🌐 Scopus: {scopusCount}</span></>}
              {oakCount > 0 && <><span style={{ width: 3, height: 3, borderRadius: '50%', background: 'rgba(255,255,255,0.3)', display: 'inline-block' }} /><span style={{ fontSize: 12, color: '#a5f3fc', fontWeight: 600 }}>📋 OAK: {oakCount}</span></>}
              {accepted > 0 && <><span style={{ width: 3, height: 3, borderRadius: '50%', background: 'rgba(255,255,255,0.3)', display: 'inline-block' }} /><span style={{ fontSize: 12, color: '#86efac', fontWeight: 600 }}>✅ Tasdiqlangan: {accepted}</span></>}
            </div>
          </div>
        </div>
        <button onClick={() => setModal(true)} style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '11px 20px', borderRadius: 12, border: 'none',
          background: 'white', color: '#7c3aed', fontWeight: 700, fontSize: 13, cursor: 'pointer',
          boxShadow: '0 2px 12px rgba(0,0,0,0.18)', transition: 'transform 0.15s',
        }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
        >
          <Plus size={16} /> Maqola yuborish
        </button>
      </div>

      {/* ── Articles list ── */}
      {arts.length === 0 ? (
        <div style={{ background: 'white', borderRadius: 20, border: '1.5px solid #f1f5f9', padding: '60px', textAlign: 'center' }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: '#faf5ff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
            <BookOpen size={26} color="#7c3aed" />
          </div>
          <p style={{ fontSize: 15, fontWeight: 700, color: '#374151', margin: '0 0 6px' }}>Hali maqola yo'q</p>
          <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>Ilmiy maqolangizni yuboring — AI avtomatik darajasini aniqlaydi</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {arts.map(a => {
            const st = STATUS_META[a.status] || STATUS_META.pending
            const lv = getLevel(a.ai_level)
            const kpiC = KPI_COLORS[a.kpi_bonus_pct] || KPI_COLORS[5]
            const Icon = st.icon
            return (
              <div key={a.id} style={{ background: 'white', borderRadius: 18, border: '1.5px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', padding: '16px 20px', transition: 'box-shadow 0.2s' }}
                onMouseEnter={e => e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.1)'}
                onMouseLeave={e => e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.05)'}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>{a.title}</p>
                    {a.article_url && (
                      <a href={a.article_url} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#6366f1', textDecoration: 'none', marginBottom: 8 }}>
                        <ExternalLink size={11} /> {a.article_url.slice(0, 50)}...
                      </a>
                    )}

                    {/* Darajalar va KPI foiz — faqat admin tasdiqlagandan keyin foiz ko'rinadi */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                      {a.status === 'accepted' && a.ai_level && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: lv.bg, color: lv.color, border: `1px solid ${lv.border}` }}>
                          {lv.emoji} {lv.label}
                        </span>
                      )}
                      {a.status === 'accepted' && a.kpi_bonus_pct && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 800, padding: '3px 10px', borderRadius: 20, background: kpiC.bg, color: kpiC.color, border: `1px solid ${kpiC.border}` }}>
                          📈 +{a.kpi_bonus_pct}% KPI
                        </span>
                      )}
                      {a.status === 'reviewing' && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20, background: '#fffbeb', color: '#92400e', border: '1px solid #fde68a' }}>
                          ⏳ Admin tasdig'i kutilmoqda — foiz tasdiqlangandan keyin ko'rinadi
                        </span>
                      )}
                      {a.ai_powered && a.status !== 'rejected' && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 20, background: '#fffff0', color: '#854d0e', border: '1px solid #fde68a' }}>
                          🤖 AI tahlil qilindi
                        </span>
                      )}
                      {a.status === 'accepted' && a.journal_type && (
                        <span style={{ fontSize: 11, color: '#94a3b8', fontStyle: 'italic' }}>{a.journal_type}</span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, padding: '6px 12px', borderRadius: 12, background: st.bg, border: `1.5px solid ${st.border}` }}>
                    <Icon size={13} color={st.color} />
                    <span style={{ fontSize: 11, fontWeight: 700, color: st.color }}>{st.label}</span>
                  </div>
                </div>

                {a.review_note && (
                  <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12, color: '#475569' }}>💬 {a.review_note}</div>
                )}

                {/* AI tavsiyalar */}
                {a.ai_analysis?.recommendations?.[0] && (
                  <div style={{ marginTop: 8, padding: '8px 12px', borderRadius: 10, background: '#eff6ff', border: '1px solid #bfdbfe', display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                    <Bot size={13} color="#3b82f6" style={{ flexShrink: 0, marginTop: 1 }} />
                    <span style={{ fontSize: 12, color: '#1d4ed8' }}>{a.ai_analysis.recommendations[0]}</span>
                  </div>
                )}

                {/* KPI ball ma'lumotlari — accepted bo'lganda */}
                {a.status === 'accepted' && a.kpi_bonus_pct && (
                  <div style={{ marginTop: 8, padding: '8px 14px', borderRadius: 10, background: 'linear-gradient(135deg,#f0fdf4,#dcfce7)', border: '1px solid #86efac', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 20 }}>🎉</span>
                    <div>
                      <p style={{ fontSize: 12, fontWeight: 700, color: '#065f46', margin: 0 }}>KPI ga +{a.kpi_bonus_pct}% qo'shildi!</p>
                      <p style={{ fontSize: 11, color: '#15803d', margin: 0 }}>{lv.label} darajasidagi maqola — W2 Ilmiy-tadqiqot yo'nalishi</p>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ── Upload Modal ── */}
      <ModalWrap open={modal} onClose={() => setModal(false)}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#7c3aed,#a855f7)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(124,58,237,0.3)' }}>
              <BookOpen size={20} color="white" />
            </div>
            <div>
              <h2 style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>Maqola yuborish</h2>
              <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>AI avtomatik darajasini aniqlaydi</p>
            </div>
          </div>
          <button onClick={() => setModal(false)} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, padding: 8, cursor: 'pointer' }}><X size={16} color="#64748b" /></button>
        </div>
        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 12, padding: '10px 14px', marginBottom: 18, fontSize: 12, color: '#1d4ed8', display: 'flex', gap: 8, alignItems: 'center' }}>
          <Bot size={14} color="#3b82f6" /> 🤖 AI avtomatik maqola darajasini aniqlaydi (Scopus/WoS, VAK, Mahalliy)
        </div>
        <div style={{ height: 1, background: '#f1f5f9', marginBottom: 18 }} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 6 }}>Sarlavha *</label>
            <input style={inputSt(focused, 'title')} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Maqola sarlavhasi" onFocus={() => setFocused('title')} onBlur={() => setFocused('')} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 6 }}>URL manzili</label>
            <input style={inputSt(focused, 'url')} value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://doi.org/..." onFocus={() => setFocused('url')} onBlur={() => setFocused('')} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 6 }}>Kalit so'zlar / tavsif</label>
            <textarea style={{ ...inputSt(focused, 'content'), resize: 'none' }} rows={2} value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} placeholder="Scopus Q1, DOI, muallif..." onFocus={() => setFocused('content')} onBlur={() => setFocused('')} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 6 }}>PDF fayl (ixtiyoriy)</label>
            <div onClick={() => fileRef.current?.click()} style={{
              border: `2px dashed ${file ? '#a855f7' : '#e2e8f0'}`, borderRadius: 14, padding: '20px', textAlign: 'center', cursor: 'pointer',
              background: file ? '#faf5ff' : '#f8fafc', transition: 'all 0.2s',
            }}>
              <Upload size={20} color={file ? '#a855f7' : '#94a3b8'} style={{ margin: '0 auto 6px' }} />
              <p style={{ fontSize: 12, color: file ? '#7c3aed' : '#94a3b8', margin: 0, fontWeight: file ? 600 : 400 }}>{file ? file.name : 'PDF yuklash uchun bosing'}</p>
            </div>
            <input ref={fileRef} type="file" accept=".pdf" style={{ display: 'none' }} onChange={e => setFile(e.target.files[0])} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button onClick={() => setModal(false)} style={{ flex: 1, padding: '13px', borderRadius: 12, border: '1.5px solid #e2e8f0', background: '#f8fafc', color: '#64748b', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>Bekor</button>
          <button onClick={submit} disabled={submitting} style={{ flex: 2, padding: '13px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#7c3aed,#a855f7)', color: 'white', fontWeight: 700, fontSize: 13, cursor: submitting ? 'not-allowed' : 'pointer', opacity: submitting ? 0.7 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 4px 14px rgba(124,58,237,0.35)' }}>
            {submitting ? 'Yuborilmoqda...' : <><Bot size={15} /> Yuborish va tahlil qilish</>}
          </button>
        </div>
      </ModalWrap>
    </div>
  )
}
