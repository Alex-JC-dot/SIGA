// Logo de SIGA: una gota que se llena con una onda en movimiento.
// Lo usan el menú lateral, la pantalla de entrada y el aviso de "Cargando…".
// El contorno toma el color del texto (currentColor): blanco sobre el menú azul,
// azul acero sobre fondo claro.
import { useId } from "react";

/** Camino SVG de una onda que rellena hacia abajo (el ancho es el doble para desplazarla en bucle). */
function caminoOnda(ancho: number, alto: number, y: number, amplitud: number, periodo: number): string {
  const medio = periodo / 2;
  let d = `M0,${y}`;
  for (let x = 0, arriba = true; x < ancho; x += medio, arriba = !arriba) {
    d += ` Q${x + medio / 2},${arriba ? y - amplitud : y + amplitud} ${x + medio},${y}`;
  }
  return `${d} L${ancho},${alto} L0,${alto} Z`;
}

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
          <stop offset="0" stopColor="#B3CFE5" />
          <stop offset="1" stopColor="#4A7FA7" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#l${id})`}>
        {/* "logo-llenado" y "logo-contorno" se animan solo en la pantalla de entrada (globals.css) */}
        <g className="logo-llenado">
          <path className="logo-ola" d={caminoOnda(128, 64, 30, 3, 32)} fill={`url(#lg${id})`} />
        </g>
      </g>
      <path
        className="logo-contorno"
        d={gota}
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
