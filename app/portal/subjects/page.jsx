'use client';
import Link from 'next/link';
import Icon from '../../../components/Icon';
import {supabase} from '../../../lib/supabase';import {useAsync,q,sname} from '../../../lib/core';import {useI18n} from '../../../lib/i18n';import {Loading,Empty,Head} from '../../../components/ui';
export default function Subjects(){const {t,lang}=useI18n();const d=useAsync(()=>q(supabase.from('subjects').select('id,name,code,semester,academic_years(name,name_en,name_fr,specializations(name,name_en,name_fr)),teacher_subjects(profiles(full_name))').order('name')),[]);
if(d.loading)return <Loading/>;if(d.error)return <Empty title={t('failed')} text={d.error.message}/>;
return <><Head title={t('nav_subjects')}/>{!d.data.length?<Empty title={t('nothing')}/>:<div className='list'>{d.data.map(s=><div className='item' key={s.id}><span className='ic'><Icon n="book" s={16}/></span><div><h2>{sname(s,lang)}</h2><p>{[s.code,sname(s.academic_years,lang),sname(s.academic_years?.specializations,lang)].filter(Boolean).join(' · ')}</p><p>{(s.teacher_subjects||[]).map(x=>x.profiles?.full_name).filter(Boolean).join('، ')}</p></div><div className='act'><Link className='btn sm' href={'/portal/lectures?subject='+s.id}>{t('nav_lectures')}</Link></div></div>)}</div>}</>}
