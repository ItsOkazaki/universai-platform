'use client';
import {supabase} from '../lib/supabase';import {useAuth} from '../lib/core';import {useI18n} from '../lib/i18n';import {DEMO,DT,isDemo} from '../lib/demo';
export default function DemoBar(){const {profile}=useAuth();const {lang}=useI18n();if(!profile||!isDemo(profile.email))return null;const t=DT[lang];
const sw=async k=>{const {error}=await supabase.auth.signInWithPassword(DEMO[k]);if(!error)window.location.assign('/portal')};
return <div className='card cta' style={{padding:'10px 16px',marginBottom:8}}><b>{t.mode}</b><div className='row2'>{['student','teacher','admin'].map(k=><button key={k} className={'btn sm '+(profile.role===k?'lime':'ghost')} onClick={()=>sw(k)}>{t[k]}</button>)}</div></div>}
