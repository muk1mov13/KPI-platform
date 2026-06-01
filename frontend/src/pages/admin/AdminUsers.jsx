import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { usersAPI, deptsAPI } from '../../api'
import { LoadingPage } from '../../components/common/UI'
import toast from 'react-hot-toast'
import { Plus, UserX, X, ShieldCheck, Users, Building2, Pencil, UserCheck, RotateCcw, Briefcase, Clock, Sparkles, UserCog } from 'lucide-react'

const TEACHER_TYPES = [
  { val: 'shtat',   label: 'Shtatli',   desc: 'Doimiy ishchi', icon: Briefcase, bg: '#f0fdf4', border: '#bbf7d0', color: '#059669', dot: '#10b981' },
  { val: 'soatbay', label: 'Soatbay',   desc: 'Soatbay ishchi', icon: Clock,     bg: '#fffbeb', border: '#fde68a', color: '#d97706', dot: '#f59e0b' },
]

const ROLES = [
  { id: 1, name: 'admin',          label: "Ta'lim sifat xodimi", bg: '#fef2f2', border: '#fecaca', color: '#dc2626', dot: '#ef4444' },
  { id: 2, name: 'kafedra_mudiri', label: 'Kafedra mudiri',      bg: '#eff6ff', border: '#bfdbfe', color: '#1d4ed8', dot: '#3b82f6' },
  { id: 3, name: 'teacher',        label: "O'qituvchi",          bg: '#f0fdf4', border: '#bbf7d0', color: '#065f46', dot: '#10b981' },
]
const getRole    = (name) => ROLES.find(r => r.name === name) || ROLES[2]
const NEEDS_DEPT = [2, 3]

/* ── Modal ─────────────────────────────────────────────────────── */
function ModalWrap({ open, onClose, children, maxWidth = 480 }) {
  if (!open) return null
  return createPortal(
    <div style={{ position:'fixed',inset:0,zIndex:50,background:'rgba(15,23,42,0.55)',backdropFilter:'blur(6px)',display:'flex',alignItems:'center',justifyContent:'center',padding:16 }} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{ background:'white',borderRadius:24,padding:'28px',width:'100%',maxWidth,maxHeight:'90vh',overflowY:'auto',boxShadow:'0 24px 64px rgba(0,0,0,0.18)',animation:'modalIn 0.2s ease' }}>
        {children}
      </div>
    </div>,
    document.body
  )
}

/* ── Filter tab ─────────────────────────────────────────────────── */
function FilterTab({ label, active, onClick, count }) {
  return (
    <button onClick={onClick} style={{ display:'flex',alignItems:'center',gap:7,padding:'9px 16px',borderRadius:10,cursor:'pointer',background:active?'#f5f3ff':'white',border:`1.5px solid ${active?'#ddd6fe':'#e5e7eb'}`,color:active?'#5b21b6':'#64748b',fontSize:13,fontWeight:active?700:500,transition:'all 0.15s' }}>
      {label}
      <span style={{ padding:'1px 7px',borderRadius:10,fontSize:11,fontWeight:700,background:active?'#ddd6fe':'#f1f5f9',color:active?'#5b21b6':'#94a3b8' }}>{count}</span>
    </button>
  )
}

/* ── Rol tanlash bloki ───────────────────────────────────────────── */
function RolePicker({ value, onChange, excludeId }) {
  return (
    <div style={{ display:'flex',flexDirection:'column',gap:8 }}>
      {ROLES.filter(r => r.id !== excludeId).map(r => (
        <button key={r.id} type="button" onClick={() => onChange(r.id)} style={{
          display:'flex',alignItems:'center',gap:10,padding:'10px 14px',borderRadius:10,cursor:'pointer',transition:'all 0.15s',
          border:`2px solid ${+value===r.id ? r.border : '#e5e7eb'}`,
          background:+value===r.id ? r.bg : 'white',
        }}>
          <span style={{ width:8,height:8,borderRadius:'50%',background:+value===r.id?r.dot:'#cbd5e1',flexShrink:0 }} />
          <span style={{ fontSize:13,fontWeight:+value===r.id?700:500,color:+value===r.id?r.color:'#64748b' }}>{r.label}</span>
          {+value===r.id && <span style={{ marginLeft:'auto',fontSize:11,color:r.color,fontWeight:700 }}>✓ Tanlangan</span>}
        </button>
      ))}
    </div>
  )
}

/* ── Qo'shimcha rollar ────────────────────────────────────────────── */
function ExtraRoles({ currentRoleId, value, onChange }) {
  const toggle = (name) => onChange(value.includes(name) ? value.filter(r=>r!==name) : [...value, name])
  return (
    <div>
      <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:9 }}>
        Qo'shimcha rollar <span style={{ marginLeft:6,fontSize:11,fontWeight:400,color:'#94a3b8' }}>(ixtiyoriy)</span>
      </label>
      <div style={{ display:'flex',gap:8,flexWrap:'wrap' }}>
        {ROLES.filter(r=>r.id!==currentRoleId).map(r => {
          const active = value.includes(r.name)
          return (
            <button key={r.name} type="button" onClick={()=>toggle(r.name)} style={{
              display:'flex',alignItems:'center',gap:6,padding:'7px 14px',borderRadius:20,cursor:'pointer',transition:'all 0.15s',
              border:`1.5px solid ${active?r.border:'#e5e7eb'}`,background:active?r.bg:'#f8fafc',
              color:active?r.color:'#64748b',fontSize:12,fontWeight:active?700:500,
            }}>
              <span style={{ width:6,height:6,borderRadius:'50%',background:active?r.dot:'#cbd5e1' }} />
              {r.label}{active&&' ✓'}
            </button>
          )
        })}
      </div>
      {value.length>0 && <p style={{ fontSize:11,color:'#8b5cf6',margin:'6px 0 0' }}>✦ {value.length} ta qo'shimcha rol tanlandi</p>}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   ASOSIY KOMPONENT
══════════════════════════════════════════════════════════════════ */
export default function AdminUsers() {
  const [users,    setUsers]    = useState([])
  const [depts,    setDepts]    = useState([])
  const [loading,  setLoading]  = useState(true)
  const [filter,   setFilter]   = useState('')
  const [focused,  setFocused]  = useState('')

  // Create modal
  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState({ email:'', password:'', full_name:'', phone:'', role_id:3, department_id:'', extra_roles:[], teacher_type:'shtat' })

  // Edit modal
  const [editUser,  setEditUser]  = useState(null)   // tanlangan user
  const [editForm,  setEditForm]  = useState({})
  const [saving,    setSaving]    = useState(false)

  const load = async () => {
    setLoading(true)
    const [ur, dr] = await Promise.all([
      usersAPI.list(),
      deptsAPI.list(),
    ])
    setUsers(ur.data.data || [])
    setDepts(dr.data.data || dr.data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  /* ── CREATE ── */
  const create = async () => {
    if (!createForm.email || !createForm.password || !createForm.full_name)
      return toast.error("Barcha majburiy maydonlarni to'ldiring")
    if (NEEDS_DEPT.includes(+createForm.role_id) && !createForm.department_id)
      return toast.error("Kafedrani tanlang")
    try {
      await usersAPI.create({
        ...createForm,
        role_id:       +createForm.role_id,
        department_id: createForm.department_id ? +createForm.department_id : null,
        extra_roles:   createForm.extra_roles,
        teacher_type:  +createForm.role_id === 3 ? createForm.teacher_type : undefined,
      })
      toast.success('Foydalanuvchi yaratildi ✓')
      setCreateOpen(false)
      load()
    } catch (e) { toast.error(e.response?.data?.detail || 'Xatolik') }
  }

  /* ── EDIT OPEN ── */
  const openEdit = (u) => {
    setEditUser(u)
    setEditForm({
      full_name:     u.full_name    || '',
      phone:         u.phone        || '',
      role_id:       u.role_id      || 3,
      department_id: u.department_id ? String(u.department_id) : '',
      extra_roles:   u.extra_roles  || [],
      is_active:     u.is_active    ?? true,
      teacher_type:  u.teacher_type || 'shtat',
    })
  }

  /* ── UPDATE ── */
  const update = async () => {
    if (!editForm.full_name) return toast.error("F.I.O bo'sh bo'lmasin")
    if (NEEDS_DEPT.includes(+editForm.role_id) && !editForm.department_id)
      return toast.error("Kafedrani tanlang")
    setSaving(true)
    try {
      await usersAPI.update(editUser.id, {
        full_name:    editForm.full_name,
        phone:        editForm.phone || null,
        role_id:      +editForm.role_id,
        department_id: editForm.department_id ? +editForm.department_id : null,
        extra_roles:  editForm.extra_roles,
        is_active:    editForm.is_active,
      })
      toast.success('Yangilandi ✓')
      setEditUser(null)
      load()
    } catch (e) { toast.error(e.response?.data?.detail || 'Xatolik') }
    finally { setSaving(false) }
  }

  /* ── DEACTIVATE / ACTIVATE ── */
  const toggleActive = async (u) => {
    await usersAPI.update(u.id, { is_active: !u.is_active })
    toast.success(u.is_active ? 'Nofaol qilindi' : 'Faollashtirild')
    load()
  }

  const openCreate = () => {
    setCreateForm({ email:'', password:'', full_name:'', phone:'', role_id:3, department_id:'', extra_roles:[], teacher_type:'shtat' })
    setCreateOpen(true)
  }

  const totalByRole = (name) => users.filter(u => !name || u.role_name === name).length
  const filtered = filter ? users.filter(u => u.role_name === filter) : users

  const iStyle = (field, extra={}) => ({
    width:'100%', boxSizing:'border-box', padding:'11px 14px', borderRadius:10, fontSize:13,
    background:'white', color:'#0f172a', outline:'none', transition:'border-color 0.2s',
    border:`1.5px solid ${focused===field ? '#a5b4fc' : '#e5e7eb'}`,
    ...extra,
  })

  if (loading) return <LoadingPage />

  return (
    <div style={{ display:'flex',flexDirection:'column',gap:20,paddingBottom:32 }}>

      {/* ── Premium Header ── */}
      <div style={{
        background: 'linear-gradient(130deg,#0f172a 0%,#1e1b4b 50%,#6d28d9 100%)',
        borderRadius: 24, padding: '22px 28px',
        border: '1px solid rgba(167,139,250,0.3)',
        boxShadow: '0 20px 48px rgba(109,40,217,0.3)',
        display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:14,
      }}>
        <div style={{ display:'flex',alignItems:'center',gap:14 }}>
          <div style={{
            width:48,height:48,borderRadius:14,
            background:'rgba(255,255,255,0.15)',
            border:'1px solid rgba(255,255,255,0.2)',
            display:'flex',alignItems:'center',justifyContent:'center',
            boxShadow:'0 4px 16px rgba(0,0,0,0.2)',
          }}>
            <UserCog size={24} color="white" />
          </div>
          <div>
            <div style={{
              display:'inline-flex',alignItems:'center',gap:6,
              border:'1px solid rgba(255,255,255,0.22)',borderRadius:999,
              background:'rgba(255,255,255,0.1)',padding:'4px 10px',
              fontSize:11,fontWeight:700,color:'#ede9fe',marginBottom:8,
            }}>
              <Sparkles size={11}/> User Management
            </div>
            <h1 style={{ fontSize:20,fontWeight:800,color:'white',margin:0 }}>Foydalanuvchilar</h1>
            <div style={{ display:'flex',alignItems:'center',gap:12,marginTop:4,flexWrap:'wrap' }}>
              <span style={{ display:'flex',alignItems:'center',gap:5,fontSize:12,color:'rgba(221,214,254,0.85)',fontWeight:500 }}>
                <Users size={12}/> Jami: {users.length}
              </span>
              {ROLES.map(r=>(
                <span key={r.name} style={{ display:'flex',alignItems:'center',gap:4,fontSize:11,color:'rgba(221,214,254,0.7)',fontWeight:500 }}>
                  <span style={{width:5,height:5,borderRadius:'50%',background:r.dot}}/>
                  {r.label.split(' ')[0]}: {totalByRole(r.name)}
                </span>
              ))}
            </div>
          </div>
        </div>
        <button onClick={openCreate} style={{
          display:'flex',alignItems:'center',gap:8,
          padding:'11px 20px',borderRadius:12,border:'none',
          background:'white',color:'#6d28d9',fontWeight:700,fontSize:13,cursor:'pointer',
          boxShadow:'0 2px 12px rgba(0,0,0,0.18)',transition:'transform 0.15s',
        }}
          onMouseEnter={e=>e.currentTarget.style.transform='translateY(-1px)'}
          onMouseLeave={e=>e.currentTarget.style.transform='translateY(0)'}
        >
          <Plus size={16} /> Yangi foydalanuvchi
        </button>
      </div>

      {/* ── Filter tabs ── */}
      <div style={{ display:'flex',gap:8,flexWrap:'wrap' }}>
        <FilterTab label="Barchasi" active={filter===''} onClick={()=>setFilter('')} count={users.length} />
        {ROLES.map(r=>(
          <FilterTab key={r.name} label={r.label} active={filter===r.name} onClick={()=>setFilter(r.name)} count={totalByRole(r.name)} />
        ))}
      </div>

      {/* ── Jadval ── */}
      <div style={{ background:'white',borderRadius:20,border:'1.5px solid #f1f5f9',boxShadow:'0 1px 4px rgba(0,0,0,0.06)',overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          <table style={{ width:'100%',borderCollapse:'collapse',fontSize:13 }}>
            <thead>
              <tr style={{ background:'#f8fafc',borderBottom:'2px solid #e2e8f0' }}>
                {['F.I.O','Email','Telefon','Rol','Kafedra','Holat','Amallar'].map(h=>(
                  <th key={h} style={{ padding:'13px 16px',textAlign:'left',fontSize:11,fontWeight:700,color:'#64748b',textTransform:'uppercase',letterSpacing:'0.5px',whiteSpace:'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length===0 && (
                <tr><td colSpan={7} style={{ padding:'48px',textAlign:'center',color:'#94a3b8',fontSize:14 }}>Foydalanuvchilar yo'q</td></tr>
              )}
              {filtered.map((u,idx)=>{
                const role = getRole(u.role_name)
                return (
                  <tr key={u.id} style={{ borderBottom:'1px solid #f1f5f9',background:idx%2===0?'white':'#fafafa',transition:'background 0.1s' }}
                    onMouseEnter={e=>e.currentTarget.style.background='#f0f9ff'}
                    onMouseLeave={e=>e.currentTarget.style.background=idx%2===0?'white':'#fafafa'}
                  >
                    {/* F.I.O */}
                    <td style={{ padding:'12px 16px',fontWeight:600,color:'#0f172a' }}>
                      <div style={{ display:'flex',alignItems:'center',gap:10 }}>
                        <div style={{ width:34,height:34,borderRadius:10,flexShrink:0,background:`linear-gradient(135deg,${role.dot},${role.color})`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:800,color:'white' }}>
                          {u.full_name?.charAt(0)?.toUpperCase()}
                        </div>
                        <span style={{ maxWidth:160,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>{u.full_name}</span>
                      </div>
                    </td>
                    {/* Email */}
                    <td style={{ padding:'12px 16px',color:'#64748b',fontSize:12 }}>{u.email}</td>
                    {/* Telefon */}
                    <td style={{ padding:'12px 16px',color:'#64748b',fontSize:12 }}>{u.phone||'—'}</td>
                    {/* Rol */}
                    <td style={{ padding:'12px 16px' }}>
                      <div style={{ display:'flex',flexDirection:'column',gap:3 }}>
                        <span style={{ display:'inline-flex',alignItems:'center',gap:5,padding:'4px 10px',borderRadius:20,background:role.bg,border:`1px solid ${role.border}`,fontSize:11,fontWeight:700,color:role.color }}>
                          <span style={{ width:6,height:6,borderRadius:'50%',background:role.dot }} />
                          {role.label}
                        </span>
                        {(u.extra_roles||[]).map(er=>{
                          const er_role=getRole(er)
                          return (
                            <span key={er} style={{ display:'inline-flex',alignItems:'center',gap:4,padding:'2px 8px',borderRadius:20,background:'#f8fafc',border:'1px solid #e2e8f0',fontSize:10,fontWeight:600,color:'#64748b' }}>
                              +{er_role.label}
                            </span>
                          )
                        })}
                      </div>
                    </td>
                    {/* Kafedra */}
                    <td style={{ padding:'12px 16px',color:'#64748b',fontSize:12 }}>
                      {u.department_name
                        ? <span style={{ display:'inline-flex',alignItems:'center',gap:5 }}><Building2 size={12} color="#6366f1"/>{u.department_name}</span>
                        : <span style={{ color:'#cbd5e1' }}>—</span>
                      }
                    </td>
                    {/* Holat */}
                    <td style={{ padding:'12px 16px' }}>
                      <span style={{ display:'inline-flex',alignItems:'center',gap:5,padding:'4px 10px',borderRadius:20,background:u.is_active?'#f0fdf4':'#f8fafc',border:`1px solid ${u.is_active?'#bbf7d0':'#e2e8f0'}`,fontSize:11,fontWeight:700,color:u.is_active?'#059669':'#94a3b8' }}>
                        <span style={{ width:6,height:6,borderRadius:'50%',background:u.is_active?'#10b981':'#94a3b8' }} />
                        {u.is_active?'Faol':'Nofaol'}
                      </span>
                    </td>
                    {/* Amallar */}
                    <td style={{ padding:'12px 16px' }}>
                      <div style={{ display:'flex',gap:6 }}>
                        {/* Tahrirlash */}
                        <button onClick={()=>openEdit(u)} style={{ display:'flex',alignItems:'center',gap:5,padding:'6px 12px',borderRadius:8,border:'1.5px solid #ddd6fe',background:'#f5f3ff',color:'#5b21b6',fontSize:11,fontWeight:600,cursor:'pointer',transition:'all 0.15s' }}
                          onMouseEnter={e=>{e.currentTarget.style.background='#ede9fe'}}
                          onMouseLeave={e=>{e.currentTarget.style.background='#f5f3ff'}}
                        >
                          <Pencil size={12} /> Tahrir
                        </button>
                        {/* Faollik toggle */}
                        <button onClick={()=>toggleActive(u)} style={{ display:'flex',alignItems:'center',gap:5,padding:'6px 12px',borderRadius:8,border:`1.5px solid ${u.is_active?'#fecaca':'#bbf7d0'}`,background:u.is_active?'#fef2f2':'#f0fdf4',color:u.is_active?'#dc2626':'#059669',fontSize:11,fontWeight:600,cursor:'pointer',transition:'all 0.15s' }}>
                          {u.is_active ? <><UserX size={12}/> Bloklash</> : <><UserCheck size={12}/> Faollashtirish</>}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ═══════════ CREATE MODAL ════════════════════════════════════ */}
      <ModalWrap open={createOpen} onClose={()=>setCreateOpen(false)}>
        {/* Header */}
        <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:20 }}>
          <div style={{ display:'flex',alignItems:'center',gap:12 }}>
            <div style={{ width:44,height:44,borderRadius:12,background:'linear-gradient(135deg,#6366f1,#8b5cf6)',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 4px 12px rgba(99,102,241,0.3)' }}>
              <Plus size={22} color="white" />
            </div>
            <div>
              <h2 style={{ fontSize:17,fontWeight:800,color:'#0f172a',margin:0 }}>Yangi foydalanuvchi</h2>
              <p style={{ fontSize:12,color:'#64748b',margin:0 }}>Kirish ma'lumotlarini kiriting</p>
            </div>
          </div>
          <button onClick={()=>setCreateOpen(false)} style={{ background:'#f1f5f9',border:'none',borderRadius:8,padding:8,cursor:'pointer' }}><X size={16} color="#64748b"/></button>
        </div>
        <div style={{ height:1,background:'#f1f5f9',marginBottom:20 }} />

        <div style={{ display:'flex',flexDirection:'column',gap:14 }}>
          {[
            { label:'F.I.O *',   field:'full_name', type:'text',     ph:'Ismi Familiya' },
            { label:'Email *',   field:'email',     type:'email',    ph:'email@oxu.uz' },
            { label:'Parol *',   field:'password',  type:'password', ph:'••••••••' },
            { label:'Telefon',   field:'phone',     type:'text',     ph:'+998901234567' },
          ].map(({label,field,type,ph})=>(
            <div key={field}>
              <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:7 }}>{label}</label>
              <input type={type} placeholder={ph} value={createForm[field]||''}
                onChange={e=>setCreateForm({...createForm,[field]:e.target.value})}
                style={iStyle(field)} onFocus={()=>setFocused(field)} onBlur={()=>setFocused('')}
              />
            </div>
          ))}

          <div>
            <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:9 }}>Asosiy rol *</label>
            <RolePicker value={createForm.role_id} onChange={v=>setCreateForm({...createForm,role_id:v,department_id:'',extra_roles:[],teacher_type:'shtat'})} />
          </div>

          {NEEDS_DEPT.includes(+createForm.role_id) && (
            <div>
              <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:7 }}>
                <Building2 size={13} style={{ display:'inline',marginRight:5,color:'#6366f1' }}/>Kafedra *
              </label>
              <select value={createForm.department_id} onChange={e=>setCreateForm({...createForm,department_id:e.target.value})}
                style={{ ...iStyle('department_id'),appearance:'none',cursor:'pointer',background:createForm.department_id?'#f5f3ff':'white',color:createForm.department_id?'#4f46e5':'#94a3b8' }}
                onFocus={()=>setFocused('department_id')} onBlur={()=>setFocused('')}
              >
                <option value="">— Kafedrani tanlang —</option>
                {depts.map(d=><option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
              </select>
            </div>
          )}

          <ExtraRoles currentRoleId={+createForm.role_id} value={createForm.extra_roles} onChange={v=>setCreateForm({...createForm,extra_roles:v})} />

          {/* teacher_type — faqat O'qituvchi roli uchun */}
          {+createForm.role_id === 3 && (
            <div>
              <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:9 }}>
                <Briefcase size={13} style={{ display:'inline',marginRight:5,color:'#6366f1' }}/>
                Shtat turi *
              </label>
              <div style={{ display:'flex',gap:8 }}>
                {TEACHER_TYPES.map(tt => (
                  <button key={tt.val} type="button" onClick={()=>setCreateForm({...createForm,teacher_type:tt.val})} style={{
                    flex:1,display:'flex',alignItems:'center',gap:8,padding:'10px 14px',borderRadius:10,cursor:'pointer',transition:'all 0.15s',
                    border:`2px solid ${createForm.teacher_type===tt.val?tt.border:'#e5e7eb'}`,
                    background:createForm.teacher_type===tt.val?tt.bg:'white',
                  }}>
                    <tt.icon size={14} color={createForm.teacher_type===tt.val?tt.color:'#94a3b8'} />
                    <div style={{ textAlign:'left' }}>
                      <div style={{ fontSize:13,fontWeight:createForm.teacher_type===tt.val?700:500,color:createForm.teacher_type===tt.val?tt.color:'#374151' }}>{tt.label}</div>
                      <div style={{ fontSize:10,color:'#94a3b8' }}>{tt.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={{ display:'flex',gap:10,marginTop:22 }}>
          <button onClick={()=>setCreateOpen(false)} style={{ flex:1,padding:'12px',borderRadius:12,border:'1.5px solid #e2e8f0',background:'#f8fafc',color:'#64748b',fontWeight:600,fontSize:13,cursor:'pointer' }}>Bekor</button>
          <button onClick={create} style={{ flex:1,padding:'12px',borderRadius:12,border:'none',background:'linear-gradient(135deg,#6366f1,#8b5cf6)',color:'white',fontWeight:700,fontSize:13,cursor:'pointer',boxShadow:'0 4px 14px rgba(99,102,241,0.35)' }}>✓ Yaratish</button>
        </div>
      </ModalWrap>

      {/* ═══════════ EDIT MODAL ════════════════════════════════════ */}
      <ModalWrap open={!!editUser} onClose={()=>setEditUser(null)}>
        {editUser && (
          <>
            {/* Header */}
            <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:20 }}>
              <div style={{ display:'flex',alignItems:'center',gap:12 }}>
                <div style={{ width:44,height:44,borderRadius:12,background:`linear-gradient(135deg,${getRole(editUser.role_name).dot},${getRole(editUser.role_name).color})`,display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 4px 12px rgba(0,0,0,0.15)',flexShrink:0 }}>
                  <span style={{ fontSize:18,fontWeight:800,color:'white' }}>{editUser.full_name?.charAt(0)?.toUpperCase()}</span>
                </div>
                <div>
                  <h2 style={{ fontSize:17,fontWeight:800,color:'#0f172a',margin:0 }}>Tahrirlash</h2>
                  <p style={{ fontSize:12,color:'#64748b',margin:0 }}>{editUser.email}</p>
                </div>
              </div>
              <button onClick={()=>setEditUser(null)} style={{ background:'#f1f5f9',border:'none',borderRadius:8,padding:8,cursor:'pointer' }}><X size={16} color="#64748b"/></button>
            </div>
            <div style={{ height:1,background:'#f1f5f9',marginBottom:20 }} />

            <div style={{ display:'flex',flexDirection:'column',gap:14 }}>
              {/* F.I.O */}
              <div>
                <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:7 }}>F.I.O *</label>
                <input type="text" placeholder="Ismi Familiya" value={editForm.full_name||''}
                  onChange={e=>setEditForm({...editForm,full_name:e.target.value})}
                  style={iStyle('edit_full_name')} onFocus={()=>setFocused('edit_full_name')} onBlur={()=>setFocused('')}
                />
              </div>
              {/* Telefon */}
              <div>
                <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:7 }}>Telefon</label>
                <input type="text" placeholder="+998901234567" value={editForm.phone||''}
                  onChange={e=>setEditForm({...editForm,phone:e.target.value})}
                  style={iStyle('edit_phone')} onFocus={()=>setFocused('edit_phone')} onBlur={()=>setFocused('')}
                />
              </div>

              {/* Rol */}
              <div>
                <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:9 }}>Asosiy rol</label>
                <RolePicker value={editForm.role_id} onChange={v=>setEditForm({...editForm,role_id:v,department_id:'',extra_roles:[],teacher_type:'shtat'})} />
              </div>

              {/* Kafedra */}
              {NEEDS_DEPT.includes(+editForm.role_id) && (
                <div>
                  <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:7 }}>
                    <Building2 size={13} style={{ display:'inline',marginRight:5,color:'#6366f1' }}/>Kafedra *
                  </label>
                  <select value={editForm.department_id||''} onChange={e=>setEditForm({...editForm,department_id:e.target.value})}
                    style={{ ...iStyle('edit_dept'),appearance:'none',cursor:'pointer',background:editForm.department_id?'#f5f3ff':'white',color:editForm.department_id?'#4f46e5':'#94a3b8' }}
                    onFocus={()=>setFocused('edit_dept')} onBlur={()=>setFocused('')}
                  >
                    <option value="">— Kafedrani tanlang —</option>
                    {depts.map(d=><option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
                  </select>
                </div>
              )}

              {/* Qo'shimcha rollar */}
              <ExtraRoles currentRoleId={+editForm.role_id} value={editForm.extra_roles||[]} onChange={v=>setEditForm({...editForm,extra_roles:v})} />

              {/* Shtat turi — faqat O'qituvchi roli uchun */}
              {+editForm.role_id === 3 && (
                <div>
                  <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:9 }}>
                    <Briefcase size={13} style={{ display:'inline',marginRight:5,color:'#6366f1' }}/>
                    Shtat turi *
                  </label>
                  <div style={{ display:'flex',gap:8 }}>
                    {TEACHER_TYPES.map(tt => (
                      <button key={tt.val} type="button" onClick={()=>setEditForm({...editForm,teacher_type:tt.val})} style={{
                        flex:1,display:'flex',alignItems:'center',gap:8,padding:'10px 14px',borderRadius:10,cursor:'pointer',transition:'all 0.15s',
                        border:`2px solid ${(editForm.teacher_type||'shtat')===tt.val?tt.border:'#e5e7eb'}`,
                        background:(editForm.teacher_type||'shtat')===tt.val?tt.bg:'white',
                      }}>
                        <tt.icon size={14} color={(editForm.teacher_type||'shtat')===tt.val?tt.color:'#94a3b8'} />
                        <div style={{ textAlign:'left' }}>
                          <div style={{ fontSize:13,fontWeight:(editForm.teacher_type||'shtat')===tt.val?700:500,color:(editForm.teacher_type||'shtat')===tt.val?tt.color:'#374151' }}>{tt.label}</div>
                          <div style={{ fontSize:10,color:'#94a3b8' }}>{tt.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Holat */}
              <div>
                <label style={{ display:'block',fontSize:13,fontWeight:700,color:'#374151',marginBottom:9 }}>Holat</label>
                <div style={{ display:'flex',gap:8 }}>
                  {[
                    { val:true,  label:'Faol',    bg:'#f0fdf4', border:'#bbf7d0', color:'#059669', dot:'#10b981' },
                    { val:false, label:'Nofaol',  bg:'#f8fafc', border:'#e2e8f0', color:'#94a3b8', dot:'#cbd5e1' },
                  ].map(opt=>(
                    <button key={String(opt.val)} type="button" onClick={()=>setEditForm({...editForm,is_active:opt.val})} style={{
                      flex:1,display:'flex',alignItems:'center',justifyContent:'center',gap:8,padding:'10px 14px',borderRadius:10,cursor:'pointer',transition:'all 0.15s',
                      border:`2px solid ${editForm.is_active===opt.val?opt.border:'#e5e7eb'}`,
                      background:editForm.is_active===opt.val?opt.bg:'white',
                    }}>
                      <span style={{ width:8,height:8,borderRadius:'50%',background:editForm.is_active===opt.val?opt.dot:'#cbd5e1' }} />
                      <span style={{ fontSize:13,fontWeight:editForm.is_active===opt.val?700:500,color:editForm.is_active===opt.val?opt.color:'#64748b' }}>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Tugmalar */}
            <div style={{ display:'flex',gap:10,marginTop:22 }}>
              <button onClick={()=>setEditUser(null)} style={{ flex:1,padding:'12px',borderRadius:12,border:'1.5px solid #e2e8f0',background:'#f8fafc',color:'#64748b',fontWeight:600,fontSize:13,cursor:'pointer' }}>Bekor</button>
              <button onClick={update} disabled={saving} style={{ flex:2,padding:'12px',borderRadius:12,border:'none',background:saving?'#e2e8f0':'linear-gradient(135deg,#6366f1,#8b5cf6)',color:saving?'#94a3b8':'white',fontWeight:700,fontSize:13,cursor:saving?'not-allowed':'pointer',boxShadow:saving?'none':'0 4px 14px rgba(99,102,241,0.35)',display:'flex',alignItems:'center',justifyContent:'center',gap:8 }}>
                {saving ? <><RotateCcw size={14}/> Saqlanmoqda...</> : '✓ Saqlash'}
              </button>
            </div>
          </>
        )}
      </ModalWrap>

    </div>
  )
}
