// Formatos compartidos (sirven en el navegador y en el servidor).

const bs2 = new Intl.NumberFormat("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 1 });

/** 15600 → "Bs 15.600,00" */
export function bs(valor: number): string {
  return `Bs ${bs2.format(valor)}`;
}

/** 15600 → "15.600,00" (para columnas de importes) */
export function importe(valor: number): string {
  return bs2.format(valor);
}

/** 127.4 → "127,4" */
export function numero(valor: number): string {
  return num.format(valor);
}

/** "2026-11-17" → "17/11" */
export function fechaCorta(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

/** Fecha de hoy en hora local como 'YYYY-MM-DD'. */
export function hoy(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** "noviembre 2026". Usar solo en el servidor (API); en una pantalla rompe el build. */
export function mesActual(): string {
  return new Intl.DateTimeFormat("es-BO", { month: "long", year: "numeric" }).format(new Date()).replace(" de ", " ");
}
