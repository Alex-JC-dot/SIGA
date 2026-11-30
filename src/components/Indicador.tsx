// Recuadro de indicador para las pantallas de trabajo (mismo estilo que las tarjetas del Tablero).
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function Indicador({
  titulo,
  valor,
  children,
  icono: Icono,
  tono = "celeste",
}: {
  titulo: string;
  valor: string;
  children?: ReactNode;
  icono?: LucideIcon;
  tono?: "celeste" | "verde" | "rojo";
}) {
  return (
    <div className={`tarjeta tarjeta-${tono}`}>
      {Icono && (
        <span className="tarjeta-icono">
          <Icono size={20} strokeWidth={1.8} />
        </span>
      )}
      <span className="titulo">{titulo}</span>
      <span className="valor">{valor}</span>
      {children && <span className="detalle">{children}</span>}
    </div>
  );
}
