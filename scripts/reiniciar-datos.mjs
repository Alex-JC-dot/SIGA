// Borra la base de datos local para que se vuelva a crear con los datos de ejemplo
// la próxima vez que se abra el sistema.  Cierre el sistema (npm run dev) antes de usarlo.
//
//   npm run reiniciar-datos
import fs from "node:fs";
import path from "node:path";

const archivo = path.join(process.cwd(), "data", "siga.db");
for (const f of [archivo, `${archivo}-wal`, `${archivo}-shm`, `${archivo}-journal`]) {
  if (fs.existsSync(f)) fs.rmSync(f);
}
console.log("Base de datos borrada. Se recreará con datos de ejemplo al abrir el sistema.");
