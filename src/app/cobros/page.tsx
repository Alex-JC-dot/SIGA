"use client";
// Cuentas por cobrar
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ResumenCobros } from "@/components/Resumenes";
import { Estado, Tabla } from "@/components/Tabla";
import { bs, fechaCorta, hoy, importe } from "@/lib/formato";
import type {
  AntiguedadCliente,
  CuentaPorCobrar,
  MovimientoCuenta,
  VentaPendiente,
} from "@/lib/tipos";
import { enviar, useDatos } from "@/lib/useDatos";

const MEDIOS = [
  { valor: "efectivo", etiqueta: "Efectivo" },
  { valor: "transferencia", etiqueta: "Transferencia" },
  { valor: "qr", etiqueta: "QR" },
  { valor: "deposito", etiqueta: "Depósito" },
  { valor: "cheque", etiqueta: "Cheque" },
];

export default function PaginaCobros() {
  const { datos, error, recargar } = useDatos<CuentaPorCobrar[]>("/api/cobros");
  const {
    datos: antiguedad,
    error: errorAntiguedad,
    recargar: recargarAntiguedad,
  } = useDatos<AntiguedadCliente[]>("/api/cobros/antiguedad");

  // Estado del formulario de cobro en cascada
  const [idCliente, setIdCliente] = useState("");
  const [pendientes, setPendientes] = useState<VentaPendiente[]>([]);
  const [idVenta, setIdVenta] = useState("");
  const [monto, setMonto] = useState("");
  const [medio, setMedio] = useState("efectivo");
  const [fecha, setFecha] = useState("");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  // Estado de cuenta del cliente seleccionado al hacer clic
  const [clienteCuenta, setClienteCuenta] = useState<{ id: number; nombre: string } | null>(null);
  const [movimientos, setMovimientos] = useState<MovimientoCuenta[]>([]);
  const [errorCuenta, setErrorCuenta] = useState<string | null>(null);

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

  const cargarPendientes = useCallback(async (clienteId: string) => {
    if (!clienteId) {
      setPendientes([]);
      return;
    }
    const r = await fetch(`/api/cobros/pendientes?cliente=${encodeURIComponent(clienteId)}`, {
      cache: "no-store",
    });
    if (r.ok) {
      const lista = (await r.json()) as VentaPendiente[];
      setPendientes(lista);
    }
  }, []);

  const cargarEstadoCuenta = useCallback(async (clienteId: number) => {
    try {
      const r = await fetch(`/api/cobros/estado-cuenta?cliente=${clienteId}`, {
        cache: "no-store",
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error ?? `Error ${r.status}`);
      setMovimientos(json as MovimientoCuenta[]);
      setErrorCuenta(null);
    } catch (e) {
      setErrorCuenta(e instanceof Error ? e.message : String(e));
    }
  }, []);

  // Cargar ventas pendientes al cambiar de cliente en el formulario
  useEffect(() => {
    if (!idCliente) return;
    let cancelado = false;
    void fetch(`/api/cobros/pendientes?cliente=${encodeURIComponent(idCliente)}`, {
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) return;
        const lista = (await r.json()) as VentaPendiente[];
        if (!cancelado) setPendientes(lista);
      })
      .catch(() => {
        if (!cancelado) setPendientes([]);
      });
    return () => {
      cancelado = true;
    };
  }, [idCliente]);

  // Cargar estado de cuenta al seleccionar un cliente de la tabla
  useEffect(() => {
    if (!clienteCuenta) return;
    let cancelado = false;
    void fetch(`/api/cobros/estado-cuenta?cliente=${clienteCuenta.id}`, {
      cache: "no-store",
    })
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error ?? `Error ${r.status}`);
        if (!cancelado) {
          setMovimientos(json as MovimientoCuenta[]);
          setErrorCuenta(null);
        }
      })
      .catch((e) => {
        if (!cancelado) setErrorCuenta(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelado = true;
    };
  }, [clienteCuenta]);

  const pendientesVisibles = idCliente ? pendientes : [];
  const ventaSeleccionada =
    pendientesVisibles.find((v) => String(v.id_venta) === idVenta) ?? null;

  function cambiarCliente(nuevoId: string) {
    setIdCliente(nuevoId);
    setIdVenta("");
    setMonto("");
    setPendientes([]);
    setMensaje(null);
  }

  function cambiarVenta(nuevoIdVenta: string) {
    setIdVenta(nuevoIdVenta);
    // Se llena solo con lo que falta cobrar; la dueña puede bajarlo si le pagan una parte.
    const venta = pendientesVisibles.find((v) => String(v.id_venta) === nuevoIdVenta);
    setMonto(venta ? venta.saldo.toFixed(2) : "");
    setMensaje(null);
  }

  function cobrarSaldoTotal() {
    if (!ventaSeleccionada) return;
    setMonto(ventaSeleccionada.saldo.toFixed(2));
  }

  function abrirEstadoCuenta(id: number, nombre: string) {
    setClienteCuenta({ id, nombre });
    setMovimientos([]);
    setErrorCuenta(null);
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMensaje(null);

    const importeNum = Math.round(Number(monto) * 100) / 100;
    if (!idVenta) {
      setMensaje({ ok: false, texto: "Seleccione una venta pendiente." });
      return;
    }
    if (!Number.isFinite(importeNum) || importeNum <= 0) {
      setMensaje({ ok: false, texto: "El importe debe ser mayor que cero." });
      return;
    }
    if (ventaSeleccionada && importeNum > ventaSeleccionada.saldo + 0.005) {
      setMensaje({
        ok: false,
        texto: `El importe no puede ser mayor a lo que se debe (${bs(ventaSeleccionada.saldo)}).`,
      });
      return;
    }

    try {
      const r = await enviar<{ id_cobro: number; saldo_restante: number }>("/api/cobros", {
        fecha,
        id_venta: Number(idVenta),
        medio,
        importe: importeNum,
      });

      setMensaje({
        ok: true,
        texto: `Cobro N.º ${r.id_cobro} registrado — Saldo restante de la venta: ${bs(r.saldo_restante)}`,
      });

      setIdVenta("");
      setMonto("");
      setFecha(hoy());

      const tareas: Promise<unknown>[] = [
        recargar(),
        recargarAntiguedad(),
        cargarPendientes(idCliente),
      ];
      if (clienteCuenta) {
        tareas.push(cargarEstadoCuenta(clienteCuenta.id));
      }
      await Promise.all(tareas);
    } catch (err) {
      setMensaje({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    }
  }

  const total = Math.round((datos ?? []).reduce((s, c) => s + c.saldo, 0) * 100) / 100;

  return (
    <>
      <header className="encabezado">
        <h1>Cuentas por cobrar</h1>
        <span className="info">Total por cobrar: {bs(total)}</span>
      </header>
      <ResumenCobros cuentas={datos} antiguedad={antiguedad} />

      {/* Formulario de cobro en cascada */}
      <section className="panel">
        <h2>Registrar cobro</h2>
        <form onSubmit={guardar}>
          <div className="formulario">
            <label>
              Cliente
              <select
                value={idCliente}
                onChange={(e) => cambiarCliente(e.target.value)}
                required
              >
                <option value="">
                  {(datos ?? []).length === 0
                    ? "Sin clientes con saldo pendiente"
                    : "Seleccione un cliente"}
                </option>
                {(datos ?? []).map((c) => (
                  <option key={c.id_cliente} value={c.id_cliente}>
                    {c.cliente} ({bs(c.saldo)})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Venta pendiente
              <select
                value={idVenta}
                onChange={(e) => cambiarVenta(e.target.value)}
                disabled={!idCliente || pendientesVisibles.length === 0}
                required
              >
                <option value="">
                  {!idCliente
                    ? "Elija primero un cliente"
                    : pendientesVisibles.length === 0
                      ? "Sin ventas pendientes"
                      : "Seleccione una venta"}
                </option>
                {pendientesVisibles.map((v) => (
                  <option key={v.id_venta} value={v.id_venta}>
                    N.º {v.id_venta} · {fechaCorta(v.fecha)} · Total {bs(v.total)} · Saldo{" "}
                    {bs(v.saldo)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Importe (Bs)
              <input
                type="number"
                min="0.01"
                max={ventaSeleccionada ? ventaSeleccionada.saldo.toFixed(2) : undefined}
                step="0.01"
                value={monto}
                onChange={(e) => {
                  // Solo se puede bajar: si escribe más de lo que se debe, vuelve al saldo.
                  const v = e.target.value;
                  const tope = ventaSeleccionada?.saldo ?? Infinity;
                  setMonto(Number(v) > tope ? tope.toFixed(2) : v);
                }}
                disabled={!ventaSeleccionada}
                required
              />
            </label>

            <label>
              Medio de pago
              <select value={medio} onChange={(e) => setMedio(e.target.value)}>
                {MEDIOS.map((m) => (
                  <option key={m.valor} value={m.valor}>
                    {m.etiqueta}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Fecha
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                required
              />
            </label>
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              alignItems: "center",
              flexWrap: "wrap",
              marginTop: 12,
            }}
          >
            <button className="boton" disabled={!ventaSeleccionada}>
              Confirmar cobro
            </button>
            <button
              type="button"
              onClick={cobrarSaldoTotal}
              disabled={!ventaSeleccionada}
              style={{
                padding: "9px 14px",
                border: "1px solid var(--azul)",
                borderRadius: 4,
                background: "transparent",
                color: "var(--azul)",
                font: "inherit",
                fontWeight: 600,
                cursor: ventaSeleccionada ? "pointer" : "not-allowed",
                opacity: ventaSeleccionada ? 1 : 0.5,
              }}
            >
              Volver al saldo total
            </button>
            {ventaSeleccionada && (
              <span style={{ fontSize: 13.5, color: "var(--texto-suave)" }}>
                Venta N.º {ventaSeleccionada.id_venta} del {fechaCorta(ventaSeleccionada.fecha)} ·
                Total: {bs(ventaSeleccionada.total)} · Saldo pendiente:{" "}
                <strong style={{ color: "var(--azul)" }}>{bs(ventaSeleccionada.saldo)}</strong>
              </span>
            )}
          </div>

          {mensaje && (
            <p className={mensaje.ok ? "mensaje-ok" : "mensaje-error"}>{mensaje.texto}</p>
          )}
        </form>
      </section>

      {/* Tabla actual de saldos por cliente */}
      <section className="panel">
        <h2>
          Saldos por cliente <small>Haga clic en un cliente para ver su estado de cuenta</small>
        </h2>
        {error && <p className="mensaje-error">{error}</p>}
        <Tabla
          filas={datos ?? []}
          vacio="No hay saldos pendientes"
          columnas={[
            {
              titulo: "Cliente",
              valor: (c) => (
                <button
                  type="button"
                  onClick={() => abrirEstadoCuenta(c.id_cliente, c.cliente)}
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
                  {c.cliente}
                </button>
              ),
            },
            { titulo: "Ciudad", valor: (c) => c.ciudad ?? "—" },
            { titulo: "Ventas pendientes", valor: (c) => c.ventas_pendientes, derecha: true },
            { titulo: "Saldo (Bs)", valor: (c) => importe(c.saldo), derecha: true },
            { titulo: "Días", valor: (c) => c.dias_mas_antigua, derecha: true },
            {
              titulo: "Estado",
              valor: (c) =>
                c.dias_mas_antigua > 30 ? (
                  <Estado texto="Vencido" tono="rojo" />
                ) : (
                  <Estado texto="Al día" tono="verde" />
                ),
            },
          ]}
        />
      </section>

      {/* Tabla de antigüedad de saldos por tramos */}
      <section className="panel">
        <h2>Antigüedad de saldos</h2>
        {errorAntiguedad && <p className="mensaje-error">{errorAntiguedad}</p>}
        <Tabla
          filas={antiguedad ?? []}
          vacio="No hay saldos pendientes"
          columnas={[
            {
              titulo: "Cliente",
              valor: (a) => (
                <button
                  type="button"
                  onClick={() => abrirEstadoCuenta(a.id_cliente, a.cliente)}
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
                  {a.cliente}
                </button>
              ),
            },
            { titulo: "0–30 días (Bs)", valor: (a) => importe(a.tramo_0_30), derecha: true },
            {
              titulo: "31–60 días (Bs)",
              valor: (a) => (
                <span style={a.tramo_31_60 > 0 ? { color: "var(--rojo)", fontWeight: 600 } : undefined}>
                  {importe(a.tramo_31_60)}
                </span>
              ),
              derecha: true,
            },
            {
              titulo: "Más de 60 días (Bs)",
              valor: (a) => (
                <span style={a.tramo_mas_60 > 0 ? { color: "var(--rojo)", fontWeight: 600 } : undefined}>
                  {importe(a.tramo_mas_60)}
                </span>
              ),
              derecha: true,
            },
            {
              titulo: "Total (Bs)",
              valor: (a) => <strong>{importe(a.total)}</strong>,
              derecha: true,
            },
            {
              titulo: "Situación",
              valor: (a) =>
                a.tramo_31_60 > 0 || a.tramo_mas_60 > 0 ? (
                  <Estado texto="Vencido" tono="rojo" />
                ) : (
                  <Estado texto="Vigente" tono="verde" />
                ),
            },
          ]}
        />
      </section>

      {/* Estado de cuenta del cliente seleccionado */}
      {clienteCuenta && (
        <section className="panel">
          <h2>
            <span>Estado de cuenta: {clienteCuenta.nombre}</span>
            <button
              type="button"
              onClick={() => setClienteCuenta(null)}
              style={{
                background: "none",
                border: "1px solid var(--borde)",
                borderRadius: 4,
                padding: "4px 10px",
                font: "inherit",
                fontSize: 13,
                color: "var(--texto-suave)",
                cursor: "pointer",
              }}
            >
              Cerrar
            </button>
          </h2>
          {errorCuenta && <p className="mensaje-error">{errorCuenta}</p>}
          <Tabla
            filas={movimientos}
            vacio="Este cliente no tiene movimientos a crédito registrados"
            columnas={[
              { titulo: "Fecha", valor: (m) => fechaCorta(m.fecha) },
              {
                titulo: "Tipo",
                valor: (m) => (
                  <Estado
                    texto={m.tipo}
                    tono={m.tipo === "Cobro" ? "verde" : "amarillo"}
                  />
                ),
              },
              { titulo: "Referencia", valor: (m) => m.referencia },
              {
                titulo: "Cargo (Bs)",
                valor: (m) => (m.cargo > 0 ? importe(m.cargo) : "—"),
                derecha: true,
              },
              {
                titulo: "Abono (Bs)",
                valor: (m) => (m.abono > 0 ? importe(m.abono) : "—"),
                derecha: true,
              },
              {
                titulo: "Saldo acumulado (Bs)",
                valor: (m) => <strong>{importe(m.saldo_acumulado)}</strong>,
                derecha: true,
              },
            ]}
          />
        </section>
      )}
    </>
  );
}
