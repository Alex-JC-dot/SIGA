// Conexión única a la base de datos local (data/siga.db).
// Solo se usa en el servidor (route handlers dentro de src/app/api).
import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { connection } from "next/server";
import { migrar, SCHEMA_SQL } from "./schema";
import { cargarDatosDeEjemplo } from "./seed";

export const RUTA_DB = path.join(process.cwd(), "data", "siga.db");

function abrir(): Database.Database {
  fs.mkdirSync(path.dirname(RUTA_DB), { recursive: true });
  const db = new Database(RUTA_DB);
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA_SQL);

  // "immediate" bloquea la base mientras se revisa y se cargan los datos de ejemplo.
  // Sin esto, si varios procesos abren la base vacía a la vez (por ejemplo durante
  // "npm run build"), cada uno cargaría los datos y quedarían repetidos.
  db.transaction(() => {
    migrar(db);
    const { n } = db.prepare("SELECT COUNT(*) AS n FROM producto").get() as { n: number };
    if (n === 0) cargarDatosDeEjemplo(db);
  }).immediate();

  return db;
}

// En desarrollo Next recarga los módulos; guardamos la conexión en globalThis
// para no abrir una nueva en cada cambio.
const g = globalThis as unknown as { __sigaDb?: Database.Database };
export const db: Database.Database = g.__sigaDb ?? (g.__sigaDb = abrir());

/**
 * Llamar al inicio de cada GET que lea la base de datos.
 * better-sqlite3 es síncrono y, sin esto, Next guardaría el resultado
 * del momento del build en vez de leer los datos actuales.
 */
export async function leerEnVivo(): Promise<void> {
  await connection();
}
