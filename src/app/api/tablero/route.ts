// GET /api/tablero — indicadores del mes para la pantalla principal.
import { costosDelMes, mesActualSql } from "@/lib/costos";
import { db, leerEnVivo } from "@/lib/db";
import { alcoholDisponibleLitros, BIDONES_POR_DIA, CAPACIDAD_BIDONES_MES, LITROS_POR_BIDON } from "@/lib/inventario";
import { fechaCorta, mesActual } from "@/lib/formato";
import type { InventarioFila, Movimiento, Tablero } from "@/lib/tipos";

// Condición SQL para "este mes" sobre la columna fecha.
const DEL_MES = "strftime('%Y-%m', fecha) = strftime('%Y-%m', 'now', 'localtime')";

function uno<T>(sql: string): T {
  return db.prepare(sql).get() as T;
}

export async function GET() {
  await leerEnVivo();

  // ---- Bidones procesados ----
  const { procesados } = uno<{ procesados: number }>(
    `SELECT COUNT(*) AS procesados FROM lote_produccion WHERE estado = 'cerrado' AND ${DEL_MES}`
  );

  // ---- Ventas del mes ----
  const ventas = uno<{ total: number; numero: number }>(
    `SELECT COALESCE(SUM(total), 0) AS total, COUNT(*) AS numero FROM venta WHERE saldo_inicial = 0 AND ${DEL_MES}`
  );
  const { paquetes } = uno<{ paquetes: number }>(
    `SELECT COALESCE(SUM(d.paquetes), 0) AS paquetes
     FROM venta_detalle d JOIN venta v ON v.id_venta = d.id_venta AND v.saldo_inicial = 0
     WHERE strftime('%Y-%m', v.fecha) = strftime('%Y-%m', 'now', 'localtime')`
  );

  // ---- Costo unitario: lo calcula el módulo de Costos (lib/costos.ts) ----
  const costos = costosDelMes(mesActualSql());

  // ---- Por cobrar ----
  const porCobrar = uno<{ total: number; clientesVencidos: number }>(
    `SELECT COALESCE(SUM(saldo), 0) AS total,
            COUNT(DISTINCT CASE WHEN julianday('now', 'localtime') - julianday(fecha) > 30 THEN id_cliente END) AS clientesVencidos
     FROM venta WHERE saldo > 0`
  );

  // ---- Últimos movimientos: los 2 más recientes de cada tipo ----
  // (si se tomaran los 8 más recientes en total, saldrían casi solo lotes de producción)
  const movimientos = ultimosMovimientos(2);

  // ---- Inventario ----
  const inventario = db
    .prepare(
      `SELECT p.id_producto, p.nombre, i.saldo_paquetes, i.stock_minimo, i.ubicacion
       FROM inventario i JOIN producto p ON p.id_producto = i.id_producto
       ORDER BY p.id_producto`
    )
    .all() as InventarioFila[];

  const litrosGranel = alcoholDisponibleLitros();
  const diasAlcohol = litrosGranel / (BIDONES_POR_DIA * LITROS_POR_BIDON);

  // ---- Alertas ----
  const alertas: string[] = [];
  for (const p of inventario) {
    if (p.saldo_paquetes < p.stock_minimo) {
      alertas.push(`stock de ${p.nombre} por debajo del mínimo (${p.saldo_paquetes} de ${p.stock_minimo} paq.)`);
    }
  }
  if (diasAlcohol < 5) alertas.push(`alcohol a granel alcanza para ${Math.floor(diasAlcohol)} días de operación`);
  const { vencidas } = uno<{ vencidas: number }>(
    `SELECT COUNT(*) AS vencidas FROM venta WHERE saldo > 0 AND julianday('now', 'localtime') - julianday(fecha) > 30`
  );
  if (vencidas > 0) alertas.push(`${vencidas} ventas a crédito con más de 30 días`);

  const { registrosMes } = uno<{ registrosMes: number }>(
    `SELECT (SELECT COUNT(*) FROM venta WHERE saldo_inicial = 0 AND ${DEL_MES})
          + (SELECT COUNT(*) FROM lote_produccion WHERE ${DEL_MES})
          + (SELECT COUNT(*) FROM compra WHERE ${DEL_MES})
          + (SELECT COUNT(*) FROM cobro WHERE ${DEL_MES})
          + (SELECT COUNT(*) FROM gasto WHERE ${DEL_MES}) AS registrosMes`
  );

  // ---- Ventas diarias de los últimos 30 días (para el gráfico) ----
  const porDia = new Map(
    (
      db
        .prepare(
          `SELECT fecha, SUM(total) AS total, COUNT(*) AS ventas FROM venta
           WHERE saldo_inicial = 0 AND fecha >= date('now', 'localtime', '-29 days') GROUP BY fecha`
        )
        .all() as { fecha: string; total: number; ventas: number }[]
    ).map((f) => [f.fecha, f])
  );
  const dias = new Intl.DateTimeFormat("es-BO", { weekday: "short" });
  const ventasDiarias: Tablero["ventasDiarias"] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const fecha = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const fila = porDia.get(fecha);
    ventasDiarias.push({
      fecha,
      etiqueta: `${dias.format(d).replace(".", "")} ${fechaCorta(fecha)}`,
      total: fila?.total ?? 0,
      ventas: fila?.ventas ?? 0,
    });
  }

  const respuesta: Tablero = {
    mes: mesActual(),
    ventasDiarias,
    bidones: {
      procesados,
      capacidad: CAPACIDAD_BIDONES_MES,
      porcentaje: (procesados / CAPACIDAD_BIDONES_MES) * 100,
    },
    ventas: { ...ventas, paquetes },
    costo: {
      unitario: costos.costo_paquete_eq,
      paquetesEquivalentes: costos.paquetes_equivalentes,
    },
    porCobrar,
    movimientos,
    inventario,
    alcohol: { litros: litrosGranel, dias: diasAlcohol },
    alertas,
    registrosMes,
  };
  return Response.json(respuesta);
}

function ultimosMovimientos(limite: number /* por tipo */): Movimiento[] {
  type ConOrden = Movimiento & { orden: number };

  const ventas = db
    .prepare(
      `SELECT v.fecha, v.id_venta AS orden, c.nombre AS detalle, v.total AS importe, v.condicion, v.saldo,
              julianday('now', 'localtime') - julianday(v.fecha) AS dias,
              (SELECT SUM(paquetes) FROM venta_detalle d WHERE d.id_venta = v.id_venta) AS paquetes
       FROM venta v JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE v.saldo_inicial = 0
       ORDER BY v.fecha DESC, v.id_venta DESC LIMIT ?`
    )
    .all(limite) as { fecha: string; orden: number; detalle: string; importe: number; condicion: string; saldo: number; dias: number; paquetes: number }[];

  const lotes = db
    .prepare(
      `SELECT l.fecha, l.id_lote AS orden, l.nro_bidon, l.litros_entrada, l.estado,
              l.litros_entrada * c.precio_litro AS importe
       FROM lote_produccion l JOIN compra c ON c.id_compra = l.id_compra
       ORDER BY l.fecha DESC, l.id_lote DESC LIMIT ?`
    )
    .all(limite) as { fecha: string; orden: number; nro_bidon: string; litros_entrada: number; estado: string; importe: number }[];

  const compras = db
    .prepare(
      `SELECT c.fecha, c.id_compra AS orden, p.nombre AS proveedor, c.bidones, c.litros,
              c.litros * c.precio_litro + c.flete AS importe
       FROM compra c JOIN proveedor p ON p.id_proveedor = c.id_proveedor
       ORDER BY c.fecha DESC, c.id_compra DESC LIMIT ?`
    )
    .all(limite) as { fecha: string; orden: number; proveedor: string; bidones: number; litros: number; importe: number }[];

  const cobros = db
    .prepare(
      `SELECT co.fecha, co.id_cobro AS orden, cl.nombre AS detalle, co.importe
       FROM cobro co JOIN venta v ON v.id_venta = co.id_venta JOIN cliente cl ON cl.id_cliente = v.id_cliente
       ORDER BY co.fecha DESC, co.id_cobro DESC LIMIT ?`
    )
    .all(limite) as { fecha: string; orden: number; detalle: string; importe: number }[];

  const todos: ConOrden[] = [
    ...ventas.map((v): ConOrden => {
      let estado = "Contado";
      let tono: Movimiento["tono"] = "verde";
      if (v.condicion === "credito") {
        if (v.saldo <= 0) [estado, tono] = ["Pagado", "verde"];
        else if (v.dias > 30) [estado, tono] = ["Vencido", "rojo"];
        else [estado, tono] = ["Crédito", "amarillo"];
      }
      return { fecha: v.fecha, orden: v.orden, tipo: "Venta", detalle: v.detalle, cantidad: `${v.paquetes} paq.`, importe: v.importe, estado, tono };
    }),
    ...lotes.map((l): ConOrden => ({
      fecha: l.fecha,
      orden: l.orden,
      tipo: "Producción",
      detalle: `Bidón ${l.nro_bidon ?? ""} — lote ${l.orden}`,
      cantidad: `${l.litros_entrada} L`,
      importe: l.importe,
      estado: l.estado === "cerrado" ? "Cerrado" : "Abierto",
      tono: l.estado === "cerrado" ? "verde" : "amarillo",
    })),
    ...compras.map((c): ConOrden => ({
      fecha: c.fecha,
      orden: c.orden,
      tipo: "Compra",
      detalle: `${c.proveedor} — ${c.bidones} bidones`,
      cantidad: `${c.litros} L`,
      importe: c.importe,
      estado: "Recibido",
      tono: "verde",
    })),
    ...cobros.map((c): ConOrden => ({ fecha: c.fecha, orden: c.orden, tipo: "Cobro", detalle: c.detalle, cantidad: "—", importe: c.importe, estado: "Aplicado", tono: "verde" })),
  ];

  return todos
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.orden - a.orden)
    .map((m) => {
      const { orden, ...movimiento } = m;
      void orden;
      return movimiento;
    });
}
