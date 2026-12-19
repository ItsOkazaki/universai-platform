'use client';
import {useState} from 'react';import Link from 'next/link';
import {supabase} from '../../lib/supabase';import {useI18n} from '../../lib/i18n';import AuthLayout from '../../components/AuthLayout';
export default function Forgot(){const {t}=useI18n();const [email,setEmail]=useState('');const [err,setErr]=useState('');const [done,setDone]=useState(false);const [busy,setBusy]=useState(false);
const go=async e=>{e.preventDefault();setBusy(true);setErr('');const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/reset'});setBusy(false);if(error)setErr(error.message);else setDone(true)};
return <AuthLayout title={t('forgot')}>{done?<p className='ok'>{t('check_email')}</p>:<form className='form1' onSubmit={go}><label className='fld'><span>{t('email')}</span><input type='email' required value={email} onChange={e=>setEmail(e.target.value)}/></label>{err&&<p className='err'>{err}</p>}<button className='btn lime' disabled={busy}>{t('send_reset')}</button></form>}<p className='links'><Link href='/login'>{t('login')}</Link></p></AuthLayout>}
