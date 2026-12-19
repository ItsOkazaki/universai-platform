'use client';
import {useI18n} from '../lib/i18n';import UniVersLogo from './UniVersLogo';
export default function AuthLayout({title,children}){const {t,lang,setLang}=useI18n();return <div className='authwrap'><div className='authcard card'><div className='logo dk'><i>U</i><UniVersLogo activeSegment="univers" size="md" className="uvl-light" /></div><h1 style={{fontSize:28,marginBottom:18}}>{title}</h1>{children}<div className='langs lt'>{['ar','en','fr'].map(l=><button key={l} aria-pressed={lang===l} onClick={()=>setLang(l)}>{l.toUpperCase()}</button>)}</div></div></div>}
