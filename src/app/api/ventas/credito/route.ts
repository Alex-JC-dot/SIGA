// /api/ventas/credito — crédito disponible de un cliente (usado por la pantalla de ventas).
// GET ?id_cliente=X → { id_cliente, limite_credito, saldo_actual, disponible }
import { db, leerEnVivo } from "@/lib/db";
import type { CreditoCliente } from "@/lib/tipos";

export async function GET(request: Request) {
  await leerEnVivo();

  const url = new URL(request.url);
  const id_cliente = Number(url.searchParams.get("id_cliente"));
  if (!Number.isInteger(id_cliente) || id_cliente <= 0) {
    return Response.json({ error: "El parámetro id_cliente es obligatorio" }, { status: 400 });
  }

  const cliente = db
    .prepare("SELECT id_cliente, limite_credito FROM cliente WHERE id_cliente = ?")
    .get(id_cliente) as { id_cliente: number; limite_credito: number } | undefined;
  if (!cliente) {
    return Response.json({ error: "Cliente no encontrado" }, { status: 404 });
  }

  const { saldo_actual } = db
    .prepare(
      "SELECT COALESCE(SUM(saldo), 0) AS saldo_actual FROM venta WHERE id_cliente = ? AND saldo > 0"
    )
    .get(id_cliente) as { saldo_actual: number };

  const disponible = Math.max(0, Math.round((cliente.limite_credito - saldo_actual) * 100) / 100);

  const resultado: CreditoCliente = {
    id_cliente: cliente.id_cliente,
    limite_credito: cliente.limite_credito,
    saldo_actual,
    disponible,
  };
  return Response.json(resultado);
}
