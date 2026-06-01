import { useEffect, useState } from 'react'
import { appsAPI } from '../../api'
import { PageHeader, LoadingPage, StatusBadge, Modal, EmptyState } from '../../components/common/UI'
import toast from 'react-hot-toast'
import { ClipboardList } from 'lucide-react'

export default function KafedraApps() {
  const [apps, setApps] = useState([])
  const [sel, setSel] = useState(null)
  const [review, setReview] = useState({ status: 'approved', review_note: '' })
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')

  const fetch = async () => { setLoading(true); const r = await appsAPI.list({ status: filter || undefined }); setApps(r.data.data || []); setLoading(false) }
  useEffect(() => { fetch() }, [filter])

  const doReview = async () => {
    try { await appsAPI.review(sel.id, review); toast.success('Baholandi'); setSel(null); fetch() }
    catch { toast.error('Xatolik') }
  }

  if (loading) return <LoadingPage />

  const APP_TYPES = { ochiq: 'Ochiq dars', sayyor: 'Sayyor dars' }

  return (
    <div className="space-y-4">
      <PageHeader title="Arizalar" />
      <div className="card p-4 flex gap-2 flex-wrap">
        {['', 'pending', 'approved', 'rejected', 'missed'].map(s => (
          <button key={s} onClick={() => setFilter(s)} className={`btn text-sm ${filter === s ? 'btn-primary' : 'btn-secondary'}`}>
            {s === '' ? 'Barchasi' : s === 'pending' ? 'Kutilmoqda' : s === 'approved' ? 'Tasdiqlangan' : s === 'rejected' ? 'Rad' : s === 'missed' ? "O'tkazib y." : '?'}
          </button>
        ))}
      </div>
      {!apps.length ? <EmptyState icon={ClipboardList} title="Arizalar yo'q" /> : (
        <div className="space-y-3">
          {apps.map(a => (
            <div key={a.id} className="card hover:shadow-md transition-shadow cursor-pointer" onClick={() => { setSel(a); setReview({ status: 'approved', review_note: '' }) }}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-slate-800">{a.teacher_name}</p>
                  <p className="text-sm text-slate-600 mt-1">{APP_TYPES[a.app_type] || a.app_type}: <span className="font-medium">{a.subject}</span></p>
                  <p className="text-xs text-slate-400 mt-1">{a.group_name} • {a.lesson_date} • {a.location}</p>
                </div>
                <StatusBadge status={a.status} />
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!sel} onClose={() => setSel(null)} title="Ariza ko'rib chiqish">
        {sel && (
          <div className="space-y-3">
            <div className="bg-slate-50 rounded-xl p-4 space-y-1 text-sm">
              <p><span className="font-medium">O'qituvchi:</span> {sel.teacher_name}</p>
              <p><span className="font-medium">Fan:</span> {sel.subject}</p>
              <p><span className="font-medium">Guruh:</span> {sel.group_name} ({sel.group_number})</p>
              <p><span className="font-medium">Sana:</span> {sel.lesson_date} {sel.lesson_time}</p>
              <p><span className="font-medium">Xona:</span> {sel.location}</p>
              {sel.description && <p><span className="font-medium">Izoh:</span> {sel.description}</p>}
            </div>
            <div><label className="label">Qaror</label>
              <select className="select" value={review.status} onChange={e => setReview({ ...review, status: e.target.value })}>
                <option value="approved">Tasdiqlash</option>
                <option value="rejected">Rad etish</option>
                <option value="missed">O'tkazib yuborildi</option>
              </select>
            </div>
            <div><label className="label">Izoh</label>
              <textarea className="input" rows={2} value={review.review_note} onChange={e => setReview({ ...review, review_note: e.target.value })} />
            </div>
            <button className="btn-primary w-full" onClick={doReview}>Tasdiqlash</button>
          </div>
        )}
      </Modal>
    </div>
  )
}
