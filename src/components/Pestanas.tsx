"use client";
// Pestañas reutilizables para vistas con secciones (ej. Día | Mes | Año).

export type PestanaItem = {
  id: string;
  titulo: string;
  deshabilitada?: boolean;
  etiqueta?: string;
};

export function Pestanas({
  items,
  activa,
  onCambiar,
}: {
  items: PestanaItem[];
  activa: string;
  onCambiar: (id: string) => void;
}) {
  return (
    <div className="pestanas no-imprimir" role="tablist">
      {items.map((item) => {
        const esActiva = item.id === activa;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={esActiva}
            disabled={item.deshabilitada}
            onClick={() => !item.deshabilitada && onCambiar(item.id)}
            className={esActiva ? "pestana activa" : "pestana"}
          >
            <span>{item.titulo}</span>
            {item.etiqueta && <span className="pestana-etiqueta">{item.etiqueta}</span>}
          </button>
        );
      })}
    </div>
  );
}
