// /api/clientes/saldo-inicial — deudas que los clientes ya tenían ANTES de usar el sistema.
//
// Se guardan como una venta a crédito sin productos y con saldo_inicial = 1:
//   - aparecen en Cuentas por cobrar (saldo, antigüedad, estado de cuenta) y se cobran normalmente;
//   - NO cuentan como venta del día ni del mes (Tablero, Ventas, Cierre de caja las excluyen).
//
//   GET                  lista de saldos iniciales
//   POST                 { id_cliente, fecha, importe }   fecha = cuándo se originó la deuda
//   DELETE ?id_venta=N   borrar uno mal cargado (solo si todavía no tiene cobros)
import { db, leerEnVivo } from "@/lib/db";
import type { SaldoInicialFila } from "@/lib/tipos";
import { centavos, error, esFecha, leerCuerpo, numero } from "@/lib/validar";
import { hoy } from "@/lib/formato";

export async function GET() {
  await leerEnVivo();
  const filas = db
    .prepare(
      `SELECT v.id_venta, v.fecha, v.id_cliente, c.nombre AS cliente, v.total, v.saldo
       FROM venta v JOIN cliente c ON c.id_cliente = v.id_cliente
       WHERE v.saldo_inicial = 1
       ORDER BY c.nombre, v.fecha`
    )
    .all() as SaldoInicialFila[];
  return Response.json(filas);
}

export async function POST(request: Request) {
  const d = await leerCuerpo(request);
  if (!d) return error("Los datos enviados no son válidos");
  const idCliente = numero(d.id_cliente);
  if (!idCliente || !Number.isInteger(idCliente)) return error("Seleccione un cliente");
  if (!esFecha(d.fecha)) return error("La fecha no es válida");
  if (d.fecha > hoy()) return error("La fecha de la deuda no puede ser futura");
  const importe = numero(d.importe);
  if (!importe) return error("El importe debe ser mayor que cero");

  const existe = db.prepare("SELECT 1 FROM cliente WHERE id_cliente = ?").get(idCliente);
  if (!existe) return error("El cliente no existe");

  const monto = centavos(importe);
  const r = db
    .prepare(
      `INSERT INTO venta (fecha, id_cliente, condicion, total, saldo, saldo_inicial)
       VALUES (?, ?, 'credito', ?, ?, 1)`
    )
    .run(d.fecha, idCliente, monto, monto);
  return Response.json({ id_venta: Number(r.lastInsertRowid) }, { status: 201 });
}

export async function DELETE(request: Request) {
  const id = numero(new URL(request.url).searchParams.get("id_venta"));
  if (!id || !Number.isInteger(id)) return error("Saldo no válido");
  const v = db.prepare("SELECT saldo_inicial FROM venta WHERE id_venta = ?").get(id) as { saldo_inicial: number } | undefined;
  if (!v || v.saldo_inicial !== 1) return error("No es un saldo inicial", 404);
  const { cobros } = db.prepare("SELECT COUNT(*) AS cobros FROM cobro WHERE id_venta = ?").get(id) as { cobros: number };
  if (cobros > 0) return error("Ese saldo ya tiene cobros registrados; no se puede borrar");
  db.prepare("DELETE FROM venta WHERE id_venta = ?").run(id);
  return Response.json({ ok: true });
}
