// /api/cobros — cuentas por cobrar. RESPONSABLE: Moises
import { db, leerEnVivo } from "@/lib/db";
import type { CuentaPorCobrar } from "@/lib/tipos";

// GET: saldo pendiente por cliente con antigüedad (ya funciona)
export async function GET() {
  await leerEnVivo();
  const cuentas = db
    .prepare(
      `SELECT c.id_cliente, c.nombre AS cliente, c.ciudad,
              SUM(v.saldo) AS saldo,
              COUNT(*) AS ventas_pendientes,
              CAST(MAX(julianday('now', 'localtime') - julianday(v.fecha)) AS INTEGER) AS dias_mas_antigua
       FROM venta v JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE v.saldo > 0
       GROUP BY c.id_cliente
       ORDER BY dias_mas_antigua DESC`
    )
    .all() as CuentaPorCobrar[];
  return Response.json(cuentas);
}

const MEDIOS_VALIDOS = new Set(["efectivo", "transferencia", "qr", "deposito", "cheque"]);

function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [a, m, d] = fecha.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

// POST: registrar un cobro
//   Cuerpo: { fecha, id_venta, medio, importe }
export async function POST(request: Request) {
  let datos: Record<string, unknown>;
  try {
    datos = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "El cuerpo de la solicitud no es JSON válido" }, { status: 400 });
  }

  const fecha = String(datos.fecha ?? "").trim();
  if (!esFechaValida(fecha)) {
    return Response.json({ error: "La fecha no es válida (formato esperado: AAAA-MM-DD)" }, { status: 400 });
  }

  const id_venta = Number(datos.id_venta);
  if (!Number.isInteger(id_venta) || id_venta <= 0) {
    return Response.json({ error: "La venta seleccionada no es válida" }, { status: 400 });
  }

  const medio = String(datos.medio ?? "").trim().toLowerCase();
  if (!MEDIOS_VALIDOS.has(medio)) {
    return Response.json(
      { error: "El medio de pago debe ser efectivo, transferencia, qr, deposito o cheque" },
      { status: 400 }
    );
  }

  const importeRaw = Number(datos.importe);
  if (!Number.isFinite(importeRaw) || importeRaw <= 0) {
    return Response.json({ error: "El importe debe ser mayor que cero" }, { status: 400 });
  }
  const importe = Math.round(importeRaw * 100) / 100;
  if (importe <= 0) {
    return Response.json({ error: "El importe debe ser mayor que cero" }, { status: 400 });
  }

  const registrarCobro = db.transaction((): { id_cobro: number; saldo_restante: number } => {
    const venta = db
      .prepare("SELECT id_venta, fecha, condicion, saldo FROM venta WHERE id_venta = ?")
      .get(id_venta) as { id_venta: number; fecha: string; condicion: string; saldo: number } | undefined;

    if (!venta) {
      throw new Error("DATO: La venta no existe");
    }
    if (venta.condicion !== "credito") {
      throw new Error("REGLA: Solo se pueden registrar cobros sobre ventas a crédito");
    }
    if (venta.saldo <= 0) {
      throw new Error("REGLA: La venta seleccionada ya no tiene saldo pendiente por cobrar");
    }
    if (fecha < venta.fecha) {
      throw new Error(`DATO: La fecha del cobro no puede ser anterior a la fecha de la venta (${venta.fecha})`);
    }
    if (importe > venta.saldo + 0.005) {
      throw new Error(
        `REGLA: El importe (Bs ${importe.toFixed(2)}) supera el saldo pendiente de la venta (Bs ${venta.saldo.toFixed(2)})`
      );
    }

    const montoAplicado = Math.min(importe, Math.round(venta.saldo * 100) / 100);
    const r = db
      .prepare("INSERT INTO cobro (fecha, id_venta, medio, importe) VALUES (?, ?, ?, ?)")
      .run(fecha, id_venta, medio, montoAplicado);

    db.prepare("UPDATE venta SET saldo = MAX(0, ROUND(saldo - ?, 2)) WHERE id_venta = ?").run(
      montoAplicado,
      id_venta
    );

    const actualizada = db.prepare("SELECT saldo FROM venta WHERE id_venta = ?").get(id_venta) as {
      saldo: number;
    };

    return {
      id_cobro: Number(r.lastInsertRowid),
      saldo_restante: Math.round(actualizada.saldo * 100) / 100,
    };
  });

  try {
    const resultado = registrarCobro();
    return Response.json(resultado, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.startsWith("REGLA:")) {
      return Response.json({ error: msg.slice(6).trim() }, { status: 409 });
    }
    if (msg.startsWith("DATO:")) {
      return Response.json({ error: msg.slice(5).trim() }, { status: 400 });
    }
    return Response.json({ error: msg }, { status: 400 });
  }
}
