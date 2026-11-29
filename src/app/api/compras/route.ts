// /api/compras — RESPONSABLE: Alex
import { db, leerEnVivo } from "@/lib/db";
import type { CompraFila } from "@/lib/tipos";

// GET: lista de compras (ya funciona)
export async function GET() {
  await leerEnVivo();
  const compras = db
    .prepare(
      `SELECT c.id_compra, c.fecha, p.nombre AS proveedor, c.bidones, c.litros, c.precio_litro, c.flete,
              c.litros * c.precio_litro + c.flete AS total
       FROM compra c JOIN proveedor p ON p.id_proveedor = c.id_proveedor
       ORDER BY c.fecha DESC, c.id_compra DESC`
    )
    .all() as CompraFila[];
  return Response.json(compras);
}

// POST: registrar una compra de alcohol — POR HACER
// Pasos:
//   1. Leer { fecha, id_proveedor, bidones, precio_litro, flete } del cuerpo.
//   2. Validar: bidones > 0, precio_litro > 0, el proveedor existe.
//   3. litros = bidones * LITROS_POR_BIDON (de lib/inventario.ts), o permitir ingresarlos.
//   4. INSERT INTO compra (...) y responder { id_compra } con status 201.
// Modelo a copiar: src/app/api/clientes/route.ts
export async function POST() {
  return Response.json({ error: "Registrar compra: pendiente de implementar" }, { status: 501 });
}
