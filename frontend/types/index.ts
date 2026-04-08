export type PaymentMethod = 'cash' | 'card' | 'transfer'
export type CashRegisterStatus = 'open' | 'closed'
export type ProductUnit = 'unit' | 'kg' | 'lt'

export interface Product {
  id: string
  name: string
  category: string | null
  sku: string | null
  unit_price: number
  cost_price: number
  unit: ProductUnit
  current_stock: number
  min_stock: number
  active: boolean
  low_stock?: boolean
}

export interface CashRegister {
  id: string
  date: string
  opened_by: string | null
  closed_by: string | null
  opening_amount: number
  closing_amount: number | null
  status: CashRegisterStatus
  notes: string | null
}

export interface SaleItem {
  id?: string
  product_id: string | null
  product_name: string
  quantity: number
  unit_price: number
  subtotal: number
}

export interface Sale {
  id: string
  total: number
  payment_method: PaymentMethod
  notes: string | null
  created_at: string
  sale_items?: SaleItem[]
}

export interface Expense {
  id: string
  amount: number
  category: string
  description: string | null
  payment_method: PaymentMethod
  created_at: string
}

export interface DashboardData {
  today: string
  cashRegister: CashRegister | null
  kpis: {
    totalSalesDay: number
    totalExpensesDay: number
    netDay: number
    avgTicket: number
    salesCount: number
  }
  byPayment: Record<string, number>
  chartData: { date: string; sales: number; expenses: number }[]
  lowStock: Pick<Product, 'id' | 'name' | 'current_stock' | 'min_stock'>[]
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
}

export const EXPENSE_CATEGORIES = ['proveedor', 'servicios', 'personal', 'otros']

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(amount)
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })
}

export function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}
