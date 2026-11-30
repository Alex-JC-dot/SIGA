// Listas fijas que usan los formularios (se comparten entre la pantalla y la API).

/**
 * Categorías de gasto agrupadas por destino.
 * "Mano de obra" es especial: el módulo de Costos la reparte por paquete (se paga a destajo por jaba).
 */
export const CATEGORIAS_GASTO = {
  negocio: [
    "Envases y empaque",
    "Mano de obra",
    "Alquiler",
    "Servicios",
    "Fletes",
    "Mantenimiento",
    "Licencias y patentes",
    "Retiro propietaria",
    "Otros del negocio",
  ],
  hogar: ["Personal doméstico", "Transporte escolar", "Alimentación", "Educación", "Salud", "Otros del hogar"],
} as const;

export type DestinoGasto = keyof typeof CATEGORIAS_GASTO;
