// /api/cierre/exportar?tipo=dia|mes&periodo=... — descarga archivo .xlsx del cierre.
import {
  esAnioValido,
  esFechaValida,
  esMesValido,
  generarExcelAnio,
  generarExcelDia,
  generarExcelMes,
  hoyLocal,
  mesActualLocal,
  resumenAnio,
  resumenDia,
  resumenMes,
} from "@/lib/cierre";
import { db, leerEnVivo } from "@/lib/db";
import type { CierreGuardado, CierreMesGuardado, ResumenDia, ResumenMes } from "@/lib/tipos";

type CierreFilaDB = Omit<CierreGuardado, "resumen"> & { resumen: string };

export async function GET(request: Request) {
  await leerEnVivo();

  const url = new URL(request.url);
  const tipo = url.searchParams.get("tipo") ?? "dia";

  if (tipo === "mes") {
    const periodo = (url.searchParams.get("periodo") ?? "").trim() || mesActualLocal();
    if (!esMesValido(periodo)) {
      return Response.json(
        { error: "El periodo mensual debe tener formato AAAA-MM válido" },
        { status: 400 }
      );
    }

    const fila = db
      .prepare("SELECT * FROM cierre WHERE tipo = 'mes' AND periodo = ?")
      .get(periodo) as CierreFilaDB | undefined;

    const cierre: CierreMesGuardado | null = fila
      ? { ...fila, resumen: JSON.parse(fila.resumen) as ResumenMes }
      : null;

    const resumen =
      cierre && cierre.estado === "cerrado" ? cierre.resumen : resumenMes(periodo);

    const buffer = await generarExcelMes({
      resumen,
      cierre,
      generadoEn: hoyLocal(),
    });

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="siga-cierre-mensual-${periodo}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (tipo === "anio") {
    const periodo = (url.searchParams.get("periodo") ?? "").trim() || hoyLocal().slice(0, 4);
    if (!esAnioValido(periodo)) {
      return Response.json({ error: "El año debe tener formato AAAA" }, { status: 400 });
    }
    const buffer = await generarExcelAnio({ resumen: resumenAnio(periodo), generadoEn: hoyLocal() });
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="siga-resumen-anual-${periodo}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (tipo !== "dia") {
    return Response.json(
      { error: "Por ahora solo está disponible la exportación diaria y mensual" },
      { status: 400 }
    );
  }

  const periodo = (url.searchParams.get("periodo") ?? "").trim() || hoyLocal();
  if (!esFechaValida(periodo)) {
    return Response.json(
      { error: "El periodo debe tener formato AAAA-MM-DD válido" },
      { status: 400 }
    );
  }

  const fila = db
    .prepare("SELECT * FROM cierre WHERE tipo = 'dia' AND periodo = ?")
    .get(periodo) as CierreFilaDB | undefined;

  const cierre: CierreGuardado | null = fila
    ? { ...fila, resumen: JSON.parse(fila.resumen) as ResumenDia }
    : null;

  const resumen =
    cierre && cierre.estado === "cerrado" ? cierre.resumen : resumenDia(periodo);

  const buffer = await generarExcelDia({
    resumen,
    cierre,
    generadoEn: hoyLocal(),
  });

  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="siga-cierre-diario-${periodo}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
