import {createClient} from '@supabase/supabase-js';
export const supabase=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL||'https://uxqbsimphtfwrlvcxiwi.supabase.co',process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||'sb_publishable_jGAvSX9RmMsZ-qcVPtwIfQ_nqYZw99R');
