'use client';
import Shell from '../../components/Shell';import DemoBar from '../../components/DemoBar';import Tour from '../../components/Tour';import Feedback from '../../components/Feedback';import AssistantWidget from '../../components/AssistantWidget';
export default function PortalLayout({children}){return <Shell><DemoBar/><Tour/><Feedback/><AssistantWidget/>{children}</Shell>}
