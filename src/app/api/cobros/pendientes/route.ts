// /api/cobros/pendientes?cliente=ID — ventas con saldo > 0 de un cliente.
import { db, leerEnVivo } from "@/lib/db";
import type { VentaPendiente } from "@/lib/tipos";

export async function GET(request: Request) {
  await leerEnVivo();

  const url = new URL(request.url);
  const param = url.searchParams.get("cliente");
  if (!param) {
    return Response.json([]);
  }
  const id_cliente = Number(param);
  if (!Number.isInteger(id_cliente) || id_cliente <= 0) {
    return Response.json([]);
  }

  const ventas = db
    .prepare(
      `SELECT id_venta, fecha, ROUND(total, 2) AS total, ROUND(saldo, 2) AS saldo,
              CAST(julianday('now', 'localtime') - julianday(fecha) AS INTEGER) AS dias
       FROM venta
       WHERE id_cliente = ? AND saldo > 0
       ORDER BY fecha ASC, id_venta ASC`
    )
    .all(id_cliente) as VentaPendiente[];

  return Response.json(ventas);
}
