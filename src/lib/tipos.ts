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
};

export type LoteFila = {
  id_lote: number;
  fecha: string;
  nro_bidon: string | null;
  litros_entrada: number;
  litros_merma: number;
  minutos_ciclo: number | null;
  estado: "abierto" | "cerrado";
  envasado: string | null; // ej. "16 paq. Alcohol 96° 1 litro"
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
};
