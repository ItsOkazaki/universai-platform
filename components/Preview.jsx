'use client';
import {useEffect,useState} from 'react';
import {signedUrl,mimeFromPath,baseName,downloadFile} from '../lib/core';
import {useI18n} from '../lib/i18n';
import Icon from './Icon';

/* Live in-app file viewer: PDF (native viewer), images, video, audio, text. */
export default function Preview({bucket,path,mime,title,onClose}){
  const {t}=useI18n();
  const [url,setUrl]=useState(null);
  const [err,setErr]=useState(null);
  const [txt,setTxt]=useState(null);
  const m=mime||mimeFromPath(path);
  const name=title||baseName(path);
  const kind=m==='application/pdf'?'pdf'
    :m.startsWith('image/')?'image'
    :m.startsWith('video/')?'video'
    :m.startsWith('audio/')?'audio'
    :m.startsWith('text/')?'text':'file';
  useEffect(()=>{let live=true;(async()=>{
    try{
      const u=await signedUrl(bucket,path,3600);
      if(!live)return;
      if(kind==='pdf'){
        const r=await fetch(u);const b=await r.blob();
        if(live)setUrl(URL.createObjectURL(b));
      }else{
        if(live)setUrl(u);
        if(kind==='text'){const r=await fetch(u);const s=await r.text();if(live)setTxt(s.slice(0,30000))}
      }
    }catch(e){if(live)setErr(e.message||String(e))}
  })();return()=>{live=false}},[bucket,path]);
  useEffect(()=>{
    const k=e=>{if(e.key==='Escape')onClose()};
    document.addEventListener('keydown',k);
    const prev=document.body.style.overflow;document.body.style.overflow='hidden';
    return()=>{document.removeEventListener('keydown',k);document.body.style.overflow=prev};
  },[onClose]);
  return <div className='pv-back' onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div className='pv' role='dialog' aria-modal='true' aria-label={name}>
      <div className='pv-bar'>
        <span className='pv-t'><Icon n='library' s={15}/><span>{name}</span></span>
        <span className='pv-acts'>
          <button className='btn sm' onClick={()=>downloadFile(bucket,path).catch(()=>{})}>{t('download')}</button>
          {url&&kind!=='pdf'&&<a className='btn sm' href={url} target='_blank' rel='noreferrer'>{t('open_tab')}</a>}
          <button className='btn sm' onClick={onClose} aria-label={t('cancel')}>✕</button>
        </span>
      </div>
      <div className='pv-body'>
        {err&&<p className='pv-err'>{t('failed')} — {err}</p>}
        {!url&&!err&&<p className='pv-hint'>{t('loading')}</p>}
        {url&&kind==='pdf'&&<iframe className='pv-frame' src={url} title={name}/>}
        {url&&kind==='image'&&<img className='pv-img' src={url} alt={name}/>}
        {url&&kind==='video'&&<video className='pv-video' src={url} controls/>}
        {url&&kind==='audio'&&<audio className='pv-audio' src={url} controls/>}
        {url&&kind==='text'&&<pre className='pv-text'>{txt!=null?txt:t('loading')}</pre>}
        {url&&kind==='file'&&<div className='pv-file'><Icon n='library' s={42}/><b>{name}</b><p className='pv-hint'>{t('no_preview')}</p><button className='btn lime' onClick={()=>downloadFile(bucket,path).catch(()=>{})}>{t('download')}</button></div>}
      </div>
    </div>
  </div>
}
