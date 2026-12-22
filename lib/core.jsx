'use client';
import {createContext,useContext,useEffect,useState,useCallback} from 'react';
import {supabase} from './supabase';
export const q=async p=>{const {data,error}=await p;if(error)throw error;return data};
export const count=async p=>{const {count,error}=await p;if(error)throw error;return count};
const A=createContext({});
export function AuthProvider({children}){const [session,setSession]=useState(undefined);const [profile,setProfile]=useState(null);
useEffect(()=>{supabase.auth.getSession().then(({data})=>setSession(data.session));const {data}=supabase.auth.onAuthStateChange((e,s)=>setSession(s));return()=>data.subscription.unsubscribe()},[]);
const uid=session?.user?.id;
const load=useCallback(async()=>{if(!uid){setProfile(null);return}const {data}=await supabase.from('profiles').select('id,full_name,email,role,is_active,avatar_url,phone,locale,created_at,student_id,verified').eq('id',uid).single();setProfile(data)},[uid]);
useEffect(()=>{load()},[load]);
return <A.Provider value={{session,profile,loading:session===undefined,refresh:load}}>{children}</A.Provider>}
export const useAuth=()=>useContext(A);
const T=createContext(()=>{});
export function ToastProvider({children}){const [m,setM]=useState('');const show=useCallback(x=>{setM(x);clearTimeout(globalThis.__tt);globalThis.__tt=setTimeout(()=>setM(''),2600)},[]);return <T.Provider value={show}>{children}<div className={'toast'+(m?' show':'')} role='status'>{m}</div></T.Provider>}
export const useToast=()=>useContext(T);
export function useAsync(fn,deps=[]){const [s,setS]=useState({loading:true,data:null,error:null});const [n,setN]=useState(0);
useEffect(()=>{let live=true;setS(x=>({...x,loading:true}));Promise.resolve().then(fn).then(d=>live&&setS({loading:false,data:d,error:null})).catch(e=>live&&setS({loading:false,data:null,error:e}));return()=>{live=false}},[...deps,n]);
return {...s,reload:()=>setN(x=>x+1)}}
export const sname=(s,l)=>!s?'':(l==='en'&&s.name_en)||(l==='fr'&&s.name_fr)||s.name;
export const fdate=(d,l)=>d?new Date(d).toLocaleDateString(l==='ar'?'ar-DZ-u-nu-latn':l==='fr'?'fr-FR':'en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
const OK=['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.presentationml.presentation','image/png','image/jpeg','image/webp','text/plain','text/markdown','text/csv','text/rtf','application/json','application/rtf'];
const EXT_OK=/\.(pdf|docx|pptx|txt|md|csv|json|png|jpe?g|webp|rtf)$/i;
export const fileError=f=>!(OK.includes(f.type)||(!f.type&&EXT_OK.test(f.name||'')))?'file_bad_type':f.size>52428800?'file_too_big':null;
export async function uploadFile(bucket,folder,f){const path=folder+'/'+crypto.randomUUID()+'-'+f.name.replace(/[^a-zA-Z0-9._-]+/g,'_');const {error}=await supabase.storage.from(bucket).upload(path,f,{contentType:f.type});if(error)throw error;return path}
export async function downloadFile(bucket,path){const {data,error}=await supabase.storage.from(bucket).createSignedUrl(path,120,{download:true});if(error)throw error;window.location.assign(data.signedUrl)}
export async function signedUrl(bucket,path,expiry=3600){const {data,error}=await supabase.storage.from(bucket).createSignedUrl(path,expiry);if(error)throw error;return data.signedUrl}
export function mimeFromPath(p){const e=String(p||'').split('.').pop().toLowerCase();return{pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',mp4:'video/mp4',webm:'video/webm',mp3:'audio/mpeg',wav:'audio/wav',txt:'text/plain',md:'text/markdown',csv:'text/csv'}[e]||'application/octet-stream'}
export function baseName(p){const b=String(p||'').split('/').pop()||'';return decodeURIComponent(b.replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i,''))}
const SP='id,name,name_en,name_fr';
export async function mySpecs(p){
if(p.role==='owner')return q(supabase.from('specializations').select(SP).order('name'));
if(p.role==='admin'){const d=await q(supabase.from('specialization_admins').select('specializations('+SP+')').eq('admin_id',p.id));return d.map(x=>x.specializations).filter(Boolean)}
const m=new Map();
if(p.role==='teacher'){const d=await q(supabase.from('teacher_subjects').select('subjects(academic_years(specializations('+SP+')))').eq('teacher_id',p.id));d.forEach(x=>{const s=x.subjects?.academic_years?.specializations;if(s)m.set(s.id,s)});return [...m.values()]}
const d=await q(supabase.from('student_enrollments').select('specializations('+SP+')').eq('student_id',p.id).eq('status','active'));d.forEach(x=>{const s=x.specializations;if(s)m.set(s.id,s)});return [...m.values()]}
