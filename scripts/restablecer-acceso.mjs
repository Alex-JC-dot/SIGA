// Olvida la contraseña de la propietaria: borra data/acceso.json.
// Los datos del negocio (data/siga.db) NO se tocan. Al abrir SIGA se pide crear una nueva.
//
//   node scripts/restablecer-acceso.mjs --confirmar
import fs from "node:fs";
import path from "node:path";

if (!process.argv.includes("--confirmar")) {
  console.log("Esto borra la contrasena de SIGA (no los datos). Para hacerlo:");
  console.log("  node scripts/restablecer-acceso.mjs --confirmar");
  process.exit(1);
}

const archivo = path.join(process.cwd(), "data", "acceso.json");
if (fs.existsSync(archivo)) {
  fs.rmSync(archivo);
  console.log(" Listo: la contrasena fue borrada. Los datos del negocio siguen intactos.");
} else {
  console.log(" No habia contrasena guardada. No se cambio nada.");
}
console.log(" Al abrir SIGA se pedira crear un usuario y una contrasena nuevos.");
