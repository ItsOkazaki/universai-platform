'use client';
import {useState} from 'react';
import {supabase} from '../../../lib/supabase';
import {useAuth,useAsync,useToast,q} from '../../../lib/core';
import {useI18n} from '../../../lib/i18n';
import {Loading,Empty,Head,Only} from '../../../components/ui';
import Select from '../../../components/Select';
import Icon from '../../../components/Icon';

const TX = {
  ar: {
    title: 'الربط الجامعي',
    sub: 'سجل الجامعة للتحقق من الهوية وتسجيل الطلاب والأساتذة وتعيين المشرفين.',
    add: 'إضافة إلى السجل',
    type: 'النوع', name: 'الاسم الكامل', sid: 'رقم البطاقة', email: 'البريد الجامعي',
    roster: 'سجل الجامعة', status: 'الحالة', verified: 'موثق', pending: 'قيد المراجعة',
    verify: 'تحقق', unverify: 'إلغاء التحقق', assignAdmin: 'تعيين كمشرف', promote: 'ترقية إلى مشرف',
    unverified: 'حسابات غير موثقة', verifyOne: 'تحقق يدوي', role: 'الدور',
    added: 'تمت الإضافة', updated: 'تم التحديث', needOwner: 'الترقية للمالك فقط',
    student: 'طالب', teacher: 'أستاذ', admin: 'مشرف', none: 'لا توجد سجلات',
  },
  en: {
    title: 'University link',
    sub: 'University roster to verify identities, register students and teachers, and assign admins.',
    add: 'Add to roster',
    type: 'Type', name: 'Full name', sid: 'Student ID', email: 'University email',
    roster: 'University roster', status: 'Status', verified: 'Verified', pending: 'Pending',
    verify: 'Verify', unverify: 'Unverify', assignAdmin: 'Assign as admin', promote: 'Promote to admin',
    unverified: 'Unverified accounts', verifyOne: 'Verify manually', role: 'Role',
    added: 'Added', updated: 'Updated', needOwner: 'Promotion is owner-only',
    student: 'Student', teacher: 'Teacher', admin: 'Admin', none: 'No registry rows',
  },
  fr: {
    title: 'Lien universitaire',
    sub: 'Registre universitaire pour vérifier les identités, inscrire étudiants et enseignants et nommer des admins.',
    add: 'Ajouter au registre',
    type: 'Type', name: 'Nom complet', sid: 'N° carte', email: 'E-mail universitaire',
    roster: 'Registre universitaire', status: 'Statut', verified: 'Vérifié', pending: 'En attente',
    verify: 'Vérifier', unverify: 'Dé-vérifier', assignAdmin: 'Nommer admin', promote: 'Promouvoir admin',
    unverified: 'Comptes non vérifiés', verifyOne: 'Vérifier manuellement', role: 'Rôle',
    added: 'Ajouté', updated: 'Mis à jour', needOwner: 'Promotion réservée au propriétaire',
    student: 'Étudiant', teacher: 'Enseignant', admin: 'Admin', none: 'Aucun registre',
  },
};

export default function RegistryPage() {
  const {lang} = useI18n();
  const T = TX[lang] || TX.en;
  const {profile} = useAuth();
  const toast = useToast();
  const [f, setF] = useState({type: 'student', name: '', sid: '', email: ''});
  const [busy, setBusy] = useState(false);

  const reg = useAsync(() => q(supabase.from('university_registry').select('*').order('created_at', {ascending: false}).limit(200)), []);
  const unv = useAsync(() => q(supabase.from('profiles').select('id,full_name,email,role,student_id,verified').eq('verified', false).order('created_at', {ascending: false}).limit(50)), []);

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await q(supabase.from('university_registry').insert({
        person_type: f.type, full_name: f.name.trim() || null,
        student_id: f.type === 'student' ? f.sid.trim() || null : null,
        email: f.email.trim().toLowerCase() || null,
      }));
      setF({type: 'student', name: '', sid: '', email: ''});
      toast(T.added); reg.reload();
    } catch (x) { toast(x.message); }
    setBusy(false);
  };

  const setStatus = async (row, status) => {
    try { await q(supabase.from('university_registry').update({status, verified_by: status === 'verified' ? profile?.id : null}).eq('id', row.id)); toast(T.updated); reg.reload(); }
    catch (x) { toast(x.message); }
  };

  const verifyProfile = async (p) => {
    try { await q(supabase.rpc('admin_set_profile', {p_uid: p.id, p_verified: true})); toast(T.updated); unv.reload(); }
    catch (x) { toast(x.message); }
  };

  const setRole = async (p, role) => {
    if (profile?.role !== 'owner') return toast(T.needOwner);
    try { await q(supabase.rpc('admin_set_profile', {p_uid: p.id, p_role: role})); toast(T.updated); unv.reload(); }
    catch (x) { toast(x.message); }
  };

  const typeLabel = (v) => T[v] || v;

  return (
    <>
      <Head title={T.title} sub={T.sub} />
      {/* add form */}
      <form className="card form" onSubmit={add} style={{marginBottom: 12}}>
        <label className="fld"><span>{T.type}</span>
          <Select value={f.type} onChange={e => setF({...f, type: e.target.value})}>
            <option value="student">{T.student}</option>
            <option value="teacher">{T.teacher}</option>
            <option value="admin">{T.admin}</option>
          </Select>
        </label>
        <label className="fld"><span>{T.name}</span><input required value={f.name} onChange={e => setF({...f, name: e.target.value})} /></label>
        {f.type === 'student' && <label className="fld"><span>{T.sid}</span><input value={f.sid} onChange={e => setF({...f, sid: e.target.value})} inputMode="numeric" /></label>}
        <label className="fld"><span>{T.email}</span><input type="email" value={f.email} onChange={e => setF({...f, email: e.target.value})} /></label>
        <div className="full"><button className="btn lime sm" disabled={busy}><Icon n="plus" s={15} /> {T.add}</button></div>
      </form>

      {/* roster */}
      <div className="ct" style={{marginBottom: 8}}><span className="ic"><Icon n="globe" s={16} /></span>{T.roster}</div>
      {reg.loading && !reg.data ? <Loading /> : !reg.data?.length ? <Empty title={T.none} /> : (
        <div className="list" style={{marginBottom: 14}}>
          {reg.data.map(x => (
            <div className="item" key={x.id}>
              <span className={'badge ' + (x.status === 'verified' ? 'ok' : '')}>{x.status === 'verified' ? T.verified : T.pending}</span>
              <div style={{minWidth: 0}}>
                <h2>{x.full_name || '—'} <small style={{opacity: .6, fontWeight: 400}}>· {typeLabel(x.person_type)}</small></h2>
                <p>{[x.student_id, x.email].filter(Boolean).join(' · ') || '—'}</p>
              </div>
              <div className="act">
                {x.status === 'verified'
                  ? <button className="btn ghost sm" onClick={() => setStatus(x, 'pending')}>{T.unverify}</button>
                  : <button className="btn sm" onClick={() => setStatus(x, 'verified')}>{T.verify}</button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* unverified accounts + role assignment */}
      <Only roles={['admin', 'owner']}>
        <div className="ct" style={{margin: '4px 0 8px'}}><span className="ic"><Icon n="userplus" s={16} /></span>{T.unverified}</div>
        {unv.loading && !unv.data ? <Loading /> : !unv.data?.length ? <Empty title={T.none} /> : (
          <div className="list">
            {unv.data.map(p => (
              <div className="item" key={p.id}>
                <span className="badge">{typeLabel(p.role)}</span>
                <div style={{minWidth: 0}}>
                  <h2>{p.full_name || p.email}</h2>
                  <p>{[p.email, p.student_id].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="act">
                  <button className="btn sm" onClick={() => verifyProfile(p)}>{T.verifyOne}</button>
                  {profile?.role === 'owner' && p.role !== 'admin' && (
                    <button className="btn ghost sm" onClick={() => setRole(p, 'admin')}>{T.promote}</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Only>
    </>
  );
}
