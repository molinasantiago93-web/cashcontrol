"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { api } from "@/lib/api";
import { useOrg } from "@/lib/org-context";
import { formatCurrency } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

interface MensualData {
  month: string;
  summary: {
    totalSales: number;
    totalExpenses: number;
    net: number;
    salesCount: number;
    avgTicket: number;
    workingDays: number;
  };
  byDay: { date: string; sales: number; expenses: number; net: number; salesCount: number }[];
  salesByPayment: Record<string, number>;
  expensesByCategory: Record<string, number>;
  byOrg?: {
    petshop: { sales: number; expenses: number };
    minimarket: { sales: number; expenses: number };
  };
}

const PAYMENT_MAP: Record<string, string> = {
  cash: "Efectivo", transfer: "Transferencia",
  qr: "QR", card: "Tarjeta", credito: "Crédito", debito: "Débito",
};

export default function ReportesPage() {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState<MensualData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { org } = useOrg();
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async (m: string, currentOrg: string) => {
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;

    setLoading(true);
    setData(null);
    setError(null);
    try {
      const result = await api.get<MensualData>(
        `/api/reportes?type=mensual&month=${m}`,
        currentOrg,
        signal
      );
      setData(result);
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setError(e instanceof Error ? e.message : "Error al cargar el reporte");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(month, org);
  }, [month, org, load]);

  const exportCSV = () => {
    if (!data) return;
    const rows = [
      ["Fecha", "Ventas", "Gastos", "Neto", "Cant. Ventas"],
      ...data.byDay.map(d => [d.date, d.sales, d.expenses, d.net, d.salesCount]),
    ];
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `reporte-${month}-${org}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-gray-900">
          Reportes — <span className="capitalize text-indigo-600">{org}</span>
        </h1>
        <div className="flex items-center gap-2">
          <Input
            type="month"
            value={month}
            onChange={e => setMonth(e.target.value)}
            className="w-40"
          />
          <Button
            onClick={() => load(month, org)}
            disabled={loading}
            variant="outline"
          >
            {loading ? "Cargando..." : "Actualizar"}
          </Button>
          {data && (
            <Button variant="outline" onClick={exportCSV}>
              Exportar CSV
            </Button>
          )}
        </div>
      </div>

      {loading && (
        <p className="text-sm text-gray-400">Cargando datos de {org} para {month}...</p>
      )}

      {!loading && error && (
        <div className="rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <span className="font-medium">Error:</span> {error}
        </div>
      )}

      {!loading && !error && !data && (
        <p className="text-sm text-gray-400">Sin datos para el período seleccionado.</p>
      )}

      {!loading && data && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-gray-500">Ventas del mes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-bold">{formatCurrency(data.summary.totalSales)}</p>
                <p className="text-xs text-gray-400">{data.summary.salesCount} transacciones</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-gray-500">Gastos del mes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-bold text-red-600">
                  {formatCurrency(data.summary.totalExpenses)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-gray-500">Neto del mes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className={`text-xl font-bold ${data.summary.net >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {formatCurrency(data.summary.net)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-gray-500">Ticket promedio</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-bold">{formatCurrency(data.summary.avgTicket)}</p>
                <p className="text-xs text-gray-400">{data.summary.workingDays} días con caja</p>
              </CardContent>
            </Card>
          </div>

          {/* Gráfico por día */}
          {data.byDay.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Ventas vs Gastos por día</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={data.byDay}>
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10 }}
                      tickFormatter={v => v.slice(8)}
                    />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip
                      formatter={v => formatCurrency(Number(v))}
                      labelFormatter={l => `Día ${l}`}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="sales" name="Ventas" fill="#6366f1" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="expenses" name="Gastos" fill="#f87171" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-10 text-center text-sm text-gray-400">
                Sin movimientos registrados en {month} para {org}.
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Por método de pago */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Ventas por método de pago</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {Object.keys(data.salesByPayment).length === 0 ? (
                  <p className="text-sm text-gray-400">Sin ventas</p>
                ) : (
                  <>
                    {Object.entries(data.salesByPayment).map(([m, v]) => (
                      <div key={m} className="flex justify-between text-sm">
                        <span className="text-gray-600">{PAYMENT_MAP[m] ?? m}</span>
                        <span className="font-medium">{formatCurrency(v)}</span>
                      </div>
                    ))}
                    <Separator />
                    <div className="flex justify-between font-bold text-sm">
                      <span>Total</span>
                      <span>{formatCurrency(data.summary.totalSales)}</span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Por categoría de gasto */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Gastos por categoría</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {Object.keys(data.expensesByCategory).length === 0 ? (
                  <p className="text-sm text-gray-400">Sin gastos</p>
                ) : (
                  <>
                    {Object.entries(data.expensesByCategory)
                      .sort(([, a], [, b]) => b - a)
                      .map(([cat, v]) => (
                        <div key={cat} className="flex justify-between text-sm">
                          <span className="text-gray-600 capitalize">{cat}</span>
                          <span className="font-medium text-red-600">{formatCurrency(v)}</span>
                        </div>
                      ))}
                    <Separator />
                    <div className="flex justify-between font-bold text-sm">
                      <span>Total</span>
                      <span className="text-red-600">{formatCurrency(data.summary.totalExpenses)}</span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Tabla por día */}
          {data.byDay.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Detalle por día</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-gray-500 border-b">
                        <th className="pb-2 font-medium">Fecha</th>
                        <th className="pb-2 font-medium text-right">Ventas</th>
                        <th className="pb-2 font-medium text-right">N° ventas</th>
                        <th className="pb-2 font-medium text-right">Gastos</th>
                        <th className="pb-2 font-medium text-right">Neto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.byDay.map(d => (
                        <tr key={d.date} className="border-b last:border-0">
                          <td className="py-2">{d.date}</td>
                          <td className="py-2 text-right">{formatCurrency(d.sales)}</td>
                          <td className="py-2 text-right text-gray-400">{d.salesCount}</td>
                          <td className="py-2 text-right text-red-500">{formatCurrency(d.expenses)}</td>
                          <td className={`py-2 text-right font-medium ${d.net >= 0 ? "text-green-600" : "text-red-600"}`}>
                            {formatCurrency(d.net)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t font-bold">
                        <td className="pt-2">Total</td>
                        <td className="pt-2 text-right">{formatCurrency(data.summary.totalSales)}</td>
                        <td className="pt-2 text-right text-gray-400">{data.summary.salesCount}</td>
                        <td className="pt-2 text-right text-red-500">{formatCurrency(data.summary.totalExpenses)}</td>
                        <td className={`pt-2 text-right ${data.summary.net >= 0 ? "text-green-600" : "text-red-600"}`}>
                          {formatCurrency(data.summary.net)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
