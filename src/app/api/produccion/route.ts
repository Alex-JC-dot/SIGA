// /api/produccion — lotes de producción (un lote = un bidón). RESPONSABLE: Alex
import { db, leerEnVivo } from "@/lib/db";
import type { LoteFila } from "@/lib/tipos";

// GET: lotes con lo envasado en cada uno (ya funciona)
export async function GET() {
  await leerEnVivo();
  const lotes = db
    .prepare(
      `SELECT l.id_lote, l.fecha, l.nro_bidon, l.litros_entrada, l.litros_merma, l.minutos_ciclo, l.estado,
              (SELECT GROUP_CONCAT(e.paquetes || ' paq. ' || p.nombre, ', ')
                 FROM envasado e JOIN producto p ON p.id_producto = e.id_producto
                WHERE e.id_lote = l.id_lote) AS envasado
       FROM lote_produccion l
       ORDER BY l.fecha DESC, l.id_lote DESC`
    )
    .all() as LoteFila[];
  return Response.json(lotes);
}

// POST: ABRIR un lote — POR HACER
//   Cuerpo: { fecha, nro_bidon, id_compra }. Verificar que haya alcohol a granel
//   (alcoholDisponibleLitros() >= 200). INSERT con estado 'abierto'.
//
// PATCH: CERRAR un lote — POR HACER
//   Cuerpo: { id_lote, litros_merma, minutos_ciclo, envasado: [{ id_producto, paquetes }] }
//   Todo dentro de db.transaction(() => { ... })():
//     1. Por cada item: INSERT INTO envasado (litros_usados = paquetes × litros por paquete)
//        y sumarInventario(id_producto, paquetes)   ← función compartida
//     2. UPDATE lote_produccion SET estado = 'cerrado', litros_merma = ?, minutos_ciclo = ?
//   Validar que litros envasados + merma ≈ litros_entrada.
export async function POST() {
  return Response.json({ error: "Abrir lote: pendiente de implementar" }, { status: 501 });
}

export async function PATCH() {
  return Response.json({ error: "Cerrar lote: pendiente de implementar" }, { status: 501 });
}
