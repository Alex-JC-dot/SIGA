// /api/inventario — RESPONSABLE: Moises
import { db, leerEnVivo } from "@/lib/db";
import { alcoholDisponibleLitros } from "@/lib/inventario";
import type { InventarioFila } from "@/lib/tipos";

// GET: saldo por presentación + alcohol a granel (ya funciona)
export async function GET() {
  await leerEnVivo();
  const productos = db
    .prepare(
      `SELECT p.id_producto, p.nombre, i.saldo_paquetes, i.stock_minimo, i.ubicacion
       FROM inventario i JOIN producto p ON p.id_producto = i.id_producto
       ORDER BY p.id_producto`
    )
    .all() as InventarioFila[];
  return Response.json({ productos, alcoholLitros: alcoholDisponibleLitros() });
}

// PATCH: ajustar stock mínimo / ubicación, o registrar un ajuste por conteo físico — POR HACER
//   Cuerpo: { id_producto, stock_minimo?, ubicacion?, saldo_conteo? }
export async function PATCH() {
  return Response.json({ error: "Ajuste de inventario: pendiente de implementar" }, { status: 501 });
}
