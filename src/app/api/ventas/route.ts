// /api/ventas — RESPONSABLE: Moises
import { db, leerEnVivo } from "@/lib/db";
import { restarInventario } from "@/lib/inventario";
import type { VentaFila } from "@/lib/tipos";

// GET: ventas con su detalle (ya funciona)
export async function GET() {
  await leerEnVivo();
  const ventas = db
    .prepare(
      `SELECT v.id_venta, v.fecha, c.nombre AS cliente, v.condicion, v.total, v.saldo,
              (SELECT GROUP_CONCAT(d.paquetes || ' × ' || p.nombre, ', ')
                 FROM venta_detalle d JOIN producto p ON p.id_producto = d.id_producto
                WHERE d.id_venta = v.id_venta) AS detalle
       FROM venta v JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE v.saldo_inicial = 0 -- las deudas anteriores al sistema no son ventas registradas
       ORDER BY v.fecha DESC, v.id_venta DESC`
    )
    .all() as VentaFila[];
  return Response.json(ventas);
}

// POST: registrar una venta
//   Cuerpo: { fecha, id_cliente, condicion: 'contado'|'credito', items: [{ id_producto, paquetes }] }
export async function POST(request: Request) {
  // 1. Parsear JSON
  let datos: Record<string, unknown>;
  try {
    datos = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "El cuerpo de la solicitud no es JSON válido" }, { status: 400 });
  }

  // 2. Validar fecha
  const fecha = String(datos.fecha ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return Response.json({ error: "La fecha no es válida (formato esperado: AAAA-MM-DD)" }, { status: 400 });
  }
  const hoyServidor = new Date().toISOString().slice(0, 10);
  if (fecha > hoyServidor) {
    return Response.json({ error: "La fecha no puede ser futura" }, { status: 400 });
  }

  // 3. Validar cliente
  const id_cliente = Number(datos.id_cliente);
  if (!Number.isInteger(id_cliente) || id_cliente <= 0) {
    return Response.json({ error: "El cliente no es válido" }, { status: 400 });
  }

  // 4. Validar condición
  const condicion = datos.condicion;
  if (condicion !== "contado" && condicion !== "credito") {
    return Response.json({ error: "La condición debe ser 'contado' o 'credito'" }, { status: 400 });
  }

  // 5. Validar items
  if (!Array.isArray(datos.items) || datos.items.length === 0) {
    return Response.json({ error: "La venta debe tener al menos un producto" }, { status: 400 });
  }

  // 6. Consolidar items (sumar paquetes si se repite el mismo producto)
  const mapaItems = new Map<number, number>();
  for (const item of datos.items as unknown[]) {
    const it = item as Record<string, unknown>;
    const id_producto = Number(it.id_producto);
    const paquetes = Number(it.paquetes);
    if (!Number.isInteger(id_producto) || id_producto <= 0) {
      return Response.json({ error: "Hay un producto con identificador inválido" }, { status: 400 });
    }
    if (!Number.isInteger(paquetes) || paquetes <= 0) {
      return Response.json({ error: "Los paquetes deben ser un número entero mayor que cero" }, { status: 400 });
    }
    mapaItems.set(id_producto, (mapaItems.get(id_producto) ?? 0) + paquetes);
  }
  const items = Array.from(mapaItems.entries()).map(([id_producto, paquetes]) => ({ id_producto, paquetes }));

  // 7. Verificar que el cliente existe
  const cliente = db
    .prepare("SELECT id_cliente, limite_credito FROM cliente WHERE id_cliente = ?")
    .get(id_cliente) as { id_cliente: number; limite_credito: number } | undefined;
  if (!cliente) {
    return Response.json({ error: "El cliente no existe" }, { status: 400 });
  }

  // 8. Verificar que todos los productos existen y leer precios vigentes
  type ProdDB = { id_producto: number; nombre: string; precio_vigente: number };
  type LineaCalc = { id_producto: number; nombre: string; paquetes: number; precio_unit: number; importe: number };
  const lineas: LineaCalc[] = [];
  for (const item of items) {
    const prod = db
      .prepare("SELECT id_producto, nombre, precio_vigente FROM producto WHERE id_producto = ?")
      .get(item.id_producto) as ProdDB | undefined;
    if (!prod) {
      return Response.json({ error: `El producto con id ${item.id_producto} no existe` }, { status: 400 });
    }
    const precio_unit = Math.round(prod.precio_vigente * 100) / 100;
    const imp = Math.round(item.paquetes * precio_unit * 100) / 100;
    lineas.push({ id_producto: prod.id_producto, nombre: prod.nombre, paquetes: item.paquetes, precio_unit, importe: imp });
  }

  // 9. Ejecutar en transacción
  const realizarVenta = db.transaction((): { id_venta: number; total: number } => {
    // Calcular total
    const total = Math.round(lineas.reduce((s, l) => s + l.importe, 0) * 100) / 100;

    // Verificar límite de crédito
    if (condicion === "credito") {
      if (cliente.limite_credito === 0) {
        throw new Error("REGLA: El cliente no tiene crédito habilitado (límite: Bs 0,00)");
      }
      const { saldo_actual } = db
        .prepare(
          "SELECT COALESCE(SUM(saldo), 0) AS saldo_actual FROM venta WHERE id_cliente = ? AND saldo > 0"
        )
        .get(id_cliente) as { saldo_actual: number };
      const disponible = Math.round((cliente.limite_credito - saldo_actual) * 100) / 100;
      if (saldo_actual + total > cliente.limite_credito) {
        throw new Error(
          `REGLA: Límite de crédito superado — límite: Bs ${cliente.limite_credito.toFixed(2)}, saldo actual: Bs ${saldo_actual.toFixed(2)}, disponible: Bs ${disponible.toFixed(2)}, total de esta venta: Bs ${total.toFixed(2)}`
        );
      }
    }

    // INSERT venta
    const saldo_venta = condicion === "credito" ? total : 0;
    const rVenta = db
      .prepare("INSERT INTO venta (fecha, id_cliente, condicion, total, saldo) VALUES (?, ?, ?, ?, ?)")
      .run(fecha, id_cliente, condicion, total, saldo_venta);
    const id_venta = Number(rVenta.lastInsertRowid);

    // INSERT venta_detalle + restarInventario por línea
    for (const linea of lineas) {
      db.prepare(
        "INSERT INTO venta_detalle (id_venta, id_producto, paquetes, precio_unit, importe) VALUES (?, ?, ?, ?, ?)"
      ).run(id_venta, linea.id_producto, linea.paquetes, linea.precio_unit, linea.importe);
      try {
        restarInventario(linea.id_producto, linea.paquetes);
      } catch (e) {
        throw new Error(`REGLA: ${linea.nombre}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    return { id_venta, total };
  });

  try {
    const resultado = realizarVenta();
    return Response.json(resultado, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.startsWith("REGLA:")) {
      return Response.json({ error: msg.slice(6).trim() }, { status: 409 });
    }
    return Response.json({ error: msg }, { status: 400 });
  }
}
