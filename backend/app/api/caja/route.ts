import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { supabase, resolveOrgId } from '@/lib/supabase'

const AbrirSchema = z.object({
  opening_amount: z.number().min(0),
  opened_by: z.string().optional(),
  notes: z.string().optional(),
})

const CerrarSchema = z.object({
  id: z.string().uuid(),
  closing_amount: z.number().min(0),
  closed_by: z.string().optional(),
  notes: z.string().optional(),
})

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const orgId = resolveOrgId(searchParams.get('org'))
  const history = searchParams.get('history') === 'true'

  if (history) {
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '30'), 100)
    const { data, error } = await supabase
      .from('cash_registers').select('*')
      .eq('organization_id', orgId)
      .order('date', { ascending: false }).limit(limit)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  }

  const date = searchParams.get('date') ?? new Date().toISOString().split('T')[0]
  const { data, error } = await supabase
    .from('cash_registers').select('*')
    .eq('organization_id', orgId).eq('date', date).maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const [sales, expenses] = await Promise.all([
    supabase.from('sales').select('id, total, payment_method, created_at, notes')
      .eq('organization_id', orgId)
      .gte('created_at', date + 'T00:00:00').lte('created_at', date + 'T23:59:59')
      .order('created_at', { ascending: false }),
    supabase.from('expenses').select('id, amount, category, description, payment_method, centro_de_costo, created_at')
      .eq('organization_id', orgId)
      .gte('created_at', date + 'T00:00:00').lte('created_at', date + 'T23:59:59')
      .order('created_at', { ascending: false }),
  ])

  return NextResponse.json({ cashRegister: data, sales: sales.data ?? [], expenses: expenses.data ?? [] })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const orgId = resolveOrgId(body.org ?? null)
  const today = new Date().toISOString().split('T')[0]

  if (body.action === 'abrir') {
    const parsed = AbrirSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

    const { data: existing } = await supabase
      .from('cash_registers').select('id, status')
      .eq('organization_id', orgId).eq('date', today).maybeSingle()

    if (existing) return NextResponse.json({ error: 'Ya existe una caja para hoy' }, { status: 409 })

    const { data, error } = await supabase.from('cash_registers')
      .insert({ organization_id: orgId, date: today, status: 'open', opening_amount: parsed.data.opening_amount, opened_by: parsed.data.opened_by ?? null, notes: parsed.data.notes ?? null })
      .select().single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data, { status: 201 })
  }

  if (body.action === 'cerrar') {
    const parsed = CerrarSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

    const { data, error } = await supabase.from('cash_registers')
      .update({ status: 'closed', closing_amount: parsed.data.closing_amount, closed_by: parsed.data.closed_by ?? null, notes: parsed.data.notes ?? null })
      .eq('id', parsed.data.id).eq('organization_id', orgId)
      .select().single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  }

  return NextResponse.json({ error: 'action debe ser "abrir" o "cerrar"' }, { status: 400 })
}
