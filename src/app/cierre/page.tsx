"use client";
// Cierre de caja — etapa 1: base y cierre diario.
import { useCallback, useEffect, useState } from "react";
import { BarraHorizontal } from "@/components/BarraHorizontal";
import { Pestanas } from "@/components/Pestanas";
import { Estado, Tabla } from "@/components/Tabla";
import { VistaAnual } from "./VistaAnual";
import { VistaMensual } from "./VistaMensual";
import { bs, fechaCorta, hoy, importe, numero } from "@/lib/formato";
import type {
  ArqueoCaja,
  HistorialCierreFila,
  RespuestaCierreDia,
} from "@/lib/tipos";
import { enviar, useDatos } from "@/lib/useDatos";

const ARQUEO_INICIAL: ArqueoCaja = {
  b200: 0,
  b100: 0,
  b50: 0,
  b20: 0,
  b10: 0,
  m5: 0,
  m2: 0,
  m1: 0,
  m050: 0,
};

const DENOMINACIONES: Array<{
  clave: keyof ArqueoCaja;
  etiqueta: string;
  valor: number;
}> = [
  { clave: "b200", etiqueta: "Billete Bs 200", valor: 200 },
  { clave: "b100", etiqueta: "Billete Bs 100", valor: 100 },
  { clave: "b50", etiqueta: "Billete Bs 50", valor: 50 },
  { clave: "b20", etiqueta: "Billete Bs 20", valor: 20 },
  { clave: "b10", etiqueta: "Billete Bs 10", valor: 10 },
  { clave: "m5", etiqueta: "Moneda Bs 5", valor: 5 },
  { clave: "m2", etiqueta: "Moneda Bs 2", valor: 2 },
  { clave: "m1", etiqueta: "Moneda Bs 1", valor: 1 },
  { clave: "m050", etiqueta: "Moneda Bs 0,50", valor: 0.5 },
];

function redondear2(x: number): number {
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

function sumarArqueo(arqueo: ArqueoCaja): number {
  return redondear2(
    DENOMINACIONES.reduce((s, d) => s + (arqueo[d.clave] || 0) * d.valor, 0)
  );
}

export default function PaginaCierre() {
  const [pestana, setPestana] = useState("dia");
  const [fecha, setFecha] = useState("");
  const [datos, setDatos] = useState<RespuestaCierreDia | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  // Entradas editables del arqueo de caja
  const [fondoInicial, setFondoInicial] = useState("0");
  const [ventasDigital, setVentasDigital] = useState("0");
  const [arqueo, setArqueo] = useState<ArqueoCaja>(ARQUEO_INICIAL);
  const [observacion, setObservacion] = useState("");

  // Flujos de confirmación y reapertura
  const [confirmandoCierre, setConfirmandoCierre] = useState(false);
  const [abriendoReapertura, setAbriendoReapertura] = useState(false);
  const [motivoReapertura, setMotivoReapertura] = useState("");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  const {
    datos: historial,
    error: errorHistorial,
    recargar: recargarHistorial,
  } = useDatos<HistorialCierreFila[]>("/api/cierre/historial?tipo=dia");

  // Inicializar fecha en el cliente para evitar error de cacheComponents
  useEffect(() => {
    let cancelado = false;
    queueMicrotask(() => {
      if (!cancelado) setFecha(hoy());
    });
    return () => {
      cancelado = true;
    };
  }, []);

  const aplicarRespuesta = useCallback((resp: RespuestaCierreDia) => {
    setDatos(resp);
    setErrorCarga(null);
    if (resp.cierre) {
      setFondoInicial(String(resp.cierre.fondo_inicial ?? resp.resumen.caja.fondo_inicial));
      setVentasDigital(
        String(resp.cierre.ventas_contado_digital ?? resp.resumen.caja.ventas_contado_digital)
      );
      setArqueo(resp.cierre.resumen.arqueo ?? ARQUEO_INICIAL);
      setObservacion(resp.cierre.observacion ?? "");
    } else {
      setFondoInicial(String(resp.resumen.caja.fondo_inicial));
      setVentasDigital("0");
      setArqueo(ARQUEO_INICIAL);
      setObservacion("");
    }
  }, []);

  const recargarDia = useCallback(
    async (fechaObjetivo: string) => {
      if (!fechaObjetivo) return;
      try {
        const r = await fetch(`/api/cierre?tipo=dia&periodo=${encodeURIComponent(fechaObjetivo)}`, {
          cache: "no-store",
        });
        const json = await r.json();
        if (!r.ok) throw new Error(json.error ?? `Error ${r.status}`);
        aplicarRespuesta(json as RespuestaCierreDia);
      } catch (e) {
        setErrorCarga(e instanceof Error ? e.message : String(e));
      }
    },
    [aplicarRespuesta]
  );

  // Cargar datos del día cuando cambia la fecha
  useEffect(() => {
    if (!fecha) return;
    let cancelado = false;
    void fetch(`/api/cierre?tipo=dia&periodo=${encodeURIComponent(fecha)}`, {
      cache: "no-store",
    })
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error ?? `Error ${r.status}`);
        if (!cancelado) aplicarRespuesta(json as RespuestaCierreDia);
      })
      .catch((e) => {
        if (!cancelado) setErrorCarga(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelado = true;
    };
  }, [fecha, aplicarRespuesta]);

  const cierre = datos?.cierre ?? null;
  const resumen = datos?.resumen ?? null;
  const estaCerrado = cierre?.estado === "cerrado";

  // Cálculos en vivo de caja mientras el día está abierto o reabierto
  const fondoNum = redondear2(Math.max(0, Number(fondoInicial) || 0));
  const digitalNum = redondear2(Math.max(0, Number(ventasDigital) || 0));
  const contadoVivo = sumarArqueo(arqueo);

  const ventasContado = resumen?.ventas.contado ?? 0;
  const cobrosEfectivo = resumen?.caja.cobros_efectivo ?? 0;
  const salidasEfectivo = resumen?.caja.salidas_efectivo ?? 0;

  const esperadoVivo = estaCerrado
    ? cierre.efectivo_esperado ?? resumen?.caja.efectivo_esperado ?? 0
    : redondear2(fondoNum + (ventasContado - digitalNum) + cobrosEfectivo - salidasEfectivo);

  const contadoMostrado = estaCerrado
    ? cierre.efectivo_contado ?? resumen?.caja.efectivo_contado ?? 0
    : contadoVivo;

  const diferenciaMostrada = estaCerrado
    ? cierre.diferencia ?? resumen?.caja.diferencia ?? 0
    : redondear2(contadoMostrado - esperadoVivo);

  function estadoDiferencia(dif: number): { texto: string; tono: "verde" | "amarillo" | "rojo" } {
    if (Math.abs(dif) <= 0.5) return { texto: "Cuadra", tono: "verde" };
    if (dif > 0) return { texto: "Sobrante", tono: "amarillo" };
    return { texto: "Faltante", tono: "rojo" };
  }

  function actualizarDenominacion(clave: keyof ArqueoCaja, valorStr: string) {
    const n = Math.max(0, Math.trunc(Number(valorStr) || 0));
    setArqueo((prev) => ({ ...prev, [clave]: n }));
  }

  async function cerrarDia() {
    if (!fecha) return;
    setMensaje(null);
    try {
      const r = await enviar<{ id_cierre: number; version: number }>("/api/cierre", {
        tipo: "dia",
        periodo: fecha,
        fondo_inicial: fondoNum,
        ventas_contado_digital: digitalNum,
        efectivo_contado: contadoVivo,
        arqueo,
        observacion: observacion.trim() || null,
      });
      setConfirmandoCierre(false);
      setMensaje({
        ok: true,
        texto: `Cierre diario registrado correctamente (versión ${r.version}).`,
      });
      await Promise.all([recargarDia(fecha), recargarHistorial()]);
    } catch (e) {
      setConfirmandoCierre(false);
      setMensaje({ ok: false, texto: e instanceof Error ? e.message : String(e) });
    }
  }

  async function reabrirDia() {
    if (!fecha) return;
    setMensaje(null);
    if (!motivoReapertura.trim()) {
      setMensaje({ ok: false, texto: "Debe indicar el motivo para reabrir el cierre." });
      return;
    }
    try {
      await enviar(
        "/api/cierre",
        { tipo: "dia", periodo: fecha, motivo: motivoReapertura.trim() },
        "PATCH"
      );
      setAbriendoReapertura(false);
      setMotivoReapertura("");
      setMensaje({ ok: true, texto: `El cierre del ${fecha} fue reabierto para edición.` });
      await Promise.all([recargarDia(fecha), recargarHistorial()]);
    } catch (e) {
      setMensaje({ ok: false, texto: e instanceof Error ? e.message : String(e) });
    }
  }

  const badgeEstado = !cierre ? (
    <Estado texto="Abierto" tono="gris" />
  ) : cierre.estado === "cerrado" ? (
    <Estado texto={`Cerrado v${cierre.version}`} tono="verde" />
  ) : (
    <Estado texto={`Reabierto v${cierre.version}`} tono="amarillo" />
  );

  const infoDif = estadoDiferencia(diferenciaMostrada);
  const maxMedio = Math.max(
    ...(resumen?.cobros.por_medio.map((m) => m.total) ?? [0]),
    1
  );

  return (
    <>
      <header className="encabezado">
        <h1>Cierre de caja</h1>
        {pestana === "dia" && (
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <label className="no-imprimir" style={{ fontSize: 13.5, color: "var(--nieve)" }}>
              Fecha:{" "}
              <input
                type="date"
                value={fecha}
                onChange={(e) => {
                  setFecha(e.target.value);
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
            {badgeEstado}
          </div>
        )}
      </header>

      <Pestanas
        activa={pestana}
        onCambiar={setPestana}
        items={[
          { id: "dia", titulo: "Día" },
          { id: "mes", titulo: "Mes" },
          { id: "anio", titulo: "Año" },
        ]}
      />

      {pestana === "mes" ? (
        <VistaMensual />
      ) : pestana === "anio" ? (
        <VistaAnual />
      ) : (
        <>

      {errorCarga && <p className="mensaje-error">{errorCarga}</p>}

      {datos?.desactualizado && (
        <div className="aviso-desactualizado">
          Cierre desactualizado: se registraron movimientos después de cerrar. Reabra el día si desea
          actualizar la foto del cierre.
        </div>
      )}

      {/* Tarjetas resumen */}
      <section className="tarjetas">
        <div className="tarjeta">
          <span className="titulo">Ventas del día</span>
          <strong className="valor">{bs(resumen?.ventas.total ?? 0)}</strong>
          <span className="detalle">
            {resumen?.ventas.despachos ?? 0} despachos · {resumen?.ventas.paquetes ?? 0} paq.
          </span>
        </div>
        <div className="tarjeta dorado">
          <span className="titulo">Cobrado</span>
          <strong className="valor">{bs(resumen?.cobros.total ?? 0)}</strong>
          <span className="detalle">
            Efectivo {bs(cobrosEfectivo)} · Digital {bs(resumen?.caja.cobros_digitales ?? 0)}
          </span>
        </div>
        <div className="tarjeta rojo">
          <span className="titulo">Gastos</span>
          <strong className="valor">{bs(resumen?.gastos.total ?? 0)}</strong>
          <span className="detalle">
            Negocio {bs(resumen?.gastos.negocio ?? 0)} · Hogar {bs(resumen?.gastos.hogar ?? 0)}
          </span>
        </div>
        <div className="tarjeta">
          <span className="titulo">Efectivo esperado</span>
          <strong className="valor">{bs(esperadoVivo)}</strong>
          <span className="detalle">
            Diferencia: {diferenciaMostrada >= 0 ? "+" : ""}
            {bs(diferenciaMostrada)}
          </span>
        </div>
      </section>

      {/* Acciones principales */}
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
              <button
                type="button"
                className="boton"
                onClick={() => {
                  setConfirmandoCierre(true);
                  setMensaje(null);
                }}
                disabled={!fecha}
              >
                Cerrar día
              </button>
            )}

            {!estaCerrado && confirmandoCierre && (
              <>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--azul)" }}>
                  ¿Confirmar cierre del {fecha}?
                </span>
                <button
                  type="button"
                  className="boton"
                  style={{ background: "var(--verde)" }}
                  onClick={() => void cerrarDia()}
                >
                  Sí, cerrar día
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
                <button
                  type="button"
                  className="boton-peligro"
                  onClick={() => void reabrirDia()}
                >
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
              href={fecha ? `/api/cierre/exportar?tipo=dia&periodo=${encodeURIComponent(fecha)}` : "#"}
              className="boton-secundario"
              style={{ textDecoration: "none", display: "inline-block" }}
            >
              Exportar a Excel
            </a>
            <button
              type="button"
              className="boton-secundario"
              onClick={() => window.print()}
            >
              Imprimir
            </button>
          </div>
        </div>
        {mensaje && <p className={mensaje.ok ? "mensaje-ok" : "mensaje-error"}>{mensaje.texto}</p>}
      </section>

      {/* Panel Arqueo de caja */}
      <section className="panel">
        <h2>
          Arqueo de caja <Estado texto={infoDif.texto} tono={infoDif.tono} />
        </h2>

        <div className="formulario" style={{ marginBottom: 16 }}>
          <label>
            Fondo inicial (Bs)
            <input
              type="number"
              min="0"
              step="0.01"
              value={fondoInicial}
              onChange={(e) => setFondoInicial(e.target.value)}
              disabled={estaCerrado}
            />
          </label>
          <label>
            Contado recibido por QR / Transferencia (Bs)
            <input
              type="number"
              min="0"
              step="0.01"
              value={ventasDigital}
              onChange={(e) => setVentasDigital(e.target.value)}
              disabled={estaCerrado}
            />
          </label>
          <label>
            Observación del cierre
            <input
              value={observacion}
              onChange={(e) => setObservacion(e.target.value)}
              placeholder="Notas sobre el arqueo..."
              disabled={estaCerrado}
            />
          </label>
        </div>

        <div className="fila">
          <table className="tabla">
            <thead>
              <tr>
                <th>Denominación</th>
                <th className="der">Valor (Bs)</th>
                <th className="der">Cantidad</th>
                <th className="der">Subtotal (Bs)</th>
              </tr>
            </thead>
            <tbody>
              {DENOMINACIONES.map((d) => {
                const cant = arqueo[d.clave] || 0;
                const sub = redondear2(cant * d.valor);
                return (
                  <tr key={d.clave}>
                    <td>{d.etiqueta}</td>
                    <td className="der">{importe(d.valor)}</td>
                    <td className="der">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="0"
                        value={cant || ""}
                        onChange={(e) => actualizarDenominacion(d.clave, e.target.value)}
                        disabled={estaCerrado}
                        style={{
                          width: 72,
                          padding: "4px 8px",
                          border: "1px solid var(--borde)",
                          borderRadius: 4,
                          font: "inherit",
                          textAlign: "right",
                        }}
                      />
                    </td>
                    <td className="der">{importe(sub)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div
            style={{
              background: "var(--nieve)",
              border: "1px solid var(--borde)",
              borderRadius: 6,
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              fontSize: 14.5,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Fondo inicial:</span>
              <strong>{bs(fondoNum)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Ventas contado en efectivo:</span>
              <strong>{bs(redondear2(ventasContado - digitalNum))}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Cobros en efectivo:</span>
              <strong>{bs(cobrosEfectivo)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Salidas (gastos negocio + hogar):</span>
              <strong style={{ color: "var(--rojo)" }}>− {bs(salidasEfectivo)}</strong>
            </div>
            <hr style={{ border: "none", borderTop: "1px solid var(--borde)" }} />
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Efectivo esperado:</span>
              <strong>{bs(esperadoVivo)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Efectivo contado (arqueo):</span>
              <strong>{bs(contadoMostrado)}</strong>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 16,
                paddingTop: 4,
              }}
            >
              <span>Diferencia:</span>
              <strong
                style={{
                  color:
                    infoDif.tono === "verde"
                      ? "var(--verde)"
                      : infoDif.tono === "amarillo"
                        ? "var(--amarillo)"
                        : "var(--rojo)",
                }}
              >
                {diferenciaMostrada >= 0 ? "+" : ""}
                {bs(diferenciaMostrada)}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Cobros por medio y Margen bruto estimado */}
      <div className="fila">
        <section className="panel">
          <h2>Cobros del día por medio</h2>
          {(resumen?.cobros.por_medio.length ?? 0) === 0 ? (
            <p style={{ color: "var(--texto-suave)", fontSize: 14 }}>
              Sin cobros registrados en esta fecha.
            </p>
          ) : (
            resumen?.cobros.por_medio.map((m) => (
              <BarraHorizontal
                key={m.medio}
                etiqueta={`${m.medio} (${m.cantidad})`}
                valor={m.total}
                maximo={maxMedio}
                textoValor={bs(m.total)}
                tono={m.medio === "efectivo" ? "verde" : "azul"}
              />
            ))
          )}
        </section>

        <section className="panel">
          <h2>Margen bruto estimado del día</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 14.5 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Ventas totales:</span>
              <strong>{bs(resumen?.ventas.total ?? 0)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Costo estimado (con merma 2 %):</span>
              <strong>{bs(resumen?.costo_estimado ?? 0)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16 }}>
              <span>Margen bruto del día:</span>
              <strong style={{ color: "var(--verde)" }}>{bs(resumen?.margen_bruto ?? 0)}</strong>
            </div>
            <p style={{ fontSize: 12.5, color: "var(--texto-suave)", marginTop: 4 }}>
              Nota: no se calcula utilidad diaria porque los gastos fijos se prorratean en el cierre
              mensual.
            </p>
          </div>
        </section>
      </div>

      {/* Controles de cuadre y notas automáticas */}
      <div className="fila">
        <section className="panel">
          <h2>Controles de cuadre</h2>
          <Tabla
            filas={resumen?.controles ?? []}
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
          <h2>Notas automáticas</h2>
          <ul style={{ paddingLeft: 18, fontSize: 14, lineHeight: 1.7 }}>
            {(resumen?.notas ?? []).map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </section>
      </div>

      {/* Listas de movimientos del día */}
      <section className="panel">
        <h2>
          Ventas del día <small>{resumen?.listas.ventas.length ?? 0} despachos</small>
        </h2>
        <Tabla
          filas={resumen?.listas.ventas ?? []}
          vacio="Sin ventas en esta fecha"
          columnas={[
            { titulo: "N.º", valor: (v) => v.id_venta },
            { titulo: "Cliente", valor: (v) => v.cliente },
            { titulo: "Detalle", valor: (v) => v.detalle },
            { titulo: "Total (Bs)", valor: (v) => importe(v.total), derecha: true },
            {
              titulo: "Condición",
              valor: (v) => (
                <Estado
                  texto={v.condicion === "contado" ? "Contado" : "Crédito"}
                  tono={v.condicion === "contado" ? "verde" : "amarillo"}
                />
              ),
            },
          ]}
        />
      </section>

      <div className="fila">
        <section className="panel">
          <h2>
            Cobros del día <small>{resumen?.listas.cobros.length ?? 0} registros</small>
          </h2>
          <Tabla
            filas={resumen?.listas.cobros ?? []}
            vacio="Sin cobros en esta fecha"
            columnas={[
              { titulo: "Venta", valor: (c) => `N.º ${c.id_venta}` },
              { titulo: "Cliente", valor: (c) => c.cliente },
              { titulo: "Medio", valor: (c) => c.medio },
              { titulo: "Importe (Bs)", valor: (c) => importe(c.importe), derecha: true },
            ]}
          />
        </section>

        <section className="panel">
          <h2>
            Gastos del día <small>{resumen?.listas.gastos.length ?? 0} registros</small>
          </h2>
          <Tabla
            filas={resumen?.listas.gastos ?? []}
            vacio="Sin gastos en esta fecha"
            columnas={[
              { titulo: "Categoría", valor: (g) => g.categoria },
              { titulo: "Concepto", valor: (g) => g.concepto ?? "—" },
              { titulo: "Importe (Bs)", valor: (g) => importe(g.importe), derecha: true },
              {
                titulo: "Destino",
                valor: (g) => (
                  <Estado
                    texto={g.destino === "negocio" ? "Negocio" : "Hogar"}
                    tono={g.destino === "negocio" ? "verde" : "gris"}
                  />
                ),
              },
            ]}
          />
        </section>
      </div>

      {/* Historial de cierres diarios recientes */}
      <section className="panel no-imprimir">
        <h2>
          Historial de cierres diarios <small>{historial?.length ?? 0} registros</small>
        </h2>
        {errorHistorial && <p className="mensaje-error">{errorHistorial}</p>}
        <Tabla
          filas={historial ?? []}
          vacio="Sin cierres diarios guardados"
          columnas={[
            {
              titulo: "Periodo",
              valor: (h) => (
                <button
                  type="button"
                  onClick={() => setFecha(h.periodo)}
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
                  {fechaCorta(h.periodo)} ({h.periodo})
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
              titulo: "Diferencia (Bs)",
              valor: (h) =>
                h.diferencia === null ? "—" : numero(h.diferencia),
              derecha: true,
            },
            {
              titulo: "Excel",
              valor: (h) => (
                <a
                  href={`/api/cierre/exportar?tipo=dia&periodo=${encodeURIComponent(h.periodo)}`}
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
      )}
    </>
  );
}
