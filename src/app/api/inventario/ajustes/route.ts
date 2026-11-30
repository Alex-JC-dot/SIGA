// /api/inventario/ajustes — historial de ajustes por conteo físico.
import { db, leerEnVivo } from "@/lib/db";
import type { AjusteInventario } from "@/lib/tipos";

export async function GET() {
  await leerEnVivo();

  const ajustes = db
    .prepare(
      `SELECT a.id_ajuste, a.fecha, a.id_producto, p.nombre AS producto,
              a.saldo_sistema, a.saldo_contado, a.diferencia, a.motivo
       FROM ajuste_inventario a
       JOIN producto p ON p.id_producto = a.id_producto
       ORDER BY a.fecha DESC, a.id_ajuste DESC`
    )
    .all() as AjusteInventario[];

  return Response.json(ajustes);
}
