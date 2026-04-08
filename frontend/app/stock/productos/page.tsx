"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useOrg } from "@/lib/org-context";
import { Product, formatCurrency } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Plus, Pencil, Trash2 } from "lucide-react";

type ProductUnit = "unit" | "kg" | "lt";

interface ProductForm {
  name: string;
  category: string;
  sku: string;
  unit_price: string;
  cost_price: string;
  unit: ProductUnit;
  current_stock: string;
  min_stock: string;
}

const emptyForm = (): ProductForm => ({
  name: "", category: "", sku: "", unit_price: "", cost_price: "",
  unit: "unit", current_stock: "0", min_stock: "0",
});

export default function ProductosPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { org } = useOrg();

  const load = () => {
    setLoading(true);
    api.get<Product[]>("/api/productos", org).then(setProducts).finally(() => setLoading(false));
  };

  useEffect(load, [org]);

  const openCreate = () => { setEditing(null); setForm(emptyForm()); setError(null); setOpen(true); };
  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name, category: p.category ?? "", sku: p.sku ?? "",
      unit_price: String(p.unit_price), cost_price: String(p.cost_price),
      unit: p.unit, current_stock: String(p.current_stock), min_stock: String(p.min_stock),
    });
    setError(null);
    setOpen(true);
  };

  const f = (k: keyof ProductForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [k]: e.target.value }));

  const guardar = async () => {
    if (!form.name || !form.unit_price) { setError("Nombre y precio son requeridos"); return; }
    setSubmitting(true);
    setError(null);
    const payload = {
      name: form.name,
      category: form.category || undefined,
      sku: form.sku || undefined,
      unit_price: parseFloat(form.unit_price),
      cost_price: parseFloat(form.cost_price) || 0,
      unit: form.unit,
      current_stock: parseFloat(form.current_stock) || 0,
      min_stock: parseFloat(form.min_stock) || 0,
    };
    try {
      if (editing) {
        await api.put(`/api/productos?id=${editing.id}`, { ...payload, org }, org);
      } else {
        await api.post("/api/productos", { ...payload, org }, org);
      }
      setOpen(false);
      load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setSubmitting(false);
    }
  };

  const eliminar = async (id: string) => {
    if (!confirm("¿Desactivar este producto?")) return;
    await api.delete(`/api/productos?id=${id}`, org);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Productos</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger
            render={<Button onClick={openCreate} className="gap-1" />}
          >
            <Plus size={16} /> Nuevo producto
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editing ? "Editar producto" : "Nuevo producto"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Label htmlFor="name">Nombre *</Label>
                  <Input id="name" value={form.name} onChange={f("name")} />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="cat">Categoría</Label>
                  <Input id="cat" value={form.category} onChange={f("category")} placeholder="Ej: Alimentos" />
                </div>
                <div>
                  <Label htmlFor="price">Precio venta *</Label>
                  <Input id="price" type="number" value={form.unit_price} onChange={f("unit_price")} />
                </div>
                <div>
                  <Label htmlFor="cost">Costo</Label>
                  <Input id="cost" type="number" value={form.cost_price} onChange={f("cost_price")} />
                </div>
                <div>
                  <Label htmlFor="stock">Stock inicial</Label>
                  <Input id="stock" type="number" value={form.current_stock} onChange={f("current_stock")} />
                </div>
                <div>
                  <Label htmlFor="min">Stock mínimo</Label>
                  <Input id="min" type="number" value={form.min_stock} onChange={f("min_stock")} />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="unit">Unidad</Label>
                  <select
                    id="unit"
                    value={form.unit}
                    onChange={f("unit")}
                    className="w-full border rounded-md px-3 py-2 text-sm bg-white"
                  >
                    <option value="unit">Unidad</option>
                    <option value="kg">Kilogramo (kg)</option>
                    <option value="lt">Litro (lt)</option>
                  </select>
                </div>
              </div>
              {error && <p className="text-xs text-red-500">{error}</p>}
              <Button onClick={guardar} disabled={submitting} className="w-full">
                {submitting ? "Guardando..." : editing ? "Guardar cambios" : "Crear producto"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Todos los productos</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-400">Cargando...</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Categoría</TableHead>
                  <TableHead>Precio</TableHead>
                  <TableHead>Costo</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Mín.</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="text-gray-500">{p.category ?? "—"}</TableCell>
                    <TableCell>{formatCurrency(Number(p.unit_price))}</TableCell>
                    <TableCell>{formatCurrency(Number(p.cost_price))}</TableCell>
                    <TableCell className="font-semibold">{Number(p.current_stock)} {p.unit}</TableCell>
                    <TableCell className="text-gray-400">{Number(p.min_stock)}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(p)}>
                          <Pencil size={13} />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => eliminar(p.id)} className="text-red-400 hover:text-red-600">
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {products.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-gray-400 text-sm py-8">
                      Sin productos. Creá el primero.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
