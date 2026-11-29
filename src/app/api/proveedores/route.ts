// /api/proveedores — GET + POST (mismo patrón que /api/clientes).
import { db, leerEnVivo } from "@/lib/db";
import type { Proveedor } from "@/lib/tipos";

export async function GET() {
  await leerEnVivo();
  const proveedores = db.prepare("SELECT * FROM proveedor ORDER BY nombre").all() as Proveedor[];
  return Response.json(proveedores);
}

export async function POST(request: Request) {
  const datos = await request.json();
  const nombre = String(datos.nombre ?? "").trim();
  if (!nombre) return Response.json({ error: "El nombre es obligatorio" }, { status: 400 });

  const r = db
    .prepare("INSERT INTO proveedor (nombre, ciudad, contacto) VALUES (?, ?, ?)")
    .run(nombre, String(datos.ciudad ?? "").trim() || null, String(datos.contacto ?? "").trim() || null);

  return Response.json({ id_proveedor: Number(r.lastInsertRowid) }, { status: 201 });
}
