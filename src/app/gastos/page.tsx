"use client";
// Gastos — RESPONSABLE: Alex
import { Pendiente } from "@/components/Pendiente";
import { Estado, Tabla } from "@/components/Tabla";
import { bs, fechaCorta, importe } from "@/lib/formato";
import type { GastoFila } from "@/lib/tipos";
import { useDatos } from "@/lib/useDatos";

export default function PaginaGastos() {
  const { datos, error } = useDatos<GastoFila[]>("/api/gastos");
  const negocio = (datos ?? []).filter((g) => g.destino === "negocio").reduce((s, g) => s + g.importe, 0);
  const hogar = (datos ?? []).filter((g) => g.destino === "hogar").reduce((s, g) => s + g.importe, 0);

  return (
    <>
      <header className="encabezado">
        <h1>Gastos</h1>
        <span className="info">
          Negocio: {bs(negocio)} · Hogar: {bs(hogar)}
        </span>
      </header>

      <Pendiente
        responsable="Alex"
        tareas={[
          "Formulario de gasto con destino obligatorio (negocio / hogar) y categorías fijas (alquiler, servicios, envases, mano de obra, fletes, retiro propietaria…).",
          "Completar POST en src/app/api/gastos/route.ts.",
          "Filtro por mes y totales por categoría.",
        ]}
      />

      <section className="panel">
        <h2>Gastos registrados</h2>
        {error && <p className="mensaje-error">{error}</p>}
        <Tabla
          filas={datos ?? []}
          columnas={[
            { titulo: "Fecha", valor: (g) => fechaCorta(g.fecha) },
            { titulo: "Categoría", valor: (g) => g.categoria },
            { titulo: "Concepto", valor: (g) => g.concepto ?? "—" },
            { titulo: "Importe (Bs)", valor: (g) => importe(g.importe), derecha: true },
            {
              titulo: "Destino",
              valor: (g) => <Estado texto={g.destino === "negocio" ? "Negocio" : "Hogar"} tono={g.destino === "negocio" ? "verde" : "gris"} />,
            },
          ]}
        />
      </section>
    </>
  );
}
