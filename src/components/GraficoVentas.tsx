"use client";
// Gráfico de área "Ventas diarias" (una sola serie: el título la nombra, no lleva leyenda).
// - Línea de 2px + relleno suave en degradado (el "agua").
// - Pasar el mouse (o usar ← → con el teclado) muestra una línea vertical y el detalle del día.
// - "Ver datos" muestra los mismos valores en tabla.
import { useEffect, useRef, useState } from "react";
import { bs, importe } from "@/lib/formato";
import { Tabla } from "./Tabla";

export type PuntoVenta = { fecha: string; etiqueta: string; total: number; ventas: number };

const ALTO = 230;
const M = { arriba: 14, derecha: 14, abajo: 28, izquierda: 62 };

/** Paso "redondo" (1, 2 o 5 × 10^n) para las líneas guía del eje Y. */
function pasoRedondo(valor: number): number {
  const base = 10 ** Math.floor(Math.log10(valor || 1));
  for (const m of [1, 2, 5, 10]) if (valor <= m * base) return m * base;
  return 10 * base;
}

function compacto(n: number): string {
  return n >= 1000 ? `${(n / 1000).toLocaleString("es-BO")} mil` : String(n);
}

export function GraficoVentas({ datos }: { datos: PuntoVenta[] }) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(640);
  const [activo, setActivo] = useState<number | null>(null);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(320, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (datos.length === 0) return <p className="vacio">Sin ventas registradas</p>;

  const maximo = Math.max(...datos.map((d) => d.total), 1);
  const paso = pasoRedondo(maximo / 3);
  const techo = Math.ceil(maximo / paso) * paso;
  const guias = Array.from({ length: Math.round(techo / paso) + 1 }, (_, i) => i * paso);

  const anchoUtil = ancho - M.izquierda - M.derecha;
  const altoUtil = ALTO - M.arriba - M.abajo;
  const x = (i: number) => M.izquierda + (datos.length === 1 ? anchoUtil / 2 : (i * anchoUtil) / (datos.length - 1));
  const y = (v: number) => M.arriba + altoUtil - (v / techo) * altoUtil;

  const linea = datos.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(d.total).toFixed(1)}`).join(" ");
  const area = `${linea} L${x(datos.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;

  function elegir(clienteX: number) {
    const r = caja.current?.getBoundingClientRect();
    if (!r) return;
    const i = Math.round(((clienteX - r.left - M.izquierda) / anchoUtil) * (datos.length - 1));
    setActivo(Math.max(0, Math.min(datos.length - 1, i)));
  }

  function teclado(e: React.KeyboardEvent) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const actual = activo ?? datos.length - 1;
    setActivo(Math.max(0, Math.min(datos.length - 1, actual + (e.key === "ArrowRight" ? 1 : -1))));
  }

  const punto = activo !== null ? datos[activo] : null;
  // Etiquetas del eje X: la última (hoy) y una por semana hacia atrás, para que nunca se monten.
  const etiquetasX = datos.map((_, i) => i).filter((i) => (datos.length - 1 - i) % 7 === 0);

  return (
    <div>
      <div
        ref={caja}
        className="grafico"
        tabIndex={0}
        aria-label="Ventas diarias de los últimos 30 días. Use las flechas izquierda y derecha para recorrer los días."
        onPointerMove={(e) => elegir(e.clientX)}
        onPointerLeave={() => setActivo(null)}
        onKeyDown={teclado}
        onBlur={() => setActivo(null)}
      >
        <svg width={ancho} height={ALTO} role="img" aria-hidden="true">
          <defs>
            <linearGradient id="relleno-ventas" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#5fb4e5" stopOpacity="0.28" />
              <stop offset="1" stopColor="#5fb4e5" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {guias.map((g) => (
            <g key={g}>
              <line x1={M.izquierda} x2={ancho - M.derecha} y1={y(g)} y2={y(g)} className="grafico-guia" />
              <text x={M.izquierda - 10} y={y(g)} className="grafico-eje" textAnchor="end" dominantBaseline="middle">
                {compacto(g)}
              </text>
            </g>
          ))}

          {etiquetasX.map((i) => (
            <text key={i} x={x(i)} y={ALTO - 8} className="grafico-eje" textAnchor={i === 0 ? "start" : i === datos.length - 1 ? "end" : "middle"}>
              {datos[i].etiqueta.split(" ")[1]}
            </text>
          ))}

          <path d={area} fill="url(#relleno-ventas)" />
          <path d={linea} className="grafico-linea" />

          {punto && activo !== null && (
            <g>
              <line x1={x(activo)} x2={x(activo)} y1={M.arriba} y2={y(0)} className="grafico-cruz" />
              <circle cx={x(activo)} cy={y(punto.total)} r={5} className="grafico-punto" />
            </g>
          )}
        </svg>

        {punto && activo !== null && (
          <div
            className="grafico-tooltip"
            style={{
              left: Math.min(Math.max(x(activo), 90), ancho - 90),
              top: Math.max(y(punto.total) - 14, 0),
            }}
          >
            <strong>{bs(punto.total)}</strong>
            <span>
              {punto.etiqueta} · {punto.ventas} {punto.ventas === 1 ? "venta" : "ventas"}
            </span>
          </div>
        )}
      </div>

      <details className="ver-datos">
        <summary>Ver datos</summary>
        <Tabla
          filas={[...datos].reverse()}
          columnas={[
            { titulo: "Día", valor: (d) => d.etiqueta },
            { titulo: "Ventas", valor: (d) => d.ventas, derecha: true },
            { titulo: "Total (Bs)", valor: (d) => importe(d.total), derecha: true },
          ]}
        />
      </details>
    </div>
  );
}
