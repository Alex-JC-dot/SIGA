// /api/cobros/estado-cuenta?cliente=ID — movimientos cronológicos del cliente (ventas a crédito y cobros).
import { db, leerEnVivo } from "@/lib/db";
import type { MovimientoCuenta } from "@/lib/tipos";

type FilaCruda = {
  fecha: string;
  orden: number;
  id_ref: number;
  tipo: "Venta a crédito" | "Cobro";
  referencia: string;
  cargo: number;
  abono: number;
};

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

  const filas = db
    .prepare(
      `SELECT v.fecha AS fecha, 1 AS orden, v.id_venta AS id_ref,
              'Venta a crédito' AS tipo,
              CASE WHEN v.saldo_inicial = 1 THEN 'Saldo inicial · deuda anterior al sistema (N.º ' || v.id_venta || ')'
                   ELSE 'Venta N.º ' || v.id_venta END AS referencia,
              ROUND(v.total, 2) AS cargo,
              0 AS abono
       FROM venta v
       WHERE v.id_cliente = ? AND v.condicion = 'credito'
       UNION ALL
       SELECT c.fecha AS fecha, 2 AS orden, c.id_cobro AS id_ref,
              'Cobro' AS tipo,
              'Cobro Venta N.º ' || c.id_venta || ' (' || c.medio || ')' AS referencia,
              0 AS cargo,
              ROUND(c.importe, 2) AS abono
       FROM cobro c
       JOIN venta v ON v.id_venta = c.id_venta
       WHERE v.id_cliente = ?
       ORDER BY fecha ASC, orden ASC, id_ref ASC`
    )
    .all(id_cliente, id_cliente) as FilaCruda[];

  let acumulado = 0;
  const movimientos: MovimientoCuenta[] = filas.map((f) => {
    acumulado = Math.round((acumulado + f.cargo - f.abono) * 100) / 100;
    return {
      fecha: f.fecha,
      tipo: f.tipo,
      referencia: f.referencia,
      cargo: f.cargo,
      abono: f.abono,
      saldo_acumulado: acumulado,
    };
  });

  return Response.json(movimientos);
}
