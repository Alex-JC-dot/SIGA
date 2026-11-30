// Costo unitario por presentación (módulo "Costos y márgenes", capítulo 7 del informe).
//
// Para un mes se toma:
//   1. ALCOHOL: el de cada lote cerrado, a precio de SU compra (precio por litro + flete prorrateado).
//      La merma queda incluida: el lote paga los 200 L aunque se envasen menos.
//      Ese costo se reparte entre los productos del lote según los litros que se envasaron de cada uno.
//   2. MANO DE OBRA: se paga a destajo por jaba, así que se reparte por PAQUETE producido.
//   3. RESTO DE GASTOS DEL NEGOCIO (envases, alquiler, servicios, fletes, retiro de la propietaria…):
//      se reparte por LITRO envasado. No hay precio de envase por presentación en los registros,
//      por eso se usa el litro, igual que el "paquete equivalente" del informe.
//   Los gastos del hogar NO entran.
//
// Costo por paquete equivalente (1 L × 12) = costo total ÷ (litros envasados ÷ 12).
// Es el mismo criterio que usan el Tablero y el contraste del cierre mensual, así coinciden.
import "server-only";
import { db } from "./db";
import type { CostoCategoriaFila, CostoProductoFila, ResumenCostos } from "./tipos";

/** Costo por paquete equivalente que calcula el informe (Tabla 31). */
export const COSTO_PAQUETE_EQ_INFORME = 123.73;
const LITROS_PAQUETE_EQ = 12;

const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;

export function mesActualSql(): string {
  return (db.prepare("SELECT strftime('%Y-%m', 'now', 'localtime') AS mes").get() as { mes: string }).mes;
}

export function costosDelMes(mes: string): ResumenCostos {
  const productos = db
    .prepare("SELECT id_producto, nombre, presentacion_ml, unid_por_paquete, precio_vigente FROM producto ORDER BY id_producto")
    .all() as { id_producto: number; nombre: string; presentacion_ml: number; unid_por_paquete: number; precio_vigente: number }[];

  // 1. Alcohol de los lotes cerrados del mes (incluye la merma)
  const lotes = db
    .prepare(
      `SELECT l.id_lote,
              l.litros_entrada * (c.precio_litro + c.flete / c.litros) AS costo_alcohol,
              l.litros_merma
       FROM lote_produccion l JOIN compra c ON c.id_compra = l.id_compra
       WHERE l.estado = 'cerrado' AND strftime('%Y-%m', l.fecha) = ?`
    )
    .all(mes) as { id_lote: number; costo_alcohol: number; litros_merma: number }[];
  const alcoholTotal = lotes.reduce((s, l) => s + l.costo_alcohol, 0);
  const costoLote = new Map(lotes.map((l) => [l.id_lote, l.costo_alcohol]));

  const envasado = db
    .prepare(
      `SELECT e.id_lote, e.id_producto, e.paquetes, e.litros_usados,
              (SELECT SUM(e2.litros_usados) FROM envasado e2 WHERE e2.id_lote = e.id_lote) AS litros_lote
       FROM envasado e JOIN lote_produccion l ON l.id_lote = e.id_lote
       WHERE l.estado = 'cerrado' AND strftime('%Y-%m', l.fecha) = ?`
    )
    .all(mes) as { id_lote: number; id_producto: number; paquetes: number; litros_usados: number; litros_lote: number }[];

  const acum = new Map(productos.map((p) => [p.id_producto, { paquetes: 0, litros: 0, alcohol: 0 }]));
  let alcoholAsignado = 0;
  for (const e of envasado) {
    const a = acum.get(e.id_producto);
    if (!a) continue;
    a.paquetes += e.paquetes;
    a.litros += e.litros_usados;
    const parte = e.litros_lote > 0 ? ((costoLote.get(e.id_lote) ?? 0) * e.litros_usados) / e.litros_lote : 0;
    a.alcohol += parte;
    alcoholAsignado += parte;
  }
  const totalPaquetes = [...acum.values()].reduce((s, a) => s + a.paquetes, 0);
  const totalLitros = [...acum.values()].reduce((s, a) => s + a.litros, 0);

  // 2 y 3. Gastos del negocio del mes, por categoría
  const gastos = db
    .prepare(
      `SELECT categoria, SUM(importe) AS total FROM gasto
       WHERE destino = 'negocio' AND strftime('%Y-%m', fecha) = ?
       GROUP BY categoria ORDER BY total DESC`
    )
    .all(mes) as { categoria: string; total: number }[];
  const gastosNegocio = gastos.reduce((s, g) => s + g.total, 0);
  const manoObra = gastos.filter((g) => g.categoria === "Mano de obra").reduce((s, g) => s + g.total, 0);
  // Alcohol de lotes sin envasado registrado (caso raro) también se reparte por litro
  const porLitro = gastosNegocio - manoObra + (alcoholTotal - alcoholAsignado);

  const filas: CostoProductoFila[] = productos
    .map((p) => {
      const a = acum.get(p.id_producto)!;
      const mo = totalPaquetes > 0 ? (manoObra * a.paquetes) / totalPaquetes : 0;
      const otros = totalLitros > 0 ? (porLitro * a.litros) / totalLitros : 0;
      const costoTotal = a.alcohol + mo + otros;
      const costoPaquete = a.paquetes > 0 ? costoTotal / a.paquetes : 0;
      const margen = p.precio_vigente - costoPaquete;
      return {
        id_producto: p.id_producto,
        nombre: p.nombre,
        paquetes: a.paquetes,
        litros: r2(a.litros),
        costo_alcohol: r2(a.alcohol),
        costo_mano_obra: r2(mo),
        costo_otros: r2(otros),
        costo_total: r2(costoTotal),
        costo_paquete: r2(costoPaquete),
        precio: p.precio_vigente,
        margen_paquete: r2(a.paquetes > 0 ? margen : 0),
        margen_pct: a.paquetes > 0 && p.precio_vigente > 0 ? r2((margen / p.precio_vigente) * 100) : 0,
      };
    })
    .filter((f) => f.paquetes > 0);

  const categorias: CostoCategoriaFila[] = [
    { categoria: "Alcohol a granel (lotes del mes)", total: r2(alcoholTotal), reparto: "por lote, según litros" },
    ...gastos.map((g) => ({
      categoria: g.categoria,
      total: r2(g.total),
      reparto: g.categoria === "Mano de obra" ? "por paquete" : "por litro",
    })),
  ];

  const costoTotal = alcoholTotal + gastosNegocio;
  const paquetesEq = totalLitros / LITROS_PAQUETE_EQ;
  const mermaLitros = lotes.reduce((s, l) => s + l.litros_merma, 0);
  const costoPaqueteEq = paquetesEq > 0 ? costoTotal / paquetesEq : 0;

  return {
    mes,
    costo_total: r2(costoTotal),
    alcohol: r2(alcoholTotal),
    gastos_negocio: r2(gastosNegocio),
    litros_envasados: r2(totalLitros),
    paquetes_equivalentes: r2(paquetesEq),
    costo_paquete_eq: r2(costoPaqueteEq),
    costo_paquete_eq_informe: COSTO_PAQUETE_EQ_INFORME,
    diferencia_informe_pct: costoPaqueteEq > 0 ? r2(((costoPaqueteEq - COSTO_PAQUETE_EQ_INFORME) / COSTO_PAQUETE_EQ_INFORME) * 100) : null,
    merma_litros: r2(mermaLitros),
    lotes: lotes.length,
    productos: filas,
    categorias,
  };
}
