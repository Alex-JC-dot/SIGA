// /api/cierre/historial?tipo=dia — lista de cierres registrados.
import { db, leerEnVivo } from "@/lib/db";
import type { HistorialCierreFila, TipoCierre } from "@/lib/tipos";

export async function GET(request: Request) {
  await leerEnVivo();

  const url = new URL(request.url);
  const tipo = (url.searchParams.get("tipo") ?? "dia") as TipoCierre;

  if (tipo !== "dia" && tipo !== "mes" && tipo !== "anio") {
    return Response.json({ error: "Tipo de cierre no válido" }, { status: 400 });
  }

  const filas = db
    .prepare(
      `SELECT id_cierre, tipo, periodo, estado, version, fecha_cierre, diferencia, resumen
       FROM cierre
       WHERE tipo = ?
       ORDER BY periodo DESC, id_cierre DESC`
    )
    .all(tipo) as Array<{
    id_cierre: number;
    tipo: TipoCierre;
    periodo: string;
    estado: "cerrado" | "reabierto";
    version: number;
    fecha_cierre: string;
    diferencia: number | null;
    resumen: string;
  }>;

  const historial: HistorialCierreFila[] = filas.map((f) => {
    let ventasTotal = 0;
    try {
      const parsed = JSON.parse(f.resumen) as {
        ventas?: { total?: number };
        resultado?: { ventas?: number };
      };
      ventasTotal = parsed.ventas?.total ?? parsed.resultado?.ventas ?? 0;
    } catch {
      ventasTotal = 0;
    }
    return {
      id_cierre: f.id_cierre,
      tipo: f.tipo,
      periodo: f.periodo,
      estado: f.estado,
      version: f.version,
      fecha_cierre: f.fecha_cierre,
      ventas_total: ventasTotal,
      diferencia: f.diferencia,
    };
  });

  return Response.json(historial);
}
