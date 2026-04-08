"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useOrg } from "@/lib/org-context";
import { CashRegister, Sale, Expense, formatCurrency, formatTime, PAYMENT_LABELS } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface CajaData {
  cashRegister: CashRegister | null;
  sales: Sale[];
  expenses: Expense[];
}

export default function CajaPage() {
  const [data, setData] = useState<CajaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [openingAmount, setOpeningAmount] = useState("");
  const [closingAmount, setClosingAmount] = useState("");
  const { org } = useOrg();

  const load = () => {
    setLoading(true);
    api
      .get<CajaData>("/api/caja", org)
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(load, [org]);

  const abrir = async () => {
    setSubmitting(true);
    try {
      await api.post("/api/caja", { action: "abrir", opening_amount: parseFloat(openingAmount) || 0, org }, org);
      load();
    } finally {
      setSubmitting(false);
    }
  };

  const cerrar = async () => {
    if (!data?.cashRegister) return;
    setSubmitting(true);
    try {
      await api.post("/api/caja", {
        action: "cerrar",
        id: data.cashRegister.id,
        closing_amount: parseFloat(closingAmount) || 0,
        org,
      }, org);
      load();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="text-gray-500">Cargando...</div>;

  const cr = data?.cashRegister;
  const totalSales = (data?.sales ?? []).reduce((s, v) => s + Number(v.total), 0);
  const totalExpenses = (data?.expenses ?? []).reduce((s, v) => s + Number(v.amount), 0);
  const expectedCash =
    cr ? Number(cr.opening_amount) + totalSales - totalExpenses : 0;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Caja diaria</h1>

      {/* Estado de caja */}
      {!cr ? (
        <Card className="max-w-sm">
          <CardHeader>
            <CardTitle className="text-base">Abrir caja</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="opening">Monto inicial (efectivo)</Label>
              <Input
                id="opening"
                type="number"
                placeholder="0.00"
                value={openingAmount}
                onChange={(e) => setOpeningAmount(e.target.value)}
              />
            </div>
            <Button onClick={abrir} disabled={submitting} className="w-full">
              {submitting ? "Abriendo..." : "Abrir caja"}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Resumen caja */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                Estado de caja
                <Badge variant={cr.status === "open" ? "default" : "secondary"}>
                  {cr.status === "open" ? "Abierta" : "Cerrada"}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Apertura</span>
                <span className="font-medium">{formatCurrency(Number(cr.opening_amount))}</span>
              </div>
              <div className="flex justify-between text-green-600">
                <span>+ Ventas</span>
                <span className="font-medium">{formatCurrency(totalSales)}</span>
              </div>
              <div className="flex justify-between text-red-500">
                <span>- Gastos</span>
                <span className="font-medium">{formatCurrency(totalExpenses)}</span>
              </div>
              <Separator />
              <div className="flex justify-between font-bold">
                <span>Efectivo esperado</span>
                <span>{formatCurrency(expectedCash)}</span>
              </div>

              {cr.status === "open" && (
                <div className="pt-2 space-y-2">
                  <Label htmlFor="closing">Efectivo contado al cierre</Label>
                  <Input
                    id="closing"
                    type="number"
                    placeholder="0.00"
                    value={closingAmount}
                    onChange={(e) => setClosingAmount(e.target.value)}
                  />
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={cerrar}
                    disabled={submitting}
                  >
                    {submitting ? "Cerrando..." : "Cerrar caja"}
                  </Button>
                </div>
              )}

              {cr.status === "closed" && cr.closing_amount != null && (
                <div className="flex justify-between text-sm pt-1">
                  <span className="text-gray-500">Diferencia</span>
                  <span
                    className={
                      Number(cr.closing_amount) - expectedCash >= 0
                        ? "text-green-600 font-medium"
                        : "text-red-500 font-medium"
                    }
                  >
                    {formatCurrency(Number(cr.closing_amount) - expectedCash)}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Ventas del turno */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Ventas del turno</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-72 overflow-y-auto">
              {data?.sales.length === 0 ? (
                <p className="text-sm text-gray-400">Sin ventas</p>
              ) : (
                data?.sales.map((s) => (
                  <div key={s.id} className="flex justify-between text-sm border-b pb-1">
                    <div>
                      <span className="text-gray-500 text-xs">{formatTime(s.created_at)}</span>
                      <span className="ml-2 text-xs text-gray-400">
                        {PAYMENT_LABELS[s.payment_method]}
                      </span>
                    </div>
                    <span className="font-medium">{formatCurrency(Number(s.total))}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Gastos del turno */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Gastos del turno</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-72 overflow-y-auto">
              {data?.expenses.length === 0 ? (
                <p className="text-sm text-gray-400">Sin gastos</p>
              ) : (
                data?.expenses.map((e) => (
                  <div key={e.id} className="flex justify-between text-sm border-b pb-1">
                    <div>
                      <span className="text-gray-500 text-xs">{formatTime(e.created_at)}</span>
                      <span className="ml-2 text-xs capitalize text-gray-400">{e.category}</span>
                    </div>
                    <span className="font-medium text-red-500">{formatCurrency(Number(e.amount))}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
