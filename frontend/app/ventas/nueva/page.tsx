"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useOrg } from "@/lib/org-context";
import { Product, SaleItem, formatCurrency } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Trash2, Plus, Minus } from "lucide-react";

type PaymentMethod = "cash" | "card" | "transfer";

export default function NuevaVentaPage() {
  const router = useRouter();
  const { org } = useOrg();
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<Product[]>("/api/productos", org).then(setProducts);
  }, [org]);

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.sku ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const addToCart = (p: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product_id === p.id);
      if (existing) {
        return prev.map((i) =>
          i.product_id === p.id
            ? { ...i, quantity: i.quantity + 1, subtotal: (i.quantity + 1) * i.unit_price }
            : i
        );
      }
      return [
        ...prev,
        {
          product_id: p.id,
          product_name: p.name,
          quantity: 1,
          unit_price: Number(p.unit_price),
          subtotal: Number(p.unit_price),
        },
      ];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.product_id === productId
            ? {
                ...i,
                quantity: Math.max(0, i.quantity + delta),
                subtotal: Math.max(0, i.quantity + delta) * i.unit_price,
              }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const removeItem = (productId: string) =>
    setCart((prev) => prev.filter((i) => i.product_id !== productId));

  const total = cart.reduce((s, i) => s + i.subtotal, 0);

  const confirmar = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.post("/api/ventas", { items: cart, payment_method: paymentMethod, org }, org);
      router.push("/ventas");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al registrar la venta");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Nueva venta</h1>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Catálogo */}
        <div className="lg:col-span-3 space-y-3">
          <Input
            placeholder="Buscar producto por nombre o SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2 max-h-[60vh] overflow-y-auto pr-1">
            {filtered.map((p) => (
              <button
                key={p.id}
                onClick={() => addToCart(p)}
                className="text-left p-3 border rounded-lg bg-white hover:border-indigo-300 hover:bg-indigo-50 transition-colors"
              >
                <p className="font-medium text-sm text-gray-900 truncate">{p.name}</p>
                <p className="text-xs text-gray-500">{p.category ?? "—"}</p>
                <p className="text-indigo-600 font-semibold text-sm mt-1">
                  {formatCurrency(Number(p.unit_price))}
                </p>
                {Number(p.current_stock) <= Number(p.min_stock) && (
                  <Badge variant="destructive" className="text-xs mt-1">Stock bajo</Badge>
                )}
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="col-span-2 text-sm text-gray-400 text-center py-8">Sin resultados</p>
            )}
          </div>
        </div>

        {/* Carrito */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">Carrito</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {cart.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">Seleccioná productos</p>
            ) : (
              <>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {cart.map((item) => (
                    <div key={item.product_id} className="flex items-center gap-2 text-sm">
                      <div className="flex-1 min-w-0">
                        <p className="truncate font-medium text-gray-800">{item.product_name}</p>
                        <p className="text-xs text-gray-400">{formatCurrency(item.unit_price)} c/u</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => updateQty(item.product_id!, -1)}
                          className="p-0.5 rounded hover:bg-gray-100"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-6 text-center font-medium">{item.quantity}</span>
                        <button
                          onClick={() => updateQty(item.product_id!, 1)}
                          className="p-0.5 rounded hover:bg-gray-100"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <span className="w-20 text-right font-medium">
                        {formatCurrency(item.subtotal)}
                      </span>
                      <button
                        onClick={() => removeItem(item.product_id!)}
                        className="text-gray-400 hover:text-red-500"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>

                <Separator />
                <div className="flex justify-between font-bold text-base">
                  <span>Total</span>
                  <span>{formatCurrency(total)}</span>
                </div>

                {/* Método de pago */}
                <div>
                  <Label className="text-xs text-gray-500 mb-1 block">Método de pago</Label>
                  <div className="flex gap-2">
                    {(["cash", "card", "transfer"] as PaymentMethod[]).map((m) => (
                      <button
                        key={m}
                        onClick={() => setPaymentMethod(m)}
                        className={`flex-1 py-1.5 text-xs rounded border font-medium transition-colors ${
                          paymentMethod === m
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "border-gray-200 text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        {m === "cash" ? "Efectivo" : m === "card" ? "Tarjeta" : "Transfer."}
                      </button>
                    ))}
                  </div>
                </div>

                {error && <p className="text-xs text-red-500">{error}</p>}

                <Button onClick={confirmar} disabled={submitting} className="w-full">
                  {submitting ? "Registrando..." : "Confirmar venta"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
