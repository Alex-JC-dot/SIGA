// /api/productos — catálogo de presentaciones (lo usan Producción, Ventas, Inventario y Costos).
import { db, leerEnVivo } from "@/lib/db";
import type { Producto } from "@/lib/tipos";

export async function GET() {
  await leerEnVivo();
  const productos = db.prepare("SELECT * FROM producto ORDER BY id_producto").all() as Producto[];
  return Response.json(productos);
}
