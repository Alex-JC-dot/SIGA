// /api/compras — compras de alcohol a granel. RESPONSABLE: Alex
import { db, leerEnVivo } from "@/lib/db";
import { LITROS_POR_BIDON } from "@/lib/inventario";
import type { CompraFila } from "@/lib/tipos";
import { centavos, error, esFecha, leerCuerpo, numero } from "@/lib/validar";

// GET: compras, de la más reciente a la más antigua, con los litros que aún no entraron a lotes
export async function GET() {
  await leerEnVivo();
  const compras = db
    .prepare(
      `SELECT c.id_compra, c.fecha, p.nombre AS proveedor, c.bidones, c.litros, c.precio_litro, c.flete,
              c.litros * c.precio_litro + c.flete AS total,
              c.litros - COALESCE((SELECT SUM(l.litros_entrada) FROM lote_produccion l WHERE l.id_compra = c.id_compra), 0)
                AS litros_restantes
       FROM compra c JOIN proveedor p ON p.id_proveedor = c.id_proveedor
       ORDER BY c.fecha DESC, c.id_compra DESC`
    )
    .all() as CompraFila[];
  return Response.json(compras);
}

// POST: registrar una compra
//   { fecha, id_proveedor, bidones, litros?, precio_litro, flete? }
//   Si no se envían los litros, se calculan como bidones × 200.
export async function POST(request: Request) {
  const d = await leerCuerpo(request);
  if (!d) return error("Los datos enviados no son válidos");

  if (!esFecha(d.fecha)) return error("La fecha no es válida");
  const idProveedor = numero(d.id_proveedor);
  if (!idProveedor || !Number.isInteger(idProveedor)) return error("Seleccione un proveedor");
  const bidones = numero(d.bidones);
  if (!bidones || !Number.isInteger(bidones)) return error("Los bidones deben ser un número entero mayor que cero");
  const litros = d.litros === undefined || d.litros === "" ? bidones * LITROS_POR_BIDON : numero(d.litros);
  if (!litros) return error("Los litros deben ser mayores que cero");
  const precio = numero(d.precio_litro);
  if (!precio) return error("El precio por litro debe ser mayor que cero");
  const flete = d.flete === undefined || d.flete === "" ? 0 : numero(d.flete, { incluirMinimo: true });
  if (flete === null) return error("El flete no puede ser negativo");

  const existe = db.prepare("SELECT 1 FROM proveedor WHERE id_proveedor = ?").get(idProveedor);
  if (!existe) return error("El proveedor no existe");

  const r = db
    .prepare("INSERT INTO compra (fecha, id_proveedor, bidones, litros, precio_litro, flete) VALUES (?, ?, ?, ?, ?, ?)")
    .run(d.fecha, idProveedor, bidones, centavos(litros), centavos(precio), centavos(flete));

  return Response.json({ id_compra: Number(r.lastInsertRowid) }, { status: 201 });
}
