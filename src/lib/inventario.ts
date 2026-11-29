// Funciones COMPARTIDAS de inventario.
//   - Producción (cerrar lote)  → sumarInventario
//   - Ventas (registrar venta)  → restarInventario
// Úsenlas dentro de db.transaction(...) junto con el resto del registro,
// para que si algo falla no quede el inventario a medias.
import "server-only";
import { db } from "./db";

export const LITROS_POR_BIDON = 200;
export const CAPACIDAD_BIDONES_MES = 130; // capítulo 8 del informe
export const BIDONES_POR_DIA = CAPACIDAD_BIDONES_MES / 22;

export function sumarInventario(idProducto: number, paquetes: number): void {
  if (paquetes <= 0) throw new Error("La cantidad debe ser mayor que cero");
  db.prepare(
    `INSERT INTO inventario (id_producto, saldo_paquetes) VALUES (?, ?)
     ON CONFLICT(id_producto) DO UPDATE SET saldo_paquetes = saldo_paquetes + excluded.saldo_paquetes`
  ).run(idProducto, paquetes);
}

export function restarInventario(idProducto: number, paquetes: number): void {
  if (paquetes <= 0) throw new Error("La cantidad debe ser mayor que cero");
  const fila = db
    .prepare("SELECT saldo_paquetes FROM inventario WHERE id_producto = ?")
    .get(idProducto) as { saldo_paquetes: number } | undefined;
  const saldo = fila?.saldo_paquetes ?? 0;
  if (saldo < paquetes) {
    throw new Error(`Stock insuficiente: hay ${saldo} paquetes y se piden ${paquetes}`);
  }
  db.prepare("UPDATE inventario SET saldo_paquetes = saldo_paquetes - ? WHERE id_producto = ?").run(
    paquetes,
    idProducto
  );
}

/** Litros de alcohol a granel en el local: comprados − entregados a lotes. */
export function alcoholDisponibleLitros(): number {
  const { comprado } = db.prepare("SELECT COALESCE(SUM(litros), 0) AS comprado FROM compra").get() as {
    comprado: number;
  };
  const { usado } = db
    .prepare("SELECT COALESCE(SUM(litros_entrada), 0) AS usado FROM lote_produccion")
    .get() as { usado: number };
  return comprado - usado;
}
