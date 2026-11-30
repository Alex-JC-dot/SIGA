// /api/productos — catálogo de presentaciones (lo usan Producción, Ventas, Inventario y Costos).
import { db, leerEnVivo } from "@/lib/db";
import type { Producto } from "@/lib/tipos";

export async function GET() {
  await leerEnVivo();
  const productos = db.prepare("SELECT * FROM producto ORDER BY id_producto").all() as Producto[];
  return Response.json(productos);
}

// PATCH: actualizar precio vigente de un producto.
// Nota: las ventas ya registradas conservan su propio precio_unit en venta_detalle.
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

  const precioRaw = Number(datos.precio_vigente);
  if (!Number.isFinite(precioRaw) || precioRaw <= 0) {
    return Response.json({ error: "El precio vigente debe ser mayor que cero" }, { status: 400 });
  }
  const precio_vigente = Math.round(precioRaw * 100) / 100;
  if (precio_vigente <= 0) {
    return Response.json({ error: "El precio vigente debe ser mayor que cero" }, { status: 400 });
  }

  const existe = db
    .prepare("SELECT id_producto FROM producto WHERE id_producto = ?")
    .get(id_producto) as { id_producto: number } | undefined;
  if (!existe) {
    return Response.json({ error: "El producto no existe" }, { status: 400 });
  }

  db.prepare("UPDATE producto SET precio_vigente = ? WHERE id_producto = ?").run(
    precio_vigente,
    id_producto
  );

  return Response.json({ id_producto, precio_vigente });
}
