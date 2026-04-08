import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { supabase, resolveOrgId } from '@/lib/supabase'

const NuevoGastoSchema = z.object({
  amount: z.number().positive(),
  category: z.string().min(1),
  description: z.string().optional(),
  payment_method: z.string().min(1),
  centro_de_costo: z.string().optional(), // si difiere del org que paga
})

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const orgId = resolveOrgId(searchParams.get('org'))
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '50'), 200)
  const offset = parseInt(searchParams.get('offset') ?? '0')

  let query = supabase.from('expenses')
    .select('*', { count: 'exact' })
    .eq('organization_id', orgId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  const month = searchParams.get('month')
  const date = searchParams.get('date')

  if (month) {
    query = query.gte('created_at', month + '-01T00:00:00').lte('created_at', month + '-31T23:59:59')
  } else if (date) {
    query = query.gte('created_at', date + 'T00:00:00').lte('created_at', date + 'T23:59:59')
  } else {
    const today = new Date().toISOString().split('T')[0]
    query = query.gte('created_at', today + 'T00:00:00').lte('created_at', today + 'T23:59:59')
  }

  const { data, error, count } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const byCategory = (data ?? []).reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] ?? 0) + Number(e.amount)
    return acc
  }, {})

  return NextResponse.json({ data, count, byCategory })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const orgId = resolveOrgId(body.org ?? null)
  const parsed = NuevoGastoSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const today = new Date().toISOString().split('T')[0]
  const { data: cashRegister } = await supabase
    .from('cash_registers').select('id')
    .eq('organization_id', orgId).eq('date', today).eq('status', 'open').maybeSingle()

  const { data, error } = await supabase.from('expenses')
    .insert({
      organization_id: orgId,
      cash_register_id: cashRegister?.id ?? null,
      amount: parsed.data.amount,
      category: parsed.data.category,
      description: parsed.data.description ?? null,
      payment_method: parsed.data.payment_method,
      centro_de_costo: parsed.data.centro_de_costo ?? null,
    })
    .select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const id = searchParams.get('id')
  const orgId = resolveOrgId(searchParams.get('org'))
  if (!id) return NextResponse.json({ error: 'id requerido' }, { status: 400 })

  const { error } = await supabase.from('expenses').delete()
    .eq('id', id).eq('organization_id', orgId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
