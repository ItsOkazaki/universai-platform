import {createClient} from '@supabase/supabase-js';
export const supabase=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL||'https://zcebmvpgyqmotfijulgs.supabase.co',process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||'sb_publishable_AkQO0IG1APlNa8SUJafh5w_xpuRwNoR');
