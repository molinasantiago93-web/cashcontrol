-- ============================================================
-- Migración 002: soporte multi-negocio
-- ============================================================

-- Actualizar organización existente a Petshop
UPDATE organizations
SET name = 'Petshop', slug = 'petshop', type = 'petshop'
WHERE id = '00000000-0000-0000-0000-000000000001';

-- Agregar Minimarket como segunda organización
INSERT INTO organizations (id, name, slug, type)
VALUES ('00000000-0000-0000-0000-000000000002', 'Minimarket', 'minimarket', 'minimarket')
ON CONFLICT (id) DO NOTHING;

-- Agregar campo centro_de_costo a expenses
-- (a qué negocio pertenece el gasto, puede diferir de la caja que paga)
ALTER TABLE expenses
  ADD COLUMN IF NOT EXISTS centro_de_costo TEXT; -- petshop | minimarket | personal | null

-- Actualizar categorías default: TEXT libre, sin restricción (ya es así)
-- Métodos de pago: ya son TEXT libre, se aceptan qr, credito, etc.

-- Tabla de proveedores
CREATE TABLE IF NOT EXISTS suppliers (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  contact_name    TEXT,
  phone           TEXT,
  category        TEXT,         -- tipo de productos
  usual_days      TEXT,         -- días habituales de entrega
  frequency       TEXT,         -- frecuencia habitual
  importance      INTEGER,      -- 1-10
  notes           TEXT,
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_suppliers_org ON suppliers(organization_id);

ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON suppliers USING (true);
