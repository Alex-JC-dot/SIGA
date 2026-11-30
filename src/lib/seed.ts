// Datos de ejemplo para probar el sistema y sacar capturas para el informe.
// Se cargan solos la primera vez que se crea data/siga.db.
// Para volver a cargarlos:  npm run reiniciar-datos
//
// Fuentes del informe:
//   - Precios y unidades por paquete: Tabla 29 (cap. 10.3)
//   - Alcohol a Bs 4,80/L, bidón de 200 L, merma 2 %: caps. 4 y 10
//   - Gastos fijos y del hogar: Tabla 9 (registro 2026)
// Las fechas se generan hacia atrás desde HOY, así el tablero siempre muestra datos.
import type Database from "better-sqlite3";

function fechaHaceDias(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function esDiaHabil(dias: number): boolean {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return d.getDay() !== 0 && d.getDay() !== 6;
}

// Generador pseudoaleatorio con semilla fija: los datos salen iguales cada vez.
function aleatorio(semilla: number) {
  let s = semilla;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

/** Las 5 presentaciones del informe (Tabla 29), con su precio y el stock mínimo sugerido. */
export const PRODUCTOS_INICIALES = [
  { nombre: "Alcohol 96° 1 litro", ml: 1000, unidades: 12, precio: 130, stockMinimo: 300 },
  { nombre: "Alcohol 96° 500 ml", ml: 500, unidades: 24, precio: 216, stockMinimo: 40 },
  { nombre: "Alcohol 96° 250 ml", ml: 250, unidades: 24, precio: 110, stockMinimo: 60 },
  { nombre: "Alcohol 96° 100 ml", ml: 100, unidades: 50, precio: 95, stockMinimo: 100 },
  { nombre: "Desinfectante 70° 1 litro", ml: 1000, unidades: 8, precio: 80, stockMinimo: 50 },
];

/**
 * Catálogo mínimo para empezar a usar el sistema: las presentaciones y su fila de
 * inventario en 0. Lo usan los datos de ejemplo y la base limpia (npm run base-limpia).
 * Devuelve los id de los productos en el mismo orden de PRODUCTOS_INICIALES.
 */
export function cargarCatalogoInicial(db: Database.Database): number[] {
  const insProducto = db.prepare(
    "INSERT INTO producto (nombre, presentacion_ml, unid_por_paquete, precio_vigente) VALUES (?, ?, ?, ?)"
  );
  const insInventario = db.prepare("INSERT INTO inventario (id_producto, saldo_paquetes, stock_minimo) VALUES (?, 0, ?)");
  return PRODUCTOS_INICIALES.map((p) => {
    const id = Number(insProducto.run(p.nombre, p.ml, p.unidades, p.precio).lastInsertRowid);
    insInventario.run(id, p.stockMinimo);
    return id;
  });
}

export function cargarDatosDeEjemplo(db: Database.Database): void {
  const rnd = aleatorio(96);

  db.transaction(() => {
    // ---------- Productos (Tabla 29) ----------
    const [P1L, P500, P250, P100, PDES] = cargarCatalogoInicial(db);

    const productos = {
      [P1L]: { litros: 12, precio: 130 },
      [P500]: { litros: 12, precio: 216 },
      [P250]: { litros: 6, precio: 110 },
      [P100]: { litros: 5, precio: 95 },
      [PDES]: { litros: 8, precio: 80 },
    } as Record<number, { litros: number; precio: number }>;

    // ---------- Proveedores y clientes ----------
    const insProveedor = db.prepare("INSERT INTO proveedor (nombre, ciudad, contacto) VALUES (?, ?, ?)");
    const provAlcohol = Number(
      insProveedor.run("Productor industrial de alcohol", "Santa Cruz", "Ventas mayoristas").lastInsertRowid
    );
    insProveedor.run("Proveedor de envases PET", "La Paz", "Pedidos por bolsa de 150 u.");

    const insCliente = db.prepare("INSERT INTO cliente (nombre, ciudad, tipo, limite_credito) VALUES (?, ?, ?, ?)");
    const clientes = [
      insCliente.run("Comercial Altiplano", "Oruro", "mayorista", 20000),
      insCliente.run("Distribuidora El Minero", "Llallagua", "mayorista", 15000),
      insCliente.run("Comercial Salar", "Uyuni", "mayorista", 15000),
      insCliente.run("Mayorista Cerro Rico", "Potosí", "mayorista", 25000),
      insCliente.run("Distribuidora Capital", "Sucre", "mayorista", 20000),
      insCliente.run("Comercial San Antonio", "Oruro", "mayorista", 10000),
      insCliente.run("Botica Central", "Potosí", "minorista", 3000),
    ].map((r) => Number(r.lastInsertRowid));

    // ---------- Compras de alcohol (48 bidones cada ~10 días) ----------
    const insCompra = db.prepare(
      "INSERT INTO compra (fecha, id_proveedor, bidones, litros, precio_litro, flete) VALUES (?, ?, ?, ?, 4.80, ?)"
    );
    const compras: { id: number; dia: number }[] = [];
    for (const dia of [33, 22, 11, 2]) {
      const id = Number(insCompra.run(fechaHaceDias(dia), provAlcohol, 48, 9600, 48 * 60).lastInsertRowid);
      compras.push({ id, dia });
    }
    const compraVigente = (dia: number) => compras.filter((c) => c.dia >= dia).at(-1)!.id;

    // ---------- Producción: ~6 bidones por día hábil ----------
    // Mezcla aproximada de la Tabla 29: la mayoría 1 litro, algunos lotes de presentaciones menores.
    const mezcla = [P1L, P1L, P1L, P1L, P100, P1L, P1L, P1L, P1L, P250, P1L, P1L, P1L, P1L, P500, P1L, P1L, P1L, P100, P1L, P1L, P250];
    const insLote = db.prepare(
      `INSERT INTO lote_produccion (fecha, nro_bidon, id_compra, litros_entrada, litros_merma, minutos_ciclo, estado)
       VALUES (?, ?, ?, 200, ?, ?, ?)`
    );
    const insEnvasado = db.prepare(
      "INSERT INTO envasado (id_lote, id_producto, paquetes, litros_usados) VALUES (?, ?, ?, ?)"
    );
    let nroBidon = 1100;
    let i = 0;
    let ultimoLote = 0;
    for (let dia = 29; dia >= 0; dia--) {
      if (!esDiaHabil(dia)) continue;
      for (let k = 0; k < 6; k++) {
        nroBidon++;
        i++;
        const merma = Math.round((3.2 + rnd() * 1.6) * 10) / 10; // ≈ 2 % de 200 L
        const minutos = Math.round(630 + rnd() * 40); // ≈ 650 min-hombre (cap. 8)
        ultimoLote = Number(
          insLote.run(fechaHaceDias(dia), `B-${nroBidon}`, compraVigente(dia), merma, minutos, "cerrado").lastInsertRowid
        );
        const idProd = i % 45 === 0 ? PDES : mezcla[i % mezcla.length];
        const litrosPaq = productos[idProd].litros;
        const paquetes = Math.floor((200 - merma) / litrosPaq);
        insEnvasado.run(ultimoLote, idProd, paquetes, paquetes * litrosPaq);
      }
    }
    // El último lote queda "abierto" (bidón en la línea, todavía sin envasar)
    db.prepare("DELETE FROM envasado WHERE id_lote = ?").run(ultimoLote);
    db.prepare(
      "UPDATE lote_produccion SET estado = 'abierto', litros_merma = 0, minutos_ciclo = NULL WHERE id_lote = ?"
    ).run(ultimoLote);

    // ---------- Ventas: ~2 por día hábil ----------
    const insVenta = db.prepare(
      "INSERT INTO venta (fecha, id_cliente, condicion, total, saldo) VALUES (?, ?, ?, ?, ?)"
    );
    const insDetalle = db.prepare(
      "INSERT INTO venta_detalle (id_venta, id_producto, paquetes, precio_unit, importe) VALUES (?, ?, ?, ?, ?)"
    );
    const insCobro = db.prepare("INSERT INTO cobro (fecha, id_venta, medio, importe) VALUES (?, ?, ?, ?)");

    function registrarVenta(dia: number, idCliente: number, items: [number, number][], credito: boolean) {
      const total = items.reduce((s, [p, q]) => s + productos[p].precio * q, 0);
      const idVenta = Number(
        insVenta.run(fechaHaceDias(dia), idCliente, credito ? "credito" : "contado", total, credito ? total : 0).lastInsertRowid
      );
      for (const [p, q] of items) insDetalle.run(idVenta, p, q, productos[p].precio, productos[p].precio * q);
      return { idVenta, total };
    }

    // Ventas a crédito antiguas, todavía impagas (aparecen como vencidas)
    registrarVenta(48, clientes[2], [[P1L, 60]], true);
    registrarVenta(41, clientes[5], [[P1L, 40], [P100, 10]], true);
    registrarVenta(36, clientes[6], [[P250, 12]], true);

    for (let dia = 29; dia >= 0; dia--) {
      if (!esDiaHabil(dia)) continue;
      for (let k = 0; k < 2; k++) {
        const cliente = clientes[Math.floor(rnd() * 6)];
        const items: [number, number][] = [[P1L, 30 + Math.floor(rnd() * 25)]];
        if (rnd() < 0.35) items.push([P100, 5 + Math.floor(rnd() * 10)]);
        if (rnd() < 0.3) items.push([P250, 4 + Math.floor(rnd() * 8)]);
        if (rnd() < 0.25) items.push([P500, 3 + Math.floor(rnd() * 5)]);
        const credito = rnd() < 0.3;
        const { idVenta, total } = registrarVenta(dia, cliente, items, credito);
        // Algunas ventas a crédito ya se cobraron (total o parcialmente)
        if (credito && dia > 8 && rnd() < 0.6) {
          const pago = rnd() < 0.5 ? total : Math.round(total / 2);
          insCobro.run(fechaHaceDias(dia - 7), idVenta, rnd() < 0.5 ? "efectivo" : "transferencia", pago);
          db.prepare("UPDATE venta SET saldo = saldo - ? WHERE id_venta = ?").run(pago, idVenta);
        }
      }
    }

    // ---------- Inventario actual (saldo tras conteo físico inicial) ----------
    // (las filas ya existen con saldo 0, creadas por cargarCatalogoInicial)
    const insInv = db.prepare("UPDATE inventario SET saldo_paquetes = ?, ubicacion = ? WHERE id_producto = ?");
    insInv.run(360, "Estantería 1", P1L);
    insInv.run(46, "Estantería 2", P500);
    insInv.run(109, "Estantería 2", P250);
    insInv.run(174, "Estantería 3", P100);
    insInv.run(12, "Estantería 3", PDES);

    // ---------- Gastos del mes (Tabla 9 y cap. 10.3) ----------
    const insGasto = db.prepare(
      "INSERT INTO gasto (fecha, categoria, concepto, importe, destino) VALUES (?, ?, ?, ?, ?)"
    );
    const g: [number, string, string, number, "negocio" | "hogar"][] = [
      [28, "Alquiler", "Alquiler del local", 2600, "negocio"],
      [25, "Servicios", "Internet", 250, "negocio"],
      [20, "Servicios", "Energía eléctrica", 105.64, "negocio"],
      [20, "Servicios", "Agua", 26.89, "negocio"],
      [20, "Servicios", "Gas", 9.04, "negocio"],
      [27, "Envases y empaque", "Botellas PET, tapas y etiquetas", 44500, "negocio"],
      [12, "Envases y empaque", "Botellas PET, tapas y etiquetas", 44500, "negocio"],
      [23, "Mano de obra", "Destajo semana 1 (Bs 6 por jaba)", 3550, "negocio"],
      [16, "Mano de obra", "Destajo semana 2 (Bs 6 por jaba)", 3550, "negocio"],
      [9, "Mano de obra", "Destajo semana 3 (Bs 6 por jaba)", 3550, "negocio"],
      [2, "Mano de obra", "Destajo semana 4 (Bs 6 por jaba)", 3550, "negocio"],
      [15, "Fletes", "Flete de despacho a Oruro y Potosí", 6800, "negocio"],
      [1, "Retiro propietaria", "Sueldo de administración asignado", 8000, "negocio"],
      [18, "Personal doméstico", "Limpieza de la vivienda familiar", 1000, "hogar"],
      [14, "Transporte escolar", "Transporte escolar", 450, "hogar"],
    ];
    for (const [dia, cat, conc, imp, dest] of g) insGasto.run(fechaHaceDias(dia), cat, conc, imp, dest);
  })();
}
