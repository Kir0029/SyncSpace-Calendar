import { createClient } from '@supabase/supabase-js'

// TODO: Заменить на реальные ключи после ответа пользователя
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://ncvwbagzygjtkzzwapll.supabase.co'
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_iSrr636YkBp94K5SkRRi2Q_rRs_LwYm'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
