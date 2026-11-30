// /api/inventario — RESPONSABLE: Moises
import { db, leerEnVivo } from "@/lib/db";
import { alcoholDisponibleLitros } from "@/lib/inventario";
import type { InventarioFila } from "@/lib/tipos";

// GET: saldo por presentación + alcohol a granel (ya funciona)
export async function GET() {
  await leerEnVivo();
  const productos = db
    .prepare(
      `SELECT p.id_producto, p.nombre, i.saldo_paquetes, i.stock_minimo, i.ubicacion
       FROM inventario i JOIN producto p ON p.id_producto = i.id_producto
       ORDER BY p.id_producto`
    )
    .all() as InventarioFila[];
  return Response.json({ productos, alcoholLitros: alcoholDisponibleLitros() });
}

function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [a, m, d] = fecha.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

// PATCH: ajustar stock mínimo / ubicación, o registrar un ajuste por conteo físico
//   Cuerpo: { id_producto, stock_minimo?, ubicacion?, saldo_conteo?, motivo?, fecha? }
export async function PATCH(request: Request) {
  let datos: Record<string, unknown>;
  try {
    datos = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "El cuerpo de la solicitud no es JSON válido" }, { status: 400 });
  }

  const id_producto = Number(datos.id_producto);
  if (!Number.isInteger(id_producto) || id_producto <= 0) {
    return Response.json({ error: "El producto no es válido" }, { status: 400 });
  }

  const tieneStockMinimo = datos.stock_minimo !== undefined;
  const tieneUbicacion = datos.ubicacion !== undefined;
  const tieneConteo = datos.saldo_conteo !== undefined;

  if (!tieneStockMinimo && !tieneUbicacion && !tieneConteo) {
    return Response.json(
      { error: "Debe enviar al menos un campo para actualizar (stock mínimo, ubicación o conteo)" },
      { status: 400 }
    );
  }

  let stockMinimo = 0;
  if (tieneStockMinimo) {
    stockMinimo = Number(datos.stock_minimo);
    if (!Number.isInteger(stockMinimo) || stockMinimo < 0) {
      return Response.json({ error: "El stock mínimo debe ser un número entero mayor o igual a cero" }, { status: 400 });
    }
  }

  let ubicacion: string | null = null;
  if (tieneUbicacion) {
    ubicacion = String(datos.ubicacion ?? "").trim() || null;
  }

  let saldoConteo = 0;
  let fecha = "";
  let motivo: string | null = null;
  if (tieneConteo) {
    saldoConteo = Number(datos.saldo_conteo);
    if (!Number.isInteger(saldoConteo) || saldoConteo < 0) {
      return Response.json({ error: "La cantidad contada debe ser un número entero mayor o igual a cero" }, { status: 400 });
    }
    fecha = String(datos.fecha ?? "").trim() || new Date().toISOString().slice(0, 10);
    if (!esFechaValida(fecha)) {
      return Response.json({ error: "La fecha no es válida (formato esperado: AAAA-MM-DD)" }, { status: 400 });
    }
    motivo = String(datos.motivo ?? "").trim() || null;
  }

  const producto = db
    .prepare("SELECT id_producto FROM producto WHERE id_producto = ?")
    .get(id_producto) as { id_producto: number } | undefined;
  if (!producto) {
    return Response.json({ error: "El producto no existe" }, { status: 400 });
  }

  const aplicarCambios = db.transaction((): { diferencia?: number } => {
    db.prepare("INSERT OR IGNORE INTO inventario (id_producto, saldo_paquetes, stock_minimo) VALUES (?, 0, 0)").run(
      id_producto
    );

    let diferencia: number | undefined;

    if (tieneConteo) {
      const actual = db
        .prepare("SELECT saldo_paquetes FROM inventario WHERE id_producto = ?")
        .get(id_producto) as { saldo_paquetes: number };
      const saldoSistema = actual.saldo_paquetes;
      diferencia = saldoConteo - saldoSistema;

      if (diferencia !== 0 && !motivo) {
        throw new Error("DATO: El motivo es obligatorio cuando hay diferencia respecto al saldo del sistema");
      }

      db.prepare("UPDATE inventario SET saldo_paquetes = ? WHERE id_producto = ?").run(
        saldoConteo,
        id_producto
      );

      db.prepare(
        `INSERT INTO ajuste_inventario (fecha, id_producto, saldo_sistema, saldo_contado, diferencia, motivo)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(fecha, id_producto, saldoSistema, saldoConteo, diferencia, motivo);
    }

    if (tieneStockMinimo) {
      db.prepare("UPDATE inventario SET stock_minimo = ? WHERE id_producto = ?").run(
        stockMinimo,
        id_producto
      );
    }

    if (tieneUbicacion) {
      db.prepare("UPDATE inventario SET ubicacion = ? WHERE id_producto = ?").run(
        ubicacion,
        id_producto
      );
    }

    return diferencia !== undefined ? { diferencia } : {};
  });

  try {
    const res = aplicarCambios();
    return Response.json({ ok: true, id_producto, ...res });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.startsWith("DATO:")) {
      return Response.json({ error: msg.slice(5).trim() }, { status: 400 });
    }
    return Response.json({ error: msg }, { status: 400 });
  }
}
