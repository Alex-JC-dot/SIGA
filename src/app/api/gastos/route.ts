// /api/gastos — gastos con destino negocio/hogar (problema P3). RESPONSABLE: Alex
import { db, leerEnVivo } from "@/lib/db";
import type { GastoFila } from "@/lib/tipos";

// GET: lista de gastos (ya funciona)
export async function GET() {
  await leerEnVivo();
  const gastos = db.prepare("SELECT * FROM gasto ORDER BY fecha DESC, id_gasto DESC").all() as GastoFila[];
  return Response.json(gastos);
}

// POST: registrar un gasto — POR HACER
//   Cuerpo: { fecha, categoria, concepto, importe, destino }
//   "destino" es OBLIGATORIO ('negocio' | 'hogar'): es lo que separa ambas economías.
export async function POST() {
  return Response.json({ error: "Registrar gasto: pendiente de implementar" }, { status: 501 });
}
