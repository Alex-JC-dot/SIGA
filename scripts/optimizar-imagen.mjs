// Convierte una imagen a WebP liviana para usarla como fondo del sistema.
//
//   npm run optimizar-imagen -- <entrada> <salida.webp> [ancho máximo]
//   npm run optimizar-imagen -- images/fondo_water3.png public/fondos/fondo.webp 2560
//
// Usa "sharp", que ya viene instalado con Next.js.
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const [entrada, salida, ancho = "2560"] = process.argv.slice(2);
if (!entrada || !salida) {
  console.error("Uso: npm run optimizar-imagen -- <entrada> <salida.webp> [ancho máximo]");
  process.exit(1);
}

fs.mkdirSync(path.dirname(salida), { recursive: true });
const info = await sharp(entrada)
  .resize({ width: Number(ancho), withoutEnlargement: true })
  .webp({ quality: 82 })
  .toFile(salida);

const antes = fs.statSync(entrada).size / 1024;
console.log(`${salida}: ${info.width}×${info.height}, ${Math.round(antes)} KB → ${Math.round(info.size / 1024)} KB`);
