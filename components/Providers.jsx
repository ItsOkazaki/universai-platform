'use client';
import {I18nProvider} from '../lib/i18n';import {AuthProvider,ToastProvider} from '../lib/core';
export default function Providers({children}){return <I18nProvider><ToastProvider><AuthProvider>{children}</AuthProvider></ToastProvider></I18nProvider>}
