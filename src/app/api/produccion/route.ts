// /api/produccion — lotes de producción (un lote = un bidón de 200 L). RESPONSABLE: Alex
//
//   GET    ?mes=YYYY-MM   lotes del mes (+ los abiertos de cualquier fecha) e indicadores
//   POST                  abrir lote:  { fecha, id_compra, nro_bidon?, litros_entrada? }
//   PATCH                 cerrar lote: { id_lote, litros_merma, minutos_ciclo?, envasado: [{ id_producto, paquetes }] }
//   DELETE ?id_lote=N     anular un lote ABIERTO (abierto por error)
import { db, leerEnVivo } from "@/lib/db";
import { CAPACIDAD_BIDONES_MES, LITROS_POR_BIDON, sumarInventario } from "@/lib/inventario";
import { mesActualSql } from "@/lib/costos";
import type { LoteFila, ResumenProduccion } from "@/lib/tipos";
import { centavos, error, esFecha, esMes, leerCuerpo, numero } from "@/lib/validar";

/** Diferencia aceptada (L) entre lo que entró al lote y lo envasado + la merma. */
const TOLERANCIA_LITROS = 2;

export async function GET(request: Request) {
  await leerEnVivo();
  const pedido = new URL(request.url).searchParams.get("mes");
  const mes = esMes(pedido) ? pedido : mesActualSql();

  const lotes = db
    .prepare(
      `SELECT l.id_lote, l.fecha, l.nro_bidon, l.id_compra, l.litros_entrada, l.litros_merma, l.minutos_ciclo, l.estado,
              (SELECT GROUP_CONCAT(e.paquetes || ' paq. ' || p.nombre, ', ')
                 FROM envasado e JOIN producto p ON p.id_producto = e.id_producto
                WHERE e.id_lote = l.id_lote) AS envasado
       FROM lote_produccion l
       WHERE strftime('%Y-%m', l.fecha) = ? OR l.estado = 'abierto'
       ORDER BY l.fecha DESC, l.id_lote DESC`
    )
    .all(mes) as LoteFila[];

  const cerrados = lotes.filter((l) => l.estado === "cerrado" && l.fecha.startsWith(mes));
  const entrada = cerrados.reduce((s, l) => s + l.litros_entrada, 0);
  const merma = cerrados.reduce((s, l) => s + l.litros_merma, 0);
  const conMinutos = cerrados.filter((l) => l.minutos_ciclo);

  // Siguiente n.º de bidón: el número más alto registrado + 1 (formato "B-1234")
  const { maximo } = db
    .prepare(
      `SELECT MAX(CAST(SUBSTR(nro_bidon, 3) AS INTEGER)) AS maximo FROM lote_produccion WHERE nro_bidon LIKE 'B-%'`
    )
    .get() as { maximo: number | null };

  const resumen: ResumenProduccion = {
    mes,
    lotes,
    bidones_mes: cerrados.length,
    capacidad_mes: CAPACIDAD_BIDONES_MES,
    merma_pct: entrada > 0 ? centavos((merma / entrada) * 100) : null,
    minutos_promedio: conMinutos.length
      ? Math.round(conMinutos.reduce((s, l) => s + (l.minutos_ciclo ?? 0), 0) / conMinutos.length)
      : null,
    abiertos: lotes.filter((l) => l.estado === "abierto").length,
    siguiente_bidon: `B-${(maximo ?? 1000) + 1}`,
  };
  return Response.json(resumen);
}

// Abrir lote: el bidón se posiciona en la línea de envasado
export async function POST(request: Request) {
  const d = await leerCuerpo(request);
  if (!d) return error("Los datos enviados no son válidos");
  if (!esFecha(d.fecha)) return error("La fecha no es válida");
  const idCompra = numero(d.id_compra);
  if (!idCompra || !Number.isInteger(idCompra)) return error("Seleccione la compra de la que sale el bidón");
  const litros = d.litros_entrada === undefined || d.litros_entrada === "" ? LITROS_POR_BIDON : numero(d.litros_entrada);
  if (!litros || litros > 1000) return error("Los litros del bidón no son válidos");
  const nroBidon = String(d.nro_bidon ?? "").trim() || null;

  const compra = db
    .prepare(
      `SELECT c.litros - COALESCE((SELECT SUM(l.litros_entrada) FROM lote_produccion l WHERE l.id_compra = c.id_compra), 0)
              AS restantes
       FROM compra c WHERE c.id_compra = ?`
    )
    .get(idCompra) as { restantes: number } | undefined;
  if (!compra) return error("La compra no existe");
  if (compra.restantes < litros) {
    return error(`A esa compra le quedan ${centavos(compra.restantes)} L sin usar; no alcanza para un bidón de ${litros} L`);
  }

  const r = db
    .prepare(
      `INSERT INTO lote_produccion (fecha, nro_bidon, id_compra, litros_entrada, litros_merma, minutos_ciclo, estado)
       VALUES (?, ?, ?, ?, 0, NULL, 'abierto')`
    )
    .run(d.fecha, nroBidon, idCompra, centavos(litros));
  return Response.json({ id_lote: Number(r.lastInsertRowid) }, { status: 201 });
}

// Cerrar lote: se registra lo envasado, la merma y el tiempo; los paquetes entran al inventario
export async function PATCH(request: Request) {
  const d = await leerCuerpo(request);
  if (!d) return error("Los datos enviados no son válidos");
  const idLote = numero(d.id_lote);
  if (!idLote || !Number.isInteger(idLote)) return error("Lote no válido");
  const merma = numero(d.litros_merma, { incluirMinimo: true });
  if (merma === null) return error("La merma no puede ser negativa");
  const sinMinutos = d.minutos_ciclo === undefined || d.minutos_ciclo === null || d.minutos_ciclo === "";
  const minutos = sinMinutos ? null : numero(d.minutos_ciclo);
  if (!sinMinutos && minutos === null) return error("Los minutos deben ser mayores que cero");
  if (!Array.isArray(d.envasado) || d.envasado.length === 0) return error("Registre al menos una presentación envasada");

  const lote = db.prepare("SELECT litros_entrada, estado FROM lote_produccion WHERE id_lote = ?").get(idLote) as
    | { litros_entrada: number; estado: string }
    | undefined;
  if (!lote) return error("El lote no existe");
  if (lote.estado !== "abierto") return error("Ese lote ya está cerrado");

  // Consolidar líneas (si un producto se repite, se suman los paquetes) y calcular litros
  const porProducto = new Map<number, number>();
  for (const it of d.envasado as Record<string, unknown>[]) {
    const idProducto = numero(it?.id_producto);
    const paquetes = numero(it?.paquetes);
    if (!idProducto || !Number.isInteger(idProducto)) return error("Hay una línea sin presentación");
    if (!paquetes || !Number.isInteger(paquetes)) return error("Los paquetes deben ser un número entero mayor que cero");
    porProducto.set(idProducto, (porProducto.get(idProducto) ?? 0) + paquetes);
  }
  const lineas: { id_producto: number; paquetes: number; litros: number }[] = [];
  for (const [idProducto, paquetes] of porProducto) {
    const p = db.prepare("SELECT presentacion_ml, unid_por_paquete FROM producto WHERE id_producto = ?").get(idProducto) as
      | { presentacion_ml: number; unid_por_paquete: number }
      | undefined;
    if (!p) return error(`La presentación ${idProducto} no existe`);
    lineas.push({ id_producto: idProducto, paquetes, litros: (paquetes * p.presentacion_ml * p.unid_por_paquete) / 1000 });
  }

  // Lo envasado + la merma debe cuadrar con lo que entró al lote
  const envasados = lineas.reduce((s, l) => s + l.litros, 0);
  const diferencia = lote.litros_entrada - envasados - merma;
  if (diferencia < -0.01) {
    return error(
      `Lo envasado (${centavos(envasados)} L) más la merma (${merma} L) supera los ${lote.litros_entrada} L del bidón`
    );
  }
  if (diferencia > TOLERANCIA_LITROS) {
    return error(`Faltan ${centavos(diferencia)} L por registrar: súmelos a la merma o a lo envasado`);
  }

  const cerrar = db.transaction(() => {
    const insertar = db.prepare("INSERT INTO envasado (id_lote, id_producto, paquetes, litros_usados) VALUES (?, ?, ?, ?)");
    for (const l of lineas) {
      insertar.run(idLote, l.id_producto, l.paquetes, centavos(l.litros));
      sumarInventario(l.id_producto, l.paquetes); // función compartida con Ventas
    }
    db.prepare("UPDATE lote_produccion SET estado = 'cerrado', litros_merma = ?, minutos_ciclo = ? WHERE id_lote = ?").run(
      centavos(merma),
      minutos === null ? null : Math.round(minutos),
      idLote
    );
  });
  cerrar();
  return Response.json({ id_lote: idLote, litros_envasados: centavos(envasados) });
}

// Anular un lote abierto por error (los cerrados ya movieron inventario y no se tocan)
export async function DELETE(request: Request) {
  const idLote = numero(new URL(request.url).searchParams.get("id_lote"));
  if (!idLote || !Number.isInteger(idLote)) return error("Lote no válido");
  const lote = db.prepare("SELECT estado FROM lote_produccion WHERE id_lote = ?").get(idLote) as { estado: string } | undefined;
  if (!lote) return error("El lote no existe", 404);
  if (lote.estado !== "abierto") return error("Solo se puede anular un lote abierto");
  db.prepare("DELETE FROM lote_produccion WHERE id_lote = ?").run(idLote);
  return Response.json({ ok: true });
}
