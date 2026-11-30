"use client";
// Reportes del mes: resultado, flujo de caja, productos, clientes, producción,
// inventario valorizado y contraste con el informe. Reutiliza la vista mensual del
// Cierre de caja (mismos cálculos, exportar a Excel e imprimir).
import { VistaMensual } from "@/app/cierre/VistaMensual";

export default function PaginaReportes() {
  return (
    <>
      <header className="encabezado">
        <h1>Reportes del mes</h1>
        <span className="info">Elija el mes · se puede exportar a Excel o imprimir</span>
      </header>
      <VistaMensual />
    </>
  );
}
