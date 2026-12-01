"use client";
// Resumen anual (pestaña "Año" de Cierre de caja y de Reportes).
// Suma los 12 meses con el mismo cálculo del cierre mensual. No se "cierra":
// cada mes se cierra por separado; aquí se ve cuántos meses están cerrados.
import { useEffect, useState } from "react";
import { Banknote, CalendarCheck, Factory, TrendingUp } from "lucide-react";
import { Indicador } from "@/components/Indicador";
import { Estado, Tabla } from "@/components/Tabla";
import { bs, hoy, importe, numero } from "@/lib/formato";
import type { MesDelAnio, ResumenAnio } from "@/lib/tipos";
import { useDatos } from "@/lib/useDatos";

const NOMBRE_MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const nombreMes = (mes: string) => NOMBRE_MES[Number(mes.slice(5, 7)) - 1];
const pct = (v: number | null) => (v === null ? "—" : `${numero(v)} %`);
const variacion = (v: number | null) => (v === null ? "sin datos del año anterior" : `${v >= 0 ? "+" : ""}${numero(v)} % vs. año anterior`);

export function VistaAnual() {
  const [anio, setAnio] = useState("");
  useEffect(() => {
    let cancelado = false;
    queueMicrotask(() => {
      if (!cancelado) setAnio(hoy().slice(0, 4));
    });
    return () => {
      cancelado = true;
    };
  }, []);

  const { datos, error } = useDatos<{ resumen: ResumenAnio }>(`/api/cierre?tipo=anio&periodo=${anio}`);
  const r = anio && datos?.resumen.anio === anio ? datos.resumen : null;
  const t = r?.totales;

  return (
    <>
      <div className="encabezado no-imprimir" style={{ marginBottom: 16 }}>
        <label className="selector-mes">
          Año
          <select value={anio} onChange={(e) => setAnio(e.target.value)}>
            {(datos?.resumen.anios_disponibles ?? (anio ? [anio] : [])).map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        {r && (
          <span className="info">
            {r.meses_con_datos} meses con datos · {r.meses_cerrados} de 12 meses con cierre mensual
          </span>
        )}
      </div>

      {error && <p className="mensaje-error">{error}</p>}
      {!r && !error && <p className="vacio">Cargando…</p>}

      {r && t && r.meses_con_datos === 0 && (
        <section className="panel">
          <p className="vacio">No hay movimientos registrados en {r.anio}.</p>
        </section>
      )}

      {r && t && r.meses_con_datos > 0 && (
        <>
          <section className="tarjetas">
            <Indicador icono={Banknote} tono="verde" titulo={`Ventas ${r.anio}`} valor={bs(t.ventas)}>
              {variacion(r.variacion_ventas_pct)}
            </Indicador>
            <Indicador icono={TrendingUp} titulo="Utilidad operativa" valor={bs(t.utilidad_operativa)}>
              margen operativo {pct(r.margen_operativo_pct)} · {variacion(r.variacion_utilidad_pct)}
            </Indicador>
            <Indicador icono={Factory} titulo="Bidones procesados" valor={numero(t.bidones)}>
              {pct(r.utilizacion_capacidad_pct)} de la capacidad · merma {pct(r.merma_pct)}
            </Indicador>
            <Indicador icono={CalendarCheck} titulo="Mejor mes" valor={r.mejor_mes ? nombreMes(r.mejor_mes.mes) : "—"}>
              {r.mejor_mes ? bs(r.mejor_mes.ventas) : "sin ventas"}
            </Indicador>
          </section>

          <section className="panel no-imprimir">
            <div className="acciones">
              <a className="boton-secundario" href={`/api/cierre/exportar?tipo=anio&periodo=${r.anio}`} style={{ textDecoration: "none" }}>
                Exportar a Excel
              </a>
              <button type="button" className="boton-secundario" onClick={() => window.print()}>
                Imprimir
              </button>
            </div>
          </section>

          <section className="panel">
            <h2>
              Ventas por mes <small>Bs · {r.anio}</small>
            </h2>
            <GraficoMeses meses={r.meses} />
          </section>

          <section className="panel">
            <h2>
              Resultado mes a mes <small>meses con movimientos · mismo cálculo que el cierre mensual</small>
            </h2>
            <Tabla
              filas={[...r.meses.filter((m) => !m.futuro && (m.ventas > 0 || m.gastos_negocio > 0 || m.gastos_hogar > 0 || m.bidones > 0 || m.cobros > 0)),{ ...t, mes: "TOTAL", etiqueta: "TOTAL", futuro: false, cierre: null, merma_pct: r.merma_pct } as MesDelAnio]}
              columnas={[
                { titulo: "Mes", valor: (m) => (m.mes === "TOTAL" ? <strong>Total {r.anio}</strong> : nombreMes(m.mes)) },
                { titulo: "Ventas", valor: (m) => importe(m.ventas), derecha: true },
                { titulo: "Margen bruto", valor: (m) => importe(m.margen_bruto), derecha: true },
                { titulo: "Gastos negocio", valor: (m) => importe(m.gastos_negocio), derecha: true },
                {
                  titulo: "Utilidad operativa",
                  valor: (m) => <strong className={m.utilidad_operativa < 0 ? "texto-rojo" : undefined}>{importe(m.utilidad_operativa)}</strong>,
                  derecha: true,
                },
                { titulo: "Gastos hogar", valor: (m) => importe(m.gastos_hogar), derecha: true },
                { titulo: "Cobros", valor: (m) => importe(m.cobros), derecha: true },
                { titulo: "Bidones", valor: (m) => numero(m.bidones), derecha: true },
                { titulo: "Merma", valor: (m) => pct(m.merma_pct), derecha: true },
                {
                  titulo: "Cierre",
                  valor: (m) =>
                    m.mes === "TOTAL" ? (
                      ""
                    ) : m.cierre === "cerrado" ? (
                      <Estado texto="Cerrado" tono="verde" />
                    ) : m.cierre === "reabierto" ? (
                      <Estado texto="Reabierto" tono="amarillo" />
                    ) : (
                      <Estado texto="Abierto" tono="gris" />
                    ),
                },
              ]}
            />
          </section>

          <div className="fila">
            <section className="panel">
              <h2>
                Contraste con el informe <small>prorrateado a los meses con datos</small>
              </h2>
              <Tabla
                filas={r.contraste_modelo}
                columnas={[
                  { titulo: "Indicador", valor: (c) => c.indicador },
                  {
                    titulo: "Real",
                    valor: (c) => (c.unidad === "Bs" ? importe(c.real) : c.unidad === "%" ? `${numero(c.real)} %` : numero(c.real)),
                    derecha: true,
                  },
                  {
                    titulo: "Informe",
                    valor: (c) => (c.unidad === "Bs" ? importe(c.modelo) : c.unidad === "%" ? `${numero(c.modelo)} %` : numero(c.modelo)),
                    derecha: true,
                  },
                  {
                    titulo: "Diferencia",
                    valor: (c) => (c.diferencia_rel_pct === null ? "—" : `${c.diferencia_rel_pct >= 0 ? "+" : ""}${numero(c.diferencia_rel_pct)} %`),
                    derecha: true,
                  },
                ]}
              />
            </section>

            <section className="panel nota-metodo">
              <h2>Cómo se lee</h2>
              <ul>
                <li>
                  Cada mes se calcula <strong>igual que en el cierre mensual</strong>; el total del año es la suma de los meses.
                </li>
                <li>
                  El año no se cierra: se cierran los meses. Aquí se ve cuántos están cerrados.
                </li>
                <li>
                  El contraste compara con el informe (cap. 10.3) <strong>solo por los meses con datos</strong>, para que un año a
                  medias no parezca peor de lo que es.
                </li>
                <li>
                  {r.anterior.hay_datos
                    ? `Año anterior (${r.anterior.anio}): ventas ${bs(r.anterior.ventas)}, utilidad ${bs(r.anterior.utilidad_operativa)}.`
                    : `No hay datos de ${r.anterior.anio} para comparar.`}
                </li>
              </ul>
            </section>
          </div>
        </>
      )}
    </>
  );
}

// Gráfico de barras: una serie (ventas del mes). Pasar el mouse o el foco muestra el detalle.
function GraficoMeses({ meses }: { meses: MesDelAnio[] }) {
  const [activo, setActivo] = useState<number | null>(null);
  const ANCHO = 760;
  const ALTO = 220;
  const M = { arriba: 16, abajo: 26, izquierda: 56, derecha: 8 };
  const maximo = Math.max(...meses.map((m) => m.ventas), 1);
  const paso = (() => {
    const base = 10 ** Math.floor(Math.log10(maximo / 3 || 1));
    for (const k of [1, 2, 5, 10]) if (maximo / 3 <= k * base) return k * base;
    return 10 * base;
  })();
  const techo = Math.ceil(maximo / paso) * paso;
  const util = ANCHO - M.izquierda - M.derecha;
  const altoUtil = ALTO - M.arriba - M.abajo;
  const banda = util / 12;
  const anchoBarra = Math.min(24, banda * 0.6);
  const y = (v: number) => M.arriba + altoUtil - (v / techo) * altoUtil;
  const guias = Array.from({ length: Math.round(techo / paso) + 1 }, (_, i) => i * paso);
  const m = activo !== null ? meses[activo] : null;

  return (
    <div className="grafico-anual">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label="Ventas por mes">
        {guias.map((g) => (
          <g key={g}>
            <line x1={M.izquierda} x2={ANCHO - M.derecha} y1={y(g)} y2={y(g)} className="grafico-guia" />
            <text x={M.izquierda - 8} y={y(g)} className="grafico-eje" textAnchor="end" dominantBaseline="middle">
              {g >= 1000 ? `${(g / 1000).toLocaleString("es-BO")} mil` : g}
            </text>
          </g>
        ))}
        {meses.map((mes, i) => {
          const x = M.izquierda + banda * i + (banda - anchoBarra) / 2;
          const alto = y(0) - y(mes.ventas);
          return (
            <g
              key={mes.mes}
              tabIndex={0}
              onPointerEnter={() => setActivo(i)}
              onPointerLeave={() => setActivo(null)}
              onFocus={() => setActivo(i)}
              onBlur={() => setActivo(null)}
              style={{ outline: "none" }}
            >
              {/* zona de detección más ancha que la barra */}
              <rect x={M.izquierda + banda * i} y={M.arriba} width={banda} height={altoUtil} fill="transparent" />
              {mes.ventas > 0 && (
                <path
                  d={`M${x},${y(0)} V${y(0) - alto + 4} Q${x},${y(0) - alto} ${x + 4},${y(0) - alto} H${x + anchoBarra - 4} Q${x + anchoBarra},${y(0) - alto} ${x + anchoBarra},${y(0) - alto + 4} V${y(0)} Z`}
                  className={activo === i ? "barra-mes activa" : "barra-mes"}
                />
              )}
              <text x={M.izquierda + banda * i + banda / 2} y={ALTO - 8} className={`grafico-eje ${mes.futuro ? "futuro" : ""}`} textAnchor="middle">
                {mes.etiqueta}
              </text>
            </g>
          );
        })}
      </svg>
      {m && activo !== null && (
        <div className="grafico-tooltip" style={{ left: `${((M.izquierda + banda * activo + banda / 2) / ANCHO) * 100}%`, top: 8, transform: "translateX(-50%)" }}>
          <strong>{bs(m.ventas)}</strong>
          <span>
            {nombreMes(m.mes)} · utilidad {bs(m.utilidad_operativa)}
          </span>
        </div>
      )}
    </div>
  );
}
