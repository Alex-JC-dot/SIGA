// /api/costos?mes=YYYY-MM — costo unitario y margen por presentación. RESPONSABLE: Alex
// No tiene formulario: todo sale de compras, producción y gastos (ver lib/costos.ts).
import { costosDelMes, mesActualSql } from "@/lib/costos";
import { leerEnVivo } from "@/lib/db";
import { esMes } from "@/lib/validar";

export async function GET(request: Request) {
  await leerEnVivo();
  const pedido = new URL(request.url).searchParams.get("mes");
  return Response.json(costosDelMes(esMes(pedido) ? pedido : mesActualSql()));
}
