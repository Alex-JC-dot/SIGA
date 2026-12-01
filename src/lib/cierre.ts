// Cálculos y exportación de cierres de caja (base + cierre diario).
// Organizado para extenderse luego a cierre mensual y anual.
import "server-only";
import ExcelJS from "exceljs";
import { db } from "./db";
import { alcoholDisponibleLitros, CAPACIDAD_BIDONES_MES } from "./inventario";
import type {
  ArqueoCaja,
  CierreGuardado,
  CierreMesGuardado,
  ClienteMesFila,
  CobroDiaFila,
  CobroPorMedio,
  ControlCuadre,
  GastoFila,
  Producto,
  ProductoMesFila,
  ResumenDia,
  MesDelAnio,
  ResumenAnio,
  ResumenMes,
  VentaFila,
} from "./tipos";

export const MODELO_INFORME = {
  ventaMensual: 299869,
  costoTotalMensual: 262657,
  utilidadMensual: 37212,
  margenOperativo: 0.124,
  costoUnitarioPaqueteEq: 123.73,
  merma: 0.02,
  bidonesMes: 130,
} as const;

export const ARQUEO_VACIO: ArqueoCaja = {
  b200: 0,
  b100: 0,
  b50: 0,
  b20: 0,
  b10: 0,
  m5: 0,
  m2: 0,
  m1: 0,
  m050: 0,
};

export const DENOMINACIONES_BOLIVIA: Array<{
  clave: keyof ArqueoCaja;
  etiqueta: string;
  valor: number;
}> = [
  { clave: "b200", etiqueta: "Billete Bs 200", valor: 200 },
  { clave: "b100", etiqueta: "Billete Bs 100", valor: 100 },
  { clave: "b50", etiqueta: "Billete Bs 50", valor: 50 },
  { clave: "b20", etiqueta: "Billete Bs 20", valor: 20 },
  { clave: "b10", etiqueta: "Billete Bs 10", valor: 10 },
  { clave: "m5", etiqueta: "Moneda Bs 5", valor: 5 },
  { clave: "m2", etiqueta: "Moneda Bs 2", valor: 2 },
  { clave: "m1", etiqueta: "Moneda Bs 1", valor: 1 },
  { clave: "m050", etiqueta: "Moneda Bs 0,50", valor: 0.5 },
];

export function redondear(x: number): number {
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

export function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [a, m, d] = fecha.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function hoyLocal(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function litrosPorPaquete(
  producto: Pick<Producto, "presentacion_ml" | "unid_por_paquete">
): number {
  return (producto.presentacion_ml * producto.unid_por_paquete) / 1000;
}

/**
 * Criterio compartido con src/app/api/tablero/route.ts:
 * el costo del alcohol a granel incluye el precio por litro más el flete prorrateado
 * entre los litros comprados: (litros * precio_litro + flete) / litros.
 * Aquí se calcula el promedio ponderado acumulado de compras hasta la fecha indicada.
 */
export function costoLitroPromedio(hasta: string): number {
  const fila = db
    .prepare(
      `SELECT COALESCE(SUM(litros * precio_litro + flete), 0) AS costo_total,
              COALESCE(SUM(litros), 0) AS litros_total
       FROM compra
       WHERE fecha <= ?`
    )
    .get(hasta) as { costo_total: number; litros_total: number };

  if (fila.litros_total <= 0) return 0;
  return fila.costo_total / fila.litros_total;
}

export function totalArqueo(arqueo?: Partial<ArqueoCaja> | null): number {
  if (!arqueo) return 0;
  let suma = 0;
  for (const d of DENOMINACIONES_BOLIVIA) {
    const cant = Number(arqueo[d.clave] ?? 0);
    if (Number.isFinite(cant) && cant > 0) {
      suma += cant * d.valor;
    }
  }
  return redondear(suma);
}

export function ultimoFondoAnterior(fecha: string): number {
  const previo = db
    .prepare(
      `SELECT efectivo_contado
       FROM cierre
       WHERE tipo = 'dia' AND periodo < ? AND efectivo_contado IS NOT NULL
       ORDER BY periodo DESC
       LIMIT 1`
    )
    .get(fecha) as { efectivo_contado: number } | undefined;
  return previo ? redondear(previo.efectivo_contado) : 0;
}

export type EntradasCajaDia = {
  fondo_inicial?: number;
  ventas_contado_digital?: number;
  efectivo_contado?: number;
  arqueo?: ArqueoCaja;
};

export function resumenDia(fecha: string, entradas?: EntradasCajaDia): ResumenDia {
  // 1. Ventas del día y su detalle
  const ventasLista = db
    .prepare(
      `SELECT v.id_venta, v.fecha, c.nombre AS cliente, v.condicion,
              ROUND(v.total, 2) AS total, ROUND(v.saldo, 2) AS saldo,
              COALESCE((
                SELECT GROUP_CONCAT(d.paquetes || ' × ' || p.nombre, ', ')
                FROM venta_detalle d
                JOIN producto p ON p.id_producto = d.id_producto
                WHERE d.id_venta = v.id_venta
              ), '') AS detalle
       FROM venta v
       JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE v.fecha = ? AND v.saldo_inicial = 0
       ORDER BY v.id_venta ASC`
    )
    .all(fecha) as VentaFila[];

  let totalVentas = 0;
  let contadoVentas = 0;
  let creditoVentas = 0;
  for (const v of ventasLista) {
    totalVentas += v.total;
    if (v.condicion === "contado") contadoVentas += v.total;
    else creditoVentas += v.total;
  }
  totalVentas = redondear(totalVentas);
  contadoVentas = redondear(contadoVentas);
  creditoVentas = redondear(creditoVentas);

  const despachos = ventasLista.length;

  const detallesDia = db
    .prepare(
      `SELECT d.paquetes, d.importe, p.presentacion_ml, p.unid_por_paquete
       FROM venta_detalle d
       JOIN venta v ON v.id_venta = d.id_venta
       JOIN producto p ON p.id_producto = d.id_producto
       WHERE v.fecha = ? AND v.saldo_inicial = 0`
    )
    .all(fecha) as Array<{
    paquetes: number;
    importe: number;
    presentacion_ml: number;
    unid_por_paquete: number;
  }>;

  let paquetes = 0;
  let sumaDetalle = 0;
  const costoLitro = costoLitroPromedio(fecha);
  let costoRaw = 0;

  for (const d of detallesDia) {
    paquetes += d.paquetes;
    sumaDetalle += d.importe;
    const litros = d.paquetes * litrosPorPaquete(d);
    costoRaw += (litros * costoLitro) / (1 - MODELO_INFORME.merma);
  }
  sumaDetalle = redondear(sumaDetalle);
  const costo_estimado = redondear(costoRaw);
  const margen_bruto = redondear(totalVentas - costo_estimado);
  const ticket_promedio = despachos > 0 ? redondear(totalVentas / despachos) : 0;

  // 2. Cobros del día
  const cobrosLista = db
    .prepare(
      `SELECT co.id_cobro, co.fecha, co.id_venta, cl.nombre AS cliente, co.medio, ROUND(co.importe, 2) AS importe
       FROM cobro co
       JOIN venta v ON v.id_venta = co.id_venta
       JOIN cliente cl ON cl.id_cliente = v.id_cliente
       WHERE co.fecha = ?
       ORDER BY co.id_cobro ASC`
    )
    .all(fecha) as CobroDiaFila[];

  const mapaMedios = new Map<string, { cantidad: number; total: number }>();
  let totalCobros = 0;
  let cobrosEfectivo = 0;
  let cobrosDigitales = 0;

  for (const c of cobrosLista) {
    totalCobros += c.importe;
    if (c.medio === "efectivo") cobrosEfectivo += c.importe;
    else cobrosDigitales += c.importe;
    const prev = mapaMedios.get(c.medio) ?? { cantidad: 0, total: 0 };
    mapaMedios.set(c.medio, {
      cantidad: prev.cantidad + 1,
      total: redondear(prev.total + c.importe),
    });
  }
  totalCobros = redondear(totalCobros);
  cobrosEfectivo = redondear(cobrosEfectivo);
  cobrosDigitales = redondear(cobrosDigitales);

  const por_medio: CobroPorMedio[] = Array.from(mapaMedios.entries()).map(([medio, info]) => ({
    medio,
    cantidad: info.cantidad,
    total: info.total,
  }));

  // 3. Gastos del día (negocio y hogar)
  const gastosLista = db
    .prepare(
      `SELECT id_gasto, fecha, categoria, concepto, ROUND(importe, 2) AS importe, destino
       FROM gasto
       WHERE fecha = ?
       ORDER BY id_gasto ASC`
    )
    .all(fecha) as GastoFila[];

  let gastosNegocio = 0;
  let gastosHogar = 0;
  for (const g of gastosLista) {
    if (g.destino === "negocio") gastosNegocio += g.importe;
    else gastosHogar += g.importe;
  }
  gastosNegocio = redondear(gastosNegocio);
  gastosHogar = redondear(gastosHogar);
  const totalGastos = redondear(gastosNegocio + gastosHogar);

  // 4. Flujo de caja del día
  const fondo_inicial =
    entradas?.fondo_inicial !== undefined
      ? redondear(entradas.fondo_inicial)
      : ultimoFondoAnterior(fecha);

  const ventas_contado_digital =
    entradas?.ventas_contado_digital !== undefined
      ? redondear(Math.max(0, Math.min(contadoVentas, entradas.ventas_contado_digital)))
      : 0;

  const ventas_contado_efectivo = redondear(contadoVentas - ventas_contado_digital);
  const entradas_efectivo = redondear(ventas_contado_efectivo + cobrosEfectivo);
  const salidas_efectivo = totalGastos;
  const efectivo_esperado = redondear(fondo_inicial + entradas_efectivo - salidas_efectivo);

  const efectivo_contado =
    entradas?.efectivo_contado !== undefined
      ? redondear(entradas.efectivo_contado)
      : entradas?.arqueo
        ? totalArqueo(entradas.arqueo)
        : efectivo_esperado;

  const diferencia = redondear(efectivo_contado - efectivo_esperado);
  const ingresos_digitales = redondear(ventas_contado_digital + cobrosDigitales);

  // 5. Controles de cuadre
  const sumaPorMedio = redondear(por_medio.reduce((s, m) => s + m.total, 0));
  const controles: ControlCuadre[] = [
    {
      texto: `Ventas contado (${contadoVentas.toFixed(2)}) + crédito (${creditoVentas.toFixed(2)}) = total (${totalVentas.toFixed(2)})`,
      cuadra: Math.abs(contadoVentas + creditoVentas - totalVentas) <= 0.01,
    },
    {
      texto: `Suma de cobros por medio (${sumaPorMedio.toFixed(2)}) = total cobrado (${totalCobros.toFixed(2)})`,
      cuadra: Math.abs(sumaPorMedio - totalCobros) <= 0.01,
    },
    {
      texto: `Suma del detalle de ventas (${sumaDetalle.toFixed(2)}) = total vendido (${totalVentas.toFixed(2)})`,
      cuadra: Math.abs(sumaDetalle - totalVentas) <= 0.01,
    },
  ];

  // 6. Notas automáticas por reglas
  const notas: string[] = [];
  if (despachos > 0) {
    notas.push(
      `Se vendieron ${paquetes} paquetes en ${despachos} ${despachos === 1 ? "despacho" : "despachos"} por Bs ${totalVentas.toFixed(2)}.`
    );
  } else {
    notas.push("No se registraron ventas ni despachos en la fecha.");
  }

  if (totalCobros > 0) {
    notas.push(
      `Se cobraron Bs ${totalCobros.toFixed(2)} de cuentas pendientes (Bs ${cobrosEfectivo.toFixed(2)} en efectivo y Bs ${cobrosDigitales.toFixed(2)} por medios digitales).`
    );
  }

  if (totalGastos > 0) {
    notas.push(
      `Salieron Bs ${totalGastos.toFixed(2)} de caja en gastos (negocio: Bs ${gastosNegocio.toFixed(2)}, hogar: Bs ${gastosHogar.toFixed(2)}).`
    );
  }

  if (entradas?.efectivo_contado !== undefined || entradas?.arqueo !== undefined) {
    if (Math.abs(diferencia) <= 0.5) {
      notas.push("La caja cuadra dentro de la tolerancia permitida (<= Bs 0,50).");
    } else if (diferencia > 0) {
      notas.push(`Hubo un sobrante de Bs ${diferencia.toFixed(2)} en caja.`);
    } else {
      notas.push(`Hubo un faltante de Bs ${Math.abs(diferencia).toFixed(2)} en caja.`);
    }
  }

  if (controles.some((c) => !c.cuadra)) {
    notas.push("Atención: al menos un control de cuadre presenta diferencia.");
  }

  return {
    fecha,
    ventas: {
      total: totalVentas,
      contado: contadoVentas,
      credito: creditoVentas,
      despachos,
      paquetes,
      ticket_promedio,
    },
    cobros: {
      total: totalCobros,
      por_medio,
    },
    gastos: {
      negocio: gastosNegocio,
      hogar: gastosHogar,
      total: totalGastos,
    },
    costo_estimado,
    margen_bruto,
    caja: {
      fondo_inicial,
      ventas_contado_efectivo,
      ventas_contado_digital,
      cobros_efectivo: cobrosEfectivo,
      cobros_digitales: cobrosDigitales,
      entradas_efectivo,
      salidas_efectivo,
      efectivo_esperado,
      efectivo_contado,
      diferencia,
      ingresos_digitales,
    },
    listas: {
      ventas: ventasLista,
      cobros: cobrosLista,
      gastos: gastosLista,
    },
    controles,
    notas,
    ...(entradas?.arqueo ? { arqueo: entradas.arqueo } : {}),
  };
}

// ---------- Exportación a Excel (.xlsx) ----------

const ENCABEZADO_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  color: { argb: "FFFFFFFF" },
  size: 11,
};
const ENCABEZADO_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF1F3864" },
};
const ENCABEZADO_ALIGNMENT: Partial<ExcelJS.Alignment> = {
  vertical: "middle",
  horizontal: "left",
};

const FORMATO_BS = "#,##0.00";

function aplicarEstiloHoja(
  hoja: ExcelJS.Worksheet,
  filaEncabezado: number,
  ultimaColumna: number,
  ultimaFilaFiltro?: number
) {
  hoja.pageSetup = {
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
  };
  hoja.views = [{ state: "frozen", ySplit: filaEncabezado }];

  const row = hoja.getRow(filaEncabezado);
  row.height = 22;
  for (let c = 1; c <= ultimaColumna; c++) {
    const cell = row.getCell(c);
    cell.font = ENCABEZADO_FONT;
    cell.fill = ENCABEZADO_FILL;
    cell.alignment = ENCABEZADO_ALIGNMENT;
  }

  if (ultimaFilaFiltro && ultimaFilaFiltro >= filaEncabezado) {
    hoja.autoFilter = {
      from: { row: filaEncabezado, column: 1 },
      to: { row: ultimaFilaFiltro, column: ultimaColumna },
    };
  }
}

export async function generarExcelDia(params: {
  resumen: ResumenDia;
  cierre: CierreGuardado | null;
  generadoEn: string;
}): Promise<Buffer> {
  const { resumen, cierre, generadoEn } = params;
  const esCerrado = cierre?.estado === "cerrado";
  const estadoTexto = esCerrado
    ? `CERRADO v${cierre.version}`
    : cierre?.estado === "reabierto"
      ? `REABIERTO v${cierre.version} (BORRADOR)`
      : "BORRADOR (día abierto)";

  const wb = new ExcelJS.Workbook();
  wb.creator = "SIGA 1.0";
  wb.created = new Date();

  // ===== HOJA 1: RESUMEN =====
  const hRes = wb.addWorksheet("Resumen");
  hRes.columns = [
    { width: 38 },
    { width: 20 },
    { width: 32 },
  ];

  hRes.addRow(["SIGA 1.0 — Alcohol 96° (Sucre)", "", ""]);
  hRes.getCell("A1").font = { bold: true, size: 14, color: { argb: "FF1F3864" } };
  hRes.addRow(["Cierre diario de caja", `Periodo: ${resumen.fecha}`, `Estado: ${estadoTexto}`]);
  hRes.addRow([]);

  hRes.addRow(["Concepto", "Importe (Bs)", "Detalle / Criterio"]);
  // Fila 4 es el encabezado de tabla
  const filasResumen: Array<[string, number | ExcelJS.CellFormulaValue, string]> = [
    ["Ventas totales del día", resumen.ventas.total, `${resumen.ventas.despachos} despachos · ${resumen.ventas.paquetes} paquetes`],
    ["  Ventas al contado", resumen.ventas.contado, "Ingresan a caja / digital"],
    ["  Ventas a crédito", resumen.ventas.credito, "Cuentas por cobrar"],
    ["Ticket promedio", resumen.ventas.ticket_promedio, "Ventas totales / despachos"],
    ["Cobros de cuentas por cobrar", resumen.cobros.total, `${resumen.listas.cobros.length} cobros registrados`],
    ["  Cobros en efectivo", resumen.caja.cobros_efectivo, "Ingresan a caja"],
    ["  Cobros digitales (QR/Transf./Dep./Cheque)", resumen.caja.cobros_digitales, "No ingresan a efectivo"],
    ["Gastos totales del día", resumen.gastos.total, `Negocio Bs ${resumen.gastos.negocio.toFixed(2)} · Hogar Bs ${resumen.gastos.hogar.toFixed(2)}`],
    ["Costo estimado de lo vendido", resumen.costo_estimado, "Costo promedio alcohol con merma 2 %"],
    ["Margen bruto estimado del día", { formula: "B5-B13", result: resumen.margen_bruto }, "Ventas − costo estimado"],
    ["Fondo inicial de caja", resumen.caja.fondo_inicial, "Saldo inicial en efectivo"],
    ["Ventas al contado digitales", resumen.caja.ventas_contado_digital, "Transferencia / QR"],
    ["Entradas de efectivo a caja", { formula: "B6-B16+B10", result: resumen.caja.entradas_efectivo }, "Contado efectivo + cobros efectivo"],
    ["Salidas de efectivo de caja", { formula: "B12", result: resumen.caja.salidas_efectivo }, "Gastos negocio + hogar"],
    ["Efectivo esperado en caja", { formula: "B15+B17-B18", result: resumen.caja.efectivo_esperado }, "Fondo + entradas − salidas"],
    ["Efectivo contado (arqueo)", resumen.caja.efectivo_contado, esCerrado ? "Arqueo registrado" : "Estimado / en curso"],
    ["Diferencia en caja", { formula: "B20-B19", result: resumen.caja.diferencia }, "Contado − esperado (+ sobrante, − faltante)"],
    ["Total ingresos digitales", { formula: "B16+B11", result: resumen.caja.ingresos_digitales }, "Contado digital + cobros digitales"],
  ];

  for (const [concepto, valor, nota] of filasResumen) {
    const r = hRes.addRow([concepto, valor, nota]);
    r.getCell(2).numFmt = FORMATO_BS;
    r.getCell(2).alignment = { horizontal: "right" };
  }
  aplicarEstiloHoja(hRes, 4, 3, 4 + filasResumen.length);

  // ===== HOJA 2: MOVIMIENTOS =====
  const hMov = wb.addWorksheet("Movimientos");
  hMov.columns = [
    { width: 16 },
    { width: 14 },
    { width: 34 },
    { width: 18 },
    { width: 18 },
  ];
  hMov.addRow(["Tipo", "Fecha", "Detalle / Cliente / Concepto", "Condición / Medio", "Importe (Bs)"]);

  let sumaMovimientos = 0;
  for (const v of resumen.listas.ventas) {
    const r = hMov.addRow([
      "Venta",
      v.fecha,
      `${v.cliente} (${v.detalle})`,
      v.condicion,
      v.total,
    ]);
    r.getCell(5).numFmt = FORMATO_BS;
    sumaMovimientos += v.total;
  }
  for (const c of resumen.listas.cobros) {
    const r = hMov.addRow([
      "Cobro",
      c.fecha,
      `${c.cliente} (Venta N.º ${c.id_venta})`,
      c.medio,
      c.importe,
    ]);
    r.getCell(5).numFmt = FORMATO_BS;
    sumaMovimientos += c.importe;
  }
  for (const g of resumen.listas.gastos) {
    const r = hMov.addRow([
      "Gasto",
      g.fecha,
      `${g.categoria}${g.concepto ? ` — ${g.concepto}` : ""}`,
      g.destino,
      -g.importe,
    ]);
    r.getCell(5).numFmt = FORMATO_BS;
    sumaMovimientos -= g.importe;
  }

  const hayMovimientos = hMov.rowCount > 1;
  const ultimaFilaMov = hMov.rowCount;
  const rTotalMov = hMov.addRow([
    "TOTAL NETO",
    "",
    hayMovimientos ? "Ventas + cobros − gastos" : "Sin movimientos en el día",
    "",
    hayMovimientos
      ? { formula: `SUM(E2:E${ultimaFilaMov})`, result: redondear(sumaMovimientos) }
      : 0,
  ]);
  rTotalMov.font = { bold: true };
  rTotalMov.getCell(5).numFmt = FORMATO_BS;
  aplicarEstiloHoja(hMov, 1, 5, Math.max(1, ultimaFilaMov));

  // ===== HOJA 3: ARQUEO =====
  const hArq = wb.addWorksheet("Arqueo");
  hArq.columns = [
    { width: 22 },
    { width: 18 },
    { width: 14 },
    { width: 18 },
  ];
  hArq.addRow(["Denominación", "Valor unitario (Bs)", "Cantidad", "Subtotal (Bs)"]);

  const arqueo = resumen.arqueo ?? ARQUEO_VACIO;
  let totalArq = 0;
  for (let i = 0; i < DENOMINACIONES_BOLIVIA.length; i++) {
    const d = DENOMINACIONES_BOLIVIA[i];
    const cant = Number(arqueo[d.clave] ?? 0);
    const sub = redondear(cant * d.valor);
    totalArq += sub;
    const filaIdx = i + 2;
    const r = hArq.addRow([
      d.etiqueta,
      d.valor,
      cant,
      { formula: `B${filaIdx}*C${filaIdx}`, result: sub },
    ]);
    r.getCell(2).numFmt = FORMATO_BS;
    r.getCell(4).numFmt = FORMATO_BS;
  }
  const rTotArq = hArq.addRow([
    "TOTAL ARQUEO",
    "",
    "",
    { formula: `SUM(D2:D${DENOMINACIONES_BOLIVIA.length + 1})`, result: redondear(totalArq) },
  ]);
  rTotArq.font = { bold: true };
  rTotArq.getCell(4).numFmt = FORMATO_BS;
  aplicarEstiloHoja(hArq, 1, 4, DENOMINACIONES_BOLIVIA.length + 1);

  // ===== HOJA 4: NOTAS =====
  const hNot = wb.addWorksheet("Notas");
  hNot.columns = [{ width: 28 }, { width: 70 }];
  hNot.addRow(["Sección", "Descripción"]);
  hNot.addRow(["Fecha de generación", generadoEn]);
  hNot.addRow(["Estado del cierre", estadoTexto]);
  hNot.addRow([
    "Criterio de costo",
    "Costo promedio ponderado de compras (precio_litro + flete/litros) hasta la fecha, ajustado por merma del 2 %. No se calcula utilidad diaria porque los gastos fijos son mensuales.",
  ]);
  if (cierre?.observacion) {
    hNot.addRow(["Observación de cierre", cierre.observacion]);
  }
  if (cierre?.motivo_reapertura) {
    hNot.addRow(["Motivo de reapertura", cierre.motivo_reapertura]);
  }
  for (const c of resumen.controles) {
    hNot.addRow([c.cuadra ? "Control OK" : "Control con diferencia", c.texto]);
  }
  for (const n of resumen.notas) {
    hNot.addRow(["Nota automática", n]);
  }
  aplicarEstiloHoja(hNot, 1, 2, hNot.rowCount);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

// ============================================================
// CIERRE MENSUAL
// ============================================================

export function esMesValido(mes: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(mes)) return false;
  const [, m] = mes.split("-").map(Number);
  return m >= 1 && m <= 12;
}

export function mesActualLocal(): string {
  return hoyLocal().slice(0, 7);
}

export function diasEnMes(mes: string): number {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}

export function ultimoDiaMes(mes: string): string {
  return `${mes}-${String(diasEnMes(mes)).padStart(2, "0")}`;
}

export function mesAnterior(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 2, 1));
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${mm}`;
}

function diasHabilesMes(mes: string): number {
  const [a, m] = mes.split("-").map(Number);
  const total = diasEnMes(mes);
  let habiles = 0;
  for (let d = 1; d <= total; d++) {
    const diaSemana = new Date(Date.UTC(a, m - 1, d)).getUTCDay(); // 0=Dom
    if (diaSemana !== 0) habiles++; // Lun-Sáb (operación comercial)
  }
  return Math.max(1, habiles);
}

export function diasSinCierreEnMes(mes: string): string[] {
  const filas = db
    .prepare(
      `SELECT DISTINCT fecha FROM (
         SELECT fecha FROM venta WHERE strftime('%Y-%m', fecha) = ? AND saldo_inicial = 0
         UNION
         SELECT fecha FROM cobro WHERE strftime('%Y-%m', fecha) = ?
         UNION
         SELECT fecha FROM gasto WHERE strftime('%Y-%m', fecha) = ?
       ) mov
       WHERE NOT EXISTS (
         SELECT 1 FROM cierre c
         WHERE c.tipo = 'dia' AND c.periodo = mov.fecha AND c.estado = 'cerrado'
       )
       ORDER BY fecha ASC`
    )
    .all(mes, mes, mes) as Array<{ fecha: string }>;
  return filas.map((f) => f.fecha);
}

function variacionPct(actual: number, anterior: number): number | null {
  if (Math.abs(anterior) < 0.01) return null;
  return redondear(((actual - anterior) / Math.abs(anterior)) * 100);
}

function resumenMesBase(mes: string) {
  const finMes = ultimoDiaMes(mes);
  const costoLitro = costoLitroPromedio(finMes);

  const vRow = db
    .prepare(
      `SELECT COALESCE(SUM(total), 0) AS total,
              COALESCE(SUM(CASE WHEN condicion = 'contado' THEN total ELSE 0 END), 0) AS contado,
              COALESCE(SUM(CASE WHEN condicion = 'credito' THEN total ELSE 0 END), 0) AS credito
       FROM venta WHERE strftime('%Y-%m', fecha) = ? AND saldo_inicial = 0`
    )
    .get(mes) as { total: number; contado: number; credito: number };

  const detalles = db
    .prepare(
      `SELECT d.paquetes, p.presentacion_ml, p.unid_por_paquete
       FROM venta_detalle d
       JOIN venta v ON v.id_venta = d.id_venta
       JOIN producto p ON p.id_producto = d.id_producto
       WHERE strftime('%Y-%m', v.fecha) = ? AND v.saldo_inicial = 0`
    )
    .all(mes) as Array<{ paquetes: number; presentacion_ml: number; unid_por_paquete: number }>;

  let costoRaw = 0;
  for (const d of detalles) {
    costoRaw += (d.paquetes * litrosPorPaquete(d) * costoLitro) / (1 - MODELO_INFORME.merma);
  }
  const ventas = redondear(vRow.total);
  const costo_estimado = redondear(costoRaw);
  const margen_bruto = redondear(ventas - costo_estimado);

  const gNeg = db
    .prepare(
      `SELECT COALESCE(SUM(importe), 0) AS total
       FROM gasto WHERE destino = 'negocio' AND strftime('%Y-%m', fecha) = ?`
    )
    .get(mes) as { total: number };
  const gastos_negocio = redondear(gNeg.total);
  const utilidad_operativa = redondear(margen_bruto - gastos_negocio);

  return {
    ventas,
    ventas_contado: redondear(vRow.contado),
    ventas_credito: redondear(vRow.credito),
    costo_estimado,
    margen_bruto,
    gastos_negocio,
    utilidad_operativa,
    hay_datos: ventas > 0 || gastos_negocio > 0 || costo_estimado > 0,
  };
}

export function resumenMes(mes: string): ResumenMes {
  const diasMes = diasEnMes(mes);
  const finMes = ultimoDiaMes(mes);
  const costoLitro = costoLitroPromedio(finMes);
  const base = resumenMesBase(mes);

  // a) Resultado y gastos por categoría
  const gastosPorCat = db
    .prepare(
      `SELECT categoria, ROUND(SUM(importe), 2) AS total
       FROM gasto
       WHERE destino = 'negocio' AND strftime('%Y-%m', fecha) = ?
       GROUP BY categoria
       ORDER BY total DESC`
    )
    .all(mes) as Array<{ categoria: string; total: number }>;

  const gHog = db
    .prepare(
      `SELECT COALESCE(SUM(importe), 0) AS total
       FROM gasto WHERE destino = 'hogar' AND strftime('%Y-%m', fecha) = ?`
    )
    .get(mes) as { total: number };
  const gastos_hogar = redondear(gHog.total);
  const margen_bruto_pct = base.ventas > 0 ? redondear((base.margen_bruto / base.ventas) * 100) : 0;
  const margen_operativo_pct =
    base.ventas > 0 ? redondear((base.utilidad_operativa / base.ventas) * 100) : 0;
  const resultado_despues_hogar = redondear(base.utilidad_operativa - gastos_hogar);

  const gastos_detalle = db
    .prepare(
      `SELECT id_gasto, fecha, categoria, concepto, ROUND(importe, 2) AS importe, destino
       FROM gasto
       WHERE strftime('%Y-%m', fecha) = ?
       ORDER BY fecha DESC, id_gasto DESC`
    )
    .all(mes) as GastoFila[];

  // b) Flujo de caja
  const cMes = db
    .prepare(
      `SELECT COALESCE(SUM(importe), 0) AS total
       FROM cobro WHERE strftime('%Y-%m', fecha) = ?`
    )
    .get(mes) as { total: number };
  const cobrado_mes = redondear(cMes.total);
  const ingresos_caja = redondear(base.ventas_contado + cobrado_mes);
  const egresos_caja = redondear(base.gastos_negocio + gastos_hogar);
  const flujo_neto = redondear(ingresos_caja - egresos_caja);

  // c) Cobranza histórica al fin del mes (sin usar venta.saldo)
  const ventasCreditoHist = db
    .prepare(
      `SELECT v.id_venta, v.id_cliente, v.fecha, ROUND(v.total, 2) AS total,
              ROUND(COALESCE((SELECT SUM(co.importe) FROM cobro co WHERE co.id_venta = v.id_venta AND co.fecha <= ?), 0), 2) AS cobrado,
              CAST(julianday(?) - julianday(v.fecha) AS INTEGER) AS dias
       FROM venta v
       WHERE v.condicion = 'credito' AND v.fecha <= ?`
    )
    .all(finMes, finMes, finMes) as Array<{
    id_venta: number;
    id_cliente: number;
    fecha: string;
    total: number;
    cobrado: number;
    dias: number;
  }>;

  let por_cobrar_cierre = 0;
  let tramo_0_30 = 0;
  let tramo_31_60 = 0;
  let tramo_mas_60 = 0;
  const saldoPorClienteCierre = new Map<number, number>();

  for (const vc of ventasCreditoHist) {
    const saldoHist = redondear(vc.total - vc.cobrado);
    if (saldoHist <= 0.005) continue;
    por_cobrar_cierre += saldoHist;
    if (vc.dias <= 30) tramo_0_30 += saldoHist;
    else if (vc.dias <= 60) tramo_31_60 += saldoHist;
    else tramo_mas_60 += saldoHist;

    saldoPorClienteCierre.set(
      vc.id_cliente,
      redondear((saldoPorClienteCierre.get(vc.id_cliente) ?? 0) + saldoHist)
    );
  }
  por_cobrar_cierre = redondear(por_cobrar_cierre);
  tramo_0_30 = redondear(tramo_0_30);
  tramo_31_60 = redondear(tramo_31_60);
  tramo_mas_60 = redondear(tramo_mas_60);
  const plazo_medio_cobro =
    base.ventas_credito > 0
      ? redondear((por_cobrar_cierre / base.ventas_credito) * diasMes)
      : null;

  // d) Productos
  const prodRows = db
    .prepare(
      `SELECT p.id_producto, p.nombre, p.presentacion_ml, p.unid_por_paquete,
              COALESCE(SUM(d.paquetes), 0) AS paquetes,
              COALESCE(SUM(d.importe), 0) AS importe
       FROM producto p
       LEFT JOIN (
         venta_detalle d JOIN venta v ON v.id_venta = d.id_venta AND strftime('%Y-%m', v.fecha) = ? AND v.saldo_inicial = 0
       ) ON d.id_producto = p.id_producto
       GROUP BY p.id_producto, p.nombre, p.presentacion_ml, p.unid_por_paquete`
    )
    .all(mes) as Array<{
    id_producto: number;
    nombre: string;
    presentacion_ml: number;
    unid_por_paquete: number;
    paquetes: number;
    importe: number;
  }>;

  const productos: ProductoMesFila[] = prodRows
    .map((p) => {
      const litros = redondear(p.paquetes * litrosPorPaquete(p));
      const imp = redondear(p.importe);
      const costo = redondear((litros * costoLitro) / (1 - MODELO_INFORME.merma));
      const ganancia = redondear(imp - costo);
      const margen_pct = imp > 0 ? redondear((ganancia / imp) * 100) : 0;
      const participacion_pct = base.ventas > 0 ? redondear((imp / base.ventas) * 100) : 0;
      return {
        id_producto: p.id_producto,
        nombre: p.nombre,
        paquetes: p.paquetes,
        litros,
        importe: imp,
        costo_estimado: costo,
        ganancia,
        margen_pct,
        participacion_pct,
      };
    })
    .sort((a, b) => b.ganancia - a.ganancia);

  // e) Clientes + ABC + top 3 + inactivos
  const cliRows = db
    .prepare(
      `SELECT c.id_cliente, c.nombre,
              ROUND(SUM(v.total), 2) AS importe,
              COUNT(DISTINCT v.id_venta) AS despachos,
              COALESCE(SUM((SELECT SUM(d.paquetes) FROM venta_detalle d WHERE d.id_venta = v.id_venta)), 0) AS paquetes,
              ROUND(SUM(CASE WHEN v.condicion = 'credito' THEN v.total ELSE 0 END), 2) AS importe_credito,
              MAX(v.fecha) AS ultima_compra
       FROM venta v
       JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE strftime('%Y-%m', v.fecha) = ? AND v.saldo_inicial = 0
       GROUP BY c.id_cliente, c.nombre
       ORDER BY importe DESC`
    )
    .all(mes) as Array<{
    id_cliente: number;
    nombre: string;
    importe: number;
    despachos: number;
    paquetes: number;
    importe_credito: number;
    ultima_compra: string | null;
  }>;

  let acumParticipacion = 0;
  const clientes: ClienteMesFila[] = cliRows.map((c) => {
    const part = base.ventas > 0 ? redondear((c.importe / base.ventas) * 100) : 0;
    const prevAcum = acumParticipacion;
    acumParticipacion += part;
    const clasificacion_abc: "A" | "B" | "C" =
      prevAcum < 80 ? "A" : prevAcum < 95 ? "B" : "C";
    return {
      id_cliente: c.id_cliente,
      nombre: c.nombre,
      importe: c.importe,
      despachos: c.despachos,
      paquetes: c.paquetes,
      ticket_promedio: c.despachos > 0 ? redondear(c.importe / c.despachos) : 0,
      pct_credito: c.importe > 0 ? redondear((c.importe_credito / c.importe) * 100) : 0,
      saldo_cierre: saldoPorClienteCierre.get(c.id_cliente) ?? 0,
      ultima_compra: c.ultima_compra,
      participacion_pct: part,
      clasificacion_abc,
    };
  });

  const concentracion_top3_pct = redondear(
    clientes.slice(0, 3).reduce((s, c) => s + c.participacion_pct, 0)
  );

  const mesPrev = mesAnterior(mes);
  const clientes_inactivos = db
    .prepare(
      `SELECT c.id_cliente, c.nombre, ROUND(SUM(v.total), 2) AS total_mes_anterior
       FROM venta v
       JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE strftime('%Y-%m', v.fecha) = ? AND v.saldo_inicial = 0
         AND NOT EXISTS (
           SELECT 1 FROM venta v2
           WHERE v2.id_cliente = c.id_cliente AND strftime('%Y-%m', v2.fecha) = ? AND v2.saldo_inicial = 0
         )
       GROUP BY c.id_cliente, c.nombre
       ORDER BY total_mes_anterior DESC`
    )
    .all(mesPrev, mes) as Array<{
    id_cliente: number;
    nombre: string;
    total_mes_anterior: number;
  }>;

  // f) Ventas por día y por semana
  const ventas_por_dia = db
    .prepare(
      `SELECT v.fecha,
              COUNT(DISTINCT v.id_venta) AS despachos,
              COALESCE(SUM((SELECT SUM(d.paquetes) FROM venta_detalle d WHERE d.id_venta = v.id_venta)), 0) AS paquetes,
              ROUND(SUM(v.total), 2) AS total
       FROM venta v
       WHERE strftime('%Y-%m', v.fecha) = ? AND v.saldo_inicial = 0
       GROUP BY v.fecha
       ORDER BY v.fecha ASC`
    )
    .all(mes) as Array<{ fecha: string; despachos: number; paquetes: number; total: number }>;

  const semanasMapa = new Map<number, { despachos: number; total: number }>();
  let mejor_dia: { fecha: string; total: number } | null = null;
  for (const vd of ventas_por_dia) {
    if (!mejor_dia || vd.total > mejor_dia.total) {
      mejor_dia = { fecha: vd.fecha, total: vd.total };
    }
    const diaNum = Number(vd.fecha.slice(8, 10));
    const sem = Math.min(5, Math.floor((diaNum - 1) / 7) + 1);
    const prev = semanasMapa.get(sem) ?? { despachos: 0, total: 0 };
    semanasMapa.set(sem, {
      despachos: prev.despachos + vd.despachos,
      total: redondear(prev.total + vd.total),
    });
  }
  const rangosSemana = ["Días 1–7", "Días 8–14", "Días 15–21", "Días 22–28", `Días 29–${diasMes}`];
  const ventas_por_semana = Array.from({ length: 5 }, (_, idx) => {
    const sem = idx + 1;
    const info = semanasMapa.get(sem) ?? { despachos: 0, total: 0 };
    return {
      semana: sem,
      etiqueta: `Semana ${sem} (${rangosSemana[idx]})`,
      despachos: info.despachos,
      total: info.total,
    };
  }).filter((s) => s.semana < 5 || diasMes >= 29);

  const promedio_dia_habil = redondear(base.ventas / diasHabilesMes(mes));

  // g) Producción del mes
  const prodStats = db
    .prepare(
      `SELECT COUNT(*) AS bidones_cerrados,
              COALESCE(SUM(litros_entrada), 0) AS litros_entrada,
              COALESCE(SUM(litros_merma), 0) AS merma_litros,
              COALESCE(AVG(minutos_ciclo), 0) AS minutos_promedio_ciclo
       FROM lote_produccion
       WHERE estado = 'cerrado' AND strftime('%Y-%m', fecha) = ?`
    )
    .get(mes) as {
    bidones_cerrados: number;
    litros_entrada: number;
    merma_litros: number;
    minutos_promedio_ciclo: number;
  };

  const merma_pct =
    prodStats.litros_entrada > 0
      ? redondear((prodStats.merma_litros / prodStats.litros_entrada) * 100)
      : 0;
  const utilizacion_capacidad_pct = redondear(
    (prodStats.bidones_cerrados / CAPACIDAD_BIDONES_MES) * 100
  );

  const prodPorProducto = db
    .prepare(
      `SELECT p.id_producto, p.nombre,
              COALESCE((SELECT SUM(e.paquetes)
                        FROM envasado e JOIN lote_produccion l ON l.id_lote = e.id_lote
                        WHERE e.id_producto = p.id_producto AND l.estado = 'cerrado' AND strftime('%Y-%m', l.fecha) = ?), 0) AS producidos,
              COALESCE((SELECT SUM(d.paquetes)
                        FROM venta_detalle d JOIN venta v ON v.id_venta = d.id_venta
                        WHERE d.id_producto = p.id_producto AND strftime('%Y-%m', v.fecha) = ? AND v.saldo_inicial = 0), 0) AS vendidos
       FROM producto p
       ORDER BY p.id_producto`
    )
    .all(mes, mes) as Array<{
    id_producto: number;
    nombre: string;
    producidos: number;
    vendidos: number;
  }>;

  const balance_productos = prodPorProducto.map((bp) => ({
    ...bp,
    balance: bp.producidos - bp.vendidos,
  }));

  // h) Inventario al momento de generar (foto)
  const invRows = db
    .prepare(
      `SELECT p.id_producto, p.nombre, p.presentacion_ml, p.unid_por_paquete,
              i.saldo_paquetes
       FROM inventario i
       JOIN producto p ON p.id_producto = i.id_producto
       ORDER BY p.id_producto`
    )
    .all() as Array<{
    id_producto: number;
    nombre: string;
    presentacion_ml: number;
    unid_por_paquete: number;
    saldo_paquetes: number;
  }>;

  const invProductos = invRows.map((r) => {
    const litros = r.saldo_paquetes * litrosPorPaquete(r);
    const valor_costo = redondear((litros * costoLitro) / (1 - MODELO_INFORME.merma));
    return {
      id_producto: r.id_producto,
      nombre: r.nombre,
      saldo_paquetes: r.saldo_paquetes,
      valor_costo,
    };
  });
  const alcohol_litros = redondear(alcoholDisponibleLitros());
  const alcohol_valor = redondear(alcohol_litros * costoLitro);
  const valor_total_inv = redondear(
    invProductos.reduce((s, p) => s + p.valor_costo, 0) + alcohol_valor
  );

  // i) Punto de equilibrio
  const punto_equilibrio =
    margen_bruto_pct > 0
      ? redondear(base.gastos_negocio / (margen_bruto_pct / 100))
      : null;
  const cumplimiento_pct =
    punto_equilibrio && punto_equilibrio > 0
      ? redondear((base.ventas / punto_equilibrio) * 100)
      : null;

  // j) Comparación con el mes anterior
  const prevBase = resumenMesBase(mesPrev);
  const comparacion_anterior = {
    mes_anterior: mesPrev,
    hay_datos: prevBase.hay_datos,
    ventas_anterior: prevBase.ventas,
    variacion_ventas_pct: prevBase.hay_datos
      ? variacionPct(base.ventas, prevBase.ventas)
      : null,
    margen_bruto_anterior: prevBase.margen_bruto,
    variacion_margen_pct: prevBase.hay_datos
      ? variacionPct(base.margen_bruto, prevBase.margen_bruto)
      : null,
    gastos_anterior: prevBase.gastos_negocio,
    variacion_gastos_pct: prevBase.hay_datos
      ? variacionPct(base.gastos_negocio, prevBase.gastos_negocio)
      : null,
    utilidad_anterior: prevBase.utilidad_operativa,
    variacion_utilidad_pct: prevBase.hay_datos
      ? variacionPct(base.utilidad_operativa, prevBase.utilidad_operativa)
      : null,
  };

  // k) Contraste con MODELO_INFORME (mismo criterio de tablero/route.ts para costo unitario)
  const alcLotes = db
    .prepare(
      `SELECT COALESCE(SUM(l.litros_entrada * (c.precio_litro + c.flete / c.litros)), 0) AS alcohol
       FROM lote_produccion l JOIN compra c ON c.id_compra = l.id_compra
       WHERE l.estado = 'cerrado' AND strftime('%Y-%m', l.fecha) = ?`
    )
    .get(mes) as { alcohol: number };
  const litEnv = db
    .prepare(
      `SELECT COALESCE(SUM(e.litros_usados), 0) AS litros
       FROM envasado e JOIN lote_produccion l ON l.id_lote = e.id_lote
       WHERE strftime('%Y-%m', l.fecha) = ?`
    )
    .get(mes) as { litros: number };
  const paqEq = litEnv.litros / 12;
  const costoUnitEqReal =
    paqEq > 0 ? redondear((alcLotes.alcohol + base.gastos_negocio) / paqEq) : 0;

  const mkContraste = (
    indicador: string,
    real: number,
    modelo: number,
    unidad: "Bs" | "%" | "bidones"
  ) => {
    const diferencia_abs = redondear(real - modelo);
    const diferencia_rel_pct = variacionPct(real, modelo);
    return { indicador, real: redondear(real), modelo: redondear(modelo), diferencia_abs, diferencia_rel_pct, unidad };
  };

  const contraste_modelo = [
    mkContraste("Ventas mensuales", base.ventas, MODELO_INFORME.ventaMensual, "Bs"),
    mkContraste("Utilidad operativa", base.utilidad_operativa, MODELO_INFORME.utilidadMensual, "Bs"),
    mkContraste("Margen operativo", margen_operativo_pct, MODELO_INFORME.margenOperativo * 100, "%"),
    mkContraste("Merma de producción", merma_pct, MODELO_INFORME.merma * 100, "%"),
    mkContraste("Bidones procesados", prodStats.bidones_cerrados, MODELO_INFORME.bidonesMes, "bidones"),
    mkContraste("Costo por paquete eq. (1 L)", costoUnitEqReal, MODELO_INFORME.costoUnitarioPaqueteEq, "Bs"),
  ];

  // l) Controles de cuadre
  const sumaPorProd = redondear(productos.reduce((s, p) => s + p.importe, 0));
  const sumaPorCli = redondear(clientes.reduce((s, c) => s + c.importe, 0));
  const sumaPorDia = redondear(ventas_por_dia.reduce((s, d) => s + d.total, 0));
  const sumaGastosCat = redondear(gastosPorCat.reduce((s, g) => s + g.total, 0));

  const controles: ControlCuadre[] = [
    {
      texto: `Σ ventas por producto (${sumaPorProd.toFixed(2)}) = Σ por cliente (${sumaPorCli.toFixed(2)}) = total (${base.ventas.toFixed(2)})`,
      cuadra:
        Math.abs(sumaPorProd - base.ventas) <= 0.05 &&
        Math.abs(sumaPorCli - base.ventas) <= 0.05,
    },
    {
      texto: `Σ ventas por día (${sumaPorDia.toFixed(2)}) = ventas del mes (${base.ventas.toFixed(2)})`,
      cuadra: Math.abs(sumaPorDia - base.ventas) <= 0.05,
    },
    {
      texto: `Σ gastos negocio por categoría (${sumaGastosCat.toFixed(2)}) = gastos negocio (${base.gastos_negocio.toFixed(2)})`,
      cuadra: Math.abs(sumaGastosCat - base.gastos_negocio) <= 0.05,
    },
  ];

  // m) Notas automáticas por reglas
  const notas: string[] = [];
  if (comparacion_anterior.hay_datos && comparacion_anterior.variacion_ventas_pct !== null) {
    const dir = comparacion_anterior.variacion_ventas_pct >= 0 ? "subieron" : "bajaron";
    notas.push(
      `Las ventas ${dir} ${Math.abs(comparacion_anterior.variacion_ventas_pct).toFixed(2)} % respecto a ${mesPrev}.`
    );
  } else {
    notas.push(`No existen datos registrados en ${mesPrev} para comparar la variación de ventas.`);
  }

  const prodTop = [...productos].filter((p) => p.importe > 0).sort((a, b) => b.margen_pct - a.margen_pct)[0];
  if (prodTop) {
    notas.push(
      `El producto de mayor margen fue ${prodTop.nombre} con ${prodTop.margen_pct.toFixed(2)} % (ganancia Bs ${prodTop.ganancia.toFixed(2)}).`
    );
  }

  if (clientes.length > 0) {
    notas.push(
      `Los 3 clientes principales concentran el ${concentracion_top3_pct.toFixed(2)} % de la facturación del mes.`
    );
  }

  if (prodStats.bidones_cerrados > 0) {
    const estadoMerma = merma_pct <= MODELO_INFORME.merma * 100 ? "dentro de" : "por encima de";
    notas.push(
      `La merma real fue de ${merma_pct.toFixed(2)} % (${prodStats.merma_litros.toFixed(1)} L), ${estadoMerma} la meta del 2,00 %.`
    );
  }

  const vencidoCierre = redondear(tramo_31_60 + tramo_mas_60);
  if (vencidoCierre > 0) {
    notas.push(
      `Al cierre del mes había Bs ${vencidoCierre.toFixed(2)} en cuentas por cobrar con más de 30 días de antigüedad.`
    );
  }

  if (mejor_dia) {
    notas.push(
      `El mejor día de ventas fue ${mejor_dia.fecha} con Bs ${mejor_dia.total.toFixed(2)}.`
    );
  }

  if (clientes_inactivos.length > 0) {
    const nombres = clientes_inactivos.slice(0, 4).map((c) => c.nombre).join(", ");
    notas.push(
      `${clientes_inactivos.length} ${clientes_inactivos.length === 1 ? "cliente compró" : "clientes compraron"} el mes anterior y no este mes: ${nombres}.`
    );
  }

  return {
    mes,
    dias_del_mes: diasMes,
    resultado: {
      ventas: base.ventas,
      ventas_contado: base.ventas_contado,
      ventas_credito: base.ventas_credito,
      costo_estimado: base.costo_estimado,
      margen_bruto: base.margen_bruto,
      margen_bruto_pct,
      gastos_negocio: base.gastos_negocio,
      gastos_por_categoria: gastosPorCat,
      utilidad_operativa: base.utilidad_operativa,
      margen_operativo_pct,
      gastos_hogar,
      resultado_despues_hogar,
    },
    flujo_caja: {
      ventas_contado: base.ventas_contado,
      cobros_mes: cobrado_mes,
      ingresos_caja,
      gastos_negocio: base.gastos_negocio,
      gastos_hogar,
      egresos_caja,
      flujo_neto,
    },
    cobranza: {
      cobrado_mes,
      por_cobrar_cierre,
      tramos: { tramo_0_30, tramo_31_60, tramo_mas_60 },
      plazo_medio_cobro,
    },
    productos,
    clientes,
    concentracion_top3_pct,
    clientes_inactivos,
    ventas_por_dia,
    ventas_por_semana,
    mejor_dia,
    promedio_dia_habil,
    produccion: {
      bidones_cerrados: prodStats.bidones_cerrados,
      litros_entrada: redondear(prodStats.litros_entrada),
      merma_litros: redondear(prodStats.merma_litros),
      merma_pct,
      merma_modelo_pct: MODELO_INFORME.merma * 100,
      minutos_promedio_ciclo: redondear(prodStats.minutos_promedio_ciclo),
      utilizacion_capacidad_pct,
      balance_productos,
    },
    inventario_foto: {
      rotulo: `Saldo al ${hoyLocal()} (al momento de generar el cierre)`,
      productos: invProductos,
      alcohol_litros,
      alcohol_valor,
      valor_total: valor_total_inv,
    },
    punto_equilibrio: {
      gastos_negocio: base.gastos_negocio,
      margen_bruto_pct,
      punto_equilibrio,
      cumplimiento_pct,
    },
    comparacion_anterior,
    contraste_modelo,
    gastos_detalle,
    controles,
    notas,
  };
}

export async function generarExcelMes(params: {
  resumen: ResumenMes;
  cierre: CierreMesGuardado | null;
  generadoEn: string;
}): Promise<Buffer> {
  const { resumen, cierre, generadoEn } = params;
  const esCerrado = cierre?.estado === "cerrado";
  const estadoTexto = esCerrado
    ? `CERRADO v${cierre.version}`
    : cierre?.estado === "reabierto"
      ? `REABIERTO v${cierre.version} (BORRADOR)`
      : "BORRADOR";

  const wb = new ExcelJS.Workbook();
  wb.creator = "SIGA 1.0";
  wb.created = new Date();

  // 1. Resumen
  const hRes = wb.addWorksheet("Resumen");
  hRes.columns = [{ width: 38 }, { width: 20 }, { width: 36 }];
  hRes.addRow(["SIGA 1.0 — Alcohol 96° (Sucre)", "", ""]);
  hRes.getCell("A1").font = { bold: true, size: 14, color: { argb: "FF1F3864" } };
  hRes.addRow(["Cierre mensual", `Periodo: ${resumen.mes}`, `Estado: ${estadoTexto}`]);
  hRes.addRow([]);
  hRes.addRow(["Indicador", "Valor", "Detalle"]);

  const filasRes: Array<[string, number, string, boolean]> = [
    ["Ventas del mes (devengado)", resumen.resultado.ventas, `Contado Bs ${resumen.resultado.ventas_contado.toFixed(2)} · Crédito Bs ${resumen.resultado.ventas_credito.toFixed(2)}`, true],
    ["Costo estimado de lo vendido", resumen.resultado.costo_estimado, "Costo promedio alcohol con merma 2 %", true],
    ["Margen bruto", resumen.resultado.margen_bruto, `${resumen.resultado.margen_bruto_pct.toFixed(2)} % sobre ventas`, true],
    ["Gastos del negocio", resumen.resultado.gastos_negocio, `${resumen.resultado.gastos_por_categoria.length} categorías`, true],
    ["Utilidad operativa", resumen.resultado.utilidad_operativa, `Margen operativo: ${resumen.resultado.margen_operativo_pct.toFixed(2)} %`, true],
    ["Gastos del hogar (aparte)", resumen.resultado.gastos_hogar, "No afecta la utilidad operativa", true],
    ["Resultado después del hogar", resumen.resultado.resultado_despues_hogar, "Utilidad operativa − gastos hogar", true],
    ["Cobrado en el mes", resumen.cobranza.cobrado_mes, "Cobros aplicados en el periodo", true],
    ["Por cobrar al cierre del mes", resumen.cobranza.por_cobrar_cierre, "Saldo histórico reconstruido al fin de mes", true],
    ["Flujo neto de caja", resumen.flujo_caja.flujo_neto, "Entradas (contado + cobros) − salidas", true],
    ["Punto de equilibrio (Bs)", resumen.punto_equilibrio.punto_equilibrio ?? 0, `Cumplimiento: ${resumen.punto_equilibrio.cumplimiento_pct?.toFixed(2) ?? "—"} %`, true],
  ];
  for (const [ind, val, det, esMon] of filasRes) {
    const r = hRes.addRow([ind, val, det]);
    if (esMon) r.getCell(2).numFmt = FORMATO_BS;
  }
  hRes.addRow([]);
  hRes.addRow(["Observaciones automáticas", "", ""]);
  for (const n of resumen.notas) {
    hRes.addRow(["•", n, ""]);
  }
  aplicarEstiloHoja(hRes, 4, 3, 4 + filasRes.length);

  // 2. Resultado (con fórmulas)
  const hRdo = wb.addWorksheet("Resultado");
  hRdo.columns = [{ width: 38 }, { width: 20 }, { width: 16 }];
  hRdo.addRow(["Estado de Resultados del Mes", "Importe (Bs)", "% s/ Ventas"]);
  const rVentas = hRdo.addRow(["Ventas totales (devengado)", resumen.resultado.ventas, 1]);
  rVentas.getCell(2).numFmt = FORMATO_BS;
  rVentas.getCell(3).numFmt = "0.00%";

  const rCosto = hRdo.addRow(["Costo estimado de lo vendido", resumen.resultado.costo_estimado, { formula: "B3/B2", result: resumen.resultado.ventas > 0 ? resumen.resultado.costo_estimado / resumen.resultado.ventas : 0 }]);
  rCosto.getCell(2).numFmt = FORMATO_BS;
  rCosto.getCell(3).numFmt = "0.00%";

  const rMargen = hRdo.addRow([
    "Margen bruto",
    { formula: "B2-B3", result: resumen.resultado.margen_bruto },
    { formula: "B4/B2", result: resumen.resultado.margen_bruto_pct / 100 },
  ]);
  rMargen.font = { bold: true };
  rMargen.getCell(2).numFmt = FORMATO_BS;
  rMargen.getCell(3).numFmt = "0.00%";

  const filaInicioGastos = 5;
  for (const cat of resumen.resultado.gastos_por_categoria) {
    const r = hRdo.addRow([`Gasto negocio: ${cat.categoria}`, cat.total, { formula: `B${hRdo.rowCount + 1}/B2`, result: resumen.resultado.ventas > 0 ? cat.total / resumen.resultado.ventas : 0 }]);
    r.getCell(2).numFmt = FORMATO_BS;
    r.getCell(3).numFmt = "0.00%";
  }
  const filaFinGastos = hRdo.rowCount;
  const formulaSumGastos =
    filaFinGastos >= filaInicioGastos ? `SUM(B${filaInicioGastos}:B${filaFinGastos})` : "0";
  const rTotGastos = hRdo.addRow([
    "Total gastos del negocio",
    filaFinGastos >= filaInicioGastos
      ? { formula: formulaSumGastos, result: resumen.resultado.gastos_negocio }
      : 0,
    { formula: `B${hRdo.rowCount + 1}/B2`, result: resumen.resultado.ventas > 0 ? resumen.resultado.gastos_negocio / resumen.resultado.ventas : 0 },
  ]);
  rTotGastos.font = { bold: true };
  rTotGastos.getCell(2).numFmt = FORMATO_BS;
  rTotGastos.getCell(3).numFmt = "0.00%";

  const filaTotGastos = hRdo.rowCount;
  const rUtil = hRdo.addRow([
    "Utilidad operativa",
    { formula: `B4-B${filaTotGastos}`, result: resumen.resultado.utilidad_operativa },
    { formula: `B${hRdo.rowCount + 1}/B2`, result: resumen.resultado.margen_operativo_pct / 100 },
  ]);
  rUtil.font = { bold: true };
  rUtil.getCell(2).numFmt = FORMATO_BS;
  rUtil.getCell(3).numFmt = "0.00%";

  const filaUtil = hRdo.rowCount;
  const rHogar = hRdo.addRow(["Gastos del hogar (aparte)", resumen.resultado.gastos_hogar, ""]);
  rHogar.getCell(2).numFmt = FORMATO_BS;

  const rDespues = hRdo.addRow([
    "Resultado después del hogar",
    { formula: `B${filaUtil}-B${hRdo.rowCount}`, result: resumen.resultado.resultado_despues_hogar },
    "",
  ]);
  rDespues.font = { bold: true };
  rDespues.getCell(2).numFmt = FORMATO_BS;
  aplicarEstiloHoja(hRdo, 1, 3, hRdo.rowCount);

  // 3. Productos (con fórmulas)
  const hProd = wb.addWorksheet("Productos");
  hProd.columns = [
    { width: 28 },
    { width: 12 },
    { width: 12 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 14 },
    { width: 16 },
  ];
  hProd.addRow(["Producto", "Paquetes", "Litros", "Importe (Bs)", "Costo (Bs)", "Ganancia (Bs)", "Margen %", "Participación %"]);
  const totRowProd = resumen.productos.length + 2;
  for (let i = 0; i < resumen.productos.length; i++) {
    const p = resumen.productos[i];
    const f = i + 2;
    const r = hProd.addRow([
      p.nombre,
      p.paquetes,
      p.litros,
      p.importe,
      p.costo_estimado,
      { formula: `D${f}-E${f}`, result: p.ganancia },
      { formula: `IF(D${f}>0,F${f}/D${f},0)`, result: p.margen_pct / 100 },
      { formula: `IF(D$${totRowProd}>0,D${f}/D$${totRowProd},0)`, result: p.participacion_pct / 100 },
    ]);
    r.getCell(4).numFmt = FORMATO_BS;
    r.getCell(5).numFmt = FORMATO_BS;
    r.getCell(6).numFmt = FORMATO_BS;
    r.getCell(7).numFmt = "0.00%";
    r.getCell(8).numFmt = "0.00%";
  }
  const uP = resumen.productos.length + 1;
  const rTP = hProd.addRow([
    "TOTAL",
    uP >= 2 ? { formula: `SUM(B2:B${uP})`, result: resumen.productos.reduce((s, p) => s + p.paquetes, 0) } : 0,
    uP >= 2 ? { formula: `SUM(C2:C${uP})`, result: redondear(resumen.productos.reduce((s, p) => s + p.litros, 0)) } : 0,
    uP >= 2 ? { formula: `SUM(D2:D${uP})`, result: resumen.resultado.ventas } : 0,
    uP >= 2 ? { formula: `SUM(E2:E${uP})`, result: resumen.resultado.costo_estimado } : 0,
    uP >= 2 ? { formula: `SUM(F2:F${uP})`, result: resumen.resultado.margen_bruto } : 0,
    { formula: `IF(D${totRowProd}>0,F${totRowProd}/D${totRowProd},0)`, result: resumen.resultado.margen_bruto_pct / 100 },
    1,
  ]);
  rTP.font = { bold: true };
  rTP.getCell(4).numFmt = FORMATO_BS;
  rTP.getCell(5).numFmt = FORMATO_BS;
  rTP.getCell(6).numFmt = FORMATO_BS;
  rTP.getCell(7).numFmt = "0.00%";
  rTP.getCell(8).numFmt = "0.00%";
  aplicarEstiloHoja(hProd, 1, 8, Math.max(1, uP));

  // 4. Clientes
  const hCli = wb.addWorksheet("Clientes");
  hCli.columns = [
    { width: 28 },
    { width: 16 },
    { width: 12 },
    { width: 12 },
    { width: 16 },
    { width: 12 },
    { width: 16 },
    { width: 14 },
    { width: 14 },
    { width: 8 },
  ];
  hCli.addRow(["Cliente", "Importe (Bs)", "Despachos", "Paquetes", "Ticket prom.", "% Crédito", "Saldo cierre", "Última compra", "Participación %", "ABC"]);
  for (const c of resumen.clientes) {
    const r = hCli.addRow([
      c.nombre,
      c.importe,
      c.despachos,
      c.paquetes,
      c.ticket_promedio,
      c.pct_credito / 100,
      c.saldo_cierre,
      c.ultima_compra ?? "—",
      c.participacion_pct / 100,
      c.clasificacion_abc,
    ]);
    r.getCell(2).numFmt = FORMATO_BS;
    r.getCell(5).numFmt = FORMATO_BS;
    r.getCell(6).numFmt = "0.00%";
    r.getCell(7).numFmt = FORMATO_BS;
    r.getCell(9).numFmt = "0.00%";
  }
  aplicarEstiloHoja(hCli, 1, 10, Math.max(1, hCli.rowCount));

  // 5. Ventas por día
  const hVD = wb.addWorksheet("Ventas por día");
  hVD.columns = [{ width: 16 }, { width: 14 }, { width: 14 }, { width: 18 }];
  hVD.addRow(["Fecha", "Despachos", "Paquetes", "Total (Bs)"]);
  for (const vd of resumen.ventas_por_dia) {
    const r = hVD.addRow([vd.fecha, vd.despachos, vd.paquetes, vd.total]);
    r.getCell(4).numFmt = FORMATO_BS;
  }
  const uVD = hVD.rowCount;
  const rTotVD = hVD.addRow([
    "TOTAL",
    uVD >= 2 ? { formula: `SUM(B2:B${uVD})`, result: resumen.ventas_por_dia.reduce((s, d) => s + d.despachos, 0) } : 0,
    uVD >= 2 ? { formula: `SUM(C2:C${uVD})`, result: resumen.ventas_por_dia.reduce((s, d) => s + d.paquetes, 0) } : 0,
    uVD >= 2 ? { formula: `SUM(D2:D${uVD})`, result: resumen.resultado.ventas } : 0,
  ]);
  rTotVD.font = { bold: true };
  rTotVD.getCell(4).numFmt = FORMATO_BS;
  aplicarEstiloHoja(hVD, 1, 4, Math.max(1, uVD));

  // 6. Gastos
  const hGas = wb.addWorksheet("Gastos");
  hGas.columns = [{ width: 14 }, { width: 22 }, { width: 36 }, { width: 14 }, { width: 18 }];
  hGas.addRow(["Fecha", "Categoría", "Concepto", "Destino", "Importe (Bs)"]);
  for (const g of resumen.gastos_detalle) {
    const r = hGas.addRow([g.fecha, g.categoria, g.concepto ?? "—", g.destino, g.importe]);
    r.getCell(5).numFmt = FORMATO_BS;
  }
  aplicarEstiloHoja(hGas, 1, 5, Math.max(1, hGas.rowCount));

  // 7. Cobranza
  const hCob = wb.addWorksheet("Cobranza");
  hCob.columns = [{ width: 34 }, { width: 20 }];
  hCob.addRow(["Indicador de cobranza", "Importe / Días"]);
  const filasCob: Array<[string, number, boolean]> = [
    ["Cobrado en el mes (Bs)", resumen.cobranza.cobrado_mes, true],
    ["Por cobrar al cierre del mes (Bs)", resumen.cobranza.por_cobrar_cierre, true],
    ["Tramo 0–30 días (Bs)", resumen.cobranza.tramos.tramo_0_30, true],
    ["Tramo 31–60 días (Bs)", resumen.cobranza.tramos.tramo_31_60, true],
    ["Tramo más de 60 días (Bs)", resumen.cobranza.tramos.tramo_mas_60, true],
    ["Plazo medio de cobro (días)", resumen.cobranza.plazo_medio_cobro ?? 0, false],
  ];
  for (const [k, v, mon] of filasCob) {
    const r = hCob.addRow([k, v]);
    if (mon) r.getCell(2).numFmt = FORMATO_BS;
  }
  aplicarEstiloHoja(hCob, 1, 2, hCob.rowCount);

  // 8. Producción e inventario
  const hPI = wb.addWorksheet("Producción e inventario");
  hPI.columns = [{ width: 32 }, { width: 16 }, { width: 16 }, { width: 16 }];
  hPI.addRow(["Producción / Inventario", "Valor / Prod.", "Vendidos / Valor", "Balance"]);
  hPI.addRow(["Bidones cerrados", resumen.produccion.bidones_cerrados, "", ""]);
  hPI.addRow(["Litros de entrada", resumen.produccion.litros_entrada, "", ""]);
  hPI.addRow(["Merma real (L / %)", resumen.produccion.merma_litros, `${resumen.produccion.merma_pct.toFixed(2)} %`, ""]);
  hPI.addRow(["Utilización de capacidad (%)", `${resumen.produccion.utilizacion_capacidad_pct.toFixed(2)} %`, "", ""]);
  hPI.addRow(["Alcohol a granel (L / Bs)", resumen.inventario_foto.alcohol_litros, resumen.inventario_foto.alcohol_valor, ""]).getCell(3).numFmt = FORMATO_BS;
  hPI.addRow([]);
  hPI.addRow(["Balance por producto (paq.)", "Producidos", "Vendidos", "Balance"]);
  for (const bp of resumen.produccion.balance_productos) {
    hPI.addRow([bp.nombre, bp.producidos, bp.vendidos, bp.balance]);
  }
  hPI.addRow([]);
  hPI.addRow([resumen.inventario_foto.rotulo, "Saldo (paq.)", "Valor costo (Bs)", ""]);
  for (const ip of resumen.inventario_foto.productos) {
    const r = hPI.addRow([ip.nombre, ip.saldo_paquetes, ip.valor_costo, ""]);
    r.getCell(3).numFmt = FORMATO_BS;
  }
  aplicarEstiloHoja(hPI, 1, 4, hPI.rowCount);

  // 9. Contraste modelo
  const hCon = wb.addWorksheet("Contraste modelo");
  hCon.columns = [{ width: 30 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }];
  hCon.addRow(["Indicador", "Real", "Modelo", "Diferencia", "Variación %"]);
  for (const cm of resumen.contraste_modelo) {
    const r = hCon.addRow([
      cm.indicador,
      cm.real,
      cm.modelo,
      cm.diferencia_abs,
      cm.diferencia_rel_pct !== null ? cm.diferencia_rel_pct / 100 : 0,
    ]);
    if (cm.unidad === "Bs") {
      r.getCell(2).numFmt = FORMATO_BS;
      r.getCell(3).numFmt = FORMATO_BS;
      r.getCell(4).numFmt = FORMATO_BS;
    }
    r.getCell(5).numFmt = "0.00%";
  }
  aplicarEstiloHoja(hCon, 1, 5, hCon.rowCount);

  // 10. Notas
  const hNot = wb.addWorksheet("Notas");
  hNot.columns = [{ width: 28 }, { width: 72 }];
  hNot.addRow(["Sección", "Detalle"]);
  hNot.addRow(["Fecha de generación", generadoEn]);
  hNot.addRow(["Estado", estadoTexto]);
  hNot.addRow(["Criterio de cobranza", "Saldo por cobrar reconstruido históricamente al fin de mes (ventas a crédito hasta fin de mes − cobros hasta fin de mes)."]);
  hNot.addRow(["Criterio de inventario", resumen.inventario_foto.rotulo]);
  hNot.addRow(["Gráfico de barras", "Omitido porque exceljs no soporta gráficos nativos de Excel."]);
  for (const c of resumen.controles) {
    hNot.addRow([c.cuadra ? "Control OK" : "Control con diferencia", c.texto]);
  }
  for (const n of resumen.notas) {
    hNot.addRow(["Nota automática", n]);
  }
  aplicarEstiloHoja(hNot, 1, 2, hNot.rowCount);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

// =====================================================================
// Resumen anual: suma de los 12 meses con el MISMO cálculo del cierre mensual
// (resumenMesBase), así los totales del año coinciden con los de cada mes.
// No se "cierra": los meses ya se cierran uno por uno; esto es un resumen.
// =====================================================================

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function esAnioValido(anio: string): boolean {
  return /^\d{4}$/.test(anio) && Number(anio) >= 2000 && Number(anio) <= 2100;
}

function aniosConDatos(): string[] {
  const filas = db
    .prepare(
      `SELECT DISTINCT strftime('%Y', fecha) AS anio FROM (
         SELECT fecha FROM venta WHERE saldo_inicial = 0
         UNION ALL SELECT fecha FROM gasto
         UNION ALL SELECT fecha FROM lote_produccion
         UNION ALL SELECT fecha FROM compra
       )`
    )
    .all() as { anio: string }[];
  const anios = new Set(filas.map((f) => f.anio));
  anios.add(hoyLocal().slice(0, 4));
  return [...anios].sort().reverse();
}

function mesDelAnio(mes: string, mesActual: string): MesDelAnio {
  const base = resumenMesBase(mes);
  const { hogar } = db
    .prepare(
      `SELECT COALESCE(SUM(importe), 0) AS hogar FROM gasto
       WHERE destino = 'hogar' AND strftime('%Y-%m', fecha) = ?`
    )
    .get(mes) as { hogar: number };
  const { cobros } = db
    .prepare("SELECT COALESCE(SUM(importe), 0) AS cobros FROM cobro WHERE strftime('%Y-%m', fecha) = ?")
    .get(mes) as { cobros: number };
  const prod = db
    .prepare(
      `SELECT COUNT(*) AS bidones, COALESCE(SUM(litros_entrada), 0) AS entrada, COALESCE(SUM(litros_merma), 0) AS merma
       FROM lote_produccion WHERE estado = 'cerrado' AND strftime('%Y-%m', fecha) = ?`
    )
    .get(mes) as { bidones: number; entrada: number; merma: number };
  const cierre = db.prepare("SELECT estado FROM cierre WHERE tipo = 'mes' AND periodo = ?").get(mes) as
    | { estado: "cerrado" | "reabierto" }
    | undefined;

  const gastos_hogar = redondear(hogar);
  return {
    mes,
    etiqueta: MESES_CORTOS[Number(mes.slice(5, 7)) - 1],
    futuro: mes > mesActual,
    ventas: base.ventas,
    ventas_contado: base.ventas_contado,
    ventas_credito: base.ventas_credito,
    costo_estimado: base.costo_estimado,
    margen_bruto: base.margen_bruto,
    gastos_negocio: base.gastos_negocio,
    utilidad_operativa: base.utilidad_operativa,
    gastos_hogar,
    resultado_despues_hogar: redondear(base.utilidad_operativa - gastos_hogar),
    cobros: redondear(cobros),
    bidones: prod.bidones,
    merma_pct: prod.entrada > 0 ? redondear((prod.merma / prod.entrada) * 100) : null,
    cierre: cierre?.estado ?? null,
  };
}

export function resumenAnio(anio: string): ResumenAnio {
  const mesActual = mesActualLocal();
  const meses = Array.from({ length: 12 }, (_, i) =>
    mesDelAnio(`${anio}-${String(i + 1).padStart(2, "0")}`, mesActual)
  );
  const conDatos = meses.filter((m) => m.ventas > 0 || m.gastos_negocio > 0 || m.bidones > 0);

  const sumar = (campo: keyof ResumenAnio["totales"]) =>
    redondear(meses.reduce((s, m) => s + (m[campo] as number), 0));
  const totales: ResumenAnio["totales"] = {
    ventas: sumar("ventas"),
    ventas_contado: sumar("ventas_contado"),
    ventas_credito: sumar("ventas_credito"),
    costo_estimado: sumar("costo_estimado"),
    margen_bruto: sumar("margen_bruto"),
    gastos_negocio: sumar("gastos_negocio"),
    utilidad_operativa: sumar("utilidad_operativa"),
    gastos_hogar: sumar("gastos_hogar"),
    resultado_despues_hogar: sumar("resultado_despues_hogar"),
    cobros: sumar("cobros"),
    bidones: meses.reduce((s, m) => s + m.bidones, 0),
  };

  const prodAnio = db
    .prepare(
      `SELECT COALESCE(SUM(litros_entrada), 0) AS entrada, COALESCE(SUM(litros_merma), 0) AS merma
       FROM lote_produccion WHERE estado = 'cerrado' AND strftime('%Y', fecha) = ?`
    )
    .get(anio) as { entrada: number; merma: number };
  const mesesConProduccion = meses.filter((m) => m.bidones > 0).length;
  const mejor = [...meses].sort((a, b) => b.ventas - a.ventas)[0];

  // Año anterior (mismo cálculo, solo totales)
  const anioAnt = String(Number(anio) - 1);
  let ventasAnt = 0;
  let utilidadAnt = 0;
  for (let i = 1; i <= 12; i++) {
    const b = resumenMesBase(`${anioAnt}-${String(i).padStart(2, "0")}`);
    ventasAnt += b.ventas;
    utilidadAnt += b.utilidad_operativa;
  }
  ventasAnt = redondear(ventasAnt);
  utilidadAnt = redondear(utilidadAnt);

  // Contraste con el informe, prorrateado a los meses con datos (por si el año está incompleto)
  const n = conDatos.length;
  const etiquetaMeses = `${n} ${n === 1 ? "mes" : "meses"}`;
  const margenOpPct = totales.ventas > 0 ? redondear((totales.utilidad_operativa / totales.ventas) * 100) : null;
  const mermaPct = prodAnio.entrada > 0 ? redondear((prodAnio.merma / prodAnio.entrada) * 100) : null;
  const contraste = (indicador: string, real: number, modelo: number, unidad: "Bs" | "%" | "bidones") => ({
    indicador,
    real: redondear(real),
    modelo: redondear(modelo),
    diferencia_rel_pct: variacionPct(real, modelo),
    unidad,
  });
  const contraste_modelo =
    n === 0
      ? []
      : [
          contraste(`Ventas (${etiquetaMeses})`, totales.ventas, MODELO_INFORME.ventaMensual * n, "Bs"),
          contraste(`Utilidad operativa (${etiquetaMeses})`, totales.utilidad_operativa, MODELO_INFORME.utilidadMensual * n, "Bs"),
          contraste("Margen operativo", margenOpPct ?? 0, MODELO_INFORME.margenOperativo * 100, "%"),
          contraste(`Bidones procesados (${etiquetaMeses})`, totales.bidones, MODELO_INFORME.bidonesMes * n, "bidones"),
          contraste("Merma de producción", mermaPct ?? 0, MODELO_INFORME.merma * 100, "%"),
        ];

  return {
    anio,
    anios_disponibles: aniosConDatos(),
    meses,
    meses_con_datos: n,
    totales,
    margen_bruto_pct: totales.ventas > 0 ? redondear((totales.margen_bruto / totales.ventas) * 100) : null,
    margen_operativo_pct: margenOpPct,
    merma_pct: mermaPct,
    utilizacion_capacidad_pct:
      mesesConProduccion > 0
        ? redondear((totales.bidones / (CAPACIDAD_BIDONES_MES * mesesConProduccion)) * 100)
        : null,
    mejor_mes: mejor && mejor.ventas > 0 ? { mes: mejor.mes, ventas: mejor.ventas } : null,
    meses_cerrados: meses.filter((m) => m.cierre === "cerrado").length,
    anterior: {
      anio: anioAnt,
      ventas: ventasAnt,
      utilidad_operativa: utilidadAnt,
      hay_datos: ventasAnt > 0 || utilidadAnt !== 0,
    },
    variacion_ventas_pct: variacionPct(totales.ventas, ventasAnt),
    variacion_utilidad_pct: variacionPct(totales.utilidad_operativa, utilidadAnt),
    contraste_modelo,
  };
}

export async function generarExcelAnio(params: { resumen: ResumenAnio; generadoEn: string }): Promise<Buffer> {
  const { resumen, generadoEn } = params;
  const wb = new ExcelJS.Workbook();
  wb.creator = "SIGA 1.0";
  wb.created = new Date();

  // 1. Mes a mes
  const h = wb.addWorksheet("Mes a mes");
  h.addRow([`SIGA 1.0 — Alcohol 96° (Sucre) · Resumen anual ${resumen.anio}`]);
  h.getCell("A1").font = { bold: true, size: 14, color: { argb: "FF1F3864" } };
  h.addRow([
    `Generado el ${generadoEn} · ${resumen.meses_con_datos} meses con datos · ${resumen.meses_cerrados} meses cerrados`,
  ]);
  h.addRow([]);
  const titulos = [
    "Mes", "Ventas", "Contado", "Crédito", "Costo estimado", "Margen bruto", "Gastos negocio",
    "Utilidad operativa", "Gastos hogar", "Resultado tras hogar", "Cobros", "Bidones", "Merma %", "Cierre mensual",
  ];
  h.addRow(titulos);
  const filaEnc = h.rowCount;
  for (const m of resumen.meses) {
    h.addRow([
      m.mes, m.ventas, m.ventas_contado, m.ventas_credito, m.costo_estimado, m.margen_bruto, m.gastos_negocio,
      m.utilidad_operativa, m.gastos_hogar, m.resultado_despues_hogar, m.cobros, m.bidones,
      m.merma_pct ?? "", m.futuro ? "—" : (m.cierre ?? "abierto"),
    ]);
  }
  const primera = filaEnc + 1;
  const ultima = h.rowCount;
  // Fila de totales con fórmulas (se puede verificar en Excel); el resultado guardado es el del sistema
  const t = resumen.totales;
  const valoresTotal = [
    t.ventas, t.ventas_contado, t.ventas_credito, t.costo_estimado, t.margen_bruto, t.gastos_negocio,
    t.utilidad_operativa, t.gastos_hogar, t.resultado_despues_hogar, t.cobros, t.bidones,
  ];
  const filaTotal = h.addRow(["TOTAL"]);
  valoresTotal.forEach((v, i) => {
    const col = h.getColumn(i + 2).letter;
    filaTotal.getCell(i + 2).value = { formula: `SUM(${col}${primera}:${col}${ultima})`, result: v };
  });
  filaTotal.font = { bold: true };
  h.columns.forEach((col, i) => {
    col.width = i === 0 ? 12 : 16;
    if (i >= 1 && i <= 10) col.numFmt = FORMATO_BS;
  });
  aplicarEstiloHoja(h, filaEnc, titulos.length, ultima);

  // 2. Indicadores y contraste con el informe
  const hi = wb.addWorksheet("Indicadores");
  hi.columns = [{ width: 42 }, { width: 22 }, { width: 20 }, { width: 18 }];
  hi.addRow(["Indicador", "Valor"]);
  const indicadores: [string, number | string | null][] = [
    ["Margen bruto %", resumen.margen_bruto_pct],
    ["Margen operativo %", resumen.margen_operativo_pct],
    ["Merma de producción %", resumen.merma_pct],
    ["Utilización de capacidad %", resumen.utilizacion_capacidad_pct],
    ["Mejor mes", resumen.mejor_mes ? `${resumen.mejor_mes.mes} (Bs ${resumen.mejor_mes.ventas.toFixed(2)})` : "—"],
    [`Ventas ${resumen.anterior.anio}`, resumen.anterior.ventas],
    ["Variación de ventas %", resumen.variacion_ventas_pct],
    ["Variación de utilidad %", resumen.variacion_utilidad_pct],
  ];
  for (const [k, v] of indicadores) hi.addRow([k, v ?? "—"]);
  aplicarEstiloHoja(hi, 1, 2);
  hi.addRow([]);
  hi.addRow(["Contraste con el informe", "Real", "Modelo", "Diferencia %"]);
  const filaContraste = hi.getRow(hi.rowCount);
  for (let c = 1; c <= 4; c++) {
    filaContraste.getCell(c).font = ENCABEZADO_FONT;
    filaContraste.getCell(c).fill = ENCABEZADO_FILL;
  }
  for (const c of resumen.contraste_modelo) hi.addRow([c.indicador, c.real, c.modelo, c.diferencia_rel_pct ?? "—"]);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
