'use client';
import {useState} from 'react';
import {supabase} from '../../../lib/supabase';import {useAuth,useAsync,useToast,q,fdate,downloadFile} from '../../../lib/core';import {useI18n} from '../../../lib/i18n';import {Loading,Empty,Head} from '../../../components/ui';
import Preview from '../../../components/Preview';
import Icon from '../../../components/Icon';
export default function Favorites(){const {t,lang}=useI18n();const {profile}=useAuth();const toast=useToast();
const d=useAsync(async()=>{const f=await q(supabase.from('favorites').select('kind,item_id').order('created_at',{ascending:false}));const lid=f.filter(x=>x.kind==='lecture').map(x=>x.item_id);const rid=f.filter(x=>x.kind==='resource').map(x=>x.item_id);const [l,r]=await Promise.all([lid.length?q(supabase.from('lectures').select('id,title,file_path,created_at,subjects(name)').in('id',lid)):[],rid.length?q(supabase.from('resources').select('id,title,file_path,created_at').in('id',rid)):[]]);return {l,r}},[]);
const [pv,setPv]=useState(null);
const rm=async(kind,id)=>{try{await q(supabase.from('favorites').delete().eq('kind',kind).eq('item_id',id).eq('user_id',profile.id));d.reload()}catch(x){toast(x.message)}};
if(d.loading&&!d.data)return <Loading/>;if(d.error)return <Empty title={t('failed')} text={d.error.message}/>;
const rows=[...d.data.l.map(x=>({...x,kind:'lecture',bucket:'lectures',icon:'▶'})),...d.data.r.map(x=>({...x,kind:'resource',bucket:'resources',icon:<Icon n='library' s={16}/>}))];
return <><Head title={t('nav_favorites')}/>{!rows.length?<Empty title={t('nothing')}/>:<div className='list'>{rows.map(x=><div className='item' key={x.kind+x.id}><span className='ic'>{x.icon}</span><div><h2>{x.title}</h2><p>{[x.subjects?.name,fdate(x.created_at,lang)].filter(Boolean).join(' · ')}</p></div><div className='act'>{x.file_path&&<><button className='btn lime sm' onClick={()=>setPv({bucket:x.bucket,path:x.file_path,mime:null,title:x.title})}>{t('preview')}</button><button className='btn sm' onClick={()=>downloadFile(x.bucket,x.file_path).catch(e=>toast(e.message))}>{t('download')}</button></>}<button className='star on' aria-label={t('delete')} onClick={()=>rm(x.kind,x.id)}>★</button></div></div>)}{pv&&<Preview {...pv} onClose={()=>setPv(null)}/>}</div>}</>}
