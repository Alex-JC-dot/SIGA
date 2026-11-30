// /api/gastos — gastos con destino negocio/hogar (problema P3). RESPONSABLE: Alex
//
//   GET    ?mes=YYYY-MM   gastos del mes (sin "mes": todos)
//   POST                  { fecha, categoria, concepto?, importe, destino: 'negocio' | 'hogar' }
//   DELETE ?id_gasto=N    borrar un gasto mal registrado
import { CATEGORIAS_GASTO, type DestinoGasto } from "@/lib/catalogos";
import { db, leerEnVivo } from "@/lib/db";
import type { GastoFila } from "@/lib/tipos";
import { centavos, error, esFecha, esMes, leerCuerpo, numero } from "@/lib/validar";

export async function GET(request: Request) {
  await leerEnVivo();
  const mes = new URL(request.url).searchParams.get("mes");
  const gastos = esMes(mes)
    ? (db
        .prepare("SELECT * FROM gasto WHERE strftime('%Y-%m', fecha) = ? ORDER BY fecha DESC, id_gasto DESC")
        .all(mes) as GastoFila[])
    : (db.prepare("SELECT * FROM gasto ORDER BY fecha DESC, id_gasto DESC").all() as GastoFila[]);
  return Response.json(gastos);
}

export async function POST(request: Request) {
  const d = await leerCuerpo(request);
  if (!d) return error("Los datos enviados no son válidos");
  if (!esFecha(d.fecha)) return error("La fecha no es válida");

  // El destino es OBLIGATORIO: es lo que separa los gastos del negocio de los del hogar
  if (d.destino !== "negocio" && d.destino !== "hogar") return error("Indique si el gasto es del negocio o del hogar");
  const destino = d.destino as DestinoGasto;

  const categoria = String(d.categoria ?? "").trim();
  if (!(CATEGORIAS_GASTO[destino] as readonly string[]).includes(categoria)) {
    return error(`La categoría no corresponde a un gasto ${destino === "negocio" ? "del negocio" : "del hogar"}`);
  }
  const importe = numero(d.importe);
  if (!importe) return error("El importe debe ser mayor que cero");
  const concepto = String(d.concepto ?? "").trim() || null;

  const r = db
    .prepare("INSERT INTO gasto (fecha, categoria, concepto, importe, destino) VALUES (?, ?, ?, ?, ?)")
    .run(d.fecha, categoria, concepto, centavos(importe), destino);
  return Response.json({ id_gasto: Number(r.lastInsertRowid) }, { status: 201 });
}

export async function DELETE(request: Request) {
  const id = numero(new URL(request.url).searchParams.get("id_gasto"));
  if (!id || !Number.isInteger(id)) return error("Gasto no válido");
  const r = db.prepare("DELETE FROM gasto WHERE id_gasto = ?").run(id);
  if (r.changes === 0) return error("El gasto no existe", 404);
  return Response.json({ ok: true });
}
