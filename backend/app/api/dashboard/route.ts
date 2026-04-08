import { NextRequest, NextResponse } from 'next/server'
import { supabase, resolveOrgId, allOrgIds } from '@/lib/supabase'

export async function GET(req: NextRequest) {
  const orgParam = req.nextUrl.searchParams.get('org')
  const orgIds = orgParam ? [resolveOrgId(orgParam)] : allOrgIds()
  const today = new Date().toISOString().split('T')[0]
  const startOfMonth = today.slice(0, 7) + '-01'

  const [salesDay, salesMonth, expensesDay, expensesMonth, cashRegisters, lowStock] =
    await Promise.all([
      supabase.from('sales').select('total, payment_method, organization_id')
        .in('organization_id', orgIds)
        .gte('created_at', today + 'T00:00:00').lte('created_at', today + 'T23:59:59'),

      supabase.from('sales').select('total, created_at, organization_id')
        .in('organization_id', orgIds)
        .gte('created_at', startOfMonth + 'T00:00:00'),

      supabase.from('expenses').select('amount, category, organization_id, centro_de_costo')
        .in('organization_id', orgIds)
        .gte('created_at', today + 'T00:00:00').lte('created_at', today + 'T23:59:59'),

      supabase.from('expenses').select('amount, created_at, organization_id')
        .in('organization_id', orgIds)
        .gte('created_at', startOfMonth + 'T00:00:00'),

      supabase.from('cash_registers').select('*')
        .in('organization_id', orgIds).eq('date', today),

      supabase.from('products').select('id, name, current_stock, min_stock, organization_id')
        .in('organization_id', orgIds).eq('active', true),
    ])

  const totalSalesDay = (salesDay.data ?? []).reduce((s, r) => s + Number(r.total), 0)
  const totalExpensesDay = (expensesDay.data ?? []).reduce((s, r) => s + Number(r.amount), 0)
  const salesCount = salesDay.data?.length ?? 0
  const avgTicket = salesCount > 0 ? totalSalesDay / salesCount : 0

  // Gráfico por día del mes
  const byDay: Record<string, { sales: number; expenses: number }> = {}
  for (const s of salesMonth.data ?? []) {
    const d = s.created_at.slice(0, 10)
    if (!byDay[d]) byDay[d] = { sales: 0, expenses: 0 }
    byDay[d].sales += Number(s.total)
  }
  for (const e of expensesMonth.data ?? []) {
    const d = e.created_at.slice(0, 10)
    if (!byDay[d]) byDay[d] = { sales: 0, expenses: 0 }
    byDay[d].expenses += Number(e.amount)
  }
  const chartData = Object.entries(byDay)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, vals]) => ({ date, ...vals }))

  const byPayment = (salesDay.data ?? []).reduce<Record<string, number>>((acc, s) => {
    acc[s.payment_method] = (acc[s.payment_method] ?? 0) + Number(s.total)
    return acc
  }, {})

  // Por negocio
  const byOrg = {
    petshop: {
      sales: (salesDay.data ?? []).filter(s => s.organization_id === resolveOrgId('petshop')).reduce((s, r) => s + Number(r.total), 0),
      expenses: (expensesDay.data ?? []).filter(e => e.organization_id === resolveOrgId('petshop')).reduce((s, r) => s + Number(r.amount), 0),
    },
    minimarket: {
      sales: (salesDay.data ?? []).filter(s => s.organization_id === resolveOrgId('minimarket')).reduce((s, r) => s + Number(r.total), 0),
      expenses: (expensesDay.data ?? []).filter(e => e.organization_id === resolveOrgId('minimarket')).reduce((s, r) => s + Number(r.amount), 0),
    },
  }

  const actualLowStock = (lowStock.data ?? []).filter(p => Number(p.current_stock) <= Number(p.min_stock))

  return NextResponse.json({
    today,
    cashRegisters: cashRegisters.data ?? [],
    kpis: { totalSalesDay, totalExpensesDay, netDay: totalSalesDay - totalExpensesDay, avgTicket, salesCount },
    byPayment,
    byOrg,
    chartData,
    lowStock: actualLowStock,
  })
}
