"use client";
// Ventas y despachos — RESPONSABLE: Moises
import { Pendiente } from "@/components/Pendiente";
import { Estado, Tabla } from "@/components/Tabla";
import { fechaCorta, importe } from "@/lib/formato";
import type { VentaFila } from "@/lib/tipos";
import { useDatos } from "@/lib/useDatos";

export default function PaginaVentas() {
  const { datos, error } = useDatos<VentaFila[]>("/api/ventas");

  return (
    <>
      <header className="encabezado">
        <h1>Ventas y despachos</h1>
      </header>

      <Pendiente
        responsable="Moises"
        tareas={[
          "Formulario de venta: cliente, contado/crédito y varias líneas de producto con paquetes (precio desde /api/productos).",
          "Completar POST en src/app/api/ventas/route.ts (usa restarInventario).",
          "Avisar si no hay stock suficiente o si se pasa el límite de crédito del cliente.",
        ]}
      />

      <section className="panel">
        <h2>
          Ventas <small>{datos?.length ?? 0} registradas</small>
        </h2>
        {error && <p className="mensaje-error">{error}</p>}
        <Tabla
          filas={datos ?? []}
          columnas={[
            { titulo: "Fecha", valor: (v) => fechaCorta(v.fecha) },
            { titulo: "Cliente", valor: (v) => v.cliente },
            { titulo: "Detalle", valor: (v) => v.detalle },
            { titulo: "Total (Bs)", valor: (v) => importe(v.total), derecha: true },
            { titulo: "Saldo (Bs)", valor: (v) => importe(v.saldo), derecha: true },
            {
              titulo: "Condición",
              valor: (v) => <Estado texto={v.condicion === "contado" ? "Contado" : "Crédito"} tono={v.condicion === "contado" ? "verde" : "amarillo"} />,
            },
          ]}
        />
      </section>
    </>
  );
}
