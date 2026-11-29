// Copia de seguridad de la base de datos (respaldo semanal, cap. 7.6 del informe).
//
//   npm run respaldo                 → guarda en ./respaldos/
//   npm run respaldo -- E:\SIGA      → guarda en la memoria USB (unidad E:)
//
// Usa la función backup de SQLite, así que funciona aunque el sistema esté abierto.
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const origen = path.join(process.cwd(), "data", "siga.db");
if (!fs.existsSync(origen)) {
  console.error("No existe data/siga.db. Abra el sistema al menos una vez antes de respaldar.");
  process.exit(1);
}

const destinoDir = path.resolve(process.argv[2] ?? "respaldos");
fs.mkdirSync(destinoDir, { recursive: true });

const ahora = new Date();
const sello = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;
const destino = path.join(destinoDir, `siga-${sello}.db`);

const db = new Database(origen, { readonly: true });
await db.backup(destino);
db.close();

console.log(`Respaldo guardado en ${destino}`);
