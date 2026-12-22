'use client';
import {useState} from 'react';
import Link from 'next/link';
import Icon from '../../../components/Icon';
import {supabase} from '../../../lib/supabase';
import {useAsync,q,sname} from '../../../lib/core';
import {useI18n} from '../../../lib/i18n';
import {Loading,Empty,Head} from '../../../components/ui';

/* One subject row: click to open a tree of Lectures / Assignments / Announcements,
   click a section to list the exact items, click an item to open it. */
function SubjectTree({s}){
  const {t,lang}=useI18n();
  const [sec,setSec]=useState(null); // 'l' | 'a' | 'n'
  const d=useAsync(async()=>{
    const [l,a,n]=await Promise.all([
      q(supabase.from('lectures').select('id,title').eq('subject_id',s.id).order('created_at',{ascending:false}).limit(50)),
      q(supabase.from('assignments').select('id,title,due_at').eq('subject_id',s.id).order('created_at',{ascending:false}).limit(50)),
      q(supabase.from('announcements').select('id,title').eq('subject_id',s.id).order('created_at',{ascending:false}).limit(50)),
    ]);
    return {l,a,n};
  },[s.id]);
  if(d.loading&&!d.data)return <div className='sub-tree'><Loading/></div>;
  const data=d.data||{l:[],a:[],n:[]};
  const secs=[
    {k:'l',ic:'book',label:t('nav_lectures'),items:data.l,href:id=>`/portal/lectures?subject=${s.id}&q=${encodeURIComponent(id)}`},
    {k:'a',ic:'check',label:t('nav_assignments'),items:data.a,href:id=>`/portal/assignments?subject=${s.id}&q=${encodeURIComponent(id)}`},
    {k:'n',ic:'megaphone',label:t('nav_announcements'),items:data.n,href:id=>`/portal/announcements?subject=${s.id}&q=${encodeURIComponent(id)}`},
  ];
  return <div className='sub-tree'>
    {secs.map(sc=>{
      const open=sec===sc.k;
      return <div key={sc.k} className={'sub-sec'+(open?' on':'')}>
        <button className='sub-sec-h' onClick={()=>setSec(open?null:sc.k)} aria-expanded={open}>
          <span className='sub-sec-ic'><Icon n={sc.ic} s={14}/></span>
          <b>{sc.label}</b>
          <span className='sub-count'>{sc.items.length}</span>
          <i aria-hidden='true'>{open?'▾':'◂'}</i>
        </button>
        {open&&(d.loading&&!d.data?<p className='sub-empty'>…</p>:sc.items.length?(
          <ul className='sub-items'>
            {sc.items.map(it=><li key={it.id}>
              <Link href={sc.href(it.title)}>{it.title}</Link>
            </li>)}
            <li className='sub-all'><Link href={sc.href('')}>{t('see_all')||'→'} {sc.label}</Link></li>
          </ul>
        ):<p className='sub-empty'>{t('nothing')}</p>)}
      </div>;
    })}
  </div>;
}

export default function Subjects(){
  const {t,lang}=useI18n();
  const [open,setOpen]=useState(null);
  const d=useAsync(()=>q(supabase.from('subjects').select('id,name,code,semester,academic_years(name,name_en,name_fr,specializations(name,name_en,name_fr)),teacher_subjects(profiles(full_name))').order('name')),[]);
  if(d.loading)return <Loading/>;
  if(d.error)return <Empty title={t('failed')} text={d.error.message}/>;
  return <>
    <Head title={t('nav_subjects')}/>
    {!d.data.length?<Empty title={t('nothing')}/>:<div className='list sub-list'>
      {d.data.map(s=>{
        const isOpen=open===s.id;
        return <div className={'item sub-item'+(isOpen?' on':'')} key={s.id}>
          <span className='ic'><Icon n='book' s={16}/></span>
          <button className='sub-open' onClick={()=>setOpen(isOpen?null:s.id)} aria-expanded={isOpen}>
            <div>
              <h2>{sname(s,lang)}</h2>
              <p>{[s.code,sname(s.academic_years,lang),sname(s.academic_years?.specializations,lang)].filter(Boolean).join(' · ')}</p>
              <p>{(s.teacher_subjects||[]).map(x=>x.profiles?.full_name).filter(Boolean).join('، ')}</p>
            </div>
            <i className='sub-chev' aria-hidden='true'>{isOpen?'▾':'◂'}</i>
          </button>
          {isOpen&&<SubjectTree s={s}/>}
        </div>;
      })}
    </div>}
  </>;
}
