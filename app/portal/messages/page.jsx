'use client';
import {useEffect,useRef,useState} from 'react';
import {supabase} from '../../../lib/supabase';
import {useAuth,useAsync,useToast,q,mySpecs,sname,uploadFile,downloadFile,signedUrl} from '../../../lib/core';
import {useI18n} from '../../../lib/i18n';
import {Loading,Empty,Head,Modal,fd} from '../../../components/ui';
import Icon from '../../../components/Icon';
import Select from '../../../components/Select';

/* ---------- small building blocks ---------- */
function Ava({name,s=40}){
  const init=(name||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase()||'?';
  let h=0;for(const c of (name||'x'))h=(h*31+c.charCodeAt(0))%360;
  return <span className='ava' style={{width:s,height:s,fontSize:Math.round(s*.36),background:`hsl(${h} 55% 42%)`}} aria-hidden='true'>{init}</span>;
}
function Att({a}){
  const {t}=useI18n();
  const [url,setUrl]=useState(null);
  useEffect(()=>{let l=true;signedUrl('chat',a.path,3600).then(u=>{if(l)setUrl(u)}).catch(()=>{});return()=>{l=false}},[a.path]);
  const img=(a.mime||'').startsWith('image/');
  if(img) return url
    ? <a href={url} target='_blank' rel='noreferrer'><img className='ch-img' src={url} alt={a.name||'image'}/></a>
    : <span className='ch-att'>…</span>;
  return <a className='ch-att' href={url||'#'} target='_blank' rel='noreferrer' onClick={e=>{if(!url)e.preventDefault()}} title={a.name}>
    <Icon n='library' s={14}/><span className='ch-att-n'>{a.name||t('file')}</span>{url&&<i aria-hidden='true'>↓</i>}
  </a>;
}
const parseAtt=(s)=>{if(!s)return null;try{const x=JSON.parse(s);return x&&x.path?x:null}catch{return null}};

/* ---------- new chat (people picker, grouped by role) ---------- */
function People({me,onPick,onClose}){
  const {t}=useI18n();
  const [s,setS]=useState('');
  const d=useAsync(()=>q(supabase.from('profiles').select('id,full_name,role').neq('id',me).order('full_name').limit(300)),[]);
  const rows=(d.data||[]).filter(p=>(p.full_name||'').toLowerCase().includes(s.toLowerCase()));
  const sections=[
    {key:'teacher',label:t('role_teacher'),roles:['teacher']},
    {key:'staff',label:t('role_admin')+' / '+t('role_owner'),roles:['admin','owner']},
    {key:'student',label:t('role_student'),roles:['student']},
  ];
  return <Modal title={t('new_chat')} onClose={onClose}>
    <input value={s} onChange={e=>setS(e.target.value)} placeholder={t('search_ph')} aria-label={t('search_ph')}/>
    <div className='list'>{sections.map(sec=>{
      const list=rows.filter(p=>sec.roles.includes(p.role));
      if(!list.length)return null;
      return <div key={sec.key}>
        <div className='ch-sec'>{sec.label}</div>
        {list.map(p=><button key={p.id} className='item' onClick={()=>onPick(p)}>
          <Ava name={p.full_name} s={36}/>
          <div><h2>{p.full_name||'—'}</h2><p>{t('role_'+p.role)}</p></div>
        </button>)}
      </div>;
    })}</div>
  </Modal>;
}

/* ---------- new group room ---------- */
function Room({me,onDone,onClose}){
  const {t,lang}=useI18n();
  const toast=useToast();
  const [spec,setSpec]=useState('');
  const specs=useAsync(()=>mySpecs({id:me.id,role:me.role}),[]);
  const years=useAsync(async()=>spec?q(supabase.from('academic_years').select('id,name').eq('specialization_id',spec).order('level')):[],[spec]);
  const go=async e=>{e.preventDefault();const v=fd(e);try{await q(supabase.from('conversations').insert({kind:'group',title:v.title,specialization_id:v.spec,academic_year_id:v.year||null,created_by:me.id}));onDone()}catch(x){toast(x.message)}};
  return <Modal title={t('new_room')} onClose={onClose}><form className='form1' onSubmit={go}>
    <label className='fld'><span>{t('title')}</span><input name='title' required minLength={2}/></label>
    <label className='fld'><span>{t('specialization')}</span><Select name='spec' required value={spec} onChange={e=>setSpec(e.target.value)}><option value=''>{t('choose')}</option>{(specs.data||[]).map(s=><option key={s.id} value={s.id}>{sname(s,lang)}</option>)}</Select></label>
    <label className='fld'><span>{t('year')}</span><Select name='year'><option value=''>{t('all')}</option>{(years.data||[]).map(y=><option key={y.id} value={y.id}>{y.name}</option>)}</Select></label>
    <button className='btn lime'>{t('create')}</button>
  </form></Modal>;
}

export default function Messages(){
  const {t,lang}=useI18n();
  const {profile}=useAuth();
  const toast=useToast();
  const [sel,setSel]=useState(null);
  const [msgs,setMsgs]=useState([]);
  const [txt,setTxt]=useState('');
  const [modal,setModal]=useState(null);
  const [unread,setUnread]=useState({});
  const [lasts,setLasts]=useState({});
  const [qy,setQy]=useState('');
  const [pend,setPend]=useState(null);      // pending attachment {file, preview}
  const [busySend,setBusySend]=useState(false);
  const endRef=useRef();
  const clipRef=useRef();

  const convs=useAsync(()=>q(supabase.from('conversations').select('id,kind,title,created_at,conversation_members(user_id,last_read_at,profiles(full_name,role))').order('created_at',{ascending:false})),[]);
  const list=convs.data||[];
  const adm=profile.role==='admin'||profile.role==='owner';

  const name=c=>c.kind==='group'?(c.title||'#'):(c.conversation_members.find(m=>m.user_id!==profile.id)?.profiles?.full_name||'…');
  const otherRole=c=>c.kind==='group'?null:(c.conversation_members.find(m=>m.user_id!==profile.id)?.profiles?.role);

  const loadUnread=async()=>{
    const r={};const lm={};
    await Promise.all(list.map(async c=>{
      const me=c.conversation_members.find(m=>m.user_id===profile.id);
      if(!me){r[c.id]=0;return}
      const {count}=await supabase.from('messages').select('id',{count:'exact',head:true}).eq('conversation_id',c.id).neq('sender_id',profile.id).gt('created_at',me.last_read_at);
      r[c.id]=count||0;
    }));
    if(list.length){
      try{
        const recent=await q(supabase.from('messages').select('conversation_id,body,attachment,created_at,sender_id').in('conversation_id',list.map(c=>c.id)).order('created_at',{ascending:false}).limit(300));
        recent.forEach(m=>{if(!lm[m.conversation_id])lm[m.conversation_id]=m});
      }catch{}
    }
    setUnread(r);setLasts(lm);
  };
  useEffect(()=>{if(convs.data)loadUnread()},[convs.data]);

  const markRead=id=>supabase.from('conversation_members').update({last_read_at:new Date().toISOString()}).eq('conversation_id',id).eq('user_id',profile.id).then(()=>{});

  useEffect(()=>{if(!sel)return;let live=true;(async()=>{
    const m=await q(supabase.from('messages').select('id,body,sender_id,created_at,attachment,profiles(full_name)').eq('conversation_id',sel.id).order('created_at').limit(300));
    if(live)setMsgs(m);markRead(sel.id);setUnread(u=>({...u,[sel.id]:0}));
    if(live)setLasts(l=>({...l,[sel.id]:m[m.length-1]||l[sel.id]}));
  })().catch(x=>toast(x.message));return()=>{live=false}},[sel?.id]);

  useEffect(()=>{const ch=supabase.channel('msgs-'+profile.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},p=>{
    const m=p.new;
    if(sel&&m.conversation_id===sel.id){
      setMsgs(x=>x.some(y=>y.id===m.id)?x:[...x,{...m,profiles:null}]);
      setLasts(l=>({...l,[m.conversation_id]:m}));
      if(m.sender_id!==profile.id)markRead(sel.id);
    }else if(m.sender_id!==profile.id){
      setUnread(u=>({...u,[m.conversation_id]:(u[m.conversation_id]||0)+1}));
      setLasts(l=>({...l,[m.conversation_id]:m}));
    }
  }).subscribe();return()=>{supabase.removeChannel(ch)}},[sel?.id]);

  useEffect(()=>{endRef.current?.scrollIntoView({block:'end'})},[msgs]);

  const pickFile=e=>{const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;
    if(f.size>10*1024*1024){toast(t('file_too_big')||'≤10MB');return}
    setPend({file:f,preview:f.type.startsWith('image/')?URL.createObjectURL(f):null});
  };

  const send=async e=>{
    e.preventDefault();
    const b=txt.trim();
    if((!b&&!pend)||busySend)return;
    setBusySend(true);
    try{
      let att=null;
      if(pend){
        const path=await uploadFile('chat',profile.id,pend.file);
        att={path,name:pend.file.name,mime:pend.file.type||'application/octet-stream',size:pend.file.size};
      }
      const {data,error}=await supabase.from('messages').insert({conversation_id:sel.id,sender_id:profile.id,body:b,attachment:att?JSON.stringify(att):null}).select('id,body,sender_id,created_at,attachment,profiles(full_name)').single();
      if(error)throw error;
      setMsgs(x=>x.some(y=>y.id===data.id)?x:[...x,data]);
      setLasts(l=>({...l,[sel.id]:data}));
      setTxt('');setPend(null);
    }catch(x){toast(x.message)}
    setBusySend(false);
  };

  const start=async p=>{
    setModal(null);
    const ex=list.find(c=>c.kind==='private'&&c.conversation_members.some(m=>m.user_id===p.id));
    if(ex){setSel(ex);return}
    const id=crypto.randomUUID();
    const now=new Date().toISOString();
    try{
      await q(supabase.from('conversations').insert({id,kind:'private',created_by:profile.id}));
      await q(supabase.from('conversation_members').insert([{conversation_id:id,user_id:profile.id},{conversation_id:id,user_id:p.id}]));
      setSel({id,kind:'private',title:null,conversation_members:[{user_id:profile.id,last_read_at:now,profiles:{full_name:profile.full_name,role:profile.role}},{user_id:p.id,last_read_at:now,profiles:{full_name:p.full_name,role:p.role}}]});
      convs.reload();
    }catch(x){toast(x.message)}
  };

  if(convs.loading&&!convs.data)return <Loading/>;
  if(convs.error)return <Empty title={t('failed')} text={convs.error.message}/>;

  const shown=list.filter(c=>name(c).toLowerCase().includes(qy.toLowerCase()));
  const dayKey=iso=>new Date(iso).toLocaleDateString([],{year:'numeric',month:'short',day:'numeric'});
  const timeOf=iso=>new Date(iso).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  const memberName=id=>{
    if(!sel)return '';
    const m=sel.conversation_members?.find(x=>x.user_id===id);
    if(m?.profiles?.full_name)return m.profiles.full_name;
    const inMsgs=msgs.find(x=>x.sender_id===id&&x.profiles?.full_name);
    return inMsgs?.profiles?.full_name||'';
  };

  return <>
    <Head title={t('nav_messages')}>
      <div className='row2'>
        <button className='btn lime' onClick={()=>setModal('chat')}>{t('new_chat')}</button>
        {adm&&<button className='btn ghost' onClick={()=>setModal('room')}>{t('new_room')}</button>}
      </div>
    </Head>
    <div className='msgs'>
      <div className='convs'>
        <input className='convs-q' value={qy} onChange={e=>setQy(e.target.value)} placeholder={t('search_ph')} aria-label={t('search_ph')}/>
        {shown.length?shown.map(c=>{
          const lm=lasts[c.id];
          const preview=lm?(lm.body||(parseAtt(lm.attachment)?<><Icon n='clip' s={12}/> {t('attach')}</>:'')):'';
          return <button key={c.id} className={'item citem'+(sel?.id===c.id?' on':'')} onClick={()=>{setSel(c);setPend(null)}}>
            <Ava name={name(c)} s={38}/>
            <div className='cmeta'>
              <div className='crow'><b>{name(c)}</b>{lm&&<small>{timeOf(lm.created_at)}</small>}</div>
              <div className='crow'><span className='cprev' dir='auto'>{preview||'…'}</span>{unread[c.id]>0&&<span className='n'>{unread[c.id]}</span>}</div>
            </div>
          </button>;
        }):<p className='sub'>{t('nothing')}</p>}
      </div>
      <div className='card chatbox'>
        {sel?<>
          <div className='ch-head'>
            <Ava name={name(sel)} s={38}/>
            <div className='ch-hmeta'>
              <b>{name(sel)}</b>
              <small>{sel.kind==='group'
                ? (sel.conversation_members?.length||0)+' · '+t('new_room')
                : (otherRole(sel)?t('role_'+otherRole(sel)):'')}</small>
            </div>
          </div>
          <div className='bubbles' tabIndex={0} role='log'>
            {msgs.map((m,i)=>{
              const att=parseAtt(m.attachment);
              const prev=msgs[i-1];
              const newDay=!prev||dayKey(prev.created_at)!==dayKey(m.created_at);
              const mine=m.sender_id===profile.id;
              const showSender=sel.kind==='group'&&!mine&&(!prev||prev.sender_id!==m.sender_id);
              return <div key={m.id}>
                {newDay&&<div className='ch-day'>{dayKey(m.created_at)}</div>}
                <div className={'bub'+(mine?' me':'')}>
                  {showSender&&<b className='ch-sender' dir='auto'>{memberName(m.sender_id)||'…'}</b>}
                  {att&&<Att a={att}/>}
                  {m.body&&<span className='ch-tx' dir='auto'>{m.body}</span>}
                  <small>{timeOf(m.created_at)}</small>
                </div>
              </div>;
            })}
            <div ref={endRef}/>
          </div>
          {pend&&<div className='ch-pend'>
            {pend.preview?<img src={pend.preview} alt=''/>:<Icon n='library' s={15}/>}
            <span>{pend.file.name}</span>
            <button type='button' onClick={()=>setPend(null)} aria-label={t('cancel')}>✕</button>
          </div>}
          <form className='ch-bar' onSubmit={send}>
            <input ref={clipRef} type='file' hidden accept='image/*,.pdf,.docx,.pptx,.xlsx,.txt,.csv,.zip' onChange={pickFile} aria-label={t('attach')}/>
            <button type='button' className='ch-clip' onClick={()=>clipRef.current?.click()} aria-label={t('attach')} title={t('attach')}><Icon n='plus' s={17}/></button>
            <input value={txt} onChange={e=>setTxt(e.target.value)} placeholder={t('type_message')} aria-label={t('type_message')}/>
            <button className='btn lime ch-send' disabled={busySend||(!txt.trim()&&!pend)}>{busySend?'…':t('send')}</button>
          </form>
        </>:<p className='sub'>{t('choose_user')}</p>}
      </div>
    </div>
    {modal==='chat'&&<People me={profile.id} onPick={start} onClose={()=>setModal(null)}/>}
    {modal==='room'&&<Room me={profile} onDone={()=>{setModal(null);convs.reload()}} onClose={()=>setModal(null)}/>}
  </>;
}
