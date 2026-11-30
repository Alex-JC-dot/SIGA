"use client";
// Pestaña de cierre mensual para Cierre de caja.
import { useCallback, useEffect, useState } from "react";
import { BarraHorizontal } from "@/components/BarraHorizontal";
import { Estado, Tabla } from "@/components/Tabla";
import { bs, fechaCorta, hoy, importe, numero } from "@/lib/formato";
import type { HistorialCierreFila, RespuestaCierreMes } from "@/lib/tipos";
import { enviar, useDatos } from "@/lib/useDatos";

function fmtPct(v: number | null): string {
  if (v === null) return "Sin datos";
  return `${v >= 0 ? "+" : ""}${v.toFixed(2)} %`;
}

export function VistaMensual() {
  const [mes, setMes] = useState("");
  const [datos, setDatos] = useState<RespuestaCierreMes | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [observacion, setObservacion] = useState("");
  const [confirmandoCierre, setConfirmandoCierre] = useState(false);
  const [abriendoReapertura, setAbriendoReapertura] = useState(false);
  const [motivoReapertura, setMotivoReapertura] = useState("");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  const {
    datos: historial,
    error: errorHistorial,
    recargar: recargarHistorial,
  } = useDatos<HistorialCierreFila[]>("/api/cierre/historial?tipo=mes");

  useEffect(() => {
    let cancelado = false;
    queueMicrotask(() => {
      if (!cancelado) setMes(hoy().slice(0, 7));
    });
    return () => {
      cancelado = true;
    };
  }, []);

  const recargarMes = useCallback(async (mesObj: string) => {
    if (!mesObj) return;
    try {
      const r = await fetch(`/api/cierre?tipo=mes&periodo=${encodeURIComponent(mesObj)}`, {
        cache: "no-store",
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error ?? `Error ${r.status}`);
      const resp = json as RespuestaCierreMes;
      setDatos(resp);
      setObservacion(resp.cierre?.observacion ?? "");
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    if (!mes) return;
    let cancelado = false;
    void fetch(`/api/cierre?tipo=mes&periodo=${encodeURIComponent(mes)}`, {
      cache: "no-store",
    })
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error ?? `Error ${r.status}`);
        if (!cancelado) {
          const resp = json as RespuestaCierreMes;
          setDatos(resp);
          setObservacion(resp.cierre?.observacion ?? "");
          setErrorCarga(null);
        }
      })
      .catch((e) => {
        if (!cancelado) setErrorCarga(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelado = true;
    };
  }, [mes]);

  const cierre = datos?.cierre ?? null;
  const r = datos?.resumen ?? null;
  const estaCerrado = cierre?.estado === "cerrado";
  const esMesTerminado = datos?.esMesTerminado ?? false;
  const diasSinCierre = datos?.diasSinCierre ?? [];

  async function cerrarMes() {
    if (!mes) return;
    setMensaje(null);
    try {
      const res = await enviar<{ id_cierre: number; version: number }>("/api/cierre", {
        tipo: "mes",
        periodo: mes,
        confirmar_dias_abiertos: diasSinCierre.length > 0,
        observacion: observacion.trim() || null,
      });
      setConfirmandoCierre(false);
      setMensaje({
        ok: true,
        texto: `Cierre mensual de ${mes} registrado correctamente (versión ${res.version}).`,
      });
      await Promise.all([recargarMes(mes), recargarHistorial()]);
    } catch (e) {
      setConfirmandoCierre(false);
      setMensaje({ ok: false, texto: e instanceof Error ? e.message : String(e) });
    }
  }

  async function reabrirMes() {
    if (!mes) return;
    setMensaje(null);
    if (!motivoReapertura.trim()) {
      setMensaje({ ok: false, texto: "Debe indicar el motivo para reabrir el mes." });
      return;
    }
    try {
      await enviar(
        "/api/cierre",
        { tipo: "mes", periodo: mes, motivo: motivoReapertura.trim() },
        "PATCH"
      );
      setAbriendoReapertura(false);
      setMotivoReapertura("");
      setMensaje({ ok: true, texto: `El cierre mensual de ${mes} fue reabierto.` });
      await Promise.all([recargarMes(mes), recargarHistorial()]);
    } catch (e) {
      setMensaje({ ok: false, texto: e instanceof Error ? e.message : String(e) });
    }
  }

  const badgeEstado = !esMesTerminado ? (
    <Estado texto="Vista previa" tono="gris" />
  ) : !cierre ? (
    <Estado texto="Abierto" tono="gris" />
  ) : cierre.estado === "cerrado" ? (
    <Estado texto={`Cerrado v${cierre.version}`} tono="verde" />
  ) : (
    <Estado texto={`Reabierto v${cierre.version}`} tono="amarillo" />
  );

  const maxProducto = Math.max(...(r?.productos.map((p) => p.importe) ?? [0]), 1);

  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 14,
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <label className="no-imprimir" style={{ fontSize: 14, color: "var(--texto-suave)" }}>
          Mes:{" "}
          <input
            type="month"
            value={mes}
            onChange={(e) => {
              setMes(e.target.value);
              setMensaje(null);
              setConfirmandoCierre(false);
              setAbriendoReapertura(false);
            }}
            style={{
              padding: "5px 8px",
              border: "1px solid var(--borde)",
              borderRadius: 4,
              font: "inherit",
            }}
          />
        </label>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {!esMesTerminado && (
            <span style={{ fontSize: 13, color: "var(--texto-suave)" }}>
              Mes en curso: solo vista previa
            </span>
          )}
          {badgeEstado}
        </div>
      </div>

      {errorCarga && <p className="mensaje-error">{errorCarga}</p>}

      {datos?.desactualizado && (
        <div className="aviso-desactualizado">
          Cierre desactualizado: se registraron movimientos después de cerrar este mes. Reabra para
          actualizar la foto.
        </div>
      )}

      {!estaCerrado && diasSinCierre.length > 0 && (
        <div className="aviso-desactualizado">
          Hay {diasSinCierre.length} días con movimientos sin cierre diario:{" "}
          {diasSinCierre.slice(0, 6).map(fechaCorta).join(", ")}
          {diasSinCierre.length > 6 ? "…" : ""}
        </div>
      )}

      {/* 5 tarjetas principales */}
      <section
        className="tarjetas"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))" }}
      >
        <div className="tarjeta">
          <span className="titulo">Ventas</span>
          <strong className="valor">{bs(r?.resultado.ventas ?? 0)}</strong>
          <span className="detalle">
            Contado {bs(r?.resultado.ventas_contado ?? 0)} · Crédito{" "}
            {bs(r?.resultado.ventas_credito ?? 0)}
          </span>
        </div>
        <div className="tarjeta">
          <span className="titulo">Margen bruto</span>
          <strong className="valor">{bs(r?.resultado.margen_bruto ?? 0)}</strong>
          <span className="detalle">
            {(r?.resultado.margen_bruto_pct ?? 0).toFixed(2)} % sobre ventas
          </span>
        </div>
        <div className="tarjeta dorado">
          <span className="titulo">Utilidad operativa</span>
          <strong className="valor">{bs(r?.resultado.utilidad_operativa ?? 0)}</strong>
          <span className="detalle">
            Margen op.: {(r?.resultado.margen_operativo_pct ?? 0).toFixed(2)} %
          </span>
        </div>
        <div className="tarjeta">
          <span className="titulo">Resultado tras hogar</span>
          <strong className="valor">{bs(r?.resultado.resultado_despues_hogar ?? 0)}</strong>
          <span className="detalle">Gastos hogar: {bs(r?.resultado.gastos_hogar ?? 0)}</span>
        </div>
        <div className="tarjeta rojo">
          <span className="titulo">Por cobrar al cierre</span>
          <strong className="valor">{bs(r?.cobranza.por_cobrar_cierre ?? 0)}</strong>
          <span className="detalle">Cobrado en el mes: {bs(r?.cobranza.cobrado_mes ?? 0)}</span>
        </div>
      </section>

      {/* Acciones */}
      <section className="panel no-imprimir">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            {!estaCerrado && !confirmandoCierre && (
              <>
                <input
                  placeholder="Observación del cierre mensual (opcional)"
                  value={observacion}
                  onChange={(e) => setObservacion(e.target.value)}
                  disabled={!esMesTerminado}
                  style={{
                    minWidth: 250,
                    padding: "8px 10px",
                    border: "1px solid var(--borde)",
                    borderRadius: 4,
                    font: "inherit",
                  }}
                />
                <button
                  type="button"
                  className="boton"
                  disabled={!mes || !esMesTerminado}
                  title={!esMesTerminado ? "Solo se puede cerrar un mes terminado" : undefined}
                  onClick={() => {
                    setConfirmandoCierre(true);
                    setMensaje(null);
                  }}
                >
                  Cerrar mes
                </button>
              </>
            )}

            {!estaCerrado && confirmandoCierre && (
              <>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--azul)" }}>
                  {diasSinCierre.length > 0
                    ? `Hay ${diasSinCierre.length} días sin cierre diario. ¿Cerrar ${mes} de todas formas?`
                    : `¿Confirmar cierre mensual de ${mes}?`}
                </span>
                <button
                  type="button"
                  className="boton"
                  style={{ background: "var(--verde)" }}
                  onClick={() => void cerrarMes()}
                >
                  Sí, cerrar mes
                </button>
                <button
                  type="button"
                  className="boton-secundario"
                  onClick={() => setConfirmandoCierre(false)}
                >
                  Cancelar
                </button>
              </>
            )}

            {estaCerrado && !abriendoReapertura && (
              <button
                type="button"
                className="boton-peligro"
                onClick={() => {
                  setAbriendoReapertura(true);
                  setMensaje(null);
                }}
              >
                Reabrir
              </button>
            )}

            {estaCerrado && abriendoReapertura && (
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <input
                  placeholder="Motivo de reapertura (obligatorio)"
                  value={motivoReapertura}
                  onChange={(e) => setMotivoReapertura(e.target.value)}
                  style={{
                    minWidth: 240,
                    padding: "8px 10px",
                    border: "1px solid var(--borde)",
                    borderRadius: 4,
                    font: "inherit",
                  }}
                />
                <button type="button" className="boton-peligro" onClick={() => void reabrirMes()}>
                  Confirmar reapertura
                </button>
                <button
                  type="button"
                  className="boton-secundario"
                  onClick={() => {
                    setAbriendoReapertura(false);
                    setMotivoReapertura("");
                  }}
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <a
              href={mes ? `/api/cierre/exportar?tipo=mes&periodo=${encodeURIComponent(mes)}` : "#"}
              className="boton-secundario"
              style={{ textDecoration: "none", display: "inline-block" }}
            >
              Exportar a Excel
            </a>
            <button type="button" className="boton-secundario" onClick={() => window.print()}>
              Imprimir
            </button>
          </div>
        </div>
        {mensaje && <p className={mensaje.ok ? "mensaje-ok" : "mensaje-error"}>{mensaje.texto}</p>}
      </section>

      {/* Resultado y Flujo de caja */}
      <div className="fila">
        <section className="panel">
          <h2>Resultado del mes (devengado)</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 7, fontSize: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Ventas totales:</span>
              <strong>{bs(r?.resultado.ventas ?? 0)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Costo estimado de lo vendido:</span>
              <strong>− {bs(r?.resultado.costo_estimado ?? 0)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Margen bruto ({(r?.resultado.margen_bruto_pct ?? 0).toFixed(2)} %):</span>
              <strong>{bs(r?.resultado.margen_bruto ?? 0)}</strong>
            </div>
            <hr style={{ border: "none", borderTop: "1px solid var(--borde)" }} />
            {(r?.resultado.gastos_por_categoria ?? []).map((cat) => (
              <div key={cat.categoria} style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Gasto negocio · {cat.categoria}:</span>
                <span>− {bs(cat.total)}</span>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Total gastos del negocio:</span>
              <strong>− {bs(r?.resultado.gastos_negocio ?? 0)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15.5 }}>
              <span>Utilidad operativa ({(r?.resultado.margen_operativo_pct ?? 0).toFixed(2)} %):</span>
              <strong style={{ color: "var(--verde)" }}>
                {bs(r?.resultado.utilidad_operativa ?? 0)}
              </strong>
            </div>
            <hr style={{ border: "none", borderTop: "1px solid var(--borde)" }} />
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Gastos del hogar (aparte):</span>
              <span>− {bs(r?.resultado.gastos_hogar ?? 0)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15.5 }}>
              <span>Resultado después del hogar:</span>
              <strong>{bs(r?.resultado.resultado_despues_hogar ?? 0)}</strong>
            </div>
          </div>
        </section>

        <section className="panel">
          <h2>Flujo de caja y cobranza</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 7, fontSize: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Ventas al contado:</span>
              <strong>{bs(r?.flujo_caja.ventas_contado ?? 0)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Cobros del mes:</span>
              <strong>{bs(r?.flujo_caja.cobros_mes ?? 0)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Gastos negocio + hogar:</span>
              <strong style={{ color: "var(--rojo)" }}>
                − {bs(r?.flujo_caja.egresos_caja ?? 0)}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15.5 }}>
              <span>Flujo neto de caja:</span>
              <strong>{bs(r?.flujo_caja.flujo_neto ?? 0)}</strong>
            </div>
            <hr style={{ border: "none", borderTop: "1px solid var(--borde)", margin: "6px 0" }} />
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Por cobrar al cierre (0–30 días):</span>
              <strong>{bs(r?.cobranza.tramos.tramo_0_30 ?? 0)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Por cobrar al cierre (31–60 días):</span>
              <strong style={{ color: "var(--rojo)" }}>
                {bs(r?.cobranza.tramos.tramo_31_60 ?? 0)}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Por cobrar al cierre (&gt; 60 días):</span>
              <strong style={{ color: "var(--rojo)" }}>
                {bs(r?.cobranza.tramos.tramo_mas_60 ?? 0)}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Plazo medio de cobro:</span>
              <strong>
                {r?.cobranza.plazo_medio_cobro !== null && r?.cobranza.plazo_medio_cobro !== undefined
                  ? `${numero(r.cobranza.plazo_medio_cobro)} días`
                  : "Sin crédito en el mes"}
              </strong>
            </div>
          </div>
        </section>
      </div>

      {/* Productos */}
      <section className="panel">
        <h2>Productos (ordenados por ganancia)</h2>
        <div style={{ marginBottom: 14 }}>
          {(r?.productos ?? []).map((p) => (
            <BarraHorizontal
              key={p.id_producto}
              etiqueta={p.nombre}
              valor={p.importe}
              maximo={maxProducto}
              textoValor={bs(p.importe)}
            />
          ))}
        </div>
        <Tabla
          filas={r?.productos ?? []}
          columnas={[
            { titulo: "Producto", valor: (p) => p.nombre },
            { titulo: "Paquetes", valor: (p) => numero(p.paquetes), derecha: true },
            { titulo: "Litros", valor: (p) => numero(p.litros), derecha: true },
            { titulo: "Importe (Bs)", valor: (p) => importe(p.importe), derecha: true },
            { titulo: "Costo est. (Bs)", valor: (p) => importe(p.costo_estimado), derecha: true },
            { titulo: "Ganancia (Bs)", valor: (p) => importe(p.ganancia), derecha: true },
            { titulo: "Margen %", valor: (p) => `${p.margen_pct.toFixed(1)} %`, derecha: true },
            { titulo: "Part. %", valor: (p) => `${p.participacion_pct.toFixed(1)} %`, derecha: true },
          ]}
        />
      </section>

      {/* Clientes ABC */}
      <section className="panel">
        <h2>
          Clientes y clasificación ABC{" "}
          <small>Concentración Top 3: {(r?.concentracion_top3_pct ?? 0).toFixed(1)} %</small>
        </h2>
        <Tabla
          filas={r?.clientes ?? []}
          vacio="Sin ventas a clientes en este mes"
          columnas={[
            { titulo: "Cliente", valor: (c) => c.nombre },
            { titulo: "Importe (Bs)", valor: (c) => importe(c.importe), derecha: true },
            { titulo: "Desp.", valor: (c) => c.despachos, derecha: true },
            { titulo: "Paq.", valor: (c) => c.paquetes, derecha: true },
            { titulo: "Ticket prom.", valor: (c) => importe(c.ticket_promedio), derecha: true },
            { titulo: "% Créd.", valor: (c) => `${c.pct_credito.toFixed(0)} %`, derecha: true },
            { titulo: "Saldo cierre", valor: (c) => importe(c.saldo_cierre), derecha: true },
            { titulo: "Últ. compra", valor: (c) => (c.ultima_compra ? fechaCorta(c.ultima_compra) : "—") },
            { titulo: "Part. %", valor: (c) => `${c.participacion_pct.toFixed(1)} %`, derecha: true },
            {
              titulo: "ABC",
              valor: (c) => (
                <Estado
                  texto={c.clasificacion_abc}
                  tono={
                    c.clasificacion_abc === "A"
                      ? "verde"
                      : c.clasificacion_abc === "B"
                        ? "amarillo"
                        : "gris"
                  }
                />
              ),
            },
          ]}
        />
        {(r?.clientes_inactivos.length ?? 0) > 0 && (
          <p style={{ marginTop: 10, fontSize: 13.5, color: "var(--texto-suave)" }}>
            <strong>Compraron el mes anterior y no este mes:</strong>{" "}
            {r?.clientes_inactivos
              .map((ci) => `${ci.nombre} (${bs(ci.total_mes_anterior)})`)
              .join(", ")}
          </p>
        )}
      </section>

      {/* Ventas por día y Producción */}
      <div className="fila">
        <section className="panel">
          <h2>
            Ventas por día{" "}
            <small>
              Prom. día hábil: {bs(r?.promedio_dia_habil ?? 0)}
              {r?.mejor_dia ? ` · Mejor día: ${fechaCorta(r.mejor_dia.fecha)} (${bs(r.mejor_dia.total)})` : ""}
            </small>
          </h2>
          <Tabla
            filas={r?.ventas_por_dia ?? []}
            vacio="Sin ventas en el mes"
            columnas={[
              { titulo: "Fecha", valor: (d) => fechaCorta(d.fecha) },
              { titulo: "Despachos", valor: (d) => d.despachos, derecha: true },
              { titulo: "Paquetes", valor: (d) => d.paquetes, derecha: true },
              { titulo: "Total (Bs)", valor: (d) => importe(d.total), derecha: true },
            ]}
          />
        </section>

        <section className="panel">
          <h2>Producción del mes</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14, marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Bidones cerrados:</span>
              <strong>
                {r?.produccion.bidones_cerrados ?? 0} ({(r?.produccion.utilizacion_capacidad_pct ?? 0).toFixed(1)} % de capacidad)
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Litros de entrada / Merma real:</span>
              <strong>
                {numero(r?.produccion.litros_entrada ?? 0)} L / {numero(r?.produccion.merma_litros ?? 0)} L (
                {(r?.produccion.merma_pct ?? 0).toFixed(2)} % vs 2,00 %)
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Minutos promedio por ciclo:</span>
              <strong>{numero(r?.produccion.minutos_promedio_ciclo ?? 0)} min</strong>
            </div>
          </div>
          <Tabla
            filas={r?.produccion.balance_productos ?? []}
            columnas={[
              { titulo: "Producto", valor: (b) => b.nombre },
              { titulo: "Prod. (paq.)", valor: (b) => b.producidos, derecha: true },
              { titulo: "Vend. (paq.)", valor: (b) => b.vendidos, derecha: true },
              { titulo: "Balance", valor: (b) => (b.balance > 0 ? `+${b.balance}` : b.balance), derecha: true },
            ]}
          />
        </section>
      </div>

      {/* Inventario y Punto de equilibrio / Comparación */}
      <div className="fila">
        <section className="panel">
          <h2>
            Inventario valorizado <small>{r?.inventario_foto.rotulo}</small>
          </h2>
          <Tabla
            filas={r?.inventario_foto.productos ?? []}
            columnas={[
              { titulo: "Producto", valor: (ip) => ip.nombre },
              { titulo: "Saldo (paq.)", valor: (ip) => numero(ip.saldo_paquetes), derecha: true },
              { titulo: "Valor costo (Bs)", valor: (ip) => importe(ip.valor_costo), derecha: true },
            ]}
          />
          <p style={{ marginTop: 10, fontSize: 13.5, color: "var(--texto-suave)" }}>
            Alcohol a granel: <strong>{numero(r?.inventario_foto.alcohol_litros ?? 0)} L</strong> (
            {bs(r?.inventario_foto.alcohol_valor ?? 0)}) · Valor total inventario:{" "}
            <strong>{bs(r?.inventario_foto.valor_total ?? 0)}</strong>
          </p>
        </section>

        <section className="panel">
          <h2>Punto de equilibrio y mes anterior</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 7, fontSize: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Punto de equilibrio en ventas:</span>
              <strong>
                {r?.punto_equilibrio.punto_equilibrio !== null && r?.punto_equilibrio.punto_equilibrio !== undefined
                  ? bs(r.punto_equilibrio.punto_equilibrio)
                  : "Sin margen bruto positivo"}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Cumplimiento del punto de equilibrio:</span>
              <strong>
                {r?.punto_equilibrio.cumplimiento_pct !== null && r?.punto_equilibrio.cumplimiento_pct !== undefined
                  ? `${r.punto_equilibrio.cumplimiento_pct.toFixed(1)} %`
                  : "—"}
              </strong>
            </div>
            <hr style={{ border: "none", borderTop: "1px solid var(--borde)", margin: "6px 0" }} />
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Variación ventas vs {r?.comparacion_anterior.mes_anterior}:</span>
              <strong>{fmtPct(r?.comparacion_anterior.variacion_ventas_pct ?? null)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Variación margen bruto:</span>
              <strong>{fmtPct(r?.comparacion_anterior.variacion_margen_pct ?? null)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Variación gastos negocio:</span>
              <strong>{fmtPct(r?.comparacion_anterior.variacion_gastos_pct ?? null)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Variación utilidad operativa:</span>
              <strong>{fmtPct(r?.comparacion_anterior.variacion_utilidad_pct ?? null)}</strong>
            </div>
          </div>
        </section>
      </div>

      {/* Contraste con el modelo del informe */}
      <section className="panel">
        <h2>Contraste con el modelo del informe</h2>
        <Tabla
          filas={r?.contraste_modelo ?? []}
          columnas={[
            { titulo: "Indicador", valor: (c) => c.indicador },
            {
              titulo: "Real",
              valor: (c) =>
                c.unidad === "Bs" ? importe(c.real) : c.unidad === "%" ? `${c.real.toFixed(2)} %` : c.real,
              derecha: true,
            },
            {
              titulo: "Modelo",
              valor: (c) =>
                c.unidad === "Bs" ? importe(c.modelo) : c.unidad === "%" ? `${c.modelo.toFixed(2)} %` : c.modelo,
              derecha: true,
            },
            {
              titulo: "Diferencia",
              valor: (c) =>
                c.unidad === "Bs"
                  ? importe(c.diferencia_abs)
                  : c.unidad === "%"
                    ? `${c.diferencia_abs.toFixed(2)} pp`
                    : c.diferencia_abs,
              derecha: true,
            },
            {
              titulo: "Variación %",
              valor: (c) => fmtPct(c.diferencia_rel_pct),
              derecha: true,
            },
          ]}
        />
      </section>

      {/* Controles de cuadre y Observaciones del mes */}
      <div className="fila">
        <section className="panel">
          <h2>Controles de cuadre</h2>
          <Tabla
            filas={r?.controles ?? []}
            columnas={[
              { titulo: "Control", valor: (c) => c.texto },
              {
                titulo: "Resultado",
                valor: (c) => (
                  <Estado
                    texto={c.cuadra ? "Cuadra" : "Descuadre"}
                    tono={c.cuadra ? "verde" : "rojo"}
                  />
                ),
                derecha: true,
              },
            ]}
          />
        </section>

        <section className="panel">
          <h2>Observaciones del mes</h2>
          <ul style={{ paddingLeft: 18, fontSize: 14, lineHeight: 1.7 }}>
            {(r?.notas ?? []).map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </section>
      </div>

      {/* Historial de meses cerrados */}
      <section className="panel no-imprimir">
        <h2>
          Historial de meses cerrados <small>{historial?.length ?? 0} registros</small>
        </h2>
        {errorHistorial && <p className="mensaje-error">{errorHistorial}</p>}
        <Tabla
          filas={historial ?? []}
          vacio="Sin cierres mensuales guardados"
          columnas={[
            {
              titulo: "Mes",
              valor: (h) => (
                <button
                  type="button"
                  onClick={() => setMes(h.periodo)}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "var(--azul)",
                    font: "inherit",
                    fontWeight: 600,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  {h.periodo}
                </button>
              ),
            },
            {
              titulo: "Estado",
              valor: (h) => (
                <Estado
                  texto={h.estado === "cerrado" ? "Cerrado" : "Reabierto"}
                  tono={h.estado === "cerrado" ? "verde" : "amarillo"}
                />
              ),
            },
            { titulo: "Versión", valor: (h) => `v${h.version}`, derecha: true },
            { titulo: "Ventas (Bs)", valor: (h) => importe(h.ventas_total), derecha: true },
            {
              titulo: "Excel",
              valor: (h) => (
                <a
                  href={`/api/cierre/exportar?tipo=mes&periodo=${encodeURIComponent(h.periodo)}`}
                  style={{ color: "var(--azul)", fontWeight: 600 }}
                >
                  Descargar
                </a>
              ),
              derecha: true,
            },
          ]}
        />
      </section>
    </>
  );
}
