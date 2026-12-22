'use client';
import Link from 'next/link';import {usePathname,useRouter} from 'next/navigation';import {useEffect,useState,useRef} from 'react';
import {supabase} from '../lib/supabase';import {useAuth} from '../lib/core';import {useI18n} from '../lib/i18n';import UniVersLogo from './UniVersLogo';import Icon from './Icon';
const I={ai:'sparkles',adaptive:'cpu',dashboard:'grid',subjects:'book',lectures:'play',assignments:'pen',library:'library',community:'users',messages:'mail',announcements:'megaphone',schedule:'calendar',favorites:'star',enroll:'userplus',profile:'user',requests:'check',structure:'sitemap',users:'userlist',reports:'flag',specializations:'layers',feedback:'star',settings:'settings',registry:'globe',buses:'bus',};
const NAV={student:['ai','adaptive','dashboard','subjects','lectures','assignments','library','community','messages','announcements','schedule','favorites','enroll','buses','profile','settings','feedback'],teacher:['ai','adaptive','dashboard','subjects','lectures','assignments','library','announcements','community','messages','schedule','buses','profile','settings','feedback'],admin:['ai','adaptive','dashboard','requests','users','structure','subjects','lectures','library','announcements','schedule','community','messages','reports','buses','profile','settings','feedback','registry'],owner:['ai','adaptive','dashboard','specializations','users','structure','subjects','lectures','library','announcements','community','messages','reports','feedback','buses','profile','settings','registry']};
const PRIMARY={student:['dashboard','lectures','messages','community'],teacher:['dashboard','lectures','messages','community'],admin:['dashboard','requests','structure','messages'],owner:['dashboard','specializations','users','community']};
const MORE={ar:'المزيد',en:'More',fr:'Plus'};
const FB={ar:'آراء المستخدمين',en:'Feedback',fr:'Avis'};
function Bell({uid}){const {t,lang}=useI18n();const r=useRouter();const [open,setOpen]=useState(false);const [items,setItems]=useState([]);const ref=useRef();
const load=async()=>{const {data}=await supabase.from('notifications').select('*').order('created_at',{ascending:false}).limit(30);setItems(data||[])};
useEffect(()=>{load();const ch=supabase.channel('notif-'+uid).on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:'user_id=eq.'+uid},load).subscribe();return()=>{supabase.removeChannel(ch)}},[uid]);
useEffect(()=>{const h=e=>{if(ref.current&&!ref.current.contains(e.target))setOpen(false)};document.addEventListener('click',h);return()=>document.removeEventListener('click',h)},[]);
const unread=items.filter(n=>!n.is_read).length;
const markAll=async()=>{await supabase.from('notifications').update({is_read:true}).eq('is_read',false);load()};
const go=async n=>{await supabase.from('notifications').update({is_read:true}).eq('id',n.id);setOpen(false);load();const L=n.link&&n.link!=='/'?n.link:'/';r.push(L.startsWith('/portal')?L:'/portal'+L)};
const NIC={enrollment:'userplus',enrollment_approved:'check',enrollment_rejected:'close',message:'mail',announcement:'megaphone',assignment:'pen',report:'flag',system:'bolt'};
const when=d=>{try{return new Date(d).toLocaleDateString(lang==='ar'?'ar-DZ':lang==='fr'?'fr-FR':'en-GB',{day:'2-digit',month:'short'})}catch(e){return ''}};
return <div style={{position:'relative'}} ref={ref}><button className={'bell'+(open?' on':'')} aria-label={t('notifications')+(unread>0?' '+unread:'')} onClick={()=>setOpen(!open)}><Icon n="bell" s={19}/>{unread>0&&<b>{unread}</b>}</button><div className={'nd-scrim'+(open?' show':'')} onClick={()=>setOpen(false)}/><div className={'nd'+(open?' open':'')} role="dialog" aria-label={t('notifications')} aria-hidden={!open}><div className="nd-head"><span className="nd-hic"><Icon n="bell" s={16}/></span><b>{t('notifications')}</b>{unread>0&&<span className="nd-badge">{unread}</span>}<button className="nd-x" aria-label="close" onClick={()=>setOpen(false)}><Icon n="close" s={15}/></button></div><div className="nd-body">{items.length===0?<div className="nd-empty"><Icon n="bell" s={30}/><p>{t('no_notifs')}</p></div>:items.map(n=><button key={n.id} className={'nd-item'+(n.is_read?'':' u')} onClick={()=>go(n)}><span className="nd-ic"><Icon n={NIC[n.type]||'bell'} s={15}/></span><span className="nd-txt"><b>{t('n_'+n.type)}</b><small>{n.title||''}</small><i>{when(n.created_at)}</i></span>{!n.is_read&&<span className="nd-dot"/>}</button>)}</div>{unread>0&&<div className="nd-foot"><button onClick={markAll}>{t('mark_all')}</button></div>}</div></div>}

export default function Shell({children}){const {session,profile,loading}=useAuth();const {t,lang,setLang}=useI18n();const r=useRouter();const path=usePathname();const [cmd,setCmd]=useState(false);const [cq,setCq]=useState('');const [cres,setCres]=useState([]);const [menu,setMenu]=useState(false);
const hx=k=>k==='dashboard'?'/portal':(k==='ai'||k==='adaptive')?'/'+k:'/portal/'+k;
useEffect(()=>{
  if(!cmd||cq.trim().length<2){setCres([]);return}
  const id=setTimeout(async()=>{
    try{
      const q=cq.trim(),like='%'+q+'%',role=profile?.role||'student';
      const nav=NAV[role].filter(k=>(k==='feedback'?FB[lang]:t('nav_'+k)).toLowerCase().includes(q.toLowerCase())).slice(0,4).map(k=>({g:'nav',label:k==='feedback'?FB[lang]:t('nav_'+k),href:hx(k),ic:I[k]}));
      const [l,a,n,rs]=await Promise.all([
        supabase.from('lectures').select('id,title').ilike('title',like).limit(3),
        supabase.from('assignments').select('id,title').ilike('title',like).limit(3),
        supabase.from('announcements').select('id,title').ilike('title',like).limit(3),
        supabase.from('resources').select('id,title').ilike('title',like).limit(3)]);
      setCres([...nav,
        ...(l.data||[]).map(x=>({g:'lectures',label:x.title,href:'/portal/lectures',ic:'play'})),
        ...(a.data||[]).map(x=>({g:'assignments',label:x.title,href:'/portal/assignments',ic:'pen'})),
        ...(n.data||[]).map(x=>({g:'announcements',label:x.title,href:'/portal/announcements',ic:'megaphone'})),
        ...(rs.data||[]).map(x=>({g:'resources',label:x.title,href:'/portal/library',ic:'library'}))]);
    }catch{setCres([])}
  },260);
  return()=>clearTimeout(id);
},[cmd,cq]);
useEffect(()=>{
  const k=e=>{
    if(e.key==='Escape'){setCmd(false);setCq('')}
    if((e.key==='k'||e.key==='K')&&(e.metaKey||e.ctrlKey)){e.preventDefault();setCmd(c=>!c)}
    const tag=(e.target&&e.target.tagName||'').toLowerCase();
    if(e.key==='/'&&tag!=='input'&&tag!=='textarea'&&tag!=='select'&&!e.metaKey&&!e.ctrlKey){e.preventDefault();setCmd(true)}
  };
  document.addEventListener('keydown',k);return()=>document.removeEventListener('keydown',k);
},[]);
useEffect(()=>{if(!loading&&!session)r.replace('/login')},[loading,session]);
useEffect(()=>{setMenu(false)},[path]);
useEffect(()=>{document.body.style.overflow=menu?'hidden':'';const k=e=>{if(e.key==='Escape')setMenu(false)};document.addEventListener('keydown',k);return()=>{document.body.style.overflow='';document.removeEventListener('keydown',k)}},[menu]);

useEffect(()=>{const m=matchMedia('(prefers-color-scheme: dark)');const h=()=>{if((localStorage.getItem('universai_theme')||'system')==='system')document.documentElement.dataset.theme=m.matches?'dark':'light'};m.addEventListener('change',h);return()=>m.removeEventListener('change',h)},[]);
if(loading||!session||!profile)return <div className='splash'>{t('loading')}</div>;
if(!profile.is_active)return <div className='splash'>{t('inactive_msg')}<button className='btn' onClick={()=>supabase.auth.signOut()}>{t('logout')}</button></div>;
const href=k=>k==='dashboard'?'/portal':(k==='ai'||k==='adaptive')?'/'+k:'/portal/'+k;
const out=async()=>{await supabase.auth.signOut();r.replace('/login')};
return <div className='frame'><div className={'scrim'+(menu?' show':'')} onClick={()=>setMenu(false)}/><aside className={menu?'open':''}><button className='xbtn' aria-label='close' onClick={()=>setMenu(false)}><Icon n="close" s={18}/></button><div className='logo'><UniVersLogo activeSegment="univers" size="md" /></div><nav>{NAV[profile.role].map(k=><Link key={k} href={href(k)} aria-current={path===href(k)?'page':undefined}><span aria-hidden='true'><Icon n={I[k]} s={17}/></span>{k==='feedback'?FB[lang]:t('nav_'+k)}</Link>)}</nav><div className='langs'>{['ar','en','fr'].map(l=><button key={l} aria-pressed={lang===l} onClick={()=>setLang(l)}>{l.toUpperCase()}</button>)}</div><button className='btn out' onClick={out}>{t('logout')}</button></aside><main><div className='top'><button className='burger' aria-label='menu' onClick={()=>setMenu(true)}><Icon n="menu" s={20}/></button><Link href='/portal/profile' className='me'><div className='av'>{profile.avatar_url?<img src={profile.avatar_url} alt=''/>:(profile.full_name||profile.email||'?')[0]}</div><div>{profile.full_name||profile.email}<small>{t('role_'+profile.role)}</small></div></Link><button className='search' type='button' onClick={()=>setCmd(true)} aria-label={t('search_ph')}><span aria-hidden='true'><Icon n="search" s={16}/></span><span className='search-ph'>{t('search_ph')}</span><kbd>/</kbd></button><Bell uid={profile.id}/></div>
{cmd&&<div className='cmdk' onMouseDown={()=>{setCmd(false);setCq('')}}>
<div className='cmdk-win' role='dialog' aria-label={t('search_ph')} onMouseDown={e=>e.stopPropagation()}>
<div className='cmdk-in'><Icon n="search" s={18}/><input autoFocus value={cq} onChange={e=>setCq(e.target.value)} placeholder={t('search_ph')} aria-label={t('search_ph')}/><button className='cmdk-esc' aria-label='close' onClick={()=>{setCmd(false);setCq('')}}><Icon n="close" s={14}/></button></div>
<div className='cmdk-list'>
{!cq.trim()&&<div className='cmdk-hint'>{t('search_hint')}</div>}
{cq.trim().length>=2&&cres.length===0&&<div className='cmdk-hint'>—</div>}
{cres.map((x,i)=><button key={x.g+x.href+i} className='cmdk-o' onClick={()=>{setCmd(false);setCq('');r.push(x.href)}}><span className='cmdk-ic'><Icon n={x.ic} s={15}/></span><span className='cmdk-t'>{x.label}</span>{x.g!=='nav'&&<small>{t(x.g==='resources'?'nav_library':'nav_'+x.g)}</small>}</button>)}
{cq.trim().length>=2&&<button className='cmdk-o all' onClick={()=>{const q=cq.trim();setCmd(false);setCq('');r.push('/portal/search?q='+encodeURIComponent(q))}}><span className='cmdk-ic'><Icon n="search" s={15}/></span><span className='cmdk-t'>{t('search_all')} «{cq.trim()}»</span><Icon n="chevron" s={14}/></button>}
</div></div></div>}<div key={path} className='in'>{children}</div></main><div className='tabbar'>{PRIMARY[profile.role].map(k=><Link key={k} href={href(k)} className={path===href(k)?'on':''}><span aria-hidden='true'><Icon n={I[k]} s={17}/></span><small>{t('nav_'+k)}</small></Link>)}<button onClick={()=>setMenu(true)}><span aria-hidden='true'><Icon n="menu" s={17}/></span><small>{MORE[lang]}</small></button></div></div>}
