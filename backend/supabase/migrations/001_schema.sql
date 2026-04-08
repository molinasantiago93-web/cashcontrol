-- ============================================================
-- CashFlow SaaS - Schema inicial
-- ============================================================

-- Extensiones
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ORGANIZATIONS (tenants)
-- ============================================================
CREATE TABLE organizations (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        TEXT NOT NULL,
  slug        TEXT UNIQUE NOT NULL,
  type        TEXT NOT NULL DEFAULT 'general', -- petshop | minimarket | general
  plan        TEXT NOT NULL DEFAULT 'free',    -- free | pro
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PRODUCTS / CATÁLOGO
-- ============================================================
CREATE TABLE products (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  category        TEXT,
  sku             TEXT,
  unit_price      NUMERIC(10,2) NOT NULL DEFAULT 0,
  cost_price      NUMERIC(10,2) NOT NULL DEFAULT 0,
  unit            TEXT NOT NULL DEFAULT 'unit', -- unit | kg | lt
  current_stock   NUMERIC(10,3) NOT NULL DEFAULT 0,
  min_stock       NUMERIC(10,3) NOT NULL DEFAULT 0,
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_org ON products(organization_id);
CREATE INDEX idx_products_active ON products(organization_id, active);

-- ============================================================
-- CASH REGISTERS (caja diaria)
-- ============================================================
CREATE TABLE cash_registers (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  date            DATE NOT NULL,
  opened_by       TEXT,
  closed_by       TEXT,
  opening_amount  NUMERIC(10,2) NOT NULL DEFAULT 0,
  closing_amount  NUMERIC(10,2),
  status          TEXT NOT NULL DEFAULT 'open', -- open | closed
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(organization_id, date)
);

CREATE INDEX idx_cash_registers_org_date ON cash_registers(organization_id, date DESC);

-- ============================================================
-- SALES (ventas)
-- ============================================================
CREATE TABLE sales (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cash_register_id UUID REFERENCES cash_registers(id),
  total            NUMERIC(10,2) NOT NULL DEFAULT 0,
  payment_method   TEXT NOT NULL DEFAULT 'cash', -- cash | card | transfer
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sales_org ON sales(organization_id);
CREATE INDEX idx_sales_org_date ON sales(organization_id, created_at DESC);
CREATE INDEX idx_sales_register ON sales(cash_register_id);

-- ============================================================
-- SALE ITEMS
-- ============================================================
CREATE TABLE sale_items (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sale_id     UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id  UUID REFERENCES products(id),
  product_name TEXT NOT NULL, -- snapshot del nombre por si se elimina el producto
  quantity    NUMERIC(10,3) NOT NULL,
  unit_price  NUMERIC(10,2) NOT NULL,
  subtotal    NUMERIC(10,2) NOT NULL
);

CREATE INDEX idx_sale_items_sale ON sale_items(sale_id);

-- ============================================================
-- EXPENSES (gastos)
-- ============================================================
CREATE TABLE expenses (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cash_register_id UUID REFERENCES cash_registers(id),
  amount           NUMERIC(10,2) NOT NULL,
  category         TEXT NOT NULL DEFAULT 'otros', -- proveedor | servicios | personal | otros
  description      TEXT,
  payment_method   TEXT NOT NULL DEFAULT 'cash', -- cash | card | transfer
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_expenses_org ON expenses(organization_id);
CREATE INDEX idx_expenses_org_date ON expenses(organization_id, created_at DESC);

-- ============================================================
-- STOCK MOVEMENTS
-- ============================================================
CREATE TABLE stock_movements (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  product_id      UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  type            TEXT NOT NULL, -- in | out | adjustment | sale
  quantity        NUMERIC(10,3) NOT NULL, -- positivo = entrada, negativo = salida
  reason          TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stock_movements_org ON stock_movements(organization_id);
CREATE INDEX idx_stock_movements_product ON stock_movements(product_id);

-- ============================================================
-- FUNCIÓN updated_at automático
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_cash_registers_updated_at
  BEFORE UPDATE ON cash_registers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- RLS (preparado para cuando se agregue auth)
-- ============================================================
ALTER TABLE organizations    ENABLE ROW LEVEL SECURITY;
ALTER TABLE products         ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_registers   ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales            ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items       ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses         ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements  ENABLE ROW LEVEL SECURITY;

-- Por ahora: política permisiva (el backend usa service_role que bypasea RLS)
-- Cuando se agregue auth se reemplaza esto por políticas por organization_id
CREATE POLICY "service_role_all" ON organizations    USING (true);
CREATE POLICY "service_role_all" ON products         USING (true);
CREATE POLICY "service_role_all" ON cash_registers   USING (true);
CREATE POLICY "service_role_all" ON sales            USING (true);
CREATE POLICY "service_role_all" ON sale_items       USING (true);
CREATE POLICY "service_role_all" ON expenses         USING (true);
CREATE POLICY "service_role_all" ON stock_movements  USING (true);

-- ============================================================
-- SEED: organización demo
-- ============================================================
INSERT INTO organizations (id, name, slug, type)
VALUES ('00000000-0000-0000-0000-000000000001', 'Mi Negocio', 'mi-negocio', 'general');
