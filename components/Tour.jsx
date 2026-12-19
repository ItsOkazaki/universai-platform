'use client';
import {useEffect,useState} from 'react';import {createPortal} from 'react-dom';
import '../app/tour.css';
import {useAuth} from '../lib/core';import {useI18n} from '../lib/i18n';
const TX={
ar:{skip:'تخطي',next:'التالي',back:'السابق',finish:'ابدأ الاستخدام',help:'جولة تعريفية',
welcome:['أهلاً بك في UniVersAI','جولة سريعة (حوالي 30 ثانية) تعرّفك على الموقع. يمكنك تخطيها في أي وقت.'],
nav:['القائمة الجانبية','من هنا تصل إلى كل صفحات حسابك: المحاضرات والمكتبة والرسائل وغيرها.'],
navm:['الشريط السفلي','استخدم الشريط السفلي للصفحات الأساسية، واضغط «المزيد» لفتح القائمة الكاملة وتغيير اللغة وتسجيل الخروج.'],
search:['البحث','ابحث عن المحاضرات والموارد والمواد والأساتذة من أي صفحة.'],
bell:['الإشعارات','تصلك هنا تنبيهات المحاضرات والإعلانات والرسائل والردود. اضغط على أي إشعار لفتحه.'],
student:['ابدأ بالتسجيل','من صفحة «التسجيل في تخصص» أرسل طلب تسجيل في تخصصك وسنتك. بعد الموافقة تظهر محاضراتك وجدولك ونقاشاتك هنا.'],
teacher:['أدواتك كأستاذ','ارفع المحاضرات والملفات من صفحة «المحاضرات»، وأنشئ الواجبات، وأجب عن أسئلة الطلبة في «مجتمع الجامعة» و«الرسائل».'],
admin:['أدواتك كمشرف','وافق على طلبات التسجيل، وأنشئ السنوات والأفواج والمواد في «الهيكل الأكاديمي»، وعيّن الأساتذة، وانشر الإعلانات.'],
owner:['أدواتك كمالك','أنشئ التخصصات، وعيّن المشرفين، وأدر أدوار المستخدمين من صفحة «المستخدمون».'],
end:['انتهت الجولة','يمكنك إعادة الجولة في أي وقت بالضغط على زر «؟».']},
en:{skip:'Skip',next:'Next',back:'Back',finish:'Start using the site',help:'Guided tour',
welcome:['Welcome to UniVersAI','A quick tour (about 30 seconds) shows you around. You can skip it at any time.'],
nav:['Side menu','Everything in your account is reachable from here: lectures, library, messages and more.'],
navm:['Bottom bar','Use the bottom bar for your main pages. Tap More to open the full menu, change the language and log out.'],
search:['Search','Search lectures, resources, subjects and teachers from any page.'],
bell:['Notifications','New lectures, announcements, messages and replies show up here. Tap one to open it.'],
student:['Start with enrollment','On the Enrollment page, request to join your specialization and year. Once approved, your lectures, schedule and discussions appear here.'],
teacher:['Your teacher tools','Upload lectures and files in Lectures, create assignments, and answer students in Community and Messages.'],
admin:['Your administrator tools','Approve enrollment requests, build years, groups and subjects in Academic structure, assign teachers and publish announcements.'],
owner:['Your owner tools','Create specializations, assign administrators and manage user roles in Users.'],
end:['You are all set','You can replay this tour any time with the ? button.']},
fr:{skip:'Passer',next:'Suivant',back:'Retour',finish:'Commencer',help:'Visite guidée',
welcome:['Bienvenue sur UniVersAI','Une visite rapide (environ 30 secondes) vous présente le site. Vous pouvez la passer à tout moment.'],
nav:['Menu latéral','Tout votre compte est accessible d’ici : cours, bibliothèque, messages et plus.'],
navm:['Barre du bas','Utilisez la barre du bas pour vos pages principales. Touchez Plus pour le menu complet, la langue et la déconnexion.'],
search:['Recherche','Recherchez des cours, ressources, matières et enseignants depuis n’importe quelle page.'],
bell:['Notifications','Les nouveaux cours, annonces, messages et réponses apparaissent ici. Touchez-en un pour l’ouvrir.'],
student:['Commencez par l’inscription','Sur la page Inscription, demandez à rejoindre votre spécialité et votre année. Une fois approuvé, vos cours, votre emploi du temps et vos discussions apparaissent ici.'],
teacher:['Vos outils d’enseignant','Publiez des cours et des fichiers dans Cours, créez des devoirs et répondez aux étudiants dans Communauté et Messages.'],
admin:['Vos outils d’administrateur','Approuvez les demandes d’inscription, créez années, groupes et matières dans Structure académique, affectez les enseignants et publiez des annonces.'],
owner:['Vos outils de propriétaire','Créez des spécialités, affectez des administrateurs et gérez les rôles dans Utilisateurs.'],
end:['Vous êtes prêt','Vous pouvez relancer cette visite à tout moment avec le bouton ?.']}
};
const mk=(role,mob)=>[{k:'welcome'},{k:mob?'navm':'nav',sel:mob?'.tabbar':'aside nav'},{k:'search',sel:'.search'},{k:'bell',sel:'.bell'},{k:role},{k:'end',sel:'.helpfab'}];
export default function Tour(){const {profile}=useAuth();const {lang}=useI18n();const [open,setOpen]=useState(false);const [i,setI]=useState(0);const [rect,setRect]=useState(null);const [w,setW]=useState(0);const [h,setH]=useState(0);
const key=profile?'tour_done_'+profile.id:null;
useEffect(()=>{const f=()=>{setW(window.innerWidth);setH(window.innerHeight)};f();window.addEventListener('resize',f);return()=>window.removeEventListener('resize',f)},[]);
useEffect(()=>{if(!key)return;if(!localStorage.getItem(key)){const t=setTimeout(()=>{setI(0);setOpen(true)},1200);return()=>clearTimeout(t)}},[key]);
const mobile=w>0&&w<=800;const steps=profile?mk(profile.role,mobile):[];
useEffect(()=>{if(!open){setRect(null);return}const st=steps[i];const el=st&&st.sel?document.querySelector(st.sel):null;if(!el){setRect(null);return}const b=el.getBoundingClientRect();setRect(b.width<2||b.height<2?null:{x:b.left,y:b.top,w:b.width,h:b.height})},[open,i,w,h,profile?.role]);
const close=()=>{if(key)localStorage.setItem(key,'1');setOpen(false)};
useEffect(()=>{if(!open)return;const k=e=>{if(e.key==='Escape')close()};document.addEventListener('keydown',k);return()=>document.removeEventListener('keydown',k)},[open,key]);
if(!profile||!w)return null;
const T=TX[lang]||TX.en;const st=steps[i];const last=i===steps.length-1;const txt=T[st.k];
const cw=Math.min(340,w-24);let style={width:cw};
if(!rect){style.left=(w-cw)/2;style.top=Math.max(24,h/2-130)}
else if(rect.h>h*0.5){if(w-(rect.x+rect.w)>=cw+24)style.left=rect.x+rect.w+16;else if(rect.x>=cw+24)style.left=rect.x-cw-16;else style.left=(w-cw)/2;style.top=Math.max(24,Math.min(rect.y+24,h-320))}
else{style.left=Math.max(12,Math.min(rect.x+rect.w/2-cw/2,w-cw-12));if(rect.y+rect.h+16+240<h)style.top=rect.y+rect.h+16;else style.bottom=h-rect.y+16}
return createPortal(<><button className='helpfab' aria-label={T.help} title={T.help} onClick={()=>{setI(0);setOpen(true)}}>?</button>{open&&<div className='tour' role='dialog' aria-modal='true' aria-label={T.help}><div className='tour-block'/>{rect?<div className='tour-hl' style={{left:rect.x-6,top:rect.y-6,width:rect.w+12,height:rect.h+12}}/>:<div className='tour-dim'/>}<div className='tour-card' style={style} key={i}><div className='tour-dots'>{steps.map((_,k)=><i key={k} className={k===i?'on':''}/>)}</div><h3>{txt[0]}</h3><p>{txt[1]}</p><div className='tour-foot'>{last?<span/>:<button className='btn ghost sm' onClick={close}>{T.skip}</button>}<div className='tour-btns'>{i>0&&<button className='btn ghost sm' onClick={()=>setI(i-1)}>{T.back}</button>}<button className='btn lime sm' onClick={()=>last?close():setI(i+1)}>{last?T.finish:T.next}</button></div></div></div></div>}</>,document.body)}
