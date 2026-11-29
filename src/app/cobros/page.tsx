"use client";
// Cuentas por cobrar — RESPONSABLE: Moises
import { Pendiente } from "@/components/Pendiente";
import { Estado, Tabla } from "@/components/Tabla";
import { bs, importe } from "@/lib/formato";
import type { CuentaPorCobrar } from "@/lib/tipos";
import { useDatos } from "@/lib/useDatos";

export default function PaginaCobros() {
  const { datos, error } = useDatos<CuentaPorCobrar[]>("/api/cobros");
  const total = (datos ?? []).reduce((s, c) => s + c.saldo, 0);

  return (
    <>
      <header className="encabezado">
        <h1>Cuentas por cobrar</h1>
        <span className="info">Total por cobrar: {bs(total)}</span>
      </header>

      <Pendiente
        responsable="Moises"
        tareas={[
          "Formulario de cobro: elegir cliente → venta pendiente → importe y medio de pago.",
          "Completar POST en src/app/api/cobros/route.ts.",
          "Estado de cuenta por cliente: lista de sus ventas, cobros y saldo.",
          "Antigüedad de saldos en tramos: 0–30, 31–60 y más de 60 días.",
        ]}
      />

      <section className="panel">
        <h2>Saldos por cliente</h2>
        {error && <p className="mensaje-error">{error}</p>}
        <Tabla
          filas={datos ?? []}
          vacio="No hay saldos pendientes"
          columnas={[
            { titulo: "Cliente", valor: (c) => c.cliente },
            { titulo: "Ciudad", valor: (c) => c.ciudad ?? "—" },
            { titulo: "Ventas pendientes", valor: (c) => c.ventas_pendientes, derecha: true },
            { titulo: "Saldo (Bs)", valor: (c) => importe(c.saldo), derecha: true },
            { titulo: "Días", valor: (c) => c.dias_mas_antigua, derecha: true },
            {
              titulo: "Estado",
              valor: (c) => (c.dias_mas_antigua > 30 ? <Estado texto="Vencido" tono="rojo" /> : <Estado texto="Al día" tono="verde" />),
            },
          ]}
        />
      </section>
    </>
  );
}
