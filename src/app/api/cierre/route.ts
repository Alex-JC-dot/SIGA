// /api/cierre — consulta, cierre y reapertura de caja (diario y mensual).
import {
  ARQUEO_VACIO,
  diasSinCierreEnMes,
  esAnioValido,
  esFechaValida,
  esMesValido,
  hoyLocal,
  mesActualLocal,
  redondear,
  resumenAnio,
  resumenDia,
  resumenMes,
} from "@/lib/cierre";
import { db, leerEnVivo } from "@/lib/db";
import type {
  ArqueoCaja,
  CierreGuardado,
  CierreMesGuardado,
  RespuestaCierreDia,
  RespuestaCierreMes,
  ResumenDia,
  ResumenMes,
} from "@/lib/tipos";

type CierreFilaDB = Omit<CierreGuardado, "resumen"> & { resumen: string };

function normalizarArqueo(raw: unknown): ArqueoCaja {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const limpiar = (k: keyof ArqueoCaja) => {
    const n = Number(obj[k] ?? 0);
    return Number.isInteger(n) && n >= 0 ? n : 0;
  };
  return {
    b200: limpiar("b200"),
    b100: limpiar("b100"),
    b50: limpiar("b50"),
    b20: limpiar("b20"),
    b10: limpiar("b10"),
    m5: limpiar("m5"),
    m2: limpiar("m2"),
    m1: limpiar("m1"),
    m050: limpiar("m050"),
  };
}

// GET /api/cierre?tipo=dia|mes&periodo=...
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

    const resumen = resumenMes(periodo);
    const diasSinCierre = diasSinCierreEnMes(periodo);
    const esMesTerminado = periodo < mesActualLocal();

    let desactualizado = false;
    if (cierre && cierre.estado === "cerrado") {
      const foto = cierre.resumen;
      const gastosActual = resumen.resultado.gastos_negocio + resumen.resultado.gastos_hogar;
      const gastosFoto = foto.resultado.gastos_negocio + foto.resultado.gastos_hogar;
      desactualizado =
        Math.abs(resumen.resultado.ventas - foto.resultado.ventas) > 0.01 ||
        Math.abs(resumen.cobranza.cobrado_mes - foto.cobranza.cobrado_mes) > 0.01 ||
        Math.abs(gastosActual - gastosFoto) > 0.01;
    }

    const respuesta: RespuestaCierreMes = {
      resumen,
      cierre,
      desactualizado,
      diasSinCierre,
      esMesTerminado,
    };
    return Response.json(respuesta);
  }

  if (tipo === "anio") {
    const periodo = (url.searchParams.get("periodo") ?? "").trim() || hoyLocal().slice(0, 4);
    if (!esAnioValido(periodo)) {
      return Response.json({ error: "El año debe tener formato AAAA" }, { status: 400 });
    }
    // El año no se "cierra": es la suma de los meses (cada mes se cierra por separado)
    return Response.json({ resumen: resumenAnio(periodo) });
  }

  if (tipo !== "dia") {
    return Response.json(
      { error: "Por ahora solo están disponibles los cierres diario y mensual" },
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

  const resumen = resumenDia(
    periodo,
    cierre
      ? {
          fondo_inicial: cierre.fondo_inicial ?? undefined,
          ventas_contado_digital: cierre.ventas_contado_digital ?? undefined,
          efectivo_contado: cierre.efectivo_contado ?? undefined,
          arqueo: cierre.resumen.arqueo,
        }
      : undefined
  );

  let desactualizado = false;
  if (cierre && cierre.estado === "cerrado") {
    const foto = cierre.resumen;
    desactualizado =
      Math.abs(resumen.ventas.total - foto.ventas.total) > 0.01 ||
      Math.abs(resumen.cobros.total - foto.cobros.total) > 0.01 ||
      Math.abs(resumen.gastos.total - foto.gastos.total) > 0.01;
  }

  const respuesta: RespuestaCierreDia = {
    resumen,
    cierre,
    desactualizado,
  };
  return Response.json(respuesta);
}

// POST /api/cierre — cerrar día o mes
export async function POST(request: Request) {
  let datos: Record<string, unknown>;
  try {
    datos = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "El cuerpo de la solicitud no es JSON válido" }, { status: 400 });
  }

  const tipo = String(datos.tipo ?? "dia");

  if (tipo === "mes") {
    const periodo = String(datos.periodo ?? "").trim();
    if (!esMesValido(periodo)) {
      return Response.json({ error: "El mes del cierre no es válido" }, { status: 400 });
    }
    if (periodo >= mesActualLocal()) {
      return Response.json(
        {
          error:
            "Solo se puede cerrar un mes terminado. El mes actual o futuro solo permite vista previa.",
        },
        { status: 409 }
      );
    }

    const confirmarDias = Boolean(datos.confirmar_dias_abiertos);
    const observacion = String(datos.observacion ?? "").trim() || null;

    const ejecutarCierreMes = db.transaction(() => {
      const existente = db
        .prepare("SELECT id_cierre, estado, version FROM cierre WHERE tipo = 'mes' AND periodo = ?")
        .get(periodo) as { id_cierre: number; estado: string; version: number } | undefined;

      if (existente && existente.estado === "cerrado") {
        throw new Error(`REGLA: El mes ${periodo} ya está cerrado (versión ${existente.version})`);
      }

      const diasAbiertos = diasSinCierreEnMes(periodo);
      if (diasAbiertos.length > 0 && !confirmarDias) {
        throw new Error(
          `REGLA: Hay ${diasAbiertos.length} días del mes con movimientos y sin cierre diario. Confirme para continuar.`
        );
      }

      const resumen = resumenMes(periodo);
      const fotoJson = JSON.stringify(resumen);
      const fechaCierre = hoyLocal();

      if (existente) {
        const nuevaVersion = existente.version + 1;
        db.prepare(
          `UPDATE cierre
           SET estado = 'cerrado',
               version = ?,
               fecha_cierre = ?,
               observacion = ?,
               resumen = ?
           WHERE id_cierre = ?`
        ).run(nuevaVersion, fechaCierre, observacion, fotoJson, existente.id_cierre);
        return { id_cierre: existente.id_cierre, version: nuevaVersion, resumen };
      }

      const r = db
        .prepare(
          `INSERT INTO cierre (tipo, periodo, estado, version, fecha_cierre, observacion, resumen)
           VALUES ('mes', ?, 'cerrado', 1, ?, ?, ?)`
        )
        .run(periodo, fechaCierre, observacion, fotoJson);

      return { id_cierre: Number(r.lastInsertRowid), version: 1, resumen };
    });

    try {
      const resultado = ejecutarCierreMes();
      return Response.json(resultado, { status: 201 });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.startsWith("REGLA:")) {
        return Response.json({ error: msg.slice(6).trim() }, { status: 409 });
      }
      return Response.json({ error: msg }, { status: 400 });
    }
  }

  if (tipo !== "dia") {
    return Response.json(
      { error: "Por ahora solo están disponibles los cierres diario y mensual" },
      { status: 400 }
    );
  }

  const periodo = String(datos.periodo ?? "").trim();
  if (!esFechaValida(periodo)) {
    return Response.json({ error: "La fecha del cierre no es válida" }, { status: 400 });
  }
  const hoy = hoyLocal();
  if (periodo > hoy) {
    return Response.json({ error: "No se puede cerrar un día futuro" }, { status: 400 });
  }

  const fondoRaw = Number(datos.fondo_inicial ?? 0);
  const digitalRaw = Number(datos.ventas_contado_digital ?? 0);
  const contadoRaw = Number(datos.efectivo_contado ?? 0);

  if (!Number.isFinite(fondoRaw) || fondoRaw < 0) {
    return Response.json({ error: "El fondo inicial no es válido" }, { status: 400 });
  }
  if (!Number.isFinite(digitalRaw) || digitalRaw < 0) {
    return Response.json(
      { error: "Las ventas al contado digitales no son válidas" },
      { status: 400 }
    );
  }
  if (!Number.isFinite(contadoRaw) || contadoRaw < 0) {
    return Response.json({ error: "El efectivo contado no es válido" }, { status: 400 });
  }

  const fondo_inicial = redondear(fondoRaw);
  const ventas_contado_digital = redondear(digitalRaw);
  const efectivo_contado = redondear(contadoRaw);
  const arqueo = datos.arqueo ? normalizarArqueo(datos.arqueo) : ARQUEO_VACIO;
  const observacion = String(datos.observacion ?? "").trim() || null;

  const ejecutarCierre = db.transaction(() => {
    const existente = db
      .prepare("SELECT id_cierre, estado, version FROM cierre WHERE tipo = 'dia' AND periodo = ?")
      .get(periodo) as { id_cierre: number; estado: string; version: number } | undefined;

    if (existente && existente.estado === "cerrado") {
      throw new Error(`REGLA: El día ${periodo} ya está cerrado (versión ${existente.version})`);
    }

    const resumen = resumenDia(periodo, {
      fondo_inicial,
      ventas_contado_digital,
      efectivo_contado,
      arqueo,
    });

    if (ventas_contado_digital > resumen.ventas.contado + 0.01) {
      throw new Error(
        `DATO: Las ventas al contado digitales (Bs ${ventas_contado_digital.toFixed(2)}) superan el total vendido al contado (Bs ${resumen.ventas.contado.toFixed(2)})`
      );
    }

    const fotoJson = JSON.stringify(resumen);
    const fechaCierre = hoyLocal();

    if (existente) {
      const nuevaVersion = existente.version + 1;
      db.prepare(
        `UPDATE cierre
         SET estado = 'cerrado',
             version = ?,
             fecha_cierre = ?,
             fondo_inicial = ?,
             ventas_contado_digital = ?,
             efectivo_esperado = ?,
             efectivo_contado = ?,
             diferencia = ?,
             observacion = ?,
             resumen = ?
         WHERE id_cierre = ?`
      ).run(
        nuevaVersion,
        fechaCierre,
        fondo_inicial,
        ventas_contado_digital,
        resumen.caja.efectivo_esperado,
        efectivo_contado,
        resumen.caja.diferencia,
        observacion,
        fotoJson,
        existente.id_cierre
      );
      return { id_cierre: existente.id_cierre, version: nuevaVersion, resumen };
    }

    const r = db
      .prepare(
        `INSERT INTO cierre (
           tipo, periodo, estado, version, fecha_cierre,
           fondo_inicial, ventas_contado_digital, efectivo_esperado,
           efectivo_contado, diferencia, observacion, resumen
         ) VALUES ('dia', ?, 'cerrado', 1, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        periodo,
        fechaCierre,
        fondo_inicial,
        ventas_contado_digital,
        resumen.caja.efectivo_esperado,
        efectivo_contado,
        resumen.caja.diferencia,
        observacion,
        fotoJson
      );

    return { id_cierre: Number(r.lastInsertRowid), version: 1, resumen };
  });

  try {
    const resultado = ejecutarCierre();
    return Response.json(resultado, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.startsWith("REGLA:")) {
      return Response.json({ error: msg.slice(6).trim() }, { status: 409 });
    }
    if (msg.startsWith("DATO:")) {
      return Response.json({ error: msg.slice(5).trim() }, { status: 400 });
    }
    return Response.json({ error: msg }, { status: 400 });
  }
}

// PATCH /api/cierre — reabrir un cierre guardado (motivo obligatorio)
export async function PATCH(request: Request) {
  let datos: Record<string, unknown>;
  try {
    datos = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "El cuerpo de la solicitud no es JSON válido" }, { status: 400 });
  }

  const tipo = String(datos.tipo ?? "dia");
  const periodo = String(datos.periodo ?? "").trim();
  const motivo = String(datos.motivo ?? "").trim();

  if (tipo !== "dia" && tipo !== "mes") {
    return Response.json(
      { error: "Por ahora solo están disponibles los cierres diario y mensual" },
      { status: 400 }
    );
  }
  if (tipo === "dia" && !esFechaValida(periodo)) {
    return Response.json({ error: "La fecha del cierre no es válida" }, { status: 400 });
  }
  if (tipo === "mes" && !esMesValido(periodo)) {
    return Response.json({ error: "El mes del cierre no es válido" }, { status: 400 });
  }
  if (!motivo) {
    return Response.json(
      { error: "Debe indicar el motivo para reabrir el cierre" },
      { status: 400 }
    );
  }

  const existente = db
    .prepare("SELECT id_cierre, estado FROM cierre WHERE tipo = ? AND periodo = ?")
    .get(tipo, periodo) as { id_cierre: number; estado: string } | undefined;

  if (!existente) {
    return Response.json(
      { error: "No existe un cierre registrado para ese periodo" },
      { status: 400 }
    );
  }
  if (existente.estado === "reabierto") {
    return Response.json({ error: "El cierre ya se encuentra reabierto" }, { status: 409 });
  }

  db.prepare(
    "UPDATE cierre SET estado = 'reabierto', motivo_reapertura = ? WHERE id_cierre = ?"
  ).run(motivo, existente.id_cierre);

  return Response.json({ ok: true, estado: "reabierto" });
}
