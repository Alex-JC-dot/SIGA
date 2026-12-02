// Logo de SIGA: una botella de alcohol dibujada con una sola línea (como images/botellon_icono.png),
// que se llena con una onda en movimiento.
// Lo usan el menú lateral, el login, la pantalla de entrada y el aviso de "Cargando…".
// El contorno toma el color del texto (currentColor): blanco sobre el menú azul,
// azul marino sobre fondo claro.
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

// Trazos de la botella (viewBox 64×64). También se usan en src/app/icon.svg y en instalacion/siga.ico.
export const BOTELLA = {
  /** Silueta cerrada: recorta el agua */
  silueta:
    "M26.9,8.6 H37.9 V12.25 C37.9,17 44.7,20 44.7,26.75 V53 C44.7,56 42,58.5 33,58.5 C24,58.5 20.8,56 20.8,53 V26 C20.8,20 26.9,18 26.9,13.7 Z",
  /** Línea: boca, lado izquierdo, lado derecho con la etiqueta en "S", base */
  trazos: [
    "M26.9,7.6 A5.5,1.9 0 1 0 37.9,7.6 A5.5,1.9 0 1 0 26.9,7.6 Z",
    "M26.9,9.4 V13.7 C26.9,18 20.8,20 20.8,26 V52.9 C20.8,55 22.5,56.2 25,56.4",
    "M37.9,8.6 V12.25 C37.9,17 44.7,20 44.7,26.75 V33.3 C44.7,34.5 44,35.2 43,35.2 H29.3 A4.35,4.35 0 0 0 29.3,43.9 H42.5 C43.8,43.9 44.7,44.8 44.7,46 V51.4 C44.7,53.5 43.5,55.4 41,56.3",
    "M24.8,56.6 A8.2,1.9 0 1 0 41.2,56.6 A8.2,1.9 0 1 0 24.8,56.6 Z",
  ],
};

export function LogoSiga({ tamano = 40 }: { tamano?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    // Recortado a lo ancho de la botella: "tamano" es el alto y no queda espacio vacío a los lados.
    <svg className="logo-siga" width={Math.round(tamano * 0.66)} height={tamano} viewBox="13 1 40 61" aria-hidden="true">
      <defs>
        <clipPath id={`l${id}`}>
          <path d={BOTELLA.silueta} />
        </clipPath>
        <linearGradient id={`lg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B3CFE5" />
          <stop offset="1" stopColor="#4A7FA7" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#l${id})`}>
        {/* "logo-llenado" y "logo-contorno" se animan solo en la pantalla de entrada (globals.css) */}
        <g className="logo-llenado">
          <path className="logo-ola" d={caminoOnda(128, 64, 31, 2.5, 32)} fill={`url(#lg${id})`} />
        </g>
      </g>
      {BOTELLA.trazos.map((d) => (
        <path
          key={d}
          className="logo-contorno"
          d={d}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
