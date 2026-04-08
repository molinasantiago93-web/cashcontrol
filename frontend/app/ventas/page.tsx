"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useOrg } from "@/lib/org-context";
import { Sale, formatCurrency, formatTime, PAYMENT_LABELS } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus } from "lucide-react";

export default function VentasPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const { org } = useOrg();

  useEffect(() => {
    setLoading(true);
    api
      .get<{ data: Sale[]; count: number }>("/api/ventas", org)
      .then((r) => { setSales(r.data); setCount(r.count); })
      .finally(() => setLoading(false));
  }, [org]);

  const total = sales.reduce((s, v) => s + Number(v.total), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ventas</h1>
          <p className="text-sm text-gray-500">{count} ventas hoy · Total: {formatCurrency(total)}</p>
        </div>
        <Link href="/ventas/nueva">
          <Button className="gap-1">
            <Plus size={16} /> Nueva venta
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Ventas de hoy</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-400">Cargando...</p>
          ) : sales.length === 0 ? (
            <p className="text-sm text-gray-400">Sin ventas registradas hoy.</p>
          ) : (
            <div className="space-y-3">
              {sales.map((s) => (
                <div key={s.id} className="flex items-start justify-between border-b pb-3">
                  <div>
                    <p className="text-sm font-medium text-gray-800">
                      {formatCurrency(Number(s.total))}
                    </p>
                    <p className="text-xs text-gray-400">
                      {formatTime(s.created_at)} · {PAYMENT_LABELS[s.payment_method]}
                    </p>
                    {s.sale_items && s.sale_items.length > 0 && (
                      <p className="text-xs text-gray-500 mt-0.5">
                        {s.sale_items.map((i) => `${i.product_name} x${i.quantity}`).join(", ")}
                      </p>
                    )}
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {PAYMENT_LABELS[s.payment_method]}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
