import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { supabase, resolveOrgId } from '@/lib/supabase'

const ProductoSchema = z.object({
  name: z.string().min(1),
  category: z.string().optional(),
  sku: z.string().optional(),
  unit_price: z.number().min(0),
  cost_price: z.number().min(0).optional().default(0),
  unit: z.enum(['unit', 'kg', 'lt']).optional().default('unit'),
  current_stock: z.number().min(0).optional().default(0),
  min_stock: z.number().min(0).optional().default(0),
})

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const orgId = resolveOrgId(searchParams.get('org'))
  const search = searchParams.get('search')
  const category = searchParams.get('category')
  const lowStock = searchParams.get('lowStock') === 'true'
  const active = searchParams.get('active') !== 'false'

  let query = supabase.from('products').select('*')
    .eq('organization_id', orgId).eq('active', active).order('name')

  if (search) query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%`)
  if (category) query = query.eq('category', category)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const result = lowStock
    ? (data ?? []).filter(p => Number(p.current_stock) <= Number(p.min_stock))
    : (data ?? [])

  return NextResponse.json(result)
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const orgId = resolveOrgId(body.org ?? null)
  const parsed = ProductoSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { data, error } = await supabase.from('products')
    .insert({ organization_id: orgId, ...parsed.data }).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}

export async function PUT(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const id = searchParams.get('id')
  const orgId = resolveOrgId(searchParams.get('org'))
  if (!id) return NextResponse.json({ error: 'id requerido' }, { status: 400 })

  const body = await req.json()
  const parsed = ProductoSchema.partial().safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { data, error } = await supabase.from('products')
    .update(parsed.data).eq('id', id).eq('organization_id', orgId).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const id = searchParams.get('id')
  const orgId = resolveOrgId(searchParams.get('org'))
  if (!id) return NextResponse.json({ error: 'id requerido' }, { status: 400 })

  const { data, error } = await supabase.from('products')
    .update({ active: false }).eq('id', id).eq('organization_id', orgId).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
