import { NextRequest, NextResponse } from 'next/server'
import { supabase, resolveOrgId, allOrgIds } from '@/lib/supabase'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const type = searchParams.get('type') ?? 'mensual'
  const orgParam = searchParams.get('org')
  const orgIds = orgParam ? [resolveOrgId(orgParam)] : allOrgIds()

  if (type === 'diario') {
    const date = searchParams.get('date') ?? new Date().toISOString().split('T')[0]

    const [sales, expenses] = await Promise.all([
      supabase.from('sales').select('*, sale_items(*)')
        .in('organization_id', orgIds)
        .gte('created_at', date + 'T00:00:00').lte('created_at', date + 'T23:59:59')
        .order('created_at', { ascending: false }),
      supabase.from('expenses').select('*')
        .in('organization_id', orgIds)
        .gte('created_at', date + 'T00:00:00').lte('created_at', date + 'T23:59:59')
        .order('created_at', { ascending: false }),
    ])

    const totalSales = (sales.data ?? []).reduce((s, r) => s + Number(r.total), 0)
    const totalExpenses = (expenses.data ?? []).reduce((s, r) => s + Number(r.amount), 0)

    const salesByPayment = (sales.data ?? []).reduce<Record<string, number>>((acc, s) => {
      acc[s.payment_method] = (acc[s.payment_method] ?? 0) + Number(s.total); return acc
    }, {})
    const expensesByCategory = (expenses.data ?? []).reduce<Record<string, number>>((acc, e) => {
      acc[e.category] = (acc[e.category] ?? 0) + Number(e.amount); return acc
    }, {})

    return NextResponse.json({
      date,
      summary: { totalSales, totalExpenses, net: totalSales - totalExpenses, salesCount: sales.data?.length ?? 0, avgTicket: sales.data?.length ? totalSales / sales.data.length : 0 },
      salesByPayment, expensesByCategory,
      sales: sales.data ?? [], expenses: expenses.data ?? [],
    })
  }

  if (type === 'mensual') {
    const month = searchParams.get('month') ?? new Date().toISOString().slice(0, 7)

    // Calcular inicio y fin real del mes (evita fecha inválida como 2026-04-31)
    const [year, mon] = month.split('-').map(Number)
    const start = `${month}-01T00:00:00`
    // Primer día del mes siguiente - 1ms
    const nextMonth = mon === 12
      ? `${year + 1}-01-01T00:00:00`
      : `${year}-${String(mon + 1).padStart(2, '0')}-01T00:00:00`

    const [sales, expenses, cashRegisters] = await Promise.all([
      supabase.from('sales').select('total, payment_method, created_at, organization_id')
        .in('organization_id', orgIds)
        .gte('created_at', start).lt('created_at', nextMonth),
      supabase.from('expenses').select('amount, category, created_at, organization_id, centro_de_costo')
        .in('organization_id', orgIds)
        .gte('created_at', start).lt('created_at', nextMonth),
      supabase.from('cash_registers').select('date, status, opening_amount, closing_amount, organization_id')
        .in('organization_id', orgIds)
        .gte('date', `${month}-01`).lt('date', nextMonth.slice(0, 10)).order('date'),
    ])

    const totalSales = (sales.data ?? []).reduce((s, r) => s + Number(r.total), 0)
    const totalExpenses = (expenses.data ?? []).reduce((s, r) => s + Number(r.amount), 0)

    const byDay: Record<string, { sales: number; expenses: number; salesCount: number }> = {}
    for (const s of sales.data ?? []) {
      const d = s.created_at.slice(0, 10)
      if (!byDay[d]) byDay[d] = { sales: 0, expenses: 0, salesCount: 0 }
      byDay[d].sales += Number(s.total); byDay[d].salesCount++
    }
    for (const e of expenses.data ?? []) {
      const d = e.created_at.slice(0, 10)
      if (!byDay[d]) byDay[d] = { sales: 0, expenses: 0, salesCount: 0 }
      byDay[d].expenses += Number(e.amount)
    }
    const byDayArray = Object.entries(byDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vals]) => ({ date, ...vals, net: vals.sales - vals.expenses }))

    const expensesByCategory = (expenses.data ?? []).reduce<Record<string, number>>((acc, e) => {
      acc[e.category] = (acc[e.category] ?? 0) + Number(e.amount); return acc
    }, {})
    const salesByPayment = (sales.data ?? []).reduce<Record<string, number>>((acc, s) => {
      acc[s.payment_method] = (acc[s.payment_method] ?? 0) + Number(s.total); return acc
    }, {})

    // Por negocio
    const petshopId = resolveOrgId('petshop')
    const minimarketId = resolveOrgId('minimarket')
    const byOrg = {
      petshop: {
        sales: (sales.data ?? []).filter(s => s.organization_id === petshopId).reduce((s, r) => s + Number(r.total), 0),
        expenses: (expenses.data ?? []).filter(e => e.organization_id === petshopId).reduce((s, r) => s + Number(r.amount), 0),
      },
      minimarket: {
        sales: (sales.data ?? []).filter(s => s.organization_id === minimarketId).reduce((s, r) => s + Number(r.total), 0),
        expenses: (expenses.data ?? []).filter(e => e.organization_id === minimarketId).reduce((s, r) => s + Number(r.amount), 0),
      },
    }

    return NextResponse.json({
      month,
      summary: { totalSales, totalExpenses, net: totalSales - totalExpenses, salesCount: sales.data?.length ?? 0, avgTicket: sales.data?.length ? totalSales / sales.data.length : 0, workingDays: cashRegisters.data?.length ?? 0 },
      byDay: byDayArray, salesByPayment, expensesByCategory, byOrg,
      cashRegisters: cashRegisters.data ?? [],
    })
  }

  return NextResponse.json({ error: 'type debe ser "diario" o "mensual"' }, { status: 400 })
}
