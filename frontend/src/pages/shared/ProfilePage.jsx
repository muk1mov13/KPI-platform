import { useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { usersAPI } from '../../api'
import toast from 'react-hot-toast'
import {
  User, Lock, Mail, Phone, ShieldCheck,
  Eye, EyeOff, Check, Loader2, Sparkles, BadgeCheck, KeyRound
} from 'lucide-react'

/* ─── Rol konfiguratsiyasi ──────────────────────────────────────── */
const ROLE_CFG = {
  admin:          { label: "Ta'lim sifati xodimi", bg: '#fef2f2', border: '#fecaca', color: '#dc2626', dot: '#ef4444', grad: 'linear-gradient(135deg,#ef4444,#dc2626)' },
  kafedra_mudiri: { label: 'Kafedra mudiri',        bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8', dot: '#3b82f6', grad: 'linear-gradient(135deg,#3b82f6,#6366f1)' },
  teacher:        { label: "O'qituvchi",             bg: '#f0fdf4', border: '#bbf7d0', color: '#065f46', dot: '#10b981', grad: 'linear-gradient(135deg,#10b981,#059669)' },
}
const getRoleCfg = (name) => ROLE_CFG[name] || ROLE_CFG.teacher

/* ─── Password input ─────────────────────────────────────────────── */
function PasswordInput({ value, onChange, placeholder, onFocus, onBlur, borderColor }) {
  const [show, setShow] = useState(false)
  return (
    <div style={{ position: 'relative' }}>
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        onFocus={onFocus}
        onBlur={onBlur}
        style={{
          width: '100%', boxSizing: 'border-box',
          padding: '11px 40px 11px 14px',
          borderRadius: 10, fontSize: 13,
          background: 'white', color: '#0f172a',
          border: `1.5px solid ${borderColor}`,
          outline: 'none', transition: 'border-color 0.2s',
        }}
      />
      <button type="button" onClick={() => setShow(s => !s)} style={{
        position: 'absolute', right: 12, top: '50%',
        transform: 'translateY(-50%)',
        background: 'none', border: 'none', cursor: 'pointer', padding: 0,
      }}>
        {show ? <EyeOff size={15} color="#94a3b8" /> : <Eye size={15} color="#94a3b8" />}
      </button>
    </div>
  )
}

/* ─── Info card ─────────────────────────────────────────────────── */
function InfoCard({ icon: Icon, label, value, color = '#6366f1', bg = '#f5f3ff' }) {
  const iconGrad = `linear-gradient(135deg, ${color}, ${color}bb)`
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '14px 16px', borderRadius: 14,
      background: bg, border: `1px solid ${bg === '#f5f3ff' ? '#ddd6fe' : '#e2e8f0'}`,
      boxShadow: '0 2px 8px rgba(15,23,42,0.04)',
      transition: 'transform 0.15s, box-shadow 0.15s',
    }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateX(3px)'; e.currentTarget.style.boxShadow = `0 4px 16px ${color}22` }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'translateX(0)'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(15,23,42,0.04)' }}
    >
      <div style={{ width: 38, height: 38, borderRadius: 12, background: iconGrad, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: `0 3px 10px ${color}33` }}>
        <Icon size={16} color="white" />
      </div>
      <div>
        <p style={{ fontSize: 11, color: '#94a3b8', margin: 0, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.4px' }}>{label}</p>
        <p style={{ fontSize: 13, color: '#0f172a', margin: '2px 0 0', fontWeight: 600 }}>{value || '—'}</p>
      </div>
    </div>
  )
}

/* ─── Asosiy sahifa ─────────────────────────────────────────────── */
export default function ProfilePage() {
  const { user } = useAuthStore()
  const [pw, setPw] = useState({ old_password: '', new_password: '', confirm: '' })
  const [saving, setSaving] = useState(false)
  const [focused, setFocused] = useState('')

  const role = getRoleCfg(user?.role_name)
  const initials = user?.full_name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'U'

  const changePw = async () => {
    if (pw.new_password !== pw.confirm) return toast.error('Parollar mos kelmadi')
    if (pw.new_password.length < 6) return toast.error("Parol kamida 6 belgidan iborat bo'lsin")
    setSaving(true)
    try {
      await usersAPI.changePassword({ old_password: pw.old_password, new_password: pw.new_password })
      toast.success('Parol yangilandi ✓')
      setPw({ old_password: '', new_password: '', confirm: '' })
    } catch (e) { toast.error(e.response?.data?.detail || 'Xatolik') }
    finally { setSaving(false) }
  }

  const getBorder = (field) => focused === field ? '#a5b4fc' : '#e5e7eb'
  const profileStrength = user?.phone ? 'To\'liq' : 'Qisman'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 760, paddingBottom: 32,margin: '0 auto' }}>

      {/* ── Header ── */}
      <div style={{
        background: 'linear-gradient(120deg,#111827 0%,#312e81 45%,#7c3aed 100%)',
        borderRadius: 24, padding: '24px 28px',
        border: '1px solid rgba(196,181,253,0.35)',
        boxShadow: '0 20px 50px rgba(76,29,149,0.35)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 46, height: 46, borderRadius: 14, background: 'rgba(255,255,255,0.17)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <User size={24} color="white" />
          </div>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: 'white', margin: 0 }}>Mening profilim</h1>
            <p style={{ fontSize: 13, color: 'rgba(224,231,255,0.8)', margin: '2px 0 0' }}>Shaxsiy ma'lumotlar, rol va hisob xavfsizligi</p>
          </div>
        </div>
        <div>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '6px 12px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.25)',
            color: 'white', fontSize: 12, fontWeight: 700, background: 'rgba(255,255,255,0.1)',
          }}>
            <Sparkles size={13} />
            Premium Profile
          </span>
        </div>
      </div>

      {/* ── Profil kartat ── */}
      <div style={{ background: 'white', borderRadius: 24, border: '1.5px solid #eef2ff', boxShadow: '0 10px 28px rgba(15,23,42,0.07)', overflow: 'hidden' }}>
        {/* Top gradient bar */}
        <div style={{ height: 6, background: role.grad }} />

        <div style={{ padding: '24px' }}>
          {/* Avatar + Ism */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 22 }}>
            <div style={{
              width: 76, height: 76, borderRadius: 22, flexShrink: 0,
              background: role.grad,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 26, fontWeight: 800, color: 'white',
              boxShadow: `0 8px 24px ${role.dot}40`,
            }}>
              {initials}
            </div>
            <div>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', margin: '0 0 6px' }}>
                {user?.full_name}
              </h2>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '5px 12px', borderRadius: 20,
                background: role.bg, border: `1.5px solid ${role.border}`,
                fontSize: 12, fontWeight: 700, color: role.color,
              }}>
                <ShieldCheck size={12} /> {role.label}
              </span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 14 }}>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: '10px 12px', background: '#f8fafc' }}>
              <p style={{ margin: 0, fontSize: 11, color: '#64748b', fontWeight: 700 }}>Profil holati</p>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: '#0f172a', fontWeight: 700 }}>{profileStrength}</p>
            </div>
            <div style={{ border: '1px solid #dcfce7', borderRadius: 12, padding: '10px 12px', background: '#f0fdf4' }}>
              <p style={{ margin: 0, fontSize: 11, color: '#15803d', fontWeight: 700 }}>Hisob xavfsizligi</p>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: '#166534', fontWeight: 700 }}>Faol</p>
            </div>
            <div style={{ border: '1px solid #e0e7ff', borderRadius: 12, padding: '10px 12px', background: '#eef2ff' }}>
              <p style={{ margin: 0, fontSize: 11, color: '#4338ca', fontWeight: 700 }}>Maqom</p>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: '#312e81', fontWeight: 700 }}>Tasdiqlangan</p>
            </div>
          </div>

          {/* Info kartalar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <InfoCard icon={Mail} label="Email" value={user?.email} color="#6366f1" bg="#f5f3ff" />
            {user?.phone && <InfoCard icon={Phone} label="Telefon" value={user.phone} color="#10b981" bg="#f0fdf4" />}
            <InfoCard icon={ShieldCheck} label="Rol" value={role.label} color={role.color} bg={role.bg} />
          </div>
        </div>
      </div>

      {/* ── Parol o'zgartirish ── */}
      <div style={{ background: 'white', borderRadius: 24, border: '1.5px solid #eef2ff', boxShadow: '0 10px 28px rgba(15,23,42,0.07)', padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <div style={{ width: 38, height: 38, borderRadius: 12, background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Lock size={16} color="#dc2626" />
          </div>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', margin: 0 }}>Parolni o'zgartirish</h2>
            <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>Hisob xavfsizligini oshirish uchun yangi parol kiriting</p>
          </div>
        </div>

        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          marginBottom: 14, padding: '10px 12px', borderRadius: 12,
          border: '1px solid #e0e7ff', background: '#f5f3ff', color: '#4338ca',
          fontSize: 12, fontWeight: 600,
        }}>
          <KeyRound size={14} />
          Parolda kamida 6 ta belgi bo'lishi kerak
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          {[
            { label: 'Eski parol',            field: 'old_password' },
            { label: 'Yangi parol',           field: 'new_password' },
            { label: 'Yangi parol (takror)',  field: 'confirm' },
          ].map(({ label, field }) => (
            <div key={field}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 7 }}>
                {label}
              </label>
              <PasswordInput
                value={pw[field]}
                onChange={e => setPw({ ...pw, [field]: e.target.value })}
                placeholder="••••••••"
                borderColor={getBorder(field)}
                onFocus={() => setFocused(field)}
                onBlur={() => setFocused('')}
              />
            </div>
          ))}

          {/* Kuch ko'rsatgichi */}
          {pw.new_password && (
            <div>
              <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
                {[1, 2, 3, 4].map(i => {
                  const strength = pw.new_password.length >= 12 ? 4 : pw.new_password.length >= 8 ? 3 : pw.new_password.length >= 6 ? 2 : 1
                  return (
                    <div key={i} style={{
                      flex: 1, height: 4, borderRadius: 2,
                      background: i <= strength
                        ? strength >= 4 ? '#10b981' : strength >= 3 ? '#3b82f6' : strength >= 2 ? '#f59e0b' : '#ef4444'
                        : '#f1f5f9',
                      transition: 'background 0.3s',
                    }} />
                  )
                })}
              </div>
              <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>
                {pw.new_password.length >= 12 ? '💪 Kuchli parol' : pw.new_password.length >= 8 ? '👍 Yaxshi parol' : pw.new_password.length >= 6 ? '⚠️ O\'rtacha' : '❌ Zaif parol'}
              </p>
            </div>
          )}

          {/* Match indicator */}
          {pw.confirm && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '8px 12px', borderRadius: 8,
              background: pw.new_password === pw.confirm ? '#f0fdf4' : '#fef2f2',
              border: `1px solid ${pw.new_password === pw.confirm ? '#bbf7d0' : '#fecaca'}`,
            }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: pw.new_password === pw.confirm ? '#059669' : '#dc2626' }}>
                {pw.new_password === pw.confirm ? '✓ Parollar mos keldi' : '✗ Parollar mos emas'}
              </span>
            </div>
          )}

          <button onClick={changePw} disabled={saving} style={{
            padding: '13px', borderRadius: 14, border: 'none',
            background: saving ? '#e2e8f0' : 'linear-gradient(135deg,#6366f1,#8b5cf6)',
            color: saving ? '#94a3b8' : 'white',
            fontWeight: 700, fontSize: 13, cursor: saving ? 'not-allowed' : 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            boxShadow: saving ? 'none' : '0 10px 24px rgba(99,102,241,0.32)',
            transition: 'all 0.2s',
          }}>
            {saving ? <Loader2 size={16} style={{ animation: 'spin 0.7s linear infinite' }} /> : <Check size={16} />}
            {saving ? 'Saqlanmoqda...' : 'Parolni yangilash'}
          </button>
        </div>
      </div>

      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
