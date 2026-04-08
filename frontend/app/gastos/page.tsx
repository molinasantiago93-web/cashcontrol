"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useOrg, OrgSlug } from "@/lib/org-context";
import { Expense, formatCurrency, formatTime, PAYMENT_LABELS } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Trash2 } from "lucide-react";

type PaymentMethod = "cash" | "card" | "transfer" | "qr" | "credito";

interface CategoryGroup {
  label: string;
  items: string[];
}

const CATEGORY_GROUPS_BY_ORG: Record<OrgSlug, CategoryGroup[]> = {
  petshop: [
    {
      label: "Compras a proveedores",
      items: [
        "alimentos balanceados",
        "alimentos medicados",
        "accesorios mascotas",
        "snacks mascotas",
        "arenas",
        "ropa mascotas",
      ],
    },
    {
      label: "Gastos operativos",
      items: [
        "sueldos / personal",
        "servicios (luz, gas, internet)",
        "alquiler",
        "descartables / packaging",
        "mantenimiento",
        "gastos personales",
        "otros",
      ],
    },
  ],
  minimarket: [
    {
      label: "Compras a proveedores",
      items: [
        "almacén / secos",
        "bebidas sin alcohol",
        "cervezas / alcohol",
        "panificados",
        "golosinas / chocolates",
        "lácteos / fiambres",
        "limpieza / higiene",
        "cigarrillos",
        "helados / congelados",
        "leña / carbón",
      ],
    },
    {
      label: "Gastos operativos",
      items: [
        "sueldos / personal",
        "servicios (luz, gas, internet)",
        "alquiler",
        "descartables / packaging",
        "mantenimiento",
        "gastos personales",
        "otros",
      ],
    },
  ],
};

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Efectivo" },
  { value: "transfer", label: "Transf." },
  { value: "qr", label: "QR" },
  { value: "card", label: "Tarjeta" },
  { value: "credito", label: "Crédito" },
];

interface GastosResponse {
  data: Expense[];
  count: number;
  byCategory: Record<string, number>;
}

export default function GastosPage() {
  const { org } = useOrg();
  const [data, setData] = useState<GastosResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(CATEGORY_GROUPS_BY_ORG[org][0].items[0]);
  const [description, setDescription] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [centroDeCosto, setCentroDeCosto] = useState<string>("");

  const groups = CATEGORY_GROUPS_BY_ORG[org];

  const load = () => {
    setLoading(true);
    api.get<GastosResponse>("/api/gastos", org).then(setData).finally(() => setLoading(false));
  };

  useEffect(() => {
    setCategory(CATEGORY_GROUPS_BY_ORG[org][0].items[0]);
    load();
  }, [org]);

  const registrar = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { setError("Monto inválido"); return; }
    setSubmitting(true);
    setError(null);
    try {
      await api.post("/api/gastos", {
        amount: amt, category, description, payment_method: paymentMethod,
        centro_de_costo: centroDeCosto || undefined, org,
      }, org);
      setAmount(""); setDescription(""); setCentroDeCosto("");
      load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setSubmitting(false);
    }
  };

  const eliminar = async (id: string) => {
    await api.delete(`/api/gastos?id=${id}`, org);
    load();
  };

  const totalHoy = (data?.data ?? []).reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Gastos</h1>
        <p className="text-sm text-gray-500">Total hoy: {formatCurrency(totalHoy)}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Formulario */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Registrar gasto</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label htmlFor="amount">Monto</Label>
              <Input id="amount" type="number" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)} />
            </div>

            <div className="space-y-2">
              {groups.map(group => (
                <div key={group.label}>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">
                    {group.label}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map(c => (
                      <button key={c} onClick={() => setCategory(c)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium capitalize border transition-colors ${
                          category === c
                            ? group.label.startsWith("Compras")
                              ? "bg-blue-600 text-white border-blue-600"
                              : "bg-indigo-600 text-white border-indigo-600"
                            : "border-gray-200 text-gray-600 hover:bg-gray-50"
                        }`}>
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <Label htmlFor="desc">Descripción / Proveedor</Label>
              <Textarea id="desc" placeholder="Proveedor o detalle del gasto..." value={description} onChange={e => setDescription(e.target.value)} rows={2} />
            </div>

            {/* Centro de costo si difiere */}
            <div>
              <Label htmlFor="cdc" className="text-xs text-gray-500">
                ¿Pagado por otra caja? (Centro de costo)
              </Label>
              <select
                id="cdc"
                value={centroDeCosto}
                onChange={e => setCentroDeCosto(e.target.value)}
                className="w-full border rounded-md px-3 py-2 text-sm bg-white mt-1"
              >
                <option value="">— Misma caja —</option>
                <option value="petshop">Petshop</option>
                <option value="minimarket">Minimarket</option>
                <option value="personal">Gastos personales</option>
              </select>
            </div>

            <div>
              <Label className="text-xs text-gray-500 mb-1 block">Método de pago</Label>
              <div className="flex gap-1 flex-wrap">
                {PAYMENT_OPTIONS.map(({ value, label }) => (
                  <button key={value} onClick={() => setPaymentMethod(value)}
                    className={`flex-1 py-1.5 text-xs rounded border font-medium transition-colors min-w-0 ${paymentMethod === value ? "bg-indigo-600 text-white border-indigo-600" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {error && <p className="text-xs text-red-500">{error}</p>}
            <Button onClick={registrar} disabled={submitting} className="w-full">
              {submitting ? "Guardando..." : "Registrar gasto"}
            </Button>
          </CardContent>
        </Card>

        <div className="lg:col-span-2 space-y-4">
          {data?.byCategory && Object.keys(data.byCategory).length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-sm">Por categoría — hoy</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                {Object.entries(data.byCategory).map(([cat, total]) => (
                  <div key={cat} className="text-sm">
                    <span className="text-gray-500 capitalize">{cat}</span>
                    <span className="ml-1 font-medium">{formatCurrency(total)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-sm">Gastos de hoy</CardTitle></CardHeader>
            <CardContent>
              {loading ? <p className="text-sm text-gray-400">Cargando...</p> :
                (data?.data ?? []).length === 0 ? <p className="text-sm text-gray-400">Sin gastos registrados hoy.</p> : (
                  <div className="space-y-2">
                    {data?.data.map(e => (
                      <div key={e.id} className="flex items-start justify-between border-b pb-2 text-sm">
                        <div>
                          <span className="font-medium text-red-600">{formatCurrency(Number(e.amount))}</span>
                          <span className="ml-2 text-gray-400 text-xs capitalize">{e.category}</span>
                          <span className="ml-2 text-gray-400 text-xs">{PAYMENT_LABELS[e.payment_method] ?? e.payment_method}</span>
                          {(e as { centro_de_costo?: string }).centro_de_costo && (
                            <span className="ml-2 text-xs bg-yellow-100 text-yellow-700 px-1 rounded capitalize">
                              → {(e as { centro_de_costo?: string }).centro_de_costo}
                            </span>
                          )}
                          {e.description && <p className="text-xs text-gray-500 mt-0.5">{e.description}</p>}
                          <p className="text-xs text-gray-400">{formatTime(e.created_at)}</p>
                        </div>
                        <button onClick={() => eliminar(e.id)} className="text-gray-300 hover:text-red-500 ml-2">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    <Separator />
                    <div className="flex justify-between font-bold text-sm pt-1">
                      <span>Total</span>
                      <span className="text-red-600">{formatCurrency(totalHoy)}</span>
                    </div>
                  </div>
                )
              }
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
