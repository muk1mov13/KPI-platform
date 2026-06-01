import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { appsAPI } from '../../api'
import { LoadingPage } from '../../components/common/UI'
import toast from 'react-hot-toast'
import {
  ClipboardList, Plus, X, CheckCircle, Clock, XCircle, Sparkles,
  Calendar, MapPin, Image, Upload, Trash2, Eye, Video,
  BookOpen, Award, Users, Star, FileText, File
} from 'lucide-react'

const API_BASE = 'http://localhost:8000'

const STATUS_META = {
  pending:  { label: 'Kutilmoqda',   bg: '#fffbeb', border: '#fde68a', color: '#92400e', icon: Clock },
  approved: { label: 'Tasdiqlangan', bg: '#f0fdf4', border: '#bbf7d0', color: '#065f46', icon: CheckCircle },
  rejected: { label: 'Rad etildi',   bg: '#fef2f2', border: '#fecaca', color: '#991b1b', icon: XCircle },
}

// Dars arizalari
const DARS_TYPES = [
  { value: 'ochiq_dars',  label: 'Ochiq dars' },
  { value: 'sayyor_dars', label: 'Sayyor dars' },
]

// KPI hisobot turlari
const HISOBOT_TYPES = [
  { value: 'oquv_qollanma', label: "O'quv qo'llanma nashr etish",        icon: BookOpen, bonus: 10 },
  { value: 'ilmiy_daraja',  label: 'Ilmiy daraja himoya (PhD/DSc)',       icon: Award,    bonus: 25 },
  { value: 'iqtidorli',     label: 'Iqtidorli talabalar natijalari',      icon: Star,     bonus: 10 },
  { value: 'ttj_tadbir',    label: "TTJ va to'garaklar tadbirlari",       icon: Users,    bonus: 5  },
]

const HISOBOT_SET = new Set(HISOBOT_TYPES.map(t => t.value))
const HISOBOT_MAP = Object.fromEntries(HISOBOT_TYPES.map(t => [t.value, t]))

const PAIR_TIMES = { 1:'08:30', 2:'10:00', 3:'11:30', 4:'13:20', 5:'14:50', 6:'16:20', 7:'17:50' }
const PAIRS = [1, 2, 3, 4, 5, 6, 7]

function ModalWrap({ open, onClose, children }) {
  if (!open) return null
  return createPortal(
    <div style={{ position:'fixed',inset:0,zIndex:50,background:'rgba(15,23,42,0.55)',backdropFilter:'blur(6px)',display:'flex',alignItems:'center',justifyContent:'center',padding:16 }} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{ background:'white',borderRadius:24,padding:'28px',width:'100%',maxWidth:560,maxHeight:'90vh',overflowY:'auto',boxShadow:'0 24px 64px rgba(0,0,0,0.18)',animation:'modalIn 0.2s ease' }}>
        {children}
      </div>
    </div>,
    document.body
  )
}

const inputSt = (focused, name) => ({
  width:'100%',boxSizing:'border-box',padding:'10px 13px',borderRadius:10,fontSize:13,
  background:'white',color:'#0f172a',outline:'none',transition:'border-color 0.2s',
  border:`1.5px solid ${focused===name?'#a5b4fc':'#e5e7eb'}`,
})

/* ── Fayl yuklash komponenti ────────────────────────────────────── */
function ReportSection({ app, onUpdated }) {
  const fileRef  = useRef()
  const [uploading, setUploading] = useState(false)
  const [deleting,  setDeleting]  = useState(null)

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files)
    if (!files.length) return
    setUploading(true)
    try {
      const fd = new FormData()
      files.forEach(f => fd.append('files', f))
      const r = await appsAPI.uploadReport(app.id, fd)
      toast.success(`${files.length} ta fayl yuklandi`)
      onUpdated({ ...app, report_files: r.data.data })
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Yuklash xatosi')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleDelete = async (file) => {
    const fname = file.url.split('/').pop()
    setDeleting(fname)
    try {
      await appsAPI.deleteReportFile(app.id, fname)
      toast.success("Fayl o'chirildi")
      onUpdated({ ...app, report_files: (app.report_files||[]).filter(f=>f.url!==file.url) })
    } catch { toast.error("O'chirishda xato") }
    finally { setDeleting(null) }
  }

  const files = app.report_files || []
  const isHisobot = HISOBOT_SET.has(app.app_type)

  return (
    <div style={{ marginTop:14, padding:'14px 16px', borderRadius:14,
      background: isHisobot ? '#fffbeb' : '#f0fdf4',
      border: `1.5px solid ${isHisobot ? '#fde68a' : '#bbf7d0'}`,
    }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
        <p style={{ fontSize:12, fontWeight:800, color: isHisobot ? '#92400e' : '#065f46', margin:0, display:'flex', alignItems:'center', gap:6 }}>
          {isHisobot ? '📎 Dalil hujjatlar' : '📎 Hisobot fayllari'}
          {files.length > 0 && (
            <span style={{ fontSize:10, fontWeight:700, background: isHisobot ? '#fef3c7' : '#dcfce7', color: isHisobot ? '#d97706' : '#16a34a', border:`1px solid ${isHisobot?'#fbbf24':'#86efac'}`, borderRadius:20, padding:'1px 7px' }}>
              {files.length}
            </span>
          )}
        </p>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          style={{
            display:'flex', alignItems:'center', gap:5, padding:'6px 12px', borderRadius:8, border:'none',
            background: uploading ? '#e2e8f0' : isHisobot ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'linear-gradient(135deg,#6366f1,#8b5cf6)',
            color: uploading ? '#94a3b8' : 'white', fontWeight:700, fontSize:11, cursor: uploading?'not-allowed':'pointer',
          }}
        >
          <Upload size={12} /> {uploading ? 'Yuklanmoqda...' : 'Yuklash'}
        </button>
        <input ref={fileRef} type="file" multiple accept="image/*,video/*,application/pdf,.xls,.xlsx,.xlsm,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style={{ display:'none' }} onChange={handleUpload} />
      </div>

      {files.length === 0 ? (
        <div style={{ padding:'12px', borderRadius:10, background:'rgba(255,255,255,0.7)', border:`1.5px dashed ${isHisobot?'#fbbf24':'#86efac'}`, textAlign:'center' }}>
          <p style={{ fontSize:11, color:'#64748b', margin:0 }}>
            {app.app_type === 'ttj_tadbir'
              ? "Rasm (to'garak jarayonidan foto lavha) va Excel hisobot yuklang (max 50 MB)"
              : isHisobot ? 'PDF, rasm, video yoki Excel yuklang (max 50 MB)' : 'Rasm yoki video yuklang (max 50 MB)'}
          </p>
        </div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
          {files.map((f, i) => {
            const fname = f.url.split('/').pop()
            const isPdf   = f.type === 'pdf'
            const isImg   = f.type === 'image'
            const isExcel = f.type === 'excel'
            const accent  = isPdf ? '#fde68a' : isImg ? '#bfdbfe' : isExcel ? '#bbf7d0' : '#ddd6fe'
            const iconBg  = isPdf ? '#fffbeb' : isImg ? '#eff6ff' : isExcel ? '#f0fdf4' : '#f5f3ff'
            const iconCol = isPdf ? '#f59e0b' : isImg ? '#3b82f6' : isExcel ? '#16a34a' : '#7c3aed'
            const typeLabel = isPdf ? 'PDF' : isImg ? 'Rasm' : isExcel ? 'Excel' : 'Video'
            return (
              <div key={i} style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 12px', borderRadius:10, background:'white', border:`1px solid ${accent}` }}>
                <div style={{ width:30, height:30, borderRadius:7, background:iconBg, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                  {isPdf ? <File size={15} color={iconCol} /> : isImg ? <Image size={15} color={iconCol} /> : isExcel ? <FileText size={15} color={iconCol} /> : <Video size={15} color={iconCol} />}
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <p style={{ fontSize:11, fontWeight:700, color:'#0f172a', margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{f.name}</p>
                  <p style={{ fontSize:10, color:'#94a3b8', margin:'1px 0 0' }}>
                    {typeLabel} {f.size ? `· ${(f.size/1024/1024).toFixed(1)} MB` : ''}
                  </p>
                </div>
                <div style={{ display:'flex', gap:5, flexShrink:0 }}>
                  <a href={`${API_BASE}${f.url}`} target="_blank" rel="noopener noreferrer"
                    style={{ width:28, height:28, borderRadius:7, background:'#f8fafc', border:`1px solid ${accent}`, display:'flex', alignItems:'center', justifyContent:'center' }}>
                    <Eye size={12} color={iconCol} />
                  </a>
                  <button onClick={()=>handleDelete(f)} disabled={deleting===fname} style={{ width:28, height:28, borderRadius:7, background:'white', border:'1px solid #fecaca', display:'flex', alignItems:'center', justifyContent:'center', cursor:deleting===fname?'not-allowed':'pointer' }}>
                    <Trash2 size={12} color={deleting===fname?'#cbd5e1':'#ef4444'} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ── Asosiy sahifa ──────────────────────────────────────────────── */
export default function TeacherApps() {
  const [apps,        setApps]       = useState([])
  const [activeTab,   setActiveTab]  = useState('dars')   // 'dars' | 'hisobot'
  const [darsModal,   setDarsModal]  = useState(false)
  const [hisModal,    setHisModal]   = useState(false)
  const [loading,     setLoading]    = useState(true)
  const [focused,     setFocused]    = useState('')
  const [submitting,  setSubmitting] = useState(false)

  const tomorrow = (() => {
    const d = new Date(); d.setDate(d.getDate()+1)
    return d.toISOString().split('T')[0]
  })()

  const [darsForm, setDarsForm] = useState({
    app_type:'ochiq_dars', subject:'', course_name:'', group_number:'',
    group_name:'', lesson_date:tomorrow, lesson_time:PAIR_TIMES[1], lesson_pair:1, location:'', description:''
  })

  const [hisForm, setHisForm] = useState({ app_type: 'oquv_qollanma', description: '' })

  const load = async () => {
    setLoading(true)
    try { const r = await appsAPI.my(); setApps(r.data.data||[]) }
    catch { toast.error('Yuklab bolmadi') }
    finally { setLoading(false) }
  }
  useEffect(()=>{ load() },[])

  const darsApps    = apps.filter(a => !HISOBOT_SET.has(a.app_type))
  const hisobotApps = apps.filter(a =>  HISOBOT_SET.has(a.app_type))

  /* ── Dars arizasi yuborish ── */
  const submitDars = async () => {
    if (!darsForm.subject)  return toast.error('Fan nomini kiriting')
    if (!darsForm.location) return toast.error('Joyni kiriting')
    const today=new Date(); today.setHours(0,0,0,0)
    if (new Date(darsForm.lesson_date) <= today) return toast.error('Ariza kamida 1 kun oldindan berilishi kerak!')
    setSubmitting(true)
    try {
      await appsAPI.create(darsForm)
      toast.success('Ariza yuborildi')
      setDarsModal(false)
      load()
    } catch(e) { toast.error(e.response?.data?.detail||'Xatolik') }
    finally { setSubmitting(false) }
  }

  /* ── KPI hisobot yuborish ── */
  const submitHisobot = async () => {
    if (!hisForm.description.trim()) return toast.error('Izoh yozing')
    setSubmitting(true)
    try {
      await appsAPI.create({ app_type: hisForm.app_type, description: hisForm.description })
      toast.success('Hisobot yuborildi — admin ko\'rib chiqadi')
      setHisModal(false)
      load()
    } catch(e) { toast.error(e.response?.data?.detail||'Xatolik') }
    finally { setSubmitting(false) }
  }

  const openDarsModal = () => {
    setDarsForm({ app_type:'ochiq_dars',subject:'',course_name:'',group_number:'',group_name:'',lesson_date:tomorrow,lesson_time:PAIR_TIMES[1],lesson_pair:1,location:'',description:'' })
    setDarsModal(true)
  }

  const openHisModal = () => {
    setHisForm({ app_type:'oquv_qollanma', description:'' })
    setHisModal(true)
  }

  const handleReportUpdated = (updatedApp) => {
    setApps(prev => prev.map(a => a.id===updatedApp.id ? updatedApp : a))
  }

  const handlePairChange = (pair) => {
    const n = +pair
    setDarsForm(f=>({ ...f, lesson_pair:n, lesson_time:PAIR_TIMES[n]||f.lesson_time }))
  }

  const handleDateChange = (v) => {
    const today=new Date(); today.setHours(0,0,0,0)
    if (new Date(v) <= today) { toast.error('Ariza kamida 1 kun oldindan berilishi kerak!'); return }
    setDarsForm(f=>({...f, lesson_date:v}))
  }

  if (loading) return <LoadingPage />

  const pendingDars    = darsApps.filter(a=>a.status==='pending').length
  const pendingHisobot = hisobotApps.filter(a=>a.status==='pending').length

  const currentList  = activeTab === 'dars' ? darsApps : hisobotApps
  const pendingCount = activeTab === 'dars' ? pendingDars : pendingHisobot

  return (
    <div style={{ display:'flex',flexDirection:'column',gap:20,paddingBottom:32 }}>

      {/* ── Header ── */}
      <div style={{ background:'linear-gradient(130deg,#0f172a 0%,#312e81 55%,#6366f1 100%)', borderRadius:24,padding:'22px 28px', border:'1px solid rgba(99,102,241,0.3)', boxShadow:'0 20px 48px rgba(99,102,241,0.25)', display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:14 }}>
        <div style={{ display:'flex',alignItems:'center',gap:14 }}>
          <div style={{ width:48,height:48,borderRadius:14,background:'rgba(255,255,255,0.15)',border:'1px solid rgba(255,255,255,0.2)',display:'flex',alignItems:'center',justifyContent:'center' }}>
            <ClipboardList size={24} color="white" />
          </div>
          <div>
            <div style={{ display:'inline-flex',alignItems:'center',gap:6,border:'1px solid rgba(255,255,255,0.22)',borderRadius:999,background:'rgba(255,255,255,0.1)',padding:'4px 10px',fontSize:11,fontWeight:700,color:'#c7d2fe',marginBottom:8 }}>
              <Sparkles size={11} /> Applications
            </div>
            <h1 style={{ fontSize:20,fontWeight:800,color:'white',margin:0 }}>Arizalar & Hisobotlar</h1>
            <div style={{ display:'flex',alignItems:'center',gap:10,marginTop:4 }}>
              <span style={{ fontSize:12,color:'rgba(199,210,254,0.85)',fontWeight:500 }}>Jami: {apps.length}</span>
              {(pendingDars+pendingHisobot)>0 && (
                <span style={{ fontSize:12,color:'#fbbf24',fontWeight:600 }}>
                  {pendingDars+pendingHisobot} kutilmoqda
                </span>
              )}
            </div>
          </div>
        </div>
        <button
          onClick={activeTab==='dars' ? openDarsModal : openHisModal}
          style={{ display:'flex',alignItems:'center',gap:8,padding:'11px 20px',borderRadius:12,border:'none', background:'white',color:'#4f46e5',fontWeight:700,fontSize:13,cursor:'pointer',boxShadow:'0 2px 12px rgba(0,0,0,0.18)' }}
        >
          <Plus size={16} /> {activeTab==='dars' ? 'Ariza yuborish' : 'Hisobot yuborish'}
        </button>
      </div>

      {/* ── Tablar ── */}
      <div style={{ display:'flex', gap:8 }}>
        {[
          { key:'dars',    label:'Dars arizalari',  count: pendingDars,    icon: BookOpen },
          { key:'hisobot', label:'KPI Hisobotlari', count: pendingHisobot, icon: FileText },
        ].map(({ key, label, count, icon: Icon }) => (
          <button key={key} onClick={() => setActiveTab(key)} style={{
            display:'flex', alignItems:'center', gap:7, padding:'10px 20px', borderRadius:12, cursor:'pointer', border:'none',
            background: activeTab===key ? '#eff6ff' : 'white',
            border: `1.5px solid ${activeTab===key ? '#bfdbfe' : '#e5e7eb'}`,
            color: activeTab===key ? '#1d4ed8' : '#64748b',
            fontSize:13, fontWeight: activeTab===key ? 700 : 500,
            boxShadow: activeTab===key ? '0 2px 8px rgba(59,130,246,0.15)' : 'none',
          }}>
            <Icon size={15} /> {label}
            {count > 0 && (
              <span style={{ minWidth:20, height:20, borderRadius:10, background:'#ef4444', color:'white', fontSize:10, fontWeight:800, display:'flex', alignItems:'center', justifyContent:'center', padding:'0 5px' }}>
                {count > 9 ? '9+' : count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── Info banner ── */}
      {activeTab === 'dars' ? (
        <div style={{ background:'#fffbeb',border:'1.5px solid #fde68a',borderRadius:14,padding:'12px 16px' }}>
          <p style={{ fontSize:12,fontWeight:700,color:'#92400e',margin:'0 0 3px' }}>Ariza berish qoidasi</p>
          <p style={{ fontSize:12,color:'#78350f',margin:0 }}>
            Ariza <strong>kamida 1 kun oldindan</strong> berilishi kerak.
            Juftlikni tanlaganda vaqt avtomatik. Tasdiqlangan arizaga hisobot rasm/video yuklay olasiz.
          </p>
        </div>
      ) : (
        <div style={{ background:'#f0fdf4',border:'1.5px solid #bbf7d0',borderRadius:14,padding:'12px 16px' }}>
          <p style={{ fontSize:12,fontWeight:700,color:'#065f46',margin:'0 0 3px' }}>KPI Hisobot tizimi</p>
          <p style={{ fontSize:12,color:'#14532d',margin:0 }}>
            Yutuqlaringizni taqdim eting. Admin ko'rib tasdiqlagach, <strong>KPI foizingiz avtomatik yangilanadi</strong>.
            PDF/rasm/video dalil sifatida yuklang.
          </p>
        </div>
      )}

      {/* ── Ro'yxat ── */}
      {currentList.length === 0 ? (
        <div style={{ background:'white',borderRadius:20,border:'1.5px solid #f1f5f9',padding:'60px',textAlign:'center' }}>
          <div style={{ width:56,height:56,borderRadius:16,background:'#ede9fe',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 14px' }}>
            {activeTab==='dars' ? <ClipboardList size={26} color="#7c3aed" /> : <FileText size={26} color="#7c3aed" />}
          </div>
          <p style={{ fontSize:15,fontWeight:700,color:'#374151',margin:'0 0 6px' }}>
            {activeTab==='dars' ? 'Hali ariza yo\'q' : 'Hali hisobot yo\'q'}
          </p>
          <p style={{ fontSize:13,color:'#94a3b8',margin:0 }}>
            {activeTab==='dars' ? 'Ochiq yoki sayyor dars uchun ariza yuboring' : "Yutuqlaringizni hisobot sifatida yuboring — KPI foiz qo'shiladi"}
          </p>
        </div>
      ) : (
        <div style={{ display:'flex',flexDirection:'column',gap:12 }}>
          {currentList.map(a => {
            const meta   = STATUS_META[a.status] || STATUS_META.pending
            const Icon   = meta.icon
            const hType  = HISOBOT_MAP[a.app_type]
            const isH    = HISOBOT_SET.has(a.app_type)
            const HIcon  = hType?.icon || FileText

            return (
              <div key={a.id} style={{ background:'white',borderRadius:18,border:'1.5px solid #e2e8f0',boxShadow:'0 2px 8px rgba(0,0,0,0.05)',padding:'16px 20px',transition:'box-shadow 0.2s' }}
                onMouseEnter={e=>e.currentTarget.style.boxShadow='0 6px 20px rgba(0,0,0,0.1)'}
                onMouseLeave={e=>e.currentTarget.style.boxShadow='0 2px 8px rgba(0,0,0,0.05)'}>

                <div style={{ display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:12 }}>
                  <div style={{ display:'flex',alignItems:'flex-start',gap:12,flex:1 }}>
                    {/* Ikon */}
                    <div style={{ width:42,height:42,borderRadius:12,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',
                      background: isH ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                      boxShadow: isH ? '0 4px 10px rgba(245,158,11,0.25)' : '0 4px 10px rgba(99,102,241,0.25)',
                    }}>
                      {isH ? <HIcon size={20} color="white" /> : <ClipboardList size={20} color="white" />}
                    </div>

                    <div style={{ flex:1 }}>
                      {/* Tur badge */}
                      <div style={{ display:'flex',alignItems:'center',gap:8,marginBottom:6,flexWrap:'wrap' }}>
                        <span style={{ fontSize:11,fontWeight:700,padding:'3px 10px',borderRadius:20,
                          background: isH ? '#fffbeb' : (a.app_type==='ochiq_dars'?'#eff6ff':'#faf5ff'),
                          color: isH ? '#d97706' : (a.app_type==='ochiq_dars'?'#1d4ed8':'#6d28d9'),
                          border: `1px solid ${isH?'#fde68a':a.app_type==='ochiq_dars'?'#bfdbfe':'#ddd6fe'}`,
                        }}>
                          {a.app_type_label || a.app_type}
                        </span>
                        {/* KPI bonus badge */}
                        {isH && a.kpi_bonus && (
                          <span style={{ fontSize:11,fontWeight:700,padding:'3px 10px',borderRadius:20,
                            background: a.status==='approved' ? '#f0fdf4' : '#fafafa',
                            color: a.status==='approved' ? '#059669' : '#6b7280',
                            border: `1px solid ${a.status==='approved'?'#bbf7d0':'#e5e7eb'}`,
                          }}>
                            {a.status==='approved' ? `+${a.kpi_bonus}% KPI qo'shildi` : `Tasdiqlanganda: +${a.kpi_bonus}%`}
                          </span>
                        )}
                      </div>

                      {/* Kontent */}
                      {isH ? (
                        <p style={{ fontSize:13,color:'#475569',margin:'0 0 4px',lineHeight:1.5 }}>
                          {a.description || '—'}
                        </p>
                      ) : (
                        <>
                          <p style={{ fontSize:15,fontWeight:700,color:'#0f172a',margin:'0 0 6px' }}>{a.subject}</p>
                          <div style={{ display:'flex',flexWrap:'wrap',gap:8,fontSize:12,color:'#64748b' }}>
                            {a.lesson_date && <span style={{ display:'flex',alignItems:'center',gap:4 }}><Calendar size={12}/> {a.lesson_date}</span>}
                            {a.lesson_time && <><span>·</span><span>{a.lesson_time} ({a.lesson_pair}-juftlik)</span></>}
                            {a.location && <><span>·</span><span style={{ display:'flex',alignItems:'center',gap:4 }}><MapPin size={12}/> {a.location}</span></>}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Status */}
                  <div style={{ display:'flex',alignItems:'center',gap:6,flexShrink:0,padding:'6px 12px',borderRadius:12,background:meta.bg,border:`1.5px solid ${meta.border}` }}>
                    <Icon size={13} color={meta.color}/>
                    <span style={{ fontSize:11,fontWeight:700,color:meta.color }}>{meta.label}</span>
                  </div>
                </div>

                {/* Rad etish sababi */}
                {a.review_note && (
                  <div style={{ marginTop:10,padding:'8px 12px',borderRadius:10,background:'#fef2f2',border:'1px solid #fecaca',fontSize:12,color:'#991b1b' }}>
                    Sabab: {a.review_note}
                  </div>
                )}

                {/* Fayl yuklash:
                  - Hisobot turlari: har doim ko'rinadigan (pending ham)
                  - Dars turlari: faqat tasdiqlangan bo'lganda */}
                {(isH || a.status === 'approved') && (
                  <ReportSection app={a} onUpdated={handleReportUpdated} />
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ══ Dars arizasi modali ════════════════════════════════════ */}
      <ModalWrap open={darsModal} onClose={()=>setDarsModal(false)}>
        <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:20 }}>
          <div style={{ display:'flex',alignItems:'center',gap:12 }}>
            <div style={{ width:44,height:44,borderRadius:12,background:'linear-gradient(135deg,#6366f1,#8b5cf6)',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 4px 12px rgba(99,102,241,0.3)' }}>
              <ClipboardList size={20} color="white"/>
            </div>
            <div>
              <h2 style={{ fontSize:17,fontWeight:800,color:'#0f172a',margin:0 }}>Dars arizasi</h2>
              <p style={{ fontSize:12,color:'#64748b',margin:0 }}>Ochiq yoki sayyor dars uchun</p>
            </div>
          </div>
          <button onClick={()=>setDarsModal(false)} style={{ background:'#f1f5f9',border:'none',borderRadius:8,padding:8,cursor:'pointer' }}>
            <X size={16} color="#64748b"/>
          </button>
        </div>
        <div style={{ height:1,background:'#f1f5f9',marginBottom:18 }}/>

        <div style={{ background:'#fffbeb',border:'1px solid #fde68a',borderRadius:10,padding:'8px 12px',marginBottom:14,fontSize:12,color:'#92400e' }}>
          Ariza <strong>ertadan boshlab</strong> (kamida 1 kun oldin) beriladi
        </div>

        <div style={{ display:'flex',flexDirection:'column',gap:14 }}>
          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12 }}>
            <div>
              <label style={{ display:'block',fontSize:12,fontWeight:700,color:'#374151',marginBottom:6 }}>Tur</label>
              <select style={inputSt(focused,'app_type')} value={darsForm.app_type} onChange={e=>setDarsForm({...darsForm,app_type:e.target.value})} onFocus={()=>setFocused('app_type')} onBlur={()=>setFocused('')}>
                {DARS_TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display:'block',fontSize:12,fontWeight:700,color:'#374151',marginBottom:6 }}>Fan *</label>
              <input style={inputSt(focused,'subject')} value={darsForm.subject} onChange={e=>setDarsForm({...darsForm,subject:e.target.value})} placeholder="Algoritmlar" onFocus={()=>setFocused('subject')} onBlur={()=>setFocused('')}/>
            </div>
          </div>

          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12 }}>
            <div>
              <label style={{ display:'block',fontSize:12,fontWeight:700,color:'#374151',marginBottom:6 }}>Kurs</label>
              <input style={inputSt(focused,'course')} value={darsForm.course_name} onChange={e=>setDarsForm({...darsForm,course_name:e.target.value})} placeholder="2-kurs" onFocus={()=>setFocused('course')} onBlur={()=>setFocused('')}/>
            </div>
            <div>
              <label style={{ display:'block',fontSize:12,fontWeight:700,color:'#374151',marginBottom:6 }}>Guruh raqami</label>
              <input style={inputSt(focused,'gnum')} value={darsForm.group_number} onChange={e=>setDarsForm({...darsForm,group_number:e.target.value})} placeholder="21-IN-08" onFocus={()=>setFocused('gnum')} onBlur={()=>setFocused('')}/>
            </div>
          </div>

          <div>
            <label style={{ display:'block',fontSize:12,fontWeight:700,color:'#374151',marginBottom:6 }}>Guruh nomi</label>
            <input style={inputSt(focused,'gname')} value={darsForm.group_name} onChange={e=>setDarsForm({...darsForm,group_name:e.target.value})} onFocus={()=>setFocused('gname')} onBlur={()=>setFocused('')}/>
          </div>

          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12 }}>
            <div>
              <label style={{ display:'block',fontSize:12,fontWeight:700,color:'#374151',marginBottom:6 }}>
                Sana * <span style={{ fontSize:10,color:'#f59e0b',fontWeight:600 }}>(ertadan boshlab)</span>
              </label>
              <input type="date" style={inputSt(focused,'date')} value={darsForm.lesson_date} min={tomorrow}
                onChange={e=>handleDateChange(e.target.value)} onFocus={()=>setFocused('date')} onBlur={()=>setFocused('')}/>
            </div>
            <div>
              <label style={{ display:'block',fontSize:12,fontWeight:700,color:'#374151',marginBottom:6 }}>
                Juftlik <span style={{ fontSize:10,color:'#6366f1',fontWeight:600 }}>(vaqt avtomatik)</span>
              </label>
              <select style={inputSt(focused,'pair')} value={darsForm.lesson_pair} onChange={e=>handlePairChange(e.target.value)} onFocus={()=>setFocused('pair')} onBlur={()=>setFocused('')}>
                {PAIRS.map(p=><option key={p} value={p}>{p}-juftlik ({PAIR_TIMES[p]})</option>)}
              </select>
            </div>
          </div>

          <div>
            <label style={{ display:'block',fontSize:12,fontWeight:700,color:'#374151',marginBottom:6 }}>
              Vaqt <span style={{ fontSize:10,color:'#94a3b8' }}>(juftlikdan avtomatik)</span>
            </label>
            <div style={{ padding:'10px 13px',borderRadius:10,fontSize:13,background:'#f8fafc',border:'1.5px solid #e2e8f0',color:'#374151',display:'flex',alignItems:'center',gap:8 }}>
              <Clock size={14} color="#6366f1"/>
              <strong style={{ color:'#6366f1' }}>{darsForm.lesson_time}</strong>
              <span style={{ color:'#94a3b8',fontSize:12 }}>— {darsForm.lesson_pair}-juftlik</span>
            </div>
          </div>

          <div>
            <label style={{ display:'block',fontSize:12,fontWeight:700,color:'#374151',marginBottom:6 }}>Xona/Joy *</label>
            <input style={inputSt(focused,'loc')} value={darsForm.location} onChange={e=>setDarsForm({...darsForm,location:e.target.value})} placeholder="306-xona" onFocus={()=>setFocused('loc')} onBlur={()=>setFocused('')}/>
          </div>

          <div>
            <label style={{ display:'block',fontSize:12,fontWeight:700,color:'#374151',marginBottom:6 }}>Qo'shimcha izoh</label>
            <textarea style={{ ...inputSt(focused,'desc'),resize:'none' }} rows={2} value={darsForm.description} onChange={e=>setDarsForm({...darsForm,description:e.target.value})} onFocus={()=>setFocused('desc')} onBlur={()=>setFocused('')}/>
          </div>
        </div>

        <div style={{ display:'flex',gap:10,marginTop:20 }}>
          <button onClick={()=>setDarsModal(false)} style={{ flex:1,padding:'13px',borderRadius:12,border:'1.5px solid #e2e8f0',background:'#f8fafc',color:'#64748b',fontWeight:600,fontSize:13,cursor:'pointer' }}>Bekor</button>
          <button onClick={submitDars} disabled={submitting} style={{ flex:2,padding:'13px',borderRadius:12,border:'none',background:submitting?'#e2e8f0':'linear-gradient(135deg,#6366f1,#8b5cf6)',color:submitting?'#94a3b8':'white',fontWeight:700,fontSize:13,cursor:submitting?'not-allowed':'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8 }}>
            {submitting?'Yuborilmoqda...':<><Plus size={15}/> Yuborish</>}
          </button>
        </div>
      </ModalWrap>

      {/* ══ KPI Hisobot modali ═════════════════════════════════════ */}
      <ModalWrap open={hisModal} onClose={()=>setHisModal(false)}>
        <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:20 }}>
          <div style={{ display:'flex',alignItems:'center',gap:12 }}>
            <div style={{ width:44,height:44,borderRadius:12,background:'linear-gradient(135deg,#f59e0b,#d97706)',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 4px 12px rgba(245,158,11,0.3)' }}>
              <FileText size={20} color="white"/>
            </div>
            <div>
              <h2 style={{ fontSize:17,fontWeight:800,color:'#0f172a',margin:0 }}>KPI Hisobot</h2>
              <p style={{ fontSize:12,color:'#64748b',margin:0 }}>Daliliy hujjat taqdim eting</p>
            </div>
          </div>
          <button onClick={()=>setHisModal(false)} style={{ background:'#f1f5f9',border:'none',borderRadius:8,padding:8,cursor:'pointer' }}>
            <X size={16} color="#64748b"/>
          </button>
        </div>
        <div style={{ height:1,background:'#f1f5f9',marginBottom:18 }}/>

        <div style={{ display:'flex',flexDirection:'column',gap:16 }}>
          {/* Tur tanlash kartalar */}
          <div>
            <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:10 }}>Hisobot turi</label>
            <div style={{ display:'flex',flexDirection:'column',gap:8 }}>
              {HISOBOT_TYPES.map(ht => {
                const HI = ht.icon
                const sel = hisForm.app_type === ht.value
                return (
                  <button key={ht.value} onClick={()=>setHisForm(f=>({...f,app_type:ht.value}))} style={{
                    display:'flex',alignItems:'center',gap:12,padding:'12px 14px',borderRadius:12,cursor:'pointer',
                    background: sel ? '#fffbeb' : 'white',
                    border: `2px solid ${sel ? '#f59e0b' : '#e5e7eb'}`,
                    boxShadow: sel ? '0 2px 8px rgba(245,158,11,0.15)' : 'none',
                    transition:'all 0.15s', textAlign:'left',
                  }}>
                    <div style={{ width:36,height:36,borderRadius:10,background:sel?'#fef3c7':'#f8fafc',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0 }}>
                      <HI size={18} color={sel?'#d97706':'#94a3b8'} />
                    </div>
                    <div style={{ flex:1 }}>
                      <p style={{ fontSize:13,fontWeight:700,color:sel?'#92400e':'#374151',margin:0 }}>{ht.label}</p>
                    </div>
                    <span style={{ fontSize:12,fontWeight:800,padding:'4px 10px',borderRadius:8,background:sel?'#fef3c7':'#f1f5f9',color:sel?'#d97706':'#64748b' }}>
                      +{ht.bonus}%
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Izoh */}
          <div>
            <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:6 }}>
              Izoh / tavsif *
            </label>
            <textarea
              style={{ ...inputSt(focused,'hdesc'),resize:'vertical',minHeight:80 }}
              rows={3}
              placeholder={
                hisForm.app_type==='oquv_qollanma' ? "Nashr nomi, nashriyot, yil..." :
                hisForm.app_type==='ilmiy_daraja'  ? "Dissertatsiya mavzusi, himoya sanasi..." :
                hisForm.app_type==='iqtidorli'     ? "Talaba ismi, olimpiada/stipendiya nomi..." :
                "Tadbir nomi, sana, qatnashchilar soni..."
              }
              value={hisForm.description}
              onChange={e=>setHisForm(f=>({...f,description:e.target.value}))}
              onFocus={()=>setFocused('hdesc')} onBlur={()=>setFocused('')}
            />
          </div>

          <div style={{ background:'#f0fdf4',border:'1.5px solid #bbf7d0',borderRadius:10,padding:'10px 14px',fontSize:12,color:'#065f46' }}>
            Yuborilgandan keyin dalil PDF/rasm/video yuklay olasiz. Admin tasdiqlasa, <strong>+{HISOBOT_MAP[hisForm.app_type]?.bonus||5}% KPI avtomatik qo'shiladi</strong>.
          </div>
        </div>

        <div style={{ display:'flex',gap:10,marginTop:20 }}>
          <button onClick={()=>setHisModal(false)} style={{ flex:1,padding:'13px',borderRadius:12,border:'1.5px solid #e2e8f0',background:'#f8fafc',color:'#64748b',fontWeight:600,fontSize:13,cursor:'pointer' }}>Bekor</button>
          <button onClick={submitHisobot} disabled={submitting} style={{ flex:2,padding:'13px',borderRadius:12,border:'none',background:submitting?'#e2e8f0':'linear-gradient(135deg,#f59e0b,#d97706)',color:submitting?'#94a3b8':'white',fontWeight:700,fontSize:13,cursor:submitting?'not-allowed':'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8 }}>
            {submitting?'Yuborilmoqda...':<><Plus size={15}/> Yuborish</>}
          </button>
        </div>
      </ModalWrap>
    </div>
  )
}
