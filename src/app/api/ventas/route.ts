// /api/ventas — RESPONSABLE: Moises
import { db, leerEnVivo } from "@/lib/db";
import type { VentaFila } from "@/lib/tipos";

// GET: ventas con su detalle (ya funciona)
export async function GET() {
  await leerEnVivo();
  const ventas = db
    .prepare(
      `SELECT v.id_venta, v.fecha, c.nombre AS cliente, v.condicion, v.total, v.saldo,
              (SELECT GROUP_CONCAT(d.paquetes || ' × ' || p.nombre, ', ')
                 FROM venta_detalle d JOIN producto p ON p.id_producto = d.id_producto
                WHERE d.id_venta = v.id_venta) AS detalle
       FROM venta v JOIN cliente c ON c.id_cliente = v.id_cliente
       ORDER BY v.fecha DESC, v.id_venta DESC`
    )
    .all() as VentaFila[];
  return Response.json(ventas);
}

// POST: registrar una venta — POR HACER
//   Cuerpo: { fecha, id_cliente, condicion: 'contado' | 'credito', items: [{ id_producto, paquetes }] }
//   Todo dentro de db.transaction(() => { ... })():
//     1. precio_unit = precio_vigente del producto; importe = paquetes × precio_unit.
//     2. INSERT INTO venta (total, saldo = total si es crédito, 0 si es contado).
//     3. Por cada item: INSERT INTO venta_detalle y restarInventario(id_producto, paquetes)  ← compartida
//   Si es crédito, verificar que el saldo del cliente + total no pase su limite_credito.
export async function POST() {
  return Response.json({ error: "Registrar venta: pendiente de implementar" }, { status: 501 });
}
