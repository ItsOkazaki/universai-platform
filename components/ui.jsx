'use client';
import Link from 'next/link';import {useState} from 'react';
import Icon from './Icon';
import {useAuth} from '../lib/core';import {useI18n} from '../lib/i18n';
export const Loading=()=><div className='empty'><b>…</b></div>;
export const Empty=({title,text})=><div className='empty'><b>{title}</b>{text}</div>;
export const Head=({title,sub,children})=><div className='head'><div><h1>{title}</h1>{sub&&<div className='sub'>{sub}</div>}</div>{children}</div>;
export function Only({roles,children}){const {profile}=useAuth();const {t}=useI18n();return roles.includes(profile.role)?children:<Empty title={t('forbidden')}/>}
export function Stat({icon,title,value,sub,href}){const body=<><div className='ct'><span className='ic'>{icon}</span>{title}</div><div className='row'><div className='big'>{value??'–'}</div><span>{sub}</span></div></>;return href?<Link className='card' href={href}>{body}</Link>:<div className='card'>{body}</div>}
export function DarkBars({title,items,l1,l2}){const [i,setI]=useState(0);const mx=Math.max(1,...items.map(x=>Math.max(x.a||0,x.b||0)));const cur=items[i]||{};return <div className='card dark wide'><div className='ct'><span className='ic'><Icon n="grid" s={16}/></span>{title}</div><div className='stats'><div><i style={{background:'var(--lime)'}}/><span><b>{cur.a??0}</b><small>{l1}</small></span></div>{l2&&<div><i style={{background:'var(--lav)'}}/><span><b>{cur.b??0}</b><small>{l2}</small></span></div>}</div><div className='days'>{items.map((x,k)=><button key={k} className='day' aria-pressed={k===i} onClick={()=>setI(k)}><span><i style={{height:Math.max(6,(x.a||0)/mx*112)}}/>{l2&&<i style={{height:Math.max(6,(x.b||0)/mx*112)}}/>}</span>{x.label}</button>)}</div></div>}
export function Modal({title,onClose,children}){return <div className='ov' onClick={onClose}><div className='card modal' onClick={e=>e.stopPropagation()}><div className='ct'>{title}<button className='btn ghost sm' style={{marginInlineStart:'auto'}} onClick={onClose}>✕</button></div><div className='form1'>{children}</div></div></div>}
export const fd=e=>Object.fromEntries(new FormData(e.target));
