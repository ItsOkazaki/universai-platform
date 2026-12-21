'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {supabase} from '../../lib/supabase';
import {useAuth,uploadFile,fileError} from '../../lib/core';
import {useI18n} from '../../lib/i18n';
import AuthLayout from '../../components/AuthLayout';
import Select from '../../components/Select';
import Icon from '../../components/Icon';
export default function Register(){const {t,lang}=useI18n();const {session,loading}=useAuth();const r=useRouter();
const [f,setF]=useState({name:'',email:'',pw:'',role:'student',sid:''});
const [file,setFile]=useState(null);
const [err,setErr]=useState('');const [done,setDone]=useState(false);const [busy,setBusy]=useState(false);
useEffect(()=>{if(!loading&&session)r.replace('/portal')},[loading,session]);
const go=async e=>{e.preventDefault();setBusy(true);setErr('');
try{
  if(f.role==='student'&&!f.sid.trim()&&!file)throw new Error(t('id_required'));
  let id_card_path=null;
  if(file){const er=fileError(file);if(er)throw new Error(t(er));id_card_path=await uploadFile('ids','cards',file)}
  const {data,error}=await supabase.auth.signUp({email:f.email,password:f.pw,options:{data:{full_name:f.name,locale:lang,role:f.role,student_id:f.role==='student'?f.sid.trim()||null:null,id_card_path},emailRedirectTo:window.location.origin+'/login'}});
  if(error)throw error;
  if(!data.session)setDone(true);
}catch(x){setErr(x.message||String(x))}
setBusy(false)};
if(done)return <AuthLayout title={t('register')}><p className='ok'>{t('check_email')}</p><p className='links'><Link href='/login'>{t('login')}</Link></p></AuthLayout>;
return <AuthLayout title={t('register')}>
<form className='form1' onSubmit={go}>
  <label className='fld'><span>{t('full_name')}</span><input required value={f.name} onChange={e=>setF({...f,name:e.target.value})} autoComplete='name'/></label>
  <label className='fld'><span>{t('email')}</span><input type='email' required value={f.email} onChange={e=>setF({...f,email:e.target.value})} autoComplete='email'/></label>
  <label className='fld'><span>{t('password')} ({t('min8')})</span><input type='password' required minLength={8} value={f.pw} onChange={e=>setF({...f,pw:e.target.value})} autoComplete='new-password'/></label>
  <label className='fld'><span>{t('role_student')}/{t('role_teacher')}</span>
    <Select value={f.role} onChange={e=>setF({...f,role:e.target.value})}>
      <option value='student'>{t('role_student')}</option>
      <option value='teacher'>{t('role_teacher')}</option>
    </Select>
  </label>
  {f.role==='student'&&<>
    <label className='fld'><span>{t('id_card')}</span><input value={f.sid} onChange={e=>setF({...f,sid:e.target.value})} inputMode='numeric' placeholder='2026…'/></label>
    <div className='filebox'>
      <Icon n='upload' s={18}/>
      <span>{file?file.name:t('id_upload')}</span>
      <input type='file' accept='image/*,.pdf' onChange={e=>setFile(e.target.files?.[0]||null)} aria-label={t('id_upload')}/>
    </div>
  </>}
  {err&&<p className='err'>{err}</p>}
  <button className='btn lime' disabled={busy}>{t('register')}</button>
</form>
<p className='links'><Link href='/login'>{t('have_account')} {t('login')}</Link></p>
</AuthLayout>}
