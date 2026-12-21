'use client';
import {useState, useEffect} from 'react';
import {useAuth, useToast} from '../../../lib/core';
import {useI18n} from '../../../lib/i18n';
import {Head} from '../../../components/ui';
import Icon from '../../../components/Icon';

const TX = {
  ar: {
    title: 'الإعدادات',
    look: 'المظهر',
    light: 'فاتح', dark: 'داكن', system: 'تلقائي', accent: 'اللون المميز:',
    motion: 'المظهر والحركة',
    auto: 'تلقائي — حسب قوة جهازك',
    full: 'كامل — كل المؤثرات والتأثيرات',
    light: 'خفيف — بدون مؤثرات (أعلى سرعة)',
    motionNote: 'الوضع التلقائي يكتشف الضعف ويقلل المؤثرات وحده. الوضع الخفيف يلغي الوميضات والتأثيرات الحركية لتبقى الصفحة ناعمة على أي جهاز.',
    lang: 'اللغة',
    account: 'الحساب',
    name: 'الاسم',
    email: 'البريد الإلكتروني',
    role: 'الدور',
    roles: {student: 'طالب', teacher: 'أستاذ', admin: 'مشرف', owner: 'مالك'},
    data: 'البيانات',
    clear: 'مسح البيانات المحلية',
    clearNote: 'يحذف التفضيلات المحفوظة على هذا الجهاز (اللغة، تفضيلات المؤثرات، بيانات العرض التجريبي).',
    cleared: 'تم مسح البيانات المحلية',
    fxOn: 'تم تطبيق الوضع: ',
    saved: 'تم الحفظ',
  },
  en: {
    title: 'Settings',
    look: 'Appearance',
    light: 'Light', dark: 'Dark', system: 'System', accent: 'Accent:',
    motion: 'Appearance & motion',
    auto: 'Auto — based on your device',
    full: 'Full — every effect on',
    light: 'Light — no effects (fastest)',
    motionNote: 'Auto mode detects weak devices and lowers effects on its own. Light mode turns off glows and animations to keep the page smooth on any device.',
    lang: 'Language',
    account: 'Account',
    name: 'Name',
    email: 'Email',
    role: 'Role',
    roles: {student: 'Student', teacher: 'Teacher', admin: 'Admin', owner: 'Owner'},
    data: 'Data',
    clear: 'Clear local data',
    clearNote: 'Deletes preferences saved on this device (language, effects, demo-session data).',
    cleared: 'Local data cleared',
    fxOn: 'Effects set to: ',
    saved: 'Saved',
  },
  fr: {
    title: 'Paramètres',
    look: 'Apparence',
    light: 'Clair', dark: 'Sombre', system: 'Système', accent: 'Accent :',
    motion: 'Apparence et animations',
    auto: 'Auto — selon votre appareil',
    full: 'Complet — tous les effets',
    light: 'Léger — sans effets (le plus rapide)',
    motionNote: 'Le mode auto détecte les appareils faibles et réduit les effets automatiquement. Le mode léger désactive les lueurs et animations pour rester fluide sur tout appareil.',
    lang: 'Langue',
    account: 'Compte',
    name: 'Nom',
    email: 'E-mail',
    role: 'Rôle',
    roles: {student: 'Étudiant', teacher: 'Enseignant', admin: 'Admin', owner: 'Propriétaire'},
    data: 'Données',
    clear: 'Effacer les données locales',
    clearNote: 'Supprime les préférences enregistrées sur cet appareil (langue, effets, session démo).',
    cleared: 'Données locales effacées',
    fxOn: 'Effets définis sur : ',
    saved: 'Enregistré',
  },
};
const FX_LABELS = {ar: ['auto', 'full', 'light'], en: ['auto', 'full', 'light'], fr: ['auto', 'full', 'light']};

export default function SettingsPage() {
  const {t, lang, setLang} = useI18n();
  const T = TX[lang] || TX.en;
  const {profile} = useAuth();
  const toast = useToast();
  const [fx, setFx] = useState('auto');
  const [theme, setTheme] = useState('system');
  const [accent, setAccent] = useState('lime');

  useEffect(() => {
    setFx(localStorage.getItem('universai_fx') || 'auto');
    setTheme(localStorage.getItem('universai_theme') || 'system');
    setAccent(localStorage.getItem('universai_accent') || 'lime');
  }, []);

  const applyTheme = (v) => {
    setTheme(v);
    try { localStorage.setItem('universai_theme', v); } catch {}
    const dark = v === 'dark' || (v === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  };
  const applyAccent = (v) => {
    setAccent(v);
    try { localStorage.setItem('universai_accent', v); } catch {}
    document.documentElement.dataset.accent = v;
  };

  const applyFx = (v) => {
    setFx(v);
    try { localStorage.setItem('universai_fx', v); } catch {}
    const low = v === 'light';
    // 'auto' re-evaluates the weak-device rule right here
    if (low) document.documentElement.classList.add('uv-lowfx');
    else document.documentElement.classList.remove('uv-lowfx');
    if (v === 'auto') {
      const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (weak) document.documentElement.classList.add('uv-lowfx');
    }
    toast(T.fxOn + (T[v] ? T[v].split(' —')[0] : v));
  };

  const clearLocal = () => {
    if (!confirm(t('confirm_delete'))) return;
    try {
      Object.keys(localStorage).filter(k => k.startsWith('universai_')).forEach(k => localStorage.removeItem(k));
      toast(T.cleared);
    } catch {}
  };

  const roles = ['student', 'teacher', 'admin', 'owner'];
  const rKey = roles.includes(profile?.role) ? profile.role : 'student';

  return (
    <>
      <Head title={T.title} />
      <div className="grid" style={{marginBottom: 12}}>
        <div className="card">
          <div className="ct"><span className="ic"><Icon n="layers" s={16} /></span>{T.look}</div>
          <div style={{display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap'}}>
            {['light', 'dark', 'system'].map((v) => (
              <button key={v} type="button" className={'btn ghost sm fx' + (theme === v ? ' on' : '')} aria-pressed={theme === v}
                onClick={() => applyTheme(v)}>{T[v]}</button>
            ))}
          </div>
          <div style={{display: 'flex', gap: 10, marginTop: 14, alignItems: 'center'}}>
            <span style={{fontSize: 13, opacity: .75}}>{T.accent}</span>
            {[['lime', '#d4f25a'], ['violet', '#cbb0ff'], ['cyan', '#7fe3f2'], ['coral', '#ffb3a3']].map(([k, c]) => (
              <button key={k} type="button" aria-label={k} aria-pressed={accent === k} onClick={() => applyAccent(k)}
                style={{width: 26, height: 26, borderRadius: '50%', background: c, cursor: 'pointer',
                  border: accent === k ? '2px solid var(--ink)' : '2px solid transparent',
                  boxShadow: accent === k ? '0 0 0 3px rgba(128,128,128,.3)' : 'none', transition: 'transform .15s'}} />
            ))}
          </div>
        </div>
        <div className="card">
          <div className="ct"><span className="ic"><Icon n="settings" s={16} /></span>{T.motion}</div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4}}>
            {['auto', 'full', 'light'].map((v) => (
              <button key={v} type="button" className={'btn ghost sm fx' + (fx === v ? ' on' : '')} aria-pressed={fx === v}
                onClick={() => applyFx(v)}>{T[v]}</button>
            ))}
          </div>
          <p style={{fontSize: 12, opacity: .72, marginTop: 10, lineHeight: 1.7}}>{T.motionNote}</p>
        </div>
        <div className="card">
          <div className="ct"><span className="ic"><Icon n="globe" s={16} /></span>{T.lang}</div>
          <div className="tabs" style={{marginTop: 4}}>
            {[['ar', 'العربية'], ['en', 'English'], ['fr', 'Français']].map(([code, label]) => (
              <button key={code} type="button" aria-pressed={lang === code} onClick={() => setLang(code)}>{label}</button>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="ct"><span className="ic"><Icon n="user" s={16} /></span>{T.account}</div>
          <div style={{marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14}}>
            <div><span style={{opacity: .65}}>{T.name}: </span>{profile?.full_name || '—'}</div>
            <div><span style={{opacity: .65}}>{T.email}: </span>{profile?.email || '—'}</div>
            <div><span style={{opacity: .65}}>{T.role}: </span>{T.roles[rKey]}</div>
          </div>
        </div>
        <div className="card">
          <div className="ct"><span className="ic"><Icon n="trash" s={16} /></span>{T.data}</div>
          <button type="button" className="btn ghost sm" onClick={clearLocal} style={{marginTop: 6}}>{T.clear}</button>
          <p style={{fontSize: 12, opacity: .72, marginTop: 8, lineHeight: 1.7}}>{T.clearNote}</p>
        </div>
      </div>
    </>
  );
}
