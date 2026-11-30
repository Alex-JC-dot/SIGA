// Elementos "acuáticos" del diseño: olas, burbujas, rayos de luz,
// el medidor de nivel de líquido y el logo de gota.
// Todo es SVG/CSS (sin imágenes), así que se ve nítido y pesa poco.
// Las animaciones se apagan si el equipo tiene activado "reducir movimiento" (ver globals.css).
import { useId } from "react";

/**
 * Camino SVG de una onda periódica que rellena hacia abajo.
 * El ancho es el doble del visible para poder desplazarla en bucle sin cortes.
 */
function caminoOnda(ancho: number, alto: number, y: number, amplitud: number, periodo: number): string {
  const medio = periodo / 2;
  let d = `M0,${y}`;
  for (let x = 0, arriba = true; x < ancho; x += medio, arriba = !arriba) {
    d += ` Q${x + medio / 2},${arriba ? y - amplitud : y + amplitud} ${x + medio},${y}`;
  }
  return `${d} L${ancho},${alto} L0,${alto} Z`;
}

export type CapaOla = {
  color: string;
  amplitud: number; // alto de la cresta (unidades de 0 a 100)
  nivel: number; // altura de la línea del agua (0 = arriba, 100 = abajo)
  duracion: number; // segundos por vuelta
  inversa?: boolean;
};

/** Capas de olas animadas, pegadas al borde inferior de su contenedor. */
export function Olas({ capas, alto, className }: { capas: CapaOla[]; alto: number; className?: string }) {
  return (
    <div className={`olas ${className ?? ""}`} style={{ height: alto }} aria-hidden="true">
      {capas.map((c, i) => (
        <div
          key={i}
          className="ola-capa"
          style={{ animationDuration: `${c.duracion}s`, animationDirection: c.inversa ? "reverse" : "normal" }}
        >
          <svg viewBox="0 0 2880 100" preserveAspectRatio="none">
            <path d={caminoOnda(2880, 100, c.nivel, c.amplitud, 720)} fill={c.color} />
          </svg>
        </div>
      ))}
    </div>
  );
}

// Posiciones fijas (no aleatorias) para que el servidor y el navegador dibujen lo mismo.
const BURBUJAS = [
  { x: 6, d: 7, t: 0, v: 9 },
  { x: 15, d: 4, t: 3.5, v: 7 },
  { x: 24, d: 10, t: 1.2, v: 12 },
  { x: 37, d: 5, t: 5, v: 8 },
  { x: 48, d: 8, t: 2.4, v: 11 },
  { x: 58, d: 4, t: 6.2, v: 7.5 },
  { x: 67, d: 12, t: 0.8, v: 13 },
  { x: 76, d: 6, t: 4.1, v: 9.5 },
  { x: 85, d: 9, t: 2, v: 10.5 },
  { x: 93, d: 5, t: 5.6, v: 8.5 },
];

/** Burbujas que suben despacio y se desvanecen. */
export function Burbujas({ cantidad = BURBUJAS.length }: { cantidad?: number }) {
  return (
    <div className="burbujas" aria-hidden="true">
      {BURBUJAS.slice(0, cantidad).map((b, i) => (
        <span
          key={i}
          style={{ left: `${b.x}%`, width: b.d, height: b.d, animationDelay: `${b.t}s`, animationDuration: `${b.v}s` }}
        />
      ))}
    </div>
  );
}

/** Rayos de luz que entran al agua desde arriba. */
export function Rayos() {
  return (
    <div className="rayos" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}

/**
 * Medidor circular que se llena de líquido hasta el porcentaje indicado,
 * con olas en la superficie (como el vaso de la app de agua).
 */
export function NivelLiquido({ porcentaje, etiqueta, tamano = 108 }: { porcentaje: number; etiqueta?: string; tamano?: number }) {
  const id = useId().replace(/:/g, "");
  const lleno = Math.max(0, Math.min(porcentaje, 100));
  // El círculo ocupa de y=4 a y=96; la superficie del líquido baja según el porcentaje.
  const superficie = 96 - (92 * lleno) / 100;

  return (
    <div className="nivel" style={{ width: tamano, height: tamano }}>
      <svg viewBox="0 0 100 100" role="img" aria-label={`${Math.round(porcentaje)} %${etiqueta ? ` ${etiqueta}` : ""}`}>
        <defs>
          <clipPath id={`c${id}`}>
            <circle cx="50" cy="50" r="46" />
          </clipPath>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7cc8f0" />
            <stop offset="1" stopColor="#1b4b9b" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="46" className="nivel-fondo" />
        <g clipPath={`url(#c${id})`}>
          {/* el grupo de afuera fija el nivel; el de adentro anima la subida desde el fondo */}
          <g transform={`translate(0 ${superficie})`}>
            <g className="nivel-liquido">
              <path className="nivel-ola atras" d={caminoOnda(200, 110, 0, 3, 50)} fill="#5fb4e5" opacity="0.45" />
              <path className="nivel-ola" d={caminoOnda(200, 110, 1, 3.5, 50)} fill={`url(#g${id})`} />
            </g>
          </g>
        </g>
        <circle cx="50" cy="50" r="46" className="nivel-borde" />
      </svg>
      <div className="nivel-texto">
        <strong>{Math.round(porcentaje)}%</strong>
        {etiqueta && <span>{etiqueta}</span>}
      </div>
    </div>
  );
}

/** Logo de SIGA: una gota que se llena con una onda en movimiento. */
export function LogoGota({ tamano = 40 }: { tamano?: number }) {
  const id = useId().replace(/:/g, "");
  const gota = "M32 3 C32 3 11 28 11 41 A21 21 0 0 0 53 41 C53 28 32 3 32 3 Z";
  return (
    <svg className="logo-gota" width={tamano} height={tamano} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <clipPath id={`l${id}`}>
          <path d={gota} />
        </clipPath>
        <linearGradient id={`lg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fd3f5" />
          <stop offset="1" stopColor="#2f6fb5" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#l${id})`}>
        {/* "logo-llenado" y "logo-contorno" solo se animan dentro de la pantalla de entrada (globals.css) */}
        <g className="logo-llenado">
          <path className="logo-ola" d={caminoOnda(128, 64, 30, 3, 32)} fill={`url(#lg${id})`} />
        </g>
      </g>
      <path
        className="logo-contorno"
        d={gota}
        pathLength={1}
        fill="none"
        stroke="#eaf6fd"
        strokeWidth="3.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
