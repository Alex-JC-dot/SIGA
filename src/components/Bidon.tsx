// Bidón de 200 L dibujado en SVG (sin imágenes).
//   <Bidon nivel={92} />          bidón grande que se llena hasta el % indicado (Tablero)
//   <IconoBidon size={18} />      ícono de línea, mismo estilo que los íconos del menú
import { useId } from "react";

/** Bidón plástico con tapas y aros, lleno hasta `nivel` (0–100). El llenado sube al aparecer. */
export function Bidon({ nivel, ancho = 120, etiqueta }: { nivel: number; ancho?: number; etiqueta?: string }) {
  const id = useId().replace(/:/g, "");
  const lleno = Math.max(0, Math.min(nivel, 100));
  // Cuerpo: de y=18 a y=150 (132 de alto)
  const alto = (132 * lleno) / 100;
  const cuerpo = "M24 26 Q24 18 32 18 H88 Q96 18 96 26 V142 Q96 150 88 150 H32 Q24 150 24 142 Z";

  return (
    <svg
      className="bidon"
      width={ancho}
      height={(ancho * 160) / 120}
      viewBox="0 0 120 160"
      role="img"
      aria-label={etiqueta ?? `Bidón lleno al ${Math.round(lleno)} %`}
    >
      <defs>
        <clipPath id={`c${id}`}>
          <path d={cuerpo} />
        </clipPath>
        <linearGradient id={`l${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B3CFE5" />
          <stop offset="1" stopColor="#4A7FA7" />
        </linearGradient>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.35" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="0.6" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* tapas */}
      <rect x="34" y="8" width="16" height="12" rx="3" className="bidon-tapa" />
      <rect x="72" y="10" width="12" height="10" rx="3" className="bidon-tapa" />

      {/* fondo y líquido */}
      <path d={cuerpo} className="bidon-fondo" />
      <g clipPath={`url(#c${id})`}>
        <rect className="bidon-liquido" x="20" y={150 - alto} width="80" height={alto} fill={`url(#l${id})`} />
        <rect className="bidon-liquido" x="20" y={150 - alto} width="80" height="2.5" fill="#FFFFFF" opacity="0.55" />
        <rect x="20" y="18" width="80" height="132" fill={`url(#b${id})`} />
      </g>

      {/* contorno y aros */}
      <path d={cuerpo} className="bidon-contorno" />
      <path d="M22 62 H98 M22 106 H98" className="bidon-aro" />
    </svg>
  );
}

/** Ícono de línea (24×24) compatible con el tamaño y grosor de los íconos del menú. */
export function IconoBidon({ size = 24, strokeWidth = 2, className }: { size?: number; strokeWidth?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 2.5h3M14.5 3h2" />
      <rect x="5" y="4.5" width="14" height="17" rx="2" />
      <path d="M5 10h14M5 16h14" />
    </svg>
  );
}
