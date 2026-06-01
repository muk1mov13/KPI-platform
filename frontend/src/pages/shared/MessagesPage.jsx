import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { messagesAPI, usersAPI } from '../../api'
import { useAuthStore } from '../../store/authStore'
import { LoadingPage } from '../../components/common/UI'
import toast from 'react-hot-toast'
import {
  Send, MessageSquare, Inbox, X,
  ArrowUpRight, Check, ChevronDown, Sparkles, Bell
} from 'lucide-react'

/* ─── Message card ──────────────────────────────────────────────── */
function MessageCard({ msg, isInbox, onClick }) {
  const isUnread = isInbox && !msg.is_read
  const name = isInbox ? (msg.sender_name || 'Tizim') : (msg.recipient_name || 'Barchaga')
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const dateStr = msg.created_at?.slice(0, 10)

  return (
    <div
      onClick={onClick}
      style={{
        background: isUnread ? '#faf5ff' : 'white',
        borderRadius: 16,
        border: `1.5px solid ${isUnread ? '#ddd6fe' : '#f1f5f9'}`,
        padding: '14px 18px',
        cursor: isInbox ? 'pointer' : 'default',
        transition: 'all 0.15s',
        boxShadow: isUnread ? '0 2px 10px rgba(99,102,241,0.1)' : '0 1px 4px rgba(0,0,0,0.04)',
        position: 'relative',
      }}
      onMouseEnter={e => { if (isInbox) { e.currentTarget.style.boxShadow = '0 4px 16px rgba(99,102,241,0.14)'; e.currentTarget.style.borderColor = '#c4b5fd' } }}
      onMouseLeave={e => { if (isInbox) { e.currentTarget.style.boxShadow = isUnread ? '0 2px 10px rgba(99,102,241,0.1)' : '0 1px 4px rgba(0,0,0,0.04)'; e.currentTarget.style.borderColor = isUnread ? '#ddd6fe' : '#f1f5f9' } }}
    >
      {isUnread && (
        <div style={{
          position: 'absolute', top: 16, right: 18,
          width: 8, height: 8, borderRadius: '50%',
          background: '#6366f1',
          boxShadow: '0 0 0 3px rgba(99,102,241,0.2)',
          animation: 'pulse 2s infinite',
        }} />
      )}

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 12, flexShrink: 0,
          background: isInbox
            ? 'linear-gradient(135deg,#3b82f6,#6366f1)'
            : 'linear-gradient(135deg,#8b5cf6,#a855f7)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 13, fontWeight: 800, color: 'white',
        }}>
          {initials}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 4,
                padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 700, flexShrink: 0,
                background: isInbox ? '#eff6ff' : '#f5f3ff',
                color: isInbox ? '#1d4ed8' : '#6d28d9',
                border: `1px solid ${isInbox ? '#bfdbfe' : '#ddd6fe'}`,
              }}>
                {isInbox ? <Inbox size={9} /> : <ArrowUpRight size={9} />}
                {isInbox ? 'Kiruvchi' : 'Yuborilgan'}
              </span>
              <span style={{ fontSize: 13, fontWeight: isUnread ? 700 : 500, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {name}
              </span>
            </div>
            <span style={{ fontSize: 11, color: '#94a3b8', flexShrink: 0 }}>{dateStr}</span>
          </div>

          {msg.subject && (
            <p style={{ fontSize: 12, color: '#6366f1', fontWeight: 600, margin: '0 0 4px' }}>📌 {msg.subject}</p>
          )}
          <p style={{
            fontSize: 13, color: '#374151', margin: 0, lineHeight: 1.6,
            overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
          }}>
            {msg.body}
          </p>

          {isInbox && !isUnread && (
            <div style={{ marginTop: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 600, color: '#6366f1' }}>
                <Check size={9} /> O'qildi
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ─── Modal ─────────────────────────────────────────────────────── */
function ModalWrap({ open, onClose, children }) {
  if (!open) return null
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ background: 'white', borderRadius: 24, padding: '28px', width: '100%', maxWidth: 480, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 24px 64px rgba(0,0,0,0.18)', animation: 'modalIn 0.2s ease' }}>
        {children}
      </div>
    </div>,
    document.body
  )
}

/* ─── Asosiy sahifa ─────────────────────────────────────────────── */
export default function MessagesPage() {
  const { user, role } = useAuthStore()
  const isTeacher = role === 'teacher'

  const [inbox, setInbox] = useState([])
  const [sent, setSent] = useState([])
  const [users, setUsers] = useState([])
  const [tab, setTab] = useState('inbox')
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ recipient_id: '', subject: '', body: '' })
  const [loading, setLoading] = useState(true)
  const [focused, setFocused] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      if (isTeacher) {
        // Teacher faqat inbox ni ko'radi
        const i = await messagesAPI.inbox()
        setInbox(i.data.data || [])
      } else {
        const [i, s] = await Promise.all([messagesAPI.inbox(), messagesAPI.sent()])
        setInbox(i.data.data || [])
        setSent(s.data.data || [])
      }
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  // Recipient list (faqat admin/mudiri uchun kerak)
  useEffect(() => {
    if (isTeacher) return
    const { role: r, departmentId } = useAuthStore.getState()
    const isMudiri = r === 'kafedra_mudiri'
    usersAPI.list({
      role_name: isMudiri ? 'teacher' : undefined,
      department_id: isMudiri ? departmentId : undefined,
    }).then(res => setUsers(res.data.data || [])).catch(() => { })
  }, [])

  const markRead = async (id) => {
    await messagesAPI.markRead(id)
    setInbox(prev => prev.map(m => m.id === id ? { ...m, is_read: true } : m))
  }

  const send = async () => {
    if (!form.body.trim()) return toast.error('Xabar matni kiriting')
    try {
      await messagesAPI.send(form)
      toast.success('Xabar yuborildi ✓')
      setModal(false)
      load()
    } catch { toast.error('Xatolik') }
  }

  // Teacher uchun har doim inbox ko'rinadi
  const msgs = isTeacher ? inbox : (tab === 'inbox' ? inbox : sent)
  const unread = inbox.filter(m => !m.is_read).length

  const iStyle = (field) => ({
    width: '100%', boxSizing: 'border-box',
    padding: '11px 14px', borderRadius: 10, fontSize: 13,
    background: 'white', color: '#0f172a',
    border: `1.5px solid ${focused === field ? '#a5b4fc' : '#e5e7eb'}`,
    outline: 'none', transition: 'border-color 0.2s',
  })

  if (loading) return <LoadingPage />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 32 }}>

      {/* ── Premium Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#1e3a5f 50%,#7e22ce 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(147,197,253,0.2)',
        boxShadow: '0 20px 48px rgba(30,58,95,0.35)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 14,
            background: 'rgba(255,255,255,0.15)',
            border: '1px solid rgba(255,255,255,0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 16px rgba(0,0,0,0.2)', position: 'relative',
          }}>
            <MessageSquare size={24} color="white" />
            {unread > 0 && (
              <div style={{
                position: 'absolute', top: -4, right: -4,
                width: 18, height: 18, borderRadius: '50%',
                background: '#ef4444', border: '2px solid #0f172a',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 10, fontWeight: 800, color: 'white',
                animation: 'pulse 2s infinite',
              }}>{unread > 9 ? '9+' : unread}</div>
            )}
          </div>
          <div>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              border: '1px solid rgba(255,255,255,0.22)', borderRadius: 999,
              background: 'rgba(255,255,255,0.1)', padding: '4px 10px',
              fontSize: 11, fontWeight: 700, color: '#bfdbfe', marginBottom: 8,
            }}>
              <Sparkles size={11} /> {isTeacher ? 'Inbox' : 'Messaging Center'}
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'white', margin: 0 }}>Xabarlar</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'rgba(191,219,254,0.85)', fontWeight: 500 }}>
                <Inbox size={12} /> {inbox.length} kiruvchi
              </span>
              {unread > 0 && (
                <>
                  <span style={{ width: 3, height: 3, borderRadius: '50%', background: 'rgba(255,255,255,0.3)' }} />
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: '#fbbf24' }}>
                    <Bell size={12} /> {unread} yangi
                  </span>
                </>
              )}
              {!isTeacher && (
                <>
                  <span style={{ width: 3, height: 3, borderRadius: '50%', background: 'rgba(255,255,255,0.3)' }} />
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'rgba(191,219,254,0.7)', fontWeight: 500 }}>
                    <ArrowUpRight size={12} /> {sent.length} yuborilgan
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Teacher uchun yuborish tugmasi YO'Q */}
        {!isTeacher && (
          <button
            onClick={() => { setForm({ recipient_id: '', subject: '', body: '' }); setModal(true) }}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '11px 20px', borderRadius: 12, border: 'none',
              background: 'white', color: '#7e22ce', fontWeight: 700, fontSize: 13, cursor: 'pointer',
              boxShadow: '0 2px 12px rgba(0,0,0,0.18)', transition: 'transform 0.15s',
            }}
            onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
          >
            <Send size={15} /> Xabar yuborish
          </button>
        )}
      </div>

      {/* ── Tabs — faqat admin/mudiri uchun ── */}
      {!isTeacher && (
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { key: 'inbox', label: 'Kiruvchi', count: inbox.length, unread },
            { key: 'sent', label: 'Yuborilgan', count: sent.length },
          ].map(({ key, label, count, unread: u }) => (
            <button key={key} onClick={() => setTab(key)} style={{
              display: 'flex', alignItems: 'center', gap: 7,
              padding: '9px 16px', borderRadius: 10, border: 'none', cursor: 'pointer',
              background: tab === key ? '#f5f3ff' : 'white',
              border: `1.5px solid ${tab === key ? '#ddd6fe' : '#e5e7eb'}`,
              color: tab === key ? '#5b21b6' : '#64748b',
              fontSize: 13, fontWeight: tab === key ? 700 : 500,
              transition: 'all 0.15s',
            }}>
              {key === 'inbox' ? <Inbox size={14} /> : <Send size={13} />}
              {label}
              <span style={{ padding: '1px 7px', borderRadius: 10, fontSize: 11, fontWeight: 700, background: tab === key ? '#ddd6fe' : '#f1f5f9', color: tab === key ? '#5b21b6' : '#94a3b8' }}>
                {count}
              </span>
              {u > 0 && key === 'inbox' && (
                <span style={{ width: 18, height: 18, borderRadius: '50%', background: '#ef4444', color: 'white', fontSize: 10, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {u}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* ── Xabarlar ro'yxati ── */}
      {msgs.length === 0 ? (
        <div style={{ background: 'white', borderRadius: 20, padding: '60px', border: '1.5px solid #f1f5f9', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: '#f5f3ff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <MessageSquare size={28} color="#8b5cf6" />
          </div>
          <p style={{ fontSize: 16, fontWeight: 700, color: '#374151', margin: '0 0 6px' }}>Xabar yo'q</p>
          <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>
            {isTeacher ? 'Hali biror xabar kelmagan' : (tab === 'inbox' ? 'Hali biror xabar kelmagan' : 'Hali xabar yubormagansiz')}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {msgs.map(m => (
            <MessageCard
              key={m.id}
              msg={m}
              isInbox={isTeacher || tab === 'inbox'}
              onClick={() => { if ((isTeacher || tab === 'inbox') && !m.is_read) markRead(m.id) }}
            />
          ))}
        </div>
      )}

      {/* ═══ Xabar yuborish modal — faqat admin/mudiri uchun ════ */}
      {!isTeacher && (
        <ModalWrap open={modal} onClose={() => setModal(false)}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(99,102,241,0.3)' }}>
                <Send size={20} color="white" />
              </div>
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', margin: 0 }}>Xabar yuborish</h2>
                <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>Qabul qiluvchi va matnni kiriting</p>
              </div>
            </div>
            <button onClick={() => setModal(false)} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, padding: 8, cursor: 'pointer' }}>
              <X size={16} color="#64748b" />
            </button>
          </div>
          <div style={{ height: 1, background: '#f1f5f9', marginBottom: 20 }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Qabul qiluvchi */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 7 }}>Qabul qiluvchi</label>
              <div style={{ position: 'relative' }}>
                <select value={form.recipient_id} onChange={e => setForm({ ...form, recipient_id: e.target.value })}
                  onFocus={() => setFocused('recipient')} onBlur={() => setFocused('')}
                  style={{ ...iStyle('recipient'), appearance: 'none', paddingRight: 32, cursor: 'pointer' }}>
                  <option value="">— Barchaga —</option>
                  {users.filter(u => u.id !== user?.id).map(u => (
                    <option key={u.id} value={u.id}>{u.full_name} ({u.role_name})</option>
                  ))}
                </select>
                <ChevronDown size={13} color="#94a3b8" style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
              </div>
            </div>

            {/* Mavzu */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 7 }}>
                Mavzu <span style={{ color: '#94a3b8', fontWeight: 400 }}>(ixtiyoriy)</span>
              </label>
              <input value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })}
                placeholder="Xabar mavzusi..."
                onFocus={() => setFocused('subject')} onBlur={() => setFocused('')}
                style={iStyle('subject')}
              />
            </div>

            {/* Matn */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 7 }}>
                Matn <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <textarea value={form.body} onChange={e => setForm({ ...form, body: e.target.value })}
                rows={4} placeholder="Xabar yozing..."
                onFocus={() => setFocused('body')} onBlur={() => setFocused('')}
                style={{ ...iStyle('body'), resize: 'none', lineHeight: 1.6 }}
              />
            </div>

          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
            <button onClick={() => setModal(false)} style={{ flex: 1, padding: '13px', borderRadius: 12, border: '1.5px solid #e2e8f0', background: '#f8fafc', color: '#64748b', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
              Bekor
            </button>
            <button onClick={send} style={{ flex: 2, padding: '13px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 4px 14px rgba(99,102,241,0.35)' }}>
              <Send size={15} /> Yuborish
            </button>
          </div>
        </ModalWrap>
      )}
    </div>
  )
}
