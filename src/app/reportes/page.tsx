"use client";
// Reportes: resumen del mes y del año. Reutiliza las vistas del Cierre de caja
// (mismos cálculos, exportar a Excel e imprimir).
import { useState } from "react";
import { Pestanas } from "@/components/Pestanas";
import { VistaAnual } from "@/app/cierre/VistaAnual";
import { VistaMensual } from "@/app/cierre/VistaMensual";

export default function PaginaReportes() {
  const [pestana, setPestana] = useState("mes");
  return (
    <>
      <header className="encabezado">
        <h1>Reportes</h1>
        <span className="info">Elija el periodo · se puede exportar a Excel o imprimir</span>
      </header>
      <Pestanas
        activa={pestana}
        onCambiar={setPestana}
        items={[
          { id: "mes", titulo: "Mes" },
          { id: "anio", titulo: "Año" },
        ]}
      />
      {pestana === "anio" ? <VistaAnual /> : <VistaMensual />}
    </>
  );
}
