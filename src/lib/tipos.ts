// Tipos de datos que viajan entre la API (/api/...) y las pantallas.
// Si cambian una consulta, actualicen aquí el tipo correspondiente.

export type Proveedor = { id_proveedor: number; nombre: string; ciudad: string | null; contacto: string | null };

export type Cliente = {
  id_cliente: number;
  nombre: string;
  ciudad: string | null;
  tipo: "mayorista" | "minorista";
  limite_credito: number;
};

export type Producto = {
  id_producto: number;
  nombre: string;
  presentacion_ml: number;
  unid_por_paquete: number;
  precio_vigente: number;
};

export type CompraFila = {
  id_compra: number;
  fecha: string;
  proveedor: string;
  bidones: number;
  litros: number;
  precio_litro: number;
  flete: number;
  total: number;
  litros_restantes: number; // litros de esta compra que todavía no entraron a ningún lote
};

export type LoteFila = {
  id_lote: number;
  fecha: string;
  nro_bidon: string | null;
  id_compra: number;
  litros_entrada: number;
  litros_merma: number;
  minutos_ciclo: number | null;
  estado: "abierto" | "cerrado";
  envasado: string | null; // ej. "16 paq. Alcohol 96° 1 litro"
};

export type MesDelAnio = {
  mes: string; // 'YYYY-MM'
  etiqueta: string; // 'ene', 'feb'…
  futuro: boolean; // mes que todavía no llegó
  ventas: number;
  ventas_contado: number;
  ventas_credito: number;
  costo_estimado: number;
  margen_bruto: number;
  gastos_negocio: number;
  utilidad_operativa: number;
  gastos_hogar: number;
  resultado_despues_hogar: number;
  cobros: number;
  bidones: number;
  merma_pct: number | null;
  cierre: "cerrado" | "reabierto" | null; // estado del cierre mensual
};

export type ResumenAnio = {
  anio: string;
  anios_disponibles: string[];
  meses: MesDelAnio[];
  meses_con_datos: number;
  totales: Omit<MesDelAnio, "mes" | "etiqueta" | "futuro" | "cierre" | "merma_pct">;
  margen_bruto_pct: number | null;
  margen_operativo_pct: number | null;
  merma_pct: number | null;
  utilizacion_capacidad_pct: number | null; // bidones / (130 × meses con producción)
  mejor_mes: { mes: string; ventas: number } | null;
  meses_cerrados: number;
  anterior: { anio: string; ventas: number; utilidad_operativa: number; hay_datos: boolean };
  variacion_ventas_pct: number | null;
  variacion_utilidad_pct: number | null;
  contraste_modelo: Array<{
    indicador: string;
    real: number;
    modelo: number;
    diferencia_rel_pct: number | null;
    unidad: "Bs" | "%" | "bidones";
  }>;
};

export type SaldoInicialFila = {
  id_venta: number;
  fecha: string;
  id_cliente: number;
  cliente: string;
  total: number;
  saldo: number;
};

export type ResumenProduccion = {
  mes: string;
  lotes: LoteFila[];
  bidones_mes: number; // lotes cerrados en el mes
  capacidad_mes: number;
  merma_pct: number | null; // merma / litros que entraron, lotes cerrados del mes
  minutos_promedio: number | null;
  abiertos: number;
  siguiente_bidon: string; // sugerencia para el próximo n.º de bidón
};

export type CostoProductoFila = {
  id_producto: number;
  nombre: string;
  paquetes: number;
  litros: number;
  costo_alcohol: number;
  costo_mano_obra: number;
  costo_otros: number;
  costo_total: number;
  costo_paquete: number;
  precio: number;
  margen_paquete: number;
  margen_pct: number;
};

export type CostoCategoriaFila = { categoria: string; total: number; reparto: string };

export type ResumenCostos = {
  mes: string;
  costo_total: number;
  alcohol: number;
  gastos_negocio: number;
  litros_envasados: number;
  paquetes_equivalentes: number;
  costo_paquete_eq: number;
  costo_paquete_eq_informe: number;
  diferencia_informe_pct: number | null;
  merma_litros: number;
  lotes: number;
  productos: CostoProductoFila[];
  categorias: CostoCategoriaFila[];
};

export type VentaFila = {
  id_venta: number;
  fecha: string;
  cliente: string;
  condicion: "contado" | "credito";
  total: number;
  saldo: number;
  detalle: string;
};

export type CuentaPorCobrar = {
  id_cliente: number;
  cliente: string;
  ciudad: string | null;
  saldo: number;
  ventas_pendientes: number;
  dias_mas_antigua: number;
};

export type InventarioFila = {
  id_producto: number;
  nombre: string;
  saldo_paquetes: number;
  stock_minimo: number;
  ubicacion: string | null;
};

export type GastoFila = {
  id_gasto: number;
  fecha: string;
  categoria: string;
  concepto: string | null;
  importe: number;
  destino: "negocio" | "hogar";
};

export type CreditoCliente = {
  id_cliente: number;
  limite_credito: number;
  saldo_actual: number;
  disponible: number;
};

export type Movimiento = {
  fecha: string;
  tipo: "Venta" | "Producción" | "Compra" | "Cobro";
  detalle: string;
  cantidad: string;
  importe: number;
  estado: string;
  tono: "verde" | "amarillo" | "rojo" | "gris";
};

export type Tablero = {
  mes: string; // "noviembre 2026"
  bidones: { procesados: number; capacidad: number; porcentaje: number };
  ventas: { total: number; numero: number; paquetes: number };
  costo: { unitario: number; paquetesEquivalentes: number };
  porCobrar: { total: number; clientesVencidos: number };
  movimientos: Movimiento[];
  inventario: InventarioFila[];
  alcohol: { litros: number; dias: number };
  alertas: string[];
  registrosMes: number;
  ventasDiarias: { fecha: string; etiqueta: string; total: number; ventas: number }[]; // últimos 30 días
};

export type VentaPendiente = {
  id_venta: number;
  fecha: string;
  total: number;
  saldo: number;
  dias: number;
};

export type MovimientoCuenta = {
  fecha: string;
  tipo: "Venta a crédito" | "Cobro";
  referencia: string;
  cargo: number;
  abono: number;
  saldo_acumulado: number;
};

export type AntiguedadCliente = {
  id_cliente: number;
  cliente: string;
  tramo_0_30: number;
  tramo_31_60: number;
  tramo_mas_60: number;
  total: number;
};

export type AjusteInventario = {
  id_ajuste: number;
  fecha: string;
  id_producto: number;
  producto: string;
  saldo_sistema: number;
  saldo_contado: number;
  diferencia: number;
  motivo: string | null;
};

export type TipoCierre = "dia" | "mes" | "anio";

export type ArqueoCaja = {
  b200: number;
  b100: number;
  b50: number;
  b20: number;
  b10: number;
  m5: number;
  m2: number;
  m1: number;
  m050: number;
};

export type ControlCuadre = {
  texto: string;
  cuadra: boolean;
};

export type CobroPorMedio = {
  medio: string;
  cantidad: number;
  total: number;
};

export type CobroDiaFila = {
  id_cobro: number;
  fecha: string;
  id_venta: number;
  cliente: string;
  medio: string;
  importe: number;
};

export type ResumenDia = {
  fecha: string;
  ventas: {
    total: number;
    contado: number;
    credito: number;
    despachos: number;
    paquetes: number;
    ticket_promedio: number;
  };
  cobros: {
    total: number;
    por_medio: CobroPorMedio[];
  };
  gastos: {
    negocio: number;
    hogar: number;
    total: number;
  };
  costo_estimado: number;
  margen_bruto: number;
  caja: {
    fondo_inicial: number;
    ventas_contado_efectivo: number;
    ventas_contado_digital: number;
    cobros_efectivo: number;
    cobros_digitales: number;
    entradas_efectivo: number;
    salidas_efectivo: number;
    efectivo_esperado: number;
    efectivo_contado: number;
    diferencia: number;
    ingresos_digitales: number;
  };
  listas: {
    ventas: VentaFila[];
    cobros: CobroDiaFila[];
    gastos: GastoFila[];
  };
  controles: ControlCuadre[];
  notas: string[];
  arqueo?: ArqueoCaja;
};

export type CierreGuardado = {
  id_cierre: number;
  tipo: TipoCierre;
  periodo: string;
  estado: "cerrado" | "reabierto";
  version: number;
  fecha_cierre: string;
  fondo_inicial: number | null;
  ventas_contado_digital: number | null;
  efectivo_esperado: number | null;
  efectivo_contado: number | null;
  diferencia: number | null;
  observacion: string | null;
  motivo_reapertura: string | null;
  resumen: ResumenDia;
};

export type RespuestaCierreDia = {
  resumen: ResumenDia;
  cierre: CierreGuardado | null;
  desactualizado: boolean;
};

export type HistorialCierreFila = {
  id_cierre: number;
  tipo: TipoCierre;
  periodo: string;
  estado: "cerrado" | "reabierto";
  version: number;
  fecha_cierre: string;
  ventas_total: number;
  diferencia: number | null;
};

export type ProductoMesFila = {
  id_producto: number;
  nombre: string;
  paquetes: number;
  litros: number;
  importe: number;
  costo_estimado: number;
  ganancia: number;
  margen_pct: number;
  participacion_pct: number;
};

export type ClienteMesFila = {
  id_cliente: number;
  nombre: string;
  importe: number;
  despachos: number;
  paquetes: number;
  ticket_promedio: number;
  pct_credito: number;
  saldo_cierre: number;
  ultima_compra: string | null;
  participacion_pct: number;
  clasificacion_abc: "A" | "B" | "C";
};

export type ResumenMes = {
  mes: string;
  dias_del_mes: number;
  resultado: {
    ventas: number;
    ventas_contado: number;
    ventas_credito: number;
    costo_estimado: number;
    margen_bruto: number;
    margen_bruto_pct: number;
    gastos_negocio: number;
    gastos_por_categoria: Array<{ categoria: string; total: number }>;
    utilidad_operativa: number;
    margen_operativo_pct: number;
    gastos_hogar: number;
    resultado_despues_hogar: number;
  };
  flujo_caja: {
    ventas_contado: number;
    cobros_mes: number;
    ingresos_caja: number;
    gastos_negocio: number;
    gastos_hogar: number;
    egresos_caja: number;
    flujo_neto: number;
  };
  cobranza: {
    cobrado_mes: number;
    por_cobrar_cierre: number;
    tramos: {
      tramo_0_30: number;
      tramo_31_60: number;
      tramo_mas_60: number;
    };
    plazo_medio_cobro: number | null;
  };
  productos: ProductoMesFila[];
  clientes: ClienteMesFila[];
  concentracion_top3_pct: number;
  clientes_inactivos: Array<{ id_cliente: number; nombre: string; total_mes_anterior: number }>;
  ventas_por_dia: Array<{ fecha: string; despachos: number; paquetes: number; total: number }>;
  ventas_por_semana: Array<{ semana: number; etiqueta: string; despachos: number; total: number }>;
  mejor_dia: { fecha: string; total: number } | null;
  promedio_dia_habil: number;
  produccion: {
    bidones_cerrados: number;
    litros_entrada: number;
    merma_litros: number;
    merma_pct: number;
    merma_modelo_pct: number;
    minutos_promedio_ciclo: number;
    utilizacion_capacidad_pct: number;
    balance_productos: Array<{
      id_producto: number;
      nombre: string;
      producidos: number;
      vendidos: number;
      balance: number;
    }>;
  };
  inventario_foto: {
    rotulo: string;
    productos: Array<{
      id_producto: number;
      nombre: string;
      saldo_paquetes: number;
      valor_costo: number;
    }>;
    alcohol_litros: number;
    alcohol_valor: number;
    valor_total: number;
  };
  punto_equilibrio: {
    gastos_negocio: number;
    margen_bruto_pct: number;
    punto_equilibrio: number | null;
    cumplimiento_pct: number | null;
  };
  comparacion_anterior: {
    mes_anterior: string;
    hay_datos: boolean;
    ventas_anterior: number;
    variacion_ventas_pct: number | null;
    margen_bruto_anterior: number;
    variacion_margen_pct: number | null;
    gastos_anterior: number;
    variacion_gastos_pct: number | null;
    utilidad_anterior: number;
    variacion_utilidad_pct: number | null;
  };
  contraste_modelo: Array<{
    indicador: string;
    real: number;
    modelo: number;
    diferencia_abs: number;
    diferencia_rel_pct: number | null;
    unidad: "Bs" | "%" | "bidones";
  }>;
  gastos_detalle: GastoFila[];
  controles: ControlCuadre[];
  notas: string[];
};

export type CierreMesGuardado = Omit<CierreGuardado, "resumen"> & {
  resumen: ResumenMes;
};

export type RespuestaCierreMes = {
  resumen: ResumenMes;
  cierre: CierreMesGuardado | null;
  desactualizado: boolean;
  diasSinCierre: string[];
  esMesTerminado: boolean;
};
