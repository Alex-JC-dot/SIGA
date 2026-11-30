// Deja la base de datos LISTA PARA EL USO REAL: vacía, solo con las 5 presentaciones
// y sus precios (sin los datos de ejemplo).
//
//   npm run base-limpia -- --confirmar
//
// ⚠ Borra TODOS los datos actuales. Por seguridad:
//   - exige escribir --confirmar;
//   - antes de borrar guarda una copia en respaldos/antes-de-base-limpia-AAAA-MM-DD.db.
// Cierre el sistema (npm run dev / npm start) antes de usarlo.
//
// Después de esto se cargan, en el sistema: clientes y proveedores, deudas anteriores
// (Clientes y proveedores → Deudas anteriores al sistema) y el inventario inicial
// (Inventario → Conteo físico).
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
// Node 24 puede importar directamente estos archivos TypeScript (solo tienen tipos simples)
import { migrar, SCHEMA_SQL } from "../src/lib/schema.ts";
import { cargarCatalogoInicial, PRODUCTOS_INICIALES } from "../src/lib/seed.ts";

if (!process.argv.includes("--confirmar")) {
  console.log("Esto BORRA todos los datos y deja la base vacía con solo las presentaciones.");
  console.log("Si está seguro, ejecute:   npm run base-limpia -- --confirmar");
  process.exit(1);
}

const archivo = path.join(process.cwd(), "data", "siga.db");
const ahora = new Date();
const sello = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;

// 1. Respaldo de lo que haya
if (fs.existsSync(archivo)) {
  fs.mkdirSync("respaldos", { recursive: true });
  const copia = path.join("respaldos", `antes-de-base-limpia-${sello}.db`);
  const viejo = new Database(archivo, { readonly: true });
  await viejo.backup(copia);
  viejo.close();
  console.log(`Respaldo de la base anterior: ${copia}`);
}

// 2. Borrar la base actual
try {
  for (const f of [archivo, `${archivo}-wal`, `${archivo}-shm`, `${archivo}-journal`]) {
    if (fs.existsSync(f)) fs.rmSync(f);
  }
} catch (e) {
  if (e.code === "EBUSY" || e.code === "EPERM") {
    console.error("No se pudo borrar la base: el sistema está abierto. Ciérrelo (Ctrl + C en su ventana) y vuelva a intentar.");
    process.exit(1);
  }
  throw e;
}

// 3. Crear la base nueva con el catálogo inicial
fs.mkdirSync(path.dirname(archivo), { recursive: true });
const db = new Database(archivo);
db.pragma("foreign_keys = ON");
db.exec(SCHEMA_SQL);
migrar(db);
db.transaction(() => cargarCatalogoInicial(db))();
db.close();

console.log("Base limpia creada en data/siga.db con estas presentaciones:");
for (const p of PRODUCTOS_INICIALES) console.log(`  · ${p.nombre}: Bs ${p.precio} (stock mínimo ${p.stockMinimo} paq.)`);
console.log("Ahora abra el sistema y cargue clientes, proveedores, deudas anteriores e inventario inicial.");
