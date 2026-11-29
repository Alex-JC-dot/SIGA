"use client";
// Inventario — RESPONSABLE: Moises
import { Pendiente } from "@/components/Pendiente";
import { Estado, Tabla } from "@/components/Tabla";
import { numero } from "@/lib/formato";
import type { InventarioFila } from "@/lib/tipos";
import { useDatos } from "@/lib/useDatos";

export default function PaginaInventario() {
  const { datos, error } = useDatos<{ productos: InventarioFila[]; alcoholLitros: number }>("/api/inventario");

  return (
    <>
      <header className="encabezado">
        <h1>Inventario</h1>
        {datos && <span className="info">Alcohol a granel: {numero(datos.alcoholLitros)} L</span>}
      </header>

      <Pendiente
        responsable="Moises"
        tareas={[
          "Editar stock mínimo y ubicación de cada presentación (PATCH en src/app/api/inventario/route.ts).",
          "Ajuste por conteo físico: registrar la diferencia entre el saldo del sistema y el conteo.",
          "Catálogo de productos: cambiar precio vigente.",
        ]}
      />

      <section className="panel">
        <h2>Saldo por presentación</h2>
        {error && <p className="mensaje-error">{error}</p>}
        <Tabla
          filas={datos?.productos ?? []}
          columnas={[
            { titulo: "Presentación", valor: (p) => p.nombre },
            { titulo: "Ubicación", valor: (p) => p.ubicacion ?? "—" },
            { titulo: "Saldo (paq.)", valor: (p) => numero(p.saldo_paquetes), derecha: true },
            { titulo: "Stock mínimo", valor: (p) => numero(p.stock_minimo), derecha: true },
            {
              titulo: "Estado",
              valor: (p) => (p.saldo_paquetes < p.stock_minimo ? <Estado texto="Reponer" tono="rojo" /> : <Estado texto="Suficiente" tono="verde" />),
            },
          ]}
        />
      </section>
    </>
  );
}
