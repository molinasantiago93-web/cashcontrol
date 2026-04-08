import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { supabase, resolveOrgId } from '@/lib/supabase'

const AjusteSchema = z.object({
  product_id: z.string().uuid(),
  type: z.enum(['in', 'out', 'adjustment']),
  quantity: z.number().positive(),
  reason: z.string().optional(),
})

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const orgId = resolveOrgId(searchParams.get('org'))
  const productId = searchParams.get('product_id')

  if (productId) {
    const { data, error } = await supabase.from('stock_movements').select('*')
      .eq('organization_id', orgId).eq('product_id', productId)
      .order('created_at', { ascending: false }).limit(100)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  }

  const { data, error } = await supabase.from('products')
    .select('id, name, category, sku, unit_price, unit, current_stock, min_stock, active')
    .eq('organization_id', orgId).eq('active', true).order('name')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const withAlert = (data ?? []).map(p => ({ ...p, low_stock: Number(p.current_stock) <= Number(p.min_stock) }))
  return NextResponse.json(withAlert)
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const orgId = resolveOrgId(body.org ?? null)
  const parsed = AjusteSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { product_id, type, quantity, reason } = parsed.data

  const { data: prod, error: prodError } = await supabase.from('products')
    .select('current_stock').eq('id', product_id).eq('organization_id', orgId).single()

  if (prodError || !prod) return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 })

  const delta = type === 'out' ? -quantity : quantity
  const newStock = type === 'adjustment' ? quantity : Math.max(0, Number(prod.current_stock) + delta)

  const [movResult, stockResult] = await Promise.all([
    supabase.from('stock_movements').insert({
      organization_id: orgId, product_id, type,
      quantity: type === 'adjustment' ? quantity - Number(prod.current_stock) : delta,
      reason: reason ?? null,
    }).select().single(),
    supabase.from('products').update({ current_stock: newStock })
      .eq('id', product_id).select('id, name, current_stock, min_stock').single(),
  ])

  if (movResult.error) return NextResponse.json({ error: movResult.error.message }, { status: 500 })
  if (stockResult.error) return NextResponse.json({ error: stockResult.error.message }, { status: 500 })

  return NextResponse.json({ movement: movResult.data, product: stockResult.data }, { status: 201 })
}
