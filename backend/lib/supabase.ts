import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// Service role client — bypasses RLS, solo usar en el backend
export const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false },
})

export const ORG_IDS = {
  petshop: process.env.PETSHOP_ORG_ID ?? process.env.DEFAULT_ORG_ID!,
  minimarket: process.env.MINIMARKET_ORG_ID ?? process.env.DEFAULT_ORG_ID!,
  default: process.env.DEFAULT_ORG_ID!,
}

export type OrgSlug = 'petshop' | 'minimarket'

/** Resuelve el org_id a partir del parámetro ?org= de la request */
export function resolveOrgId(orgParam: string | null): string {
  if (orgParam === 'petshop') return ORG_IDS.petshop
  if (orgParam === 'minimarket') return ORG_IDS.minimarket
  return ORG_IDS.default
}

/** Devuelve ambos org_ids para queries consolidadas */
export function allOrgIds(): string[] {
  return [ORG_IDS.petshop, ORG_IDS.minimarket]
}
