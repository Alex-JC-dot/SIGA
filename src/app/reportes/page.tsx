"use client";
// Reportes — RESPONSABLES: ambos (al final)
import { Pendiente } from "@/components/Pendiente";

export default function PaginaReportes() {
  return (
    <>
      <header className="encabezado">
        <h1>Reportes</h1>
      </header>

      <Pendiente
        responsable="Ambos"
        tareas={[
          "Selector de mes.",
          "Resultado del mes: ventas − costo de lo vendido − gastos del NEGOCIO (sin los del hogar).  [Alex]",
          "Ventas por cliente y por presentación.  [Moises]",
          "Mermas del mes (litros y %) y productividad (bidones / capacidad, minutos por bidón).  [Alex]",
          "Antigüedad de cuentas por cobrar.  [Moises]",
          "Botón para imprimir o guardar como PDF (window.print()).",
        ]}
      />
    </>
  );
}
