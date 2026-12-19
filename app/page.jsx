'use client';
import {useEffect} from 'react';import {useRouter} from 'next/navigation';import {useAuth} from '../lib/core';
export default function Home(){const {session,loading}=useAuth();const r=useRouter();useEffect(()=>{if(!loading)r.replace(session?'/portal':'/login')},[loading,session]);return <div className='splash'>…</div>}
