"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useOrg } from "@/lib/org-context";
import { Product, formatCurrency } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Plus } from "lucide-react";

type AjusteTipo = "in" | "out" | "adjustment";

export default function StockPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [ajustando, setAjustando] = useState<Product | null>(null);
  const [ajusteTipo, setAjusteTipo] = useState<AjusteTipo>("in");
  const [ajusteCantidad, setAjusteCantidad] = useState("");
  const [ajusteRazon, setAjusteRazon] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { org } = useOrg();

  const load = () => {
    setLoading(true);
    api.get<Product[]>("/api/stock", org).then(setProducts).finally(() => setLoading(false));
  };

  useEffect(load, [org]);

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.sku ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const lowStockCount = products.filter((p) => p.low_stock).length;

  const ajustar = async () => {
    if (!ajustando) return;
    const qty = parseFloat(ajusteCantidad);
    if (!qty || qty <= 0) return;
    setSubmitting(true);
    try {
      await api.post("/api/stock", { org,
        product_id: ajustando.id,
        type: ajusteTipo,
        quantity: qty,
        reason: ajusteRazon || undefined,
      });
      setAjustando(null);
      setAjusteCantidad("");
      setAjusteRazon("");
      load();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Stock / Inventario</h1>
          {lowStockCount > 0 && (
            <p className="text-sm text-orange-600">
              {lowStockCount} producto{lowStockCount > 1 ? "s" : ""} con stock bajo
            </p>
          )}
        </div>
        <Link href="/stock/productos">
          <Button className="gap-1">
            <Plus size={16} /> Gestionar productos
          </Button>
        </Link>
      </div>

      <div className="flex gap-3">
        <Input
          placeholder="Buscar por nombre o SKU..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Inventario actual</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-400">Cargando...</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead>Categoría</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Precio</TableHead>
                  <TableHead>Stock actual</TableHead>
                  <TableHead>Mín.</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="text-gray-500">{p.category ?? "—"}</TableCell>
                    <TableCell className="text-gray-400 text-xs">{p.sku ?? "—"}</TableCell>
                    <TableCell>{formatCurrency(Number(p.unit_price))}</TableCell>
                    <TableCell className="font-semibold">
                      {Number(p.current_stock)} {p.unit}
                    </TableCell>
                    <TableCell className="text-gray-400">{Number(p.min_stock)}</TableCell>
                    <TableCell>
                      {p.low_stock ? (
                        <Badge variant="destructive">Stock bajo</Badge>
                      ) : (
                        <Badge variant="secondary">OK</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Dialog
                        open={ajustando?.id === p.id}
                        onOpenChange={(open) => { if (!open) setAjustando(null); }}
                      >
                        <DialogTrigger
                          render={
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setAjustando(p)}
                            />
                          }
                        >
                          Ajustar
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Ajustar stock — {p.name}</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 pt-2">
                            <div>
                              <Label className="mb-1 block text-sm">Tipo de ajuste</Label>
                              <div className="flex gap-2">
                                {([
                                  { v: "in", l: "Entrada" },
                                  { v: "out", l: "Salida" },
                                  { v: "adjustment", l: "Ajuste total" },
                                ] as { v: AjusteTipo; l: string }[]).map(({ v, l }) => (
                                  <button
                                    key={v}
                                    onClick={() => setAjusteTipo(v)}
                                    className={`flex-1 py-1.5 text-xs rounded border font-medium transition-colors ${
                                      ajusteTipo === v
                                        ? "bg-indigo-600 text-white border-indigo-600"
                                        : "border-gray-200 text-gray-600"
                                    }`}
                                  >
                                    {l}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div>
                              <Label htmlFor="qty">
                                {ajusteTipo === "adjustment" ? "Nuevo stock total" : "Cantidad"}
                              </Label>
                              <Input
                                id="qty"
                                type="number"
                                placeholder="0"
                                value={ajusteCantidad}
                                onChange={(e) => setAjusteCantidad(e.target.value)}
                              />
                            </div>
                            <div>
                              <Label htmlFor="razon">Motivo (opcional)</Label>
                              <Input
                                id="razon"
                                placeholder="Ej: compra a proveedor, merma..."
                                value={ajusteRazon}
                                onChange={(e) => setAjusteRazon(e.target.value)}
                              />
                            </div>
                            <Button onClick={ajustar} disabled={submitting} className="w-full">
                              {submitting ? "Guardando..." : "Confirmar ajuste"}
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-gray-400 text-sm py-8">
                      Sin productos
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
