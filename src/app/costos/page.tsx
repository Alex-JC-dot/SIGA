"use client";
// Costos y márgenes — RESPONSABLE: Alex
// No necesita formulario: calcula todo con datos de compras, producción y gastos.
import { Pendiente } from "@/components/Pendiente";

export default function PaginaCostos() {
  return (
    <>
      <header className="encabezado">
        <h1>Costos y márgenes</h1>
      </header>

      <Pendiente
        responsable="Alex"
        tareas={[
          "Crear src/app/api/costos/route.ts (GET) que calcule, para el mes:",
          "  · costo del alcohol de cada lote = litros_entrada × (precio_litro + flete / litros) de su compra;",
          "  · repartir ese costo entre los productos envasados del lote según litros_usados;",
          "  · sumar envases, mano de obra y demás gastos del negocio, repartidos por litros envasados.",
          "Mostrar por presentación: costo por paquete, precio de venta y margen (%).",
          "Comparar con el informe: Bs 123,73 por paquete equivalente de 1 L (Tabla 31).",
          "Al terminar, reemplazar el cálculo PROVISIONAL de costo unitario en src/app/api/tablero/route.ts.",
        ]}
      />
    </>
  );
}
