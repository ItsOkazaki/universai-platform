'use client';
import {useEffect,useState} from 'react';
import {supabase} from '../../../lib/supabase';
import {useAuth,useAsync,useToast,q,fdate,fileError,uploadFile,downloadFile} from '../../../lib/core';
import {useI18n} from '../../../lib/i18n';
import {Loading,Empty,Head} from '../../../components/ui';
import Icon from '../../../components/Icon';
import {analyzeText,extractFileText} from '../../../lib/aiDetect';
import {addSub,listSubs} from '../../../lib/submissions';
import Select from '../../../components/Select';
import Preview from '../../../components/Preview';

function AiBadge({score,verdict,t}){
  const cls=verdict==='ai'?'no':verdict==='mixed'?'':'ok';
  const label=verdict==='ai'?t('det_ai'):verdict==='mixed'?t('det_mixed'):t('det_human');
  return <span className={'badge '+cls} title={t('det_score')+': '+score+'%'}><Icon n="alert" s={12} className="icn-i"/> {label} · {score}%</span>;
}

function SubForm({assignment,profile,toast,t,onDone}){
  const [file,setFile]=useState(null);
  const [note,setNote]=useState('');
  const [busy,setBusy]=useState(false);
  const [res,setRes]=useState(null);
  async function submit(e){
    e.preventDefault();
    if(!file&&!note.trim()){toast(t('file_required'));return}
    setBusy(true);
    try{
      let text=note+' ';
      let path=null;
      if(file){
        const er=fileError(file); if(er)throw new Error(t(er));
        text=(await extractFileText(file))+'\n'+text;
        try{path=await uploadFile('assignments',assignment.id,file)}catch{}
      }
      const a=analyzeText(text,file&&file.name);
      const row=await addSub({
        assignment_id:assignment.id,
        student_id:profile.id,
        student_name:profile.full_name||profile.email,
        file_path:path,
        file_name:file?file.name:null,
        note:note||null,
        ai_score:a.score,
        ai_verdict:a.verdict,
        ai_signals:JSON.stringify(a.signals||[]),
      });
      setRes(a);
      toast(t('sub_sent'));
      setFile(null);setNote('');
      if(e.target.reset)e.target.reset();
      if(onDone)onDone(row);
    }catch(x){toast(x.message)}
    setBusy(false);
  }
  return <form className='sub-form' onSubmit={submit}>
    <div className='sub-form-t'><Icon n="pen" s={14}/> {t('sub_submit')}</div>
    <label className='fld'><span>{t('sub_file')}</span>
      <input type='file' accept='.pdf,.docx,.pptx,.txt,.md,.png,.jpg,.jpeg' onChange={e=>setFile(e.target.files[0]||null)}/>
    </label>
    <label className='fld full'><span>{t('sub_note')}</span>
      <textarea rows={2} value={note} onChange={e=>setNote(e.target.value)}/>
    </label>
    <button className='btn lime' disabled={busy}>{busy?t('uploading'):t('sub_submit')}</button>
    {res&&<div className={'sub-verdict '+(res.verdict==='ai'?'flag':res.verdict==='mixed'?'warn':'good')}>
      <AiBadge score={res.score} verdict={res.verdict} t={t}/>
      {(res.signals||[]).length>0&&<small>{t('det_signals')}: {res.signals.map(s=>s.label).join(' · ')}</small>}
    </div>}
  </form>;
}

function SubList({assignment,t,toast,refreshKey}){
  const [rows,setRows]=useState(null);
  useEffect(()=>{let live=true;listSubs(assignment.id).then(r=>{if(live)setRows(r)});return()=>{live=false}},[refreshKey]);
  if(!rows||!rows.length)return null;
  return <div className='sub-list'>
    <div className='sub-list-t'><Icon n="cap" s={15} className="icn-i"/> {t('sub_submit')} — {rows.length}</div>
    {rows.map(r=>{
      let sig=[];try{sig=JSON.parse(r.ai_signals||'[]')}catch{}
      return <div key={r.id} className={'sub-row'+(r.ai_verdict==='ai'?' flagged':'')}>
        <div className='sub-who'>{r.student_name||'—'}{r.file_name&&<small> · {r.file_name}</small>}</div>
        {r.note&&<div className='sub-note'>“{r.note}”</div>}
        <div className='sub-meta'>
          {r.ai_score!=null&&<AiBadge score={r.ai_score} verdict={r.ai_verdict} t={t}/>}
          {sig.length>0&&<small title={sig.map(s=>s.label+(s.detail?' ('+s.detail+')':'')).join(' | ')}>{t('det_signals')}: {sig.slice(0,3).map(s=>s.label).join(' · ')}</small>}
        </div>
      </div>;
    })}
  </div>;
}

export default function Assignments(){
  const {t,lang}=useI18n();
  const {profile}=useAuth();
  const toast=useToast();
  const [fm,setFm]=useState({subject:'',title:'',description:'',due:'',file:null});
  const [busy,setBusy]=useState(false);
  const [subs,setSubs]=useState([]);
  const [subTick,setSubTick]=useState(0);
  const [openSub,setOpenSub]=useState(null);
  const [pv,setPv]=useState(null);
  const [f,setF]=useState({subject:'',q:''});
  useEffect(()=>{const u=new URLSearchParams(window.location.search);const s=u.get('subject');const y=u.get('q');setF(x=>({...x,subject:s||x.subject,q:y||x.q}))},[]);
  const d=useAsync(async()=>{
    const [a,subjects]=await Promise.all([
      q(supabase.from('assignments').select('id,title,description,due_at,file_path,teacher_id,subject_id,subjects(name)').order('created_at',{ascending:false})),
      q(supabase.from('subjects').select('id,name').order('name')),
    ]);
    return {a,subjects};
  },[]);
  useEffect(()=>{listSubs().then(setSubs)},[subTick]);

  const staff=profile.role!=='student';
  const adm=profile.role==='admin'||profile.role==='owner';
  const flagged=subs.filter(s=>s.ai_verdict==='ai');

  const add=async e=>{
    e.preventDefault();setBusy(true);
    try{
      let path=null;
      if(fm.file){const er=fileError(fm.file);if(er)throw new Error(t(er));path=await uploadFile('assignments',fm.subject,fm.file)}
      await q(supabase.from('assignments').insert({subject_id:fm.subject,teacher_id:profile.id,title:fm.title,description:fm.description||null,due_at:fm.due?new Date(fm.due).toISOString():null,file_path:path}));
      setFm({subject:fm.subject,title:'',description:'',due:'',file:null});
      e.target.reset();
      toast(t('saved_ok'));
      d.reload();
    }catch(x){toast(x.message)}
    setBusy(false);
  };

  const del=async id=>{
    if(!confirm(t('confirm_delete')))return;
    try{await q(supabase.from('assignments').delete().eq('id',id));d.reload()}catch(x){toast(x.message)}
  };

  if(d.loading&&!d.data)return <Loading/>;
  if(d.error)return <Empty title={t('failed')} text={d.error.message}/>;

  const rows=d.data.a.filter(a=>(!f.subject||a.subject_id===f.subject)&&a.title.toLowerCase().includes(f.q.toLowerCase()));

  return <>
    <Head title={t('nav_assignments')}/>
    {(f.subject||f.q)&&<div className='filter-chip'>{[d.data.subjects.find(s=>s.id===f.subject)?.name,f.q].filter(Boolean).join(' · ')} <button onClick={()=>setF({subject:'',q:''})} aria-label={t('cancel')}>✕</button></div>}
    {staff&&flagged.length>0&&<div className='card sub-banner'>
      <b><Icon n="alert" s={13} className="icn-i"/> {t('det_flagged')} — {flagged.length}</b>
      {flagged.slice(0,4).map(s=><div key={s.id} className='sub-banner-row'>
        <span>{s.student_name||'—'}</span>
        <AiBadge score={s.ai_score} verdict={s.ai_verdict} t={t}/>
      </div>)}
    </div>}
    {staff&&<form className='card form' onSubmit={add}>
      <label className='fld'><span>{t('subject')}</span>
        <Select required value={fm.subject} onChange={e=>setFm({...fm,subject:e.target.value})}>
          <option value=''>{t('choose')}</option>
          {d.data.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </label>
      <label className='fld'><span>{t('title')}</span>
        <input required minLength={2} value={fm.title} onChange={e=>setFm({...fm,title:e.target.value})}/>
      </label>
      <label className='fld'><span>{t('due')}</span>
        <input type='datetime-local' value={fm.due} onChange={e=>setFm({...fm,due:e.target.value})}/>
      </label>
      <label className='fld full'><span>{t('description')}</span>
        <textarea value={fm.description} onChange={e=>setFm({...fm,description:e.target.value})}/>
      </label>
      <label className='fld'><span>{t('file')}</span>
        <input type='file' accept='.pdf,.docx,.pptx,.png,.jpg,.jpeg' onChange={e=>setFm({...fm,file:e.target.files[0]||null})}/>
      </label>
      <button className='btn lime' disabled={busy}>{busy?t('uploading'):t('publish')}</button>
    </form>}
    {!rows.length?<Empty title={t('nothing')}/>:<div className='list'>{rows.map(a=>
      <div className='item' key={a.id}>
        <span className='ic'><Icon n="pen" s={16}/></span>
        <div>
          <h2>{a.title}</h2>
          <p>{[a.subjects?.name,a.due_at&&t('due')+': '+fdate(a.due_at,lang)].filter(Boolean).join(' · ')}</p>
          {a.description&&<p>{a.description}</p>}
          {profile.role==='student'&&(openSub===a.id
            ?<SubForm assignment={a} profile={profile} toast={toast} t={t} onDone={()=>setSubTick(x=>x+1)}/>
            :<button className='btn sm' onClick={()=>setOpenSub(a.id)}><Icon n="pen" s={14}/> {t('sub_submit')}</button>)}
          {staff&&<SubList assignment={a} t={t} toast={toast} refreshKey={subTick}/>}
        </div>
        <div className='act'>
          {a.file_path&&<button className='btn lime sm' onClick={()=>setPv({bucket:'assignments',path:a.file_path,mime:null,title:a.title})}>{t('preview')}</button>}
          {a.file_path&&<button className='btn sm' onClick={()=>downloadFile('assignments',a.file_path).catch(x=>toast(x.message))}>{t('download')}</button>}
          {(a.teacher_id===profile.id||adm)&&<button className='btn red sm' onClick={()=>del(a.id)}>{t('delete')}</button>}
        </div>
      </div>
    )}</div>}
    {pv&&<Preview {...pv} onClose={()=>setPv(null)}/>}</>;
}
