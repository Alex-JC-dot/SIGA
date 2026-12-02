// Acceso de la propietaria: un solo usuario con contraseña.
//
// Se guarda aparte de la base de datos, en data/acceso.json, para que "Preparar base limpia"
// no borre la contraseña. La contraseña nunca se guarda tal cual: se guarda su huella
// (scrypt con sal aleatoria). Para olvidar la contraseña se borra el archivo con
// "Restablecer contraseña.bat" y el sistema vuelve a pedir que se cree una.
//
// La sesión es una cookie firmada (HMAC) con un secreto guardado en el mismo archivo;
// al restablecer la contraseña cambia el secreto y se cierran todas las sesiones.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const RUTA_ACCESO = path.join(process.cwd(), "data", "acceso.json");

export const COOKIE_SESION = "siga_sesion";
/** Una sesión dura como máximo 12 horas (un día de trabajo); luego pide la contraseña otra vez. */
export const DURACION_SESION_MS = 12 * 60 * 60 * 1000;
export const LARGO_MINIMO_CLAVE = 4;

type Acceso = { usuario: string; sal: string; huella: string; secreto: string };

let cache: { mtime: number; datos: Acceso } | null = null;

export function leerAcceso(): Acceso | null {
  try {
    const st = fs.statSync(RUTA_ACCESO);
    if (cache && cache.mtime === st.mtimeMs) return cache.datos;
    const datos = JSON.parse(fs.readFileSync(RUTA_ACCESO, "utf8")) as Acceso;
    cache = { mtime: st.mtimeMs, datos };
    return datos;
  } catch {
    cache = null;
    return null;
  }
}

export function accesoConfigurado(): boolean {
  return leerAcceso() !== null;
}

function huellaDe(clave: string, sal: string): Buffer {
  return crypto.scryptSync(clave, sal, 64);
}

function normalizarUsuario(u: string): string {
  return u.trim().toLowerCase();
}

/** Crea el acceso la primera vez. Falla si ya existe (no se puede sobrescribir desde la web). */
export function crearAcceso(usuario: string, clave: string): void {
  const sal = crypto.randomBytes(16).toString("hex");
  const datos: Acceso = {
    usuario: normalizarUsuario(usuario),
    sal,
    huella: huellaDe(clave, sal).toString("hex"),
    secreto: crypto.randomBytes(32).toString("hex"),
  };
  fs.mkdirSync(path.dirname(RUTA_ACCESO), { recursive: true });
  // "wx": si el archivo ya existe, falla en vez de reemplazarlo.
  fs.writeFileSync(RUTA_ACCESO, JSON.stringify(datos, null, 2), { flag: "wx", mode: 0o600 });
  cache = null;
}

export function verificarClave(usuario: string, clave: string): boolean {
  const a = leerAcceso();
  if (!a) return false;
  const calculada = huellaDe(clave, a.sal);
  const guardada = Buffer.from(a.huella, "hex");
  const claveOk = calculada.length === guardada.length && crypto.timingSafeEqual(calculada, guardada);
  return claveOk && normalizarUsuario(usuario) === a.usuario;
}

function firmar(datos: string, secreto: string): string {
  return crypto.createHmac("sha256", secreto).update(datos).digest("hex");
}

/** Token de sesión: "<vence-en-ms>.<firma>". */
export function crearToken(): string {
  const a = leerAcceso();
  if (!a) throw new Error("El acceso no está configurado");
  const vence = String(Date.now() + DURACION_SESION_MS);
  return `${vence}.${firmar(vence, a.secreto)}`;
}

export function tokenValido(token: string | undefined): boolean {
  if (!token) return false;
  const a = leerAcceso();
  if (!a) return false;
  const [vence, firma] = token.split(".");
  if (!vence || !firma || !/^\d+$/.test(vence) || Number(vence) < Date.now()) return false;
  const esperada = Buffer.from(firmar(vence, a.secreto), "hex");
  const recibida = Buffer.from(firma, "hex");
  return esperada.length === recibida.length && crypto.timingSafeEqual(esperada, recibida);
}
