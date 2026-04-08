"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useOrg } from "@/lib/org-context";
import { formatCurrency, formatDate } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { TrendingUp, TrendingDown, Wallet, ShoppingBag, AlertTriangle } from "lucide-react";

interface CashRegister { id: string; status: string; date: string; organization_id: string }
interface DashboardData {
  today: string;
  cashRegisters: CashRegister[];
  kpis: { totalSalesDay: number; totalExpensesDay: number; netDay: number; avgTicket: number; salesCount: number };
  byPayment: Record<string, number>;
  byOrg: { petshop: { sales: number; expenses: number }; minimarket: { sales: number; expenses: number } };
  chartData: { date: string; sales: number; expenses: number }[];
  lowStock: { id: string; name: string; current_stock: number; min_stock: number; organization_id: string }[];
}

const PAYMENT_MAP: Record<string, string> = { cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia", qr: "QR", credito: "Crédito" };

export default function DashboardPage() {
  const { org } = useOrg();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api.get<DashboardData>("/api/dashboard", org)
      .then(setData).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, [org]);

  if (loading) return <div className="text-gray-500">Cargando...</div>;
  if (error) return <div className="text-red-500">Error: {error}</div>;
  if (!data) return null;

  const { kpis, cashRegisters, chartData, lowStock, byPayment } = data;
  const cajaHoy = cashRegisters[0];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">{formatDate(data.today)}</span>
          <Badge variant={cajaHoy?.status === "open" ? "default" : "secondary"}>
            Caja {cajaHoy?.status === "open" ? "abierta" : "cerrada"}
          </Badge>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-gray-500 font-medium flex items-center gap-1">
              <TrendingUp size={14} className="text-green-500" /> Ventas hoy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(kpis.totalSalesDay)}</p>
            <p className="text-xs text-gray-400">{kpis.salesCount} transacciones</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-gray-500 font-medium flex items-center gap-1">
              <TrendingDown size={14} className="text-red-500" /> Gastos hoy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(kpis.totalExpensesDay)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-gray-500 font-medium flex items-center gap-1">
              <Wallet size={14} className="text-indigo-500" /> Neto hoy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-2xl font-bold ${kpis.netDay >= 0 ? "text-green-600" : "text-red-600"}`}>
              {formatCurrency(kpis.netDay)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-gray-500 font-medium flex items-center gap-1">
              <ShoppingBag size={14} className="text-orange-500" /> Ticket promedio
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(kpis.avgTicket)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Gráfico */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">Ventas vs Gastos — últimos 30 días</CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">Sin datos aún</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chartData}>
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={v => v.slice(5)} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={v => formatCurrency(Number(v))} labelFormatter={l => `Día ${l}`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="sales" name="Ventas" fill="#6366f1" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="expenses" name="Gastos" fill="#f87171" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          {/* Por método de pago */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Por método de pago — hoy</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.keys(byPayment).length === 0 ? (
                <p className="text-sm text-gray-400">Sin ventas hoy</p>
              ) : (
                Object.entries(byPayment).map(([method, amount]) => (
                  <div key={method} className="flex justify-between text-sm">
                    <span className="text-gray-600">{PAYMENT_MAP[method] ?? method}</span>
                    <span className="font-medium">{formatCurrency(amount)}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Stock bajo */}
          {lowStock.length > 0 && (
            <Card className="border-orange-200 bg-orange-50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-1 text-orange-700">
                  <AlertTriangle size={14} /> Stock bajo ({lowStock.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                {lowStock.slice(0, 5).map(p => (
                  <div key={p.id} className="flex justify-between text-xs">
                    <span className="text-orange-800 truncate max-w-[120px]">{p.name}</span>
                    <span className="text-orange-600 font-medium">{Number(p.current_stock)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
