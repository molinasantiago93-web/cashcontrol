import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { supabase, resolveOrgId } from '@/lib/supabase'

const SaleItemSchema = z.object({
  product_id: z.string().uuid().nullable().optional(),
  product_name: z.string().min(1),
  quantity: z.number().positive(),
  unit_price: z.number().min(0),
  subtotal: z.number().min(0),
})

const NuevaVentaSchema = z.object({
  payment_method: z.string().min(1),
  notes: z.string().optional(),
  items: z.array(SaleItemSchema).min(1),
})

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const orgId = resolveOrgId(searchParams.get('org'))
  const date = searchParams.get('date') ?? new Date().toISOString().split('T')[0]
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '50'), 200)
  const offset = parseInt(searchParams.get('offset') ?? '0')

  const { data, error, count } = await supabase
    .from('sales').select('*, sale_items(*)', { count: 'exact' })
    .eq('organization_id', orgId)
    .gte('created_at', date + 'T00:00:00').lte('created_at', date + 'T23:59:59')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ data, count })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const orgId = resolveOrgId(body.org ?? null)
  const parsed = NuevaVentaSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { items, payment_method, notes } = parsed.data
  const total = items.reduce((s, i) => s + i.subtotal, 0)

  const today = new Date().toISOString().split('T')[0]
  const { data: cashRegister } = await supabase
    .from('cash_registers').select('id')
    .eq('organization_id', orgId).eq('date', today).eq('status', 'open').maybeSingle()

  const { data: sale, error: saleError } = await supabase.from('sales')
    .insert({ organization_id: orgId, cash_register_id: cashRegister?.id ?? null, total, payment_method, notes: notes ?? null })
    .select().single()

  if (saleError) return NextResponse.json({ error: saleError.message }, { status: 500 })

  const saleItems = items.map(item => ({
    sale_id: sale.id, product_id: item.product_id ?? null,
    product_name: item.product_name, quantity: item.quantity,
    unit_price: item.unit_price, subtotal: item.subtotal,
  }))

  const { error: itemsError } = await supabase.from('sale_items').insert(saleItems)
  if (itemsError) return NextResponse.json({ error: itemsError.message }, { status: 500 })

  const productItems = items.filter(i => i.product_id)
  if (productItems.length > 0) {
    await Promise.all(productItems.map(async item => {
      await supabase.from('stock_movements').insert({
        organization_id: orgId, product_id: item.product_id,
        type: 'sale', quantity: -item.quantity, reason: `Venta ${sale.id.slice(0, 8)}`,
      })
      const { data: prod } = await supabase.from('products').select('current_stock').eq('id', item.product_id).single()
      if (prod) {
        await supabase.from('products')
          .update({ current_stock: Math.max(0, Number(prod.current_stock) - item.quantity) })
          .eq('id', item.product_id)
      }
    }))
  }

  return NextResponse.json({ ...sale, sale_items: saleItems }, { status: 201 })
}
