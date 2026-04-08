export type PaymentMethod = 'cash' | 'card' | 'transfer'
export type CashRegisterStatus = 'open' | 'closed'
export type StockMovementType = 'in' | 'out' | 'adjustment' | 'sale'
export type ProductUnit = 'unit' | 'kg' | 'lt'

export interface Organization {
  id: string
  name: string
  slug: string
  type: string
  plan: string
  created_at: string
}

export interface Product {
  id: string
  organization_id: string
  name: string
  category: string | null
  sku: string | null
  unit_price: number
  cost_price: number
  unit: ProductUnit
  current_stock: number
  min_stock: number
  active: boolean
  created_at: string
  updated_at: string
}

export interface CashRegister {
  id: string
  organization_id: string
  date: string
  opened_by: string | null
  closed_by: string | null
  opening_amount: number
  closing_amount: number | null
  status: CashRegisterStatus
  notes: string | null
  created_at: string
  updated_at: string
}

export interface Sale {
  id: string
  organization_id: string
  cash_register_id: string | null
  total: number
  payment_method: PaymentMethod
  notes: string | null
  created_at: string
  sale_items?: SaleItem[]
}

export interface SaleItem {
  id: string
  sale_id: string
  product_id: string | null
  product_name: string
  quantity: number
  unit_price: number
  subtotal: number
}

export interface Expense {
  id: string
  organization_id: string
  cash_register_id: string | null
  amount: number
  category: string
  description: string | null
  payment_method: PaymentMethod
  created_at: string
}

export interface StockMovement {
  id: string
  organization_id: string
  product_id: string
  type: StockMovementType
  quantity: number
  reason: string | null
  created_at: string
}
