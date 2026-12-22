'use client';
import {useEffect,useState} from 'react';
import Icon from '../../../components/Icon';
import {supabase} from '../../../lib/supabase';
import {useAuth,useAsync,useToast,q,mySpecs,sname,fdate} from '../../../lib/core';
import {useI18n} from '../../../lib/i18n';
import {Loading,Empty,Head} from '../../../components/ui';
import Select from '../../../components/Select';

export default function Announcements(){
  const {t,lang}=useI18n();
  const {profile}=useAuth();
  const toast=useToast();
  const [fm,setFm]=useState({spec:'',subject:'',title:'',body:''});
  const [expanded,setExpanded]=useState({});
  const [openForm,setOpenForm]=useState(false);
  const [subFilter,setSubFilter]=useState('');
  const [qFilter,setQFilter]=useState('');
  const [full,setFull]=useState(null);

  const d=useAsync(async()=>{
    const [a,subs,specs]=await Promise.all([
      q(supabase.from('announcements').select('id,title,body,created_at,author_id,specialization_id,specializations(name,name_en,name_fr),subjects(name),profiles!author_id(full_name)').order('created_at',{ascending:false})),
      q(supabase.from('subjects').select('id,name,academic_years(specialization_id)').order('name')),
      mySpecs(profile),
    ]);
    return {a,subs,specs};
  },[]);
  useEffect(()=>{if(d.data?.specs?.length&&!fm.spec)setFm(x=>({...x,spec:d.data.specs[0].id}))},[d.data]);

  // ?subject= & ?q= deep links (from the subjects tree)
  useEffect(()=>{const u=new URLSearchParams(window.location.search);const s=u.get('subject');const y=u.get('q');if(s)setSubFilter(s);if(y)setQFilter(y)},[]);

  // full announcement view (?post=<id>): Esc / backdrop closes, deleted posts close it
  const openPost=id=>{
    setFull(id);
    try{const u=new URLSearchParams(window.location.search);u.set('post',id);history.replaceState(null,'',location.pathname+'?'+u)}catch{}
  };
  const closePost=()=>{
    setFull(null);
    try{const u=new URLSearchParams(window.location.search);u.delete('post');const s=u.toString();history.replaceState(null,'',location.pathname+(s?'?'+s:''))}catch{}
  };
  useEffect(()=>{const u=new URLSearchParams(window.location.search);const id=u.get('post');if(id)setFull(id)},[]);
  useEffect(()=>{
    if(!full)return;
    const key=e=>{if(e.key==='Escape')closePost()};
    document.addEventListener('keydown',key);
    const prev=document.body.style.overflow;document.body.style.overflow='hidden';
    return()=>{document.removeEventListener('keydown',key);document.body.style.overflow=prev};
  },[full]);
  useEffect(()=>{if(full&&d.data&&!d.data.a.some(x=>x.id===full))closePost()},[full,d.data]);

  const staff=profile.role!=='student';
  const adm=profile.role==='admin'||profile.role==='owner';
  const teacher=profile.role==='teacher';

  const add=async e=>{
    e.preventDefault();
    try{
      const sub=d.data.subs.find(s=>s.id===fm.subject);
      const spec=teacher?sub?.academic_years?.specialization_id:fm.spec;
      await q(supabase.from('announcements').insert({specialization_id:spec,subject_id:fm.subject||null,author_id:profile.id,title:fm.title,body:fm.body}));
      setFm({...fm,title:'',body:''});
      toast(t('saved_ok'));
      d.reload();
    }catch(x){toast(x.message)}
  };
  const del=async id=>{if(!confirm(t('confirm_delete')))return;try{await q(supabase.from('announcements').delete().eq('id',id));d.reload()}catch(x){toast(x.message)}};

  if(d.loading&&!d.data)return <Loading/>;
  if(d.error)return <Empty title={t('failed')} text={d.error.message}/>;

  const subs=adm?d.data.subs.filter(s=>s.academic_years?.specialization_id===fm.spec):d.data.subs;
  const rows=d.data.a.filter(a=>(!subFilter||a.subject_id===subFilter)&&(!qFilter||(a.title+' '+a.body).toLowerCase().includes(qFilter.toLowerCase())));
  const specName=a=>sname(a.specializations,lang);
  const subjName=d.data.subs.find(s=>s.id===subFilter)?.name;

  return <>
    <Head title={t('nav_announcements')}/>

    {staff&&(
      <div className='card an-card'>
        <button className='an-new' onClick={()=>setOpenForm(o=>!o)} aria-expanded={openForm}>
          <span className='an-new-i' aria-hidden='true'><Icon n='megaphone' s={16}/></span>
          <b>{t('publish')}</b>
          <i aria-hidden='true'>{openForm?'▾':'◂'}</i>
        </button>
        {openForm&&<form className='form an-form' onSubmit={add}>
          {adm&&<label className='fld'><span>{t('specialization')}</span><Select required value={fm.spec} onChange={e=>setFm({...fm,spec:e.target.value,subject:''})}>{d.data.specs.map(s=><option key={s.id} value={s.id}>{sname(s,lang)}</option>)}</Select></label>}
          <label className='fld'><span>{t('subject')}</span><Select required={teacher} value={fm.subject} onChange={e=>setFm({...fm,subject:e.target.value})}><option value=''>{teacher?t('choose'):t('all')}</option>{subs.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</Select></label>
          <label className='fld full'><span>{t('title')}</span><input required minLength={2} dir='auto' value={fm.title} onChange={e=>setFm({...fm,title:e.target.value})}/></label>
          <label className='fld full'><span>{t('body')}</span><textarea required rows={3} dir='auto' value={fm.body} onChange={e=>setFm({...fm,body:e.target.value})}/></label>
          <div className='full'><button className='btn lime'>{t('publish')}</button></div>
        </form>}
      </div>
    )}

    {(subFilter||qFilter)&&<div className='filter-chip'>{[subjName,qFilter].filter(Boolean).join(' · ')} <button onClick={()=>{setSubFilter('');setQFilter('')}} aria-label={t('cancel')}>✕</button></div>}
    {!rows.length?<Empty title={t('nothing')}/>:(
      <div className='an-feed'>
        {rows.map((a,i)=>{
          const long=a.body.length>240;
          const showAll=expanded[a.id];
          const hue=[42,265,160,10,200][i%5];
          return <article className='card an-post' key={a.id} onClick={e=>{if(e.target.closest('button,a,input,textarea,form,select'))return;openPost(a.id)}}>
            <span className='an-ic' style={{background:`hsl(${hue} 70% 92%)`,color:`hsl(${hue} 55% 32%)`}} aria-hidden='true'>
              <Icon n='megaphone' s={18}/>
            </span>
            <div className='an-main'>
              <div className='an-chips'>
                {a.specializations&&<span className='an-chip' dir='auto'>{specName(a)}</span>}
                {a.subjects&&<span className='an-chip alt' dir='auto'>{a.subjects.name}</span>}
              </div>
              <h2 className='an-title' dir='auto'>{a.title}</h2>
              <div className='an-meta' dir='auto'>{a.profiles?.full_name||'—'} · {fdate(a.created_at,lang)}</div>
              <p className={'an-body'+(long&&!showAll?' clamp':'')} dir='auto'>{a.body}</p>
              {long&&<button className='rd-more' onClick={()=>setExpanded(x=>({...x,[a.id]:!showAll}))}>{showAll?t('read_less'):t('read_more')}</button>}
              {(a.author_id===profile.id||adm)&&<div className='an-acts'>
                <button className='rd-act danger' onClick={()=>del(a.id)}>{t('delete')}</button>
              </div>}
            </div>
          </article>;
        })}
      </div>
    )}

    {/* full announcement view (?post=<id>) */}
    {full&&(()=>{
      const fa=(d.data?.a||[]).find(x=>x.id===full);
      if(!fa)return null;
      const hue=0;
      return <div className='rd-full' onClick={closePost} role='dialog' aria-modal='true' aria-label={fa.title}>
        <div className='rd-fullcard' onClick={e=>e.stopPropagation()}>
          <button className='rd-fullx' onClick={closePost} aria-label={t('cancel')}><Icon n='close' s={16}/></button>
          <article className='card an-post rd-fullpost'>
            <span className='an-ic' style={{background:`hsl(${hue} 70% 92%)`,color:`hsl(${hue} 55% 32%)`}} aria-hidden='true'>
              <Icon n='megaphone' s={18}/>
            </span>
            <div className='an-main'>
              <div className='an-chips'>
                {fa.specializations&&<span className='an-chip' dir='auto'>{specName(fa)}</span>}
                {fa.subjects&&<span className='an-chip alt' dir='auto'>{fa.subjects.name}</span>}
              </div>
              <h2 className='an-title' dir='auto'>{fa.title}</h2>
              <div className='an-meta' dir='auto'>{fa.profiles?.full_name||'—'} · {fdate(fa.created_at,lang)}</div>
              <p className='an-body' dir='auto'>{fa.body}</p>
              {(fa.author_id===profile.id||adm)&&<div className='an-acts'>
                <button className='rd-act danger' onClick={()=>del(fa.id)}>{t('delete')}</button>
              </div>}
            </div>
          </article>
        </div>
      </div>;
    })()}
  </>;
}
