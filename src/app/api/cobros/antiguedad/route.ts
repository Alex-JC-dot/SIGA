// /api/cobros/antiguedad — saldos por cliente agrupados en tramos de antigüedad (0-30, 31-60, >60 días).
import { db, leerEnVivo } from "@/lib/db";
import type { AntiguedadCliente } from "@/lib/tipos";

export async function GET() {
  await leerEnVivo();

  const filas = db
    .prepare(
      `SELECT c.id_cliente, c.nombre AS cliente,
              ROUND(SUM(CASE WHEN CAST(julianday('now', 'localtime') - julianday(v.fecha) AS INTEGER) <= 30 THEN v.saldo ELSE 0 END), 2) AS tramo_0_30,
              ROUND(SUM(CASE WHEN CAST(julianday('now', 'localtime') - julianday(v.fecha) AS INTEGER) BETWEEN 31 AND 60 THEN v.saldo ELSE 0 END), 2) AS tramo_31_60,
              ROUND(SUM(CASE WHEN CAST(julianday('now', 'localtime') - julianday(v.fecha) AS INTEGER) > 60 THEN v.saldo ELSE 0 END), 2) AS tramo_mas_60,
              ROUND(SUM(v.saldo), 2) AS total
       FROM venta v
       JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE v.saldo > 0
       GROUP BY c.id_cliente, c.nombre
       ORDER BY tramo_mas_60 DESC, tramo_31_60 DESC, total DESC`
    )
    .all() as AntiguedadCliente[];

  return Response.json(filas);
}
