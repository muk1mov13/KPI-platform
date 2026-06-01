// Common UI Components
import { Loader2, AlertCircle, X } from 'lucide-react'
import { createPortal } from 'react-dom'

export function Spinner({ size = 20 }) {
  return <Loader2 size={size} className="animate-spin text-primary-500" />
}

export function LoadingPage() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="text-center">
        <Spinner size={32} />
        <p className="mt-3 text-sm text-slate-500">Yuklanmoqda...</p>
      </div>
    </div>
  )
}

export function ErrorAlert({ message }) {
  return (
    <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
      <AlertCircle size={16} />
      {message || 'Xatolik yuz berdi'}
    </div>
  )
}

export function StatCard({ title, value, sub, icon: Icon, color = 'blue', trend }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    purple: 'bg-purple-50 text-purple-600',
    cyan: 'bg-cyan-50 text-cyan-600',
  }
  return (
    <div className="card hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500 font-medium">{title}</p>
          <p className="text-3xl font-bold text-slate-800 mt-1">{value}</p>
          {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
          {trend !== undefined && (
            <p className={`text-xs mt-1 font-medium ${trend >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {trend >= 0 ? '↑' : '↓'} {Math.abs(trend).toFixed(1)}% (oldingi oyga nisbatan)
            </p>
          )}
        </div>
        {Icon && (
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${colors[color]}`}>
            <Icon size={24} />
          </div>
        )}
      </div>
    </div>
  )
}

export function GradeBadge({ grade }) {
  const map = {
    'Ustama':  { cls: 'badge', style: { background: '#d1fae5', color: '#065f46', border: '1px solid #a7f3d0' } },
    'Jarima':  { cls: 'badge', style: { background: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' } },
    'Neytral': { cls: 'badge', style: { background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' } },
  }
  const entry = map[grade]
  if (!entry) return <span className="badge bg-slate-100 text-slate-600">{grade || '—'}</span>
  return (
    <span className={entry.cls} style={entry.style || undefined}>
      {grade}
    </span>
  )
}

export function StatusBadge({ status }) {
  const map = {
    pending: { cls: 'badge-pending', label: 'Kutilmoqda' },
    approved: { cls: 'badge-approved', label: 'Tasdiqlandi' },
    rejected: { cls: 'badge-rejected', label: 'Rad etildi' },
    missed: { cls: 'badge-missed', label: "O'tkazib yuborildi" },
    reviewing: { cls: 'badge-pending', label: "Ko'rib chiqilmoqda" },
    done: { cls: 'badge-done', label: 'Bajarildi' },
    overdue: { cls: 'badge-overdue', label: 'Muddati o\'tgan' },
  }
  const s = map[status] || { cls: 'badge bg-slate-100 text-slate-600', label: status }
  return <span className={s.cls}>{s.label}</span>
}

export function Modal({ open, onClose, title, children, size = 'md' }) {
  if (!open) return null
  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative bg-white rounded-2xl shadow-2xl w-full ${widths[size]} max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h3 className="text-lg font-semibold text-slate-800">{title}</h3>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
            <X size={18} className="text-slate-500" />
          </button>
        </div>
        <div className="overflow-y-auto p-6 flex-1">{children}</div>
      </div>
    </div>,
    document.body
  )
}

export function EmptyState({ icon: Icon, title, sub }) {
  return (
    <div className="text-center py-16">
      {Icon && <Icon size={40} className="mx-auto text-slate-300 mb-3" />}
      <p className="font-semibold text-slate-600">{title}</p>
      {sub && <p className="text-sm text-slate-400 mt-1">{sub}</p>}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex items-start justify-between mb-6">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="text-slate-500 text-sm mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export function TrendIcon({ trend }) {
  if (trend === 'up') return <span className="text-emerald-500 font-bold">↑</span>
  if (trend === 'down') return <span className="text-red-500 font-bold">↓</span>
  return <span className="text-slate-400">→</span>
}

export function ScoreDial({ score, size = 80 }) {
  const raw = score || 0
  // Yoyni vizual to'ldirish uchun mutlaq qiymatni 0–100 oralig'ida cheklaymiz (vizual maqsadda)
  const arcPct = Math.min(Math.abs(raw), 100)
  const color = raw > 0 ? '#10b981' : raw < 0 ? '#ef4444' : '#94a3b8'
  const r = (size - 10) / 2
  const cx = size / 2
  const circ = 2 * Math.PI * r
  const dash = (arcPct / 100) * circ
  const label = raw > 0 ? `+${raw}%` : `${raw}%`

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cx} r={r} fill="none" stroke="#e2e8f0" strokeWidth={8} />
      <circle
        cx={cx} cy={cx} r={r} fill="none"
        stroke={color} strokeWidth={8}
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cx})`}
        style={{ transition: 'stroke-dasharray 0.8s ease' }}
      />
      <text x="50%" y="50%" textAnchor="middle" dy="0.35em"
        fontSize={size * 0.16} fontWeight="700" fill={color}>
        {label}
      </text>
    </svg>
  )
}
