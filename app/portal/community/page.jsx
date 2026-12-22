'use client';
import {useEffect,useState} from 'react';
import {supabase} from '../../../lib/supabase';
import {useAuth,useAsync,useToast,q,mySpecs,sname,fdate} from '../../../lib/core';
import {useI18n} from '../../../lib/i18n';
import {Loading,Empty,Head,fd} from '../../../components/ui';
import Icon from '../../../components/Icon';
import Select from '../../../components/Select';

function Replies({post}){
  const {t,lang}=useI18n();
  const {profile}=useAuth();
  const toast=useToast();
  const d=useAsync(()=>q(supabase.from('discussion_replies').select('id,body,created_at,author_id,profiles!author_id(full_name)').eq('post_id',post).order('created_at')),[post]);
  const add=async e=>{e.preventDefault();const b=fd(e).body.trim();if(!b)return;try{await q(supabase.from('discussion_replies').insert({post_id:post,author_id:profile.id,body:b}));e.target.reset();d.reload()}catch(x){toast(x.message)}};
  return <div className='rd-replies'>
    {(d.data||[]).map(r=><div className='rd-reply' key={r.id}>
      <span className='rd-rdot' aria-hidden='true'>{(r.profiles?.full_name||'?')[0]}</span>
      <div><div className='rd-rmeta' dir='auto'><b>{r.profiles?.full_name||'—'}</b> · {fdate(r.created_at,lang)}</div><p dir='auto'>{r.body}</p></div>
    </div>)}
    <form className='rd-rform' onSubmit={add}>
      <input name='body' dir='auto' placeholder={t('reply')+'…'} required aria-label={t('reply')}/>
      <button className='btn lime sm'>{t('reply')}</button>
    </form>
  </div>;
}

export default function Community(){
  const {t,lang}=useI18n();
  const {profile}=useAuth();
  const toast=useToast();
  const specs=useAsync(()=>mySpecs(profile),[]);
  const [spec,setSpec]=useState('');
  const [qs,setQs]=useState('');
  const [open,setOpen]=useState(null);
  const [expanded,setExpanded]=useState({});
  const [full,setFull]=useState(null);
  const [fm,setFm]=useState({title:'',body:''});
  useEffect(()=>{if(specs.data?.length&&!spec)setSpec(specs.data[0].id)},[specs.data]);

  // ?post=<id> deep link → full post view
  useEffect(()=>{const u=new URLSearchParams(window.location.search);const id=u.get('post');if(id)setFull(id)},[]);
  const openPost=id=>{
    setFull(id);
    try{const u=new URLSearchParams(window.location.search);u.set('post',id);history.replaceState(null,'',location.pathname+'?'+u)}catch{}
  };
  const closePost=()=>{
    setFull(null);
    try{const u=new URLSearchParams(window.location.search);u.delete('post');const s=u.toString();history.replaceState(null,'',location.pathname+(s?'?'+s:''))}catch{}
  };
  useEffect(()=>{
    if(!full)return;
    const key=e=>{if(e.key==='Escape')closePost()};
    document.addEventListener('keydown',key);
    const prev=document.body.style.overflow;document.body.style.overflow='hidden';
    return()=>{document.removeEventListener('keydown',key);document.body.style.overflow=prev};
  },[full]);

  const d=useAsync(async()=>{
    if(!spec)return null;
    const [p,mine]=await Promise.all([
      q(supabase.from('discussion_posts').select('id,title,body,created_at,author_id,profiles!author_id(full_name),discussion_replies(count)').eq('specialization_id',spec).order('created_at',{ascending:false})),
      q(supabase.from('post_reactions').select('post_id,emoji').eq('user_id',profile.id)),
    ]);
    const ids=p.map(x=>x.id);
    let reacts=[];
    if(ids.length)reacts=await q(supabase.from('post_reactions').select('post_id,emoji').in('post_id',ids));
    const score=id=>reacts.filter(r=>r.post_id===id&&r.emoji!=='down').length-reacts.filter(r=>r.post_id===id&&r.emoji==='down').length;
    const mineMap={};mine.forEach(r=>{mineMap[r.post_id]=r.emoji==='down'?'down':'up'});
    return {p,scores:Object.fromEntries(ids.map(id=>[id,score(id)])),mine:mineMap};
  },[spec]);

  useEffect(()=>{if(!spec)return;const ch=supabase.channel('posts-'+spec).on('postgres_changes',{event:'*',schema:'public',table:'discussion_posts'},()=>d.reload()).subscribe();return()=>{supabase.removeChannel(ch)}},[spec]);
  // post deleted (or id invalid) → close the full view
  useEffect(()=>{if(full&&d.data&&!d.data.p.some(x=>x.id===full))closePost()},[full,d.data]);

  const adm=profile.role==='admin'||profile.role==='owner';
  const add=async e=>{e.preventDefault();try{await q(supabase.from('discussion_posts').insert({specialization_id:spec,author_id:profile.id,title:fm.title,body:fm.body}));setFm({title:'',body:''});d.reload()}catch(x){toast(x.message)}};

  const vote=async(id,dir)=>{
    try{
      await q(supabase.from('post_reactions').delete().eq('post_id',id).eq('user_id',profile.id));
      if(d.data.mine[id]!==dir)await q(supabase.from('post_reactions').insert({post_id:id,user_id:profile.id,emoji:dir}));
      d.reload();
    }catch(x){toast(x.message)}
  };
  const rep=async id=>{const r=window.prompt(t('report_reason'));if(!r||r.trim().length<3)return;try{await q(supabase.from('reports').insert({reporter_id:profile.id,specialization_id:spec,target_type:'post',target_id:id,reason:r.trim()}));toast(t('reported'))}catch(x){toast(x.message)}};
  const del=async id=>{if(!confirm(t('confirm_delete')))return;try{await q(supabase.from('discussion_posts').delete().eq('id',id));d.reload()}catch(x){toast(x.message)}};

  if(specs.loading)return <Loading/>;
  if(!specs.data?.length)return <><Head title={t('nav_community')}/><Empty title={t('nothing')}/></>;

  const rows=(d.data?.p||[]).filter(p=>(p.title+' '+p.body).toLowerCase().includes(qs.toLowerCase()));

  return <>
    <Head title={t('nav_community')}>
      <Select style={{width:'auto'}} value={spec} onChange={e=>setSpec(e.target.value)}>
        {specs.data.map(s=><option key={s.id} value={s.id}>{sname(s,lang)}</option>)}
      </Select>
    </Head>

    {/* create-post bar (reddit style) */}
    <form className='card rd-ask' onSubmit={add}>
      <div className='rd-ask-h'><span className='rd-ask-i' aria-hidden='true'><Icon n='pen' s={15}/></span><b>{t('post')}</b></div>
      <input required minLength={2} dir='auto' value={fm.title} onChange={e=>setFm({...fm,title:e.target.value})} placeholder={t('title')} aria-label={t('title')}/>
      <textarea required dir='auto' value={fm.body} onChange={e=>setFm({...fm,body:e.target.value})} placeholder={t('body')+'…'} rows={2} aria-label={t('body')}/>
      <div className='rd-ask-f'>
        <input value={qs} dir='auto' onChange={e=>setQs(e.target.value)} placeholder={t('search_ph')} aria-label={t('search_ph')}/>
        <button className='btn lime'>{t('post')}</button>
      </div>
    </form>

    {d.loading&&!d.data?<Loading/>:!rows.length?<Empty title={t('nothing')}/>:(
      <div className='rd-feed'>
        {rows.map(p=>{
          const score=(d.data.scores[p.id]||0);
          const my=d.data.mine[p.id];
          const nReplies=p.discussion_replies?.[0]?.count||0;
          const isOpen=open===p.id;
          const long=p.body.length>280;
          const showAll=expanded[p.id];
          return <article className='card rd-post' key={p.id} onClick={e=>{if(e.target.closest('button,a,input,textarea,form,select'))return;openPost(p.id)}}>
            <div className='rd-vote'>
              <button className={'rd-arrow up'+(my==='up'?' on':'')} onClick={()=>vote(p.id,'up')} aria-label={t('vote_up')} title={t('vote_up')}><Icon n='arrow_up' s={14}/></button>
              <b className={'rd-score'+(score>0?' pos':score<0?' neg':'')}>{score}</b>
              <button className={'rd-arrow down'+(my==='down'?' on':'')} onClick={()=>vote(p.id,'down')} aria-label={t('vote_down')} title={t('vote_down')}><Icon n='arrow_down' s={14}/></button>
            </div>
            <div className='rd-main'>
              <div className='rd-meta'>
                <span className='rd-who' dir='auto'>{p.profiles?.full_name||'—'}</span>
                <span className='rd-dot'>·</span><span>{fdate(p.created_at,lang)}</span>
              </div>
              <h2 className='rd-title' dir='auto'>{p.title}</h2>
              <p className={'rd-body'+(long&&!showAll?' clamp':'')} dir='auto'>{p.body}</p>
              {long&&<button className='rd-more' onClick={()=>setExpanded(x=>({...x,[p.id]:!showAll}))}>{showAll?t('read_less'):t('read_more')}</button>}
              <div className='rd-acts'>
                <button className={'rd-act'+(isOpen?' on':'')} onClick={()=>setOpen(isOpen?null:p.id)}>
                  <Icon n='users' s={15}/> {nReplies} {t('replies')}
                </button>
                <button className='rd-act' onClick={()=>rep(p.id)}>{t('report')}</button>
                {(p.author_id===profile.id||adm)&&<button className='rd-act danger' onClick={()=>del(p.id)}>{t('delete')}</button>}
              </div>
              {isOpen&&<Replies post={p.id}/>}
            </div>
          </article>;
        })}
      </div>
    )}

    {/* full post view (?post=<id>, Esc / backdrop closes) */}
    {full&&(()=>{
      const fp=(d.data?.p||[]).find(x=>x.id===full);
      if(!fp)return null;
      const score=(d.data.scores[fp.id]||0);
      const myV=d.data.mine[fp.id];
      const nReplies=fp.discussion_replies?.[0]?.count||0;
      const isOpen=open===fp.id;
      return <div className='rd-full' onClick={closePost} role='dialog' aria-modal='true' aria-label={fp.title}>
        <div className='rd-fullcard' onClick={e=>e.stopPropagation()}>
          <button className='rd-fullx' onClick={closePost} aria-label={t('cancel')}><Icon n='close' s={16}/></button>
          <article className='card rd-post rd-fullpost'>
            <div className='rd-vote'>
              <button className={'rd-arrow up'+(myV==='up'?' on':'')} onClick={()=>vote(fp.id,'up')} aria-label={t('vote_up')} title={t('vote_up')}><Icon n='arrow_up' s={14}/></button>
              <b className={'rd-score'+(score>0?' pos':score<0?' neg':'')}>{score}</b>
              <button className={'rd-arrow down'+(myV==='down'?' on':'')} onClick={()=>vote(fp.id,'down')} aria-label={t('vote_down')} title={t('vote_down')}><Icon n='arrow_down' s={14}/></button>
            </div>
            <div className='rd-main'>
              <div className='rd-meta'>
                <span className='rd-who' dir='auto'>{fp.profiles?.full_name||'—'}</span>
                <span className='rd-dot'>·</span><span>{fdate(fp.created_at,lang)}</span>
              </div>
              <h2 className='rd-title' dir='auto'>{fp.title}</h2>
              <p className='rd-body' dir='auto'>{fp.body}</p>
              <div className='rd-acts'>
                <button className={'rd-act'+(isOpen?' on':'')} onClick={()=>setOpen(isOpen?null:fp.id)}>
                  <Icon n='users' s={15}/> {nReplies} {t('replies')}
                </button>
                <button className='rd-act' onClick={()=>rep(fp.id)}>{t('report')}</button>
                {(fp.author_id===profile.id||adm)&&<button className='rd-act danger' onClick={()=>del(fp.id)}>{t('delete')}</button>}
              </div>
              {isOpen&&<Replies post={fp.id}/>}
            </div>
          </article>
        </div>
      </div>;
    })()}
  </>;
}
