"use client";
// Compras de alcohol — RESPONSABLE: Alex
import { Pendiente } from "@/components/Pendiente";
import { Tabla } from "@/components/Tabla";
import { fechaCorta, importe, numero } from "@/lib/formato";
import type { CompraFila } from "@/lib/tipos";
import { useDatos } from "@/lib/useDatos";

export default function PaginaCompras() {
  const { datos, error } = useDatos<CompraFila[]>("/api/compras");

  return (
    <>
      <header className="encabezado">
        <h1>Compras de alcohol</h1>
      </header>

      <Pendiente
        responsable="Alex"
        tareas={[
          "Formulario para registrar una compra: fecha, proveedor (lista desde /api/proveedores), bidones, precio por litro y flete.",
          "Completar POST en src/app/api/compras/route.ts.",
          "Mostrar el alcohol a granel disponible (alcoholDisponibleLitros en lib/inventario.ts).",
        ]}
      />

      <section className="panel">
        <h2>Compras registradas</h2>
        {error && <p className="mensaje-error">{error}</p>}
        <Tabla
          filas={datos ?? []}
          columnas={[
            { titulo: "Fecha", valor: (c) => fechaCorta(c.fecha) },
            { titulo: "Proveedor", valor: (c) => c.proveedor },
            { titulo: "Bidones", valor: (c) => c.bidones, derecha: true },
            { titulo: "Litros", valor: (c) => numero(c.litros), derecha: true },
            { titulo: "Bs/litro", valor: (c) => importe(c.precio_litro), derecha: true },
            { titulo: "Flete", valor: (c) => importe(c.flete), derecha: true },
            { titulo: "Total (Bs)", valor: (c) => importe(c.total), derecha: true },
          ]}
        />
      </section>
    </>
  );
}
