// Modelo de datos de SIGA — Figura 4 del informe (capítulo 7.3).
// 11 tablas en tres bloques + el registro de gastos.
//
// Convenciones:
//   - Fechas como texto 'YYYY-MM-DD'.
//   - Importes en bolivianos (REAL).
//   - El inventario de producto terminado se lleva en PAQUETES (jabas).
//   - El alcohol a granel NO tiene tabla propia: se calcula como
//     litros comprados − litros que entraron a los lotes (ver lib/inventario.ts).

/**
 * Cambios a tablas que ya existían en bases creadas antes (CREATE TABLE IF NOT EXISTS no
 * agrega columnas nuevas). Se ejecuta cada vez que se abre la base; si ya está aplicado, no hace nada.
 */
export function migrar(db: { prepare: (sql: string) => { all: () => unknown[] }; exec: (sql: string) => unknown }): void {
  const columnasVenta = db.prepare("PRAGMA table_info(venta)").all() as { name: string }[];
  if (!columnasVenta.some((c) => c.name === "saldo_inicial")) {
    db.exec("ALTER TABLE venta ADD COLUMN saldo_inicial INTEGER NOT NULL DEFAULT 0");
  }
}

export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

-- ============ COMPRAS Y PRODUCCIÓN ============

CREATE TABLE IF NOT EXISTS proveedor (
  id_proveedor  INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre        TEXT NOT NULL,
  ciudad        TEXT,
  contacto      TEXT
);

CREATE TABLE IF NOT EXISTS compra (
  id_compra     INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha         TEXT NOT NULL,
  id_proveedor  INTEGER NOT NULL REFERENCES proveedor(id_proveedor),
  bidones       INTEGER NOT NULL CHECK (bidones > 0),
  litros        REAL    NOT NULL CHECK (litros > 0),
  precio_litro  REAL    NOT NULL CHECK (precio_litro >= 0),
  flete         REAL    NOT NULL DEFAULT 0
);

-- Un lote = un bidón de 200 L que se abre al posicionarlo y se cierra al terminar el envasado.
CREATE TABLE IF NOT EXISTS lote_produccion (
  id_lote         INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha           TEXT NOT NULL,
  nro_bidon       TEXT,
  id_compra       INTEGER NOT NULL REFERENCES compra(id_compra),
  litros_entrada  REAL NOT NULL DEFAULT 200,
  litros_merma    REAL NOT NULL DEFAULT 0,
  minutos_ciclo   REAL,
  estado          TEXT NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto', 'cerrado'))
);

-- ============ PRODUCTOS E INVENTARIO ============

CREATE TABLE IF NOT EXISTS producto (
  id_producto       INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre            TEXT NOT NULL,
  presentacion_ml   INTEGER NOT NULL,
  unid_por_paquete  INTEGER NOT NULL,
  precio_vigente    REAL NOT NULL
);

-- Qué productos salieron de cada lote.
CREATE TABLE IF NOT EXISTS envasado (
  id_envasado   INTEGER PRIMARY KEY AUTOINCREMENT,
  id_lote       INTEGER NOT NULL REFERENCES lote_produccion(id_lote),
  id_producto   INTEGER NOT NULL REFERENCES producto(id_producto),
  paquetes      INTEGER NOT NULL CHECK (paquetes > 0),
  litros_usados REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS inventario (
  id_producto     INTEGER PRIMARY KEY REFERENCES producto(id_producto),
  saldo_paquetes  INTEGER NOT NULL DEFAULT 0,
  stock_minimo    INTEGER NOT NULL DEFAULT 0,
  ubicacion       TEXT
);

-- ============ VENTAS Y COBRANZA ============

CREATE TABLE IF NOT EXISTS cliente (
  id_cliente      INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre          TEXT NOT NULL,
  ciudad          TEXT,
  tipo            TEXT NOT NULL DEFAULT 'mayorista' CHECK (tipo IN ('mayorista', 'minorista')),
  limite_credito  REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS venta (
  id_venta    INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha       TEXT NOT NULL,
  id_cliente  INTEGER NOT NULL REFERENCES cliente(id_cliente),
  condicion   TEXT NOT NULL CHECK (condicion IN ('contado', 'credito')),
  total       REAL NOT NULL DEFAULT 0,
  saldo       REAL NOT NULL DEFAULT 0,  -- lo que falta cobrar (0 si es al contado)
  -- 1 = deuda que el cliente ya tenía antes de usar el sistema (sin detalle de productos).
  --     Cuenta para cobranza y saldos, pero NO como venta del día ni del mes.
  saldo_inicial INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS venta_detalle (
  id_detalle   INTEGER PRIMARY KEY AUTOINCREMENT,
  id_venta     INTEGER NOT NULL REFERENCES venta(id_venta),
  id_producto  INTEGER NOT NULL REFERENCES producto(id_producto),
  paquetes     INTEGER NOT NULL CHECK (paquetes > 0),
  precio_unit  REAL NOT NULL,
  importe      REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS cobro (
  id_cobro  INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha     TEXT NOT NULL,
  id_venta  INTEGER NOT NULL REFERENCES venta(id_venta),
  medio     TEXT NOT NULL DEFAULT 'efectivo',
  importe   REAL NOT NULL CHECK (importe > 0)
);

-- ============ GASTOS ============
-- El campo "destino" separa los gastos del negocio de los del hogar (problema P3).

CREATE TABLE IF NOT EXISTS gasto (
  id_gasto   INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha      TEXT NOT NULL,
  categoria  TEXT NOT NULL,
  concepto   TEXT,
  importe    REAL NOT NULL CHECK (importe > 0),
  destino    TEXT NOT NULL CHECK (destino IN ('negocio', 'hogar'))
);

-- ============ AJUSTES DE INVENTARIO ============

CREATE TABLE IF NOT EXISTS ajuste_inventario (
  id_ajuste     INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha         TEXT NOT NULL,
  id_producto   INTEGER NOT NULL REFERENCES producto(id_producto),
  saldo_sistema INTEGER NOT NULL,
  saldo_contado INTEGER NOT NULL,
  diferencia    INTEGER NOT NULL,
  motivo        TEXT
);

-- ============ CIERRES DE CAJA ============

CREATE TABLE IF NOT EXISTS cierre (
  id_cierre              INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo                   TEXT NOT NULL CHECK (tipo IN ('dia','mes','anio')),
  periodo                TEXT NOT NULL,
  estado                 TEXT NOT NULL DEFAULT 'cerrado' CHECK (estado IN ('cerrado','reabierto')),
  version                INTEGER NOT NULL DEFAULT 1,
  fecha_cierre           TEXT NOT NULL,
  fondo_inicial          REAL,
  ventas_contado_digital REAL,
  efectivo_esperado      REAL,
  efectivo_contado       REAL,
  diferencia             REAL,
  observacion            TEXT,
  motivo_reapertura      TEXT,
  resumen                TEXT NOT NULL,
  UNIQUE (tipo, periodo)
);
`;
