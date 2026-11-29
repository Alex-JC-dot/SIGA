"use client";
// Producción y envasado — RESPONSABLE: Alex
import { Pendiente } from "@/components/Pendiente";
import { Estado, Tabla } from "@/components/Tabla";
import { fechaCorta, numero } from "@/lib/formato";
import type { LoteFila } from "@/lib/tipos";
import { useDatos } from "@/lib/useDatos";

export default function PaginaProduccion() {
  const { datos, error } = useDatos<LoteFila[]>("/api/produccion");

  return (
    <>
      <header className="encabezado">
        <h1>Producción y envasado</h1>
      </header>

      <Pendiente
        responsable="Alex"
        tareas={[
          "Botón «Abrir lote» al posicionar un bidón (POST en src/app/api/produccion/route.ts).",
          "Formulario «Cerrar lote»: paquetes por presentación, merma y minutos; al cerrar se llama a sumarInventario (PATCH).",
          "Mostrar merma del mes en % de los litros procesados (meta del informe: 2 %).",
        ]}
      />

      <section className="panel">
        <h2>
          Lotes <small>{datos?.length ?? 0} registrados</small>
        </h2>
        {error && <p className="mensaje-error">{error}</p>}
        <Tabla
          filas={datos ?? []}
          columnas={[
            { titulo: "Fecha", valor: (l) => fechaCorta(l.fecha) },
            { titulo: "Lote", valor: (l) => l.id_lote },
            { titulo: "Bidón", valor: (l) => l.nro_bidon ?? "—" },
            { titulo: "Entrada (L)", valor: (l) => numero(l.litros_entrada), derecha: true },
            { titulo: "Merma (L)", valor: (l) => numero(l.litros_merma), derecha: true },
            { titulo: "Envasado", valor: (l) => l.envasado ?? "—" },
            {
              titulo: "Estado",
              valor: (l) => <Estado texto={l.estado === "cerrado" ? "Cerrado" : "Abierto"} tono={l.estado === "cerrado" ? "verde" : "amarillo"} />,
            },
          ]}
        />
      </section>
    </>
  );
}
