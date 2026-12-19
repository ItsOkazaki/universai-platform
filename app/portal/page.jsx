'use client';
import {useAuth} from '../../lib/core';import {StudentDash,TeacherDash,AdminDash,OwnerDash} from '../../components/Dashboards';import ModuleHub from '../../components/ModuleHub';
export default function Portal(){const {profile}=useAuth();const D={student:StudentDash,teacher:TeacherDash,admin:AdminDash,owner:OwnerDash}[profile.role];return <><ModuleHub/><D/></>}
