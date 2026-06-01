import { useEffect, useState } from 'react'
import { articlesAPI } from '../../api'
import { PageHeader, LoadingPage, StatusBadge, Modal, EmptyState } from '../../components/common/UI'
import toast from 'react-hot-toast'
import { BookOpen } from 'lucide-react'

const LEVELS = { 'Scopus/WoS':'bg-purple-100 text-purple-700', VAK:'bg-blue-100 text-blue-700', Mahalliy:'bg-green-100 text-green-700', Aniqlanmagan:'bg-slate-100 text-slate-600' }

export default function KafedraArticles() {
  const [arts,   setArts]   = useState([])
  const [sel,    setSel]    = useState(null)
  const [review, setReview] = useState({ status:'approved', review_note:'' })
  const [loading,setLoading]= useState(true)

  const fetch = async () => { setLoading(true); const r = await articlesAPI.list(); setArts(r.data.data||[]); setLoading(false) }
  useEffect(()=>{ fetch() },[])

  const doReview = async () => {
    try { await articlesAPI.review(sel.id, review); toast.success('Baholandi'); setSel(null); fetch() }
    catch { toast.error('Xatolik') }
  }

  if (loading) return <LoadingPage />

  return (
    <div className="space-y-4">
      <PageHeader title="Maqolalar"/>
      {!arts.length ? <EmptyState icon={BookOpen} title="Maqola topilmadi"/> : (
        <div className="space-y-3">
          {arts.map(a => (
            <div key={a.id} className="card hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="font-semibold text-slate-800">{a.title}</p>
                  <p className="text-sm text-slate-500 mt-0.5">{a.teacher_name}</p>
                  {a.ai_level && (
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`badge ${LEVELS[a.ai_level]||'badge'}`}>
                        🤖 AI: {a.ai_level}
                      </span>
                      {a.ai_analysis?.confidence && (
                        <span className="text-xs text-slate-400">{(a.ai_analysis.confidence*100).toFixed(0)}% ishonch</span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <StatusBadge status={a.status}/>
                  {a.status === 'reviewing' && (
                    <button className="btn-primary text-xs py-1 px-3" onClick={()=>{ setSel(a); setReview({status:'approved',review_note:''}) }}>
                      Ko'rib chiqish
                    </button>
                  )}
                </div>
              </div>
              {a.article_url && (
                <a href={a.article_url} target="_blank" rel="noreferrer"
                  className="text-xs text-primary-600 hover:underline mt-2 block truncate">{a.article_url}</a>
              )}
            </div>
          ))}
        </div>
      )}
      <Modal open={!!sel} onClose={()=>setSel(null)} title="Maqolani baholash">
        {sel && (
          <div className="space-y-3">
            <div className="bg-slate-50 rounded-xl p-3 text-sm">
              <p className="font-medium">{sel.title}</p>
              <p className="text-slate-500 mt-1">{sel.teacher_name}</p>
              {sel.ai_analysis && (
                <div className="mt-2 text-xs text-slate-600">
                  <p>🤖 AI darajasi: <strong>{sel.ai_level}</strong></p>
                  <p className="mt-1">{sel.ai_analysis.recommendation}</p>
                </div>
              )}
            </div>
            <div><label className="label">Qaror</label>
              <select className="select" value={review.status} onChange={e=>setReview({...review,status:e.target.value})}>
                <option value="approved">Tasdiqlash</option>
                <option value="rejected">Rad etish</option>
              </select>
            </div>
            <div><label className="label">Izoh</label>
              <textarea className="input" rows={2} value={review.review_note} onChange={e=>setReview({...review,review_note:e.target.value})}/>
            </div>
            <button className="btn-primary w-full" onClick={doReview}>Saqlash</button>
          </div>
        )}
      </Modal>
    </div>
  )
}
