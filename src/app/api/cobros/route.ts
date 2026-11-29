// /api/cobros — cuentas por cobrar. RESPONSABLE: Moises
import { db, leerEnVivo } from "@/lib/db";
import type { CuentaPorCobrar } from "@/lib/tipos";

// GET: saldo pendiente por cliente con antigüedad (ya funciona)
export async function GET() {
  await leerEnVivo();
  const cuentas = db
    .prepare(
      `SELECT c.id_cliente, c.nombre AS cliente, c.ciudad,
              SUM(v.saldo) AS saldo,
              COUNT(*) AS ventas_pendientes,
              CAST(MAX(julianday('now', 'localtime') - julianday(v.fecha)) AS INTEGER) AS dias_mas_antigua
       FROM venta v JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE v.saldo > 0
       GROUP BY c.id_cliente
       ORDER BY dias_mas_antigua DESC`
    )
    .all() as CuentaPorCobrar[];
  return Response.json(cuentas);
}

// POST: registrar un cobro — POR HACER
//   Cuerpo: { fecha, id_venta, medio, importe }
//   En una transacción: INSERT INTO cobro y UPDATE venta SET saldo = saldo - importe.
//   Validar que el importe no sea mayor que el saldo de la venta.
export async function POST() {
  return Response.json({ error: "Registrar cobro: pendiente de implementar" }, { status: 501 });
}
