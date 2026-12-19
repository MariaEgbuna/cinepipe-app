import { supabase } from './supabaseClient'

export async function callDatabase(name, args, changed) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) return { error: error.message }
  window.dispatchEvent(new Event(changed))
  return { data }
}
