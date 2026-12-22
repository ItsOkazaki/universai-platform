'use client';
import {useState} from 'react';
import {supabase} from '../../../lib/supabase';
import {useAuth, useAsync, useToast, q, fdate} from '../../../lib/core';
import {useI18n} from '../../../lib/i18n';
import {Loading, Empty, Head, Only} from '../../../components/ui';
import Icon from '../../../components/Icon';
import Select from '../../../components/Select';

const FEATURES = {
  overall: ['عام', 'Overall', 'Général'],
  platform: ['المنصة', 'Platform', 'Plateforme'],
  assistant: ['المساعد الذكي', 'AI Assistant', 'Assistant IA'],
  adaptive: ['الإطار التكيفي', 'Adaptive', 'Adaptatif'],
  tools: ['الأدوات', 'Tools', 'Outils'],
  library: ['المكتبة الرقمية', 'Library', 'Bibliothèque'],
};

const TX = {
  ar: {
    title: 'الآراء والتقييم',
    formTitle: 'شاركنا رأيك',
    formNote: 'رأيك يساعدنا على تحسين الميزات التي تهمك.',
    feature: 'الميزة',
    rating: 'التقييم',
    message: 'تعليق (اختياري)',
    messagePh: 'اكتب ما يعجبك أو ما يمكن تحسينه…',
    submit: 'إرسال الرأي',
    thanks: 'شكراً! تم تسجيل رأيك',
    pickRating: 'اختر تقييماً أولاً',
    latest: 'آخر الآراء',
    avg: 'متوسط التقييم',
    count: 'عدد الآراء',
    all: 'الكل',
    none: 'لا توجد آراء بعد',
    mine: 'آرائي',
  },
  en: {
    title: 'Feedback & rating',
    formTitle: 'Share your opinion',
    formNote: 'Your feedback helps us improve the features that matter to you.',
    feature: 'Feature',
    rating: 'Rating',
    message: 'Comment (optional)',
    messagePh: 'Tell us what you like or what could be better…',
    submit: 'Send feedback',
    thanks: 'Thanks! Your feedback was recorded',
    pickRating: 'Pick a rating first',
    latest: 'Latest feedback',
    avg: 'Average rating',
    count: 'Responses',
    all: 'All',
    none: 'No feedback yet',
    mine: 'My feedback',
  },
  fr: {
    title: 'Avis et note',
    formTitle: 'Partagez votre avis',
    formNote: 'Votre avis nous aide à améliorer les fonctionnalités qui comptent pour vous.',
    feature: 'Fonction',
    rating: 'Note',
    message: 'Commentaire (optionnel)',
    messagePh: 'Dites-nous ce qui vous plaît ou ce qui pourrait être amélioré…',
    submit: 'Envoyer l’avis',
    thanks: 'Merci ! Votre avis a été enregistré',
    pickRating: 'Choisissez d’abord une note',
    latest: 'Derniers avis',
    avg: 'Note moyenne',
    count: 'Réponses',
    all: 'Tous',
    none: 'Aucun avis pour l’instant',
    mine: 'Mes avis',
  },
};

export default function FeedbackPage() {
  const {t, lang} = useI18n();
  const T = TX[lang] || TX.en;
  const {profile} = useAuth();
  const toast = useToast();
  const [f, setF] = useState(0);
  const [feat, setFeat] = useState('overall');
  const [rating, setRating] = useState(0);
  const [msg, setMsg] = useState('');
  const [sending, setSending] = useState(false);

  const d = useAsync(() => q(supabase.from('feedback')
    .select('id,user_id,rating,message,page,locale,created_at,profiles!user_id(full_name,email)')
    .order('created_at', {ascending: false}).limit(500)), []);
  const mine = useAsync(() => q(supabase.from('feedback')
    .select('id,rating,message,page,created_at')
    .eq('user_id', profile?.id || '')
    .order('created_at', {ascending: false}).limit(20)), [profile?.id]);

  const submit = async () => {
    if (!rating) return toast(T.pickRating);
    setSending(true);
    try {
      await q(supabase.from('feedback').insert({
        user_id: profile?.id || null,
        rating, message: msg.trim() || null, page: feat, locale: lang,
      }));
      setRating(0); setMsg('');
      toast(T.thanks);
      d.reload(); mine.reload();
    } catch (x) { toast(x.message); }
    setSending(false);
  };

  const del = async (id) => {
    if (!confirm(t('confirm_delete'))) return;
    try { await q(supabase.from('feedback').delete().eq('id', id)); d.reload(); } catch (x) { toast(x.message); }
  };

  const rows = (d.data || []).filter(x => !f || x.rating === f);
  const avg = d.data?.length ? (d.data.reduce((n, x) => n + x.rating, 0) / d.data.length).toFixed(1) : '–';

  return (
    <>
      <Head title={T.title} />
      {/* rating form — every role */}
      <div className="card" style={{marginBottom: 12}}>
        <div className="ct"><span className="ic"><Icon n="star" s={16} /></span>{T.formTitle}</div>
        <p style={{fontSize: 13, opacity: .75, marginTop: 2, marginBottom: 10}}>{T.formNote}</p>
        <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
          <label style={{fontSize: 13, opacity: .8}}>{T.feature}</label>
          <Select value={feat} onChange={e => setFeat(e.target.value)} style={{maxWidth: 260}}>
            {Object.entries(FEATURES).map(([k, v]) => <option key={k} value={k}>{v[['ar', 'en', 'fr'].indexOf(lang)] || v[1]}</option>)}
          </Select>
          <label style={{fontSize: 13, opacity: .8}}>{T.rating}</label>
          <div style={{display: 'flex', gap: 6}} role="radiogroup" aria-label={T.rating}>
            {[1, 2, 3, 4, 5].map(n => (
              <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={n + ' ★'}
                onClick={() => setRating(n)}
                style={{fontSize: 22, background: 'none', border: 'none', cursor: 'pointer', padding: '0 2px',
                  color: n <= rating ? '#f0b429' : 'var(--mut)', opacity: n <= rating ? 1 : .45, transition: 'color .15s,opacity .15s'}}>
                ★
              </button>
            ))}
          </div>
          <label style={{fontSize: 13, opacity: .8}}>{T.message}</label>
          <textarea value={msg} onChange={e => setMsg(e.target.value)} placeholder={T.messagePh} rows={3} />
          <button type="button" className="btn" disabled={sending} onClick={submit} style={{alignSelf: 'flex-start'}}>
            <Icon n="send" s={15} /> {T.submit}
          </button>
        </div>
      </div>

      {/* my previous feedback */}
      <div className="card" style={{marginBottom: 12}}>
        <div className="ct"><span className="ic"><Icon n="user" s={16} /></span>{T.mine}</div>
        {mine.loading && !mine.data ? <Loading /> : !mine.data?.length ? <Empty title={T.none} /> : (
          <div className="list">
            {mine.data.map(x => (
              <div className="item" key={x.id}>
                <span className="badge ok">{x.rating} ★</span>
                <div><h2>{x.message || '—'}</h2><p>{FEATURES[x.page]?.[0] || x.page || '—'} · {fdate(x.created_at, lang)}</p></div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* all feedback + owner stats */}
      <Only roles={['owner']}>
        <div className="grid" style={{marginBottom: 12}}>
          <div className="card"><div className="ct"><span className="ic"><Icon n="star" s={16} /></span>{T.avg}</div><div className="big">{avg}</div></div>
          <div className="card"><div className="ct"><span className="ic"><Icon n="mail" s={16} /></span>{T.count}</div><div className="big">{d.data?.length ?? 0}</div></div>
        </div>
        <div className="tabs">
          {[0, 5, 4, 3, 2, 1].map(n => <button key={n} aria-pressed={f === n} onClick={() => setF(n)}>{n ? n + ' ★' : T.all}</button>)}
        </div>
      </Only>

      <div style={{marginTop: 12}}>
        <div className="ct" style={{marginBottom: 8}}><span className="ic"><Icon n="heart" s={16} /></span>{T.latest}</div>
        {d.loading && !d.data ? <Loading /> : !rows.length ? <Empty title={T.none} /> : (
          <div className="list">
            {rows.map(x => (
              <div className="item" key={x.id}>
                <span className="badge ok">{x.rating} ★</span>
                <div><h2>{x.message || '—'}</h2>
                  <p>{[x.profiles?.full_name || x.profiles?.email, FEATURES[x.page]?.[0] || x.page, fdate(x.created_at, lang)].filter(Boolean).join(' · ')}</p></div>
                <Only roles={['owner']}>
                  <div className="act"><button className="btn red sm" onClick={() => del(x.id)}>{t('delete')}</button></div>
                </Only>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
