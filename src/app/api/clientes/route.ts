// /api/clientes — MÓDULO DE EJEMPLO COMPLETO (GET + POST).
// Úsenlo como modelo para sus propios módulos.
import { db, leerEnVivo } from "@/lib/db";
import type { Cliente } from "@/lib/tipos";

// GET: lista de clientes
export async function GET() {
  await leerEnVivo();
  const clientes = db.prepare("SELECT * FROM cliente ORDER BY nombre").all() as Cliente[];
  return Response.json(clientes);
}

// POST: registrar un cliente nuevo
export async function POST(request: Request) {
  const datos = await request.json();

  // 1. Validar
  const nombre = String(datos.nombre ?? "").trim();
  if (!nombre) return Response.json({ error: "El nombre es obligatorio" }, { status: 400 });
  const tipo = datos.tipo === "minorista" ? "minorista" : "mayorista";
  const limite = Number(datos.limite_credito ?? 0);
  if (!Number.isFinite(limite) || limite < 0) {
    return Response.json({ error: "El límite de crédito no es válido" }, { status: 400 });
  }

  // 2. Guardar
  const r = db
    .prepare("INSERT INTO cliente (nombre, ciudad, tipo, limite_credito) VALUES (?, ?, ?, ?)")
    .run(nombre, String(datos.ciudad ?? "").trim() || null, tipo, limite);

  // 3. Responder con el id creado
  return Response.json({ id_cliente: Number(r.lastInsertRowid) }, { status: 201 });
}
