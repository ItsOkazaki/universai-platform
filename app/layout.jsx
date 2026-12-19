import './globals.css';
import './full.css';
import Providers from '../components/Providers';
export const metadata={title:'UniVersAI',description:'Intelligent University Ecosystem — Smart University Platform, AI Assistant, Adaptive Computing Framework'};
export const viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#141414'};
export default function RootLayout({children}){return <html lang='ar' dir='rtl' suppressHydrationWarning><head><link rel='stylesheet' href='https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Orbitron:wght@500;600;700&family=Poppins:wght@400;500;600;700&display=swap'/></head><body><Providers>{children}</Providers></body></html>}
