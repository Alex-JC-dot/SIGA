// Validaciones comunes para las rutas de la API.

/** 'YYYY-MM-DD' y que sea una fecha real (no 2026-02-30). */
export function esFecha(valor: unknown): valor is string {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [a, m, d] = valor.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

/** 'YYYY-MM' */
export function esMes(valor: unknown): valor is string {
  return typeof valor === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor);
}

/** Número finito; si se pide, mayor que cero (o mayor o igual). */
export function numero(valor: unknown, { minimo = 0, incluirMinimo = false } = {}): number | null {
  const n = typeof valor === "string" && valor.trim() === "" ? NaN : Number(valor);
  if (!Number.isFinite(n)) return null;
  if (incluirMinimo ? n < minimo : n <= minimo) return null;
  return n;
}

/** Redondeo a 2 decimales (bolivianos). */
export function centavos(x: number): number {
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

/** Respuesta de error estándar. */
export function error(mensaje: string, estado = 400): Response {
  return Response.json({ error: mensaje }, { status: estado });
}

/** Lee el cuerpo JSON; devuelve null si no es JSON válido. */
export async function leerCuerpo(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const datos = await request.json();
    return datos && typeof datos === "object" ? (datos as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
