"use client";
// Ventas y despachos
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ResumenVentas } from "@/components/Resumenes";
import { Estado, Tabla } from "@/components/Tabla";
import { bs, fechaCorta, hoy, importe, numero } from "@/lib/formato";
import type { Cliente, CreditoCliente, InventarioFila, Producto, VentaFila } from "@/lib/tipos";
import { enviar, useDatos } from "@/lib/useDatos";

type LineaEdicion = { id: number; id_producto: number; paquetes: number };

export default function PaginaVentas() {
  // Datos remotos
  const { datos: ventas, error: errorVentas, recargar: recargarVentas } =
    useDatos<VentaFila[]>("/api/ventas");
  const { datos: productos } = useDatos<Producto[]>("/api/productos");
  const { datos: clientes } = useDatos<Cliente[]>("/api/clientes");
  const { datos: inventario, recargar: recargarInventario } = useDatos<{
    productos: InventarioFila[];
    alcoholLitros: number;
  }>("/api/inventario");

  // Estado del formulario
  const [fecha, setFecha] = useState("");
  const [idCliente, setIdCliente] = useState("");
  const [condicion, setCondicion] = useState<"contado" | "credito">("contado");
  const contadorRef = useRef(1);
  const [lineas, setLineas] = useState<LineaEdicion[]>([{ id: 0, id_producto: 0, paquetes: 1 }]);
  const [credito, setCredito] = useState<CreditoCliente | null>(null);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  // Filtros de la lista (solo cliente)
  const [filtroCliente, setFiltroCliente] = useState("");
  const [filtroCond, setFiltroCond] = useState("");
  const [filtroDesde, setFiltroDesde] = useState("");
  const [filtroHasta, setFiltroHasta] = useState("");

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

  // Cargar crédito disponible cuando cambia el cliente o la condición
  useEffect(() => {
    const idN = Number(idCliente);
    if (!idN || condicion !== "credito") return;
    let cancelado = false;
    void fetch(`/api/ventas/credito?id_cliente=${idN}`, { cache: "no-store" })
      .then(async (r) => {
        const data = (await r.json()) as CreditoCliente;
        if (!cancelado) setCredito(data);
      })
      .catch(() => {
        if (!cancelado) setCredito(null);
      });
    return () => {
      cancelado = true;
    };
  }, [idCliente, condicion]);

  const creditoVisible =
    condicion === "credito" && Number(idCliente) > 0 && credito?.id_cliente === Number(idCliente)
      ? credito
      : null;

  // Tablas de búsqueda rápida
  const mapaProductos = new Map((productos ?? []).map((p) => [p.id_producto, p]));
  const mapaStock = new Map(
    (inventario?.productos ?? []).map((p) => [p.id_producto, p.saldo_paquetes])
  );

  // Productos ya seleccionados en las líneas actuales
  const productosSeleccionados = new Set(
    lineas.filter((l) => l.id_producto > 0).map((l) => l.id_producto)
  );

  // Productos disponibles para agregar (no seleccionados aún)
  const productosDisponibles = (productos ?? []).filter(
    (p) => !productosSeleccionados.has(p.id_producto)
  );

  // Total en vivo (redondeado a 2 decimales)
  const totalVenta =
    Math.round(
      lineas.reduce((s, l) => {
        const p = mapaProductos.get(l.id_producto);
        return p && l.paquetes > 0 ? s + l.paquetes * p.precio_vigente : s;
      }, 0) * 100
    ) / 100;

  // Alertas de crédito
  const sinCredito =
    condicion === "credito" && creditoVisible !== null && creditoVisible.limite_credito === 0;
  const creditoInsuficiente =
    condicion === "credito" &&
    creditoVisible !== null &&
    creditoVisible.limite_credito > 0 &&
    totalVenta > creditoVisible.disponible;
  const alertaCredito = sinCredito || creditoInsuficiente;

  // Acciones sobre las líneas
  function agregarLinea() {
    if (productosDisponibles.length === 0) return;
    const id = contadorRef.current++;
    setLineas((prev) => [...prev, { id, id_producto: 0, paquetes: 1 }]);
  }

  function quitarLinea(id: number) {
    setLineas((prev) => prev.filter((l) => l.id !== id));
  }

  function actualizarLinea(id: number, cambios: Partial<LineaEdicion>) {
    setLineas((prev) => prev.map((l) => (l.id === id ? { ...l, ...cambios } : l)));
  }

  // Guardar venta
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMensaje(null);

    // Validar líneas incompletas
    if (lineas.some((l) => l.id_producto === 0)) {
      setMensaje({
        ok: false,
        texto: "Hay líneas sin producto seleccionado. Seleccione un producto o quite la línea.",
      });
      return;
    }
    if (lineas.some((l) => l.paquetes <= 0)) {
      setMensaje({
        ok: false,
        texto: "Hay líneas sin cantidad. Escriba cuántos paquetes lleva o quite la línea.",
      });
      return;
    }
    const lineasValidas = lineas.filter((l) => l.id_producto > 0 && l.paquetes > 0);
    if (lineasValidas.length === 0) {
      setMensaje({ ok: false, texto: "La venta debe tener al menos una línea de producto." });
      return;
    }

    try {
      const r = await enviar<{ id_venta: number; total: number }>("/api/ventas", {
        fecha,
        id_cliente: Number(idCliente),
        condicion,
        items: lineasValidas.map((l) => ({ id_producto: l.id_producto, paquetes: l.paquetes })),
      });
      setMensaje({
        ok: true,
        texto: `Venta N.\u00b0 ${r.id_venta} registrada correctamente \u2014 Total: ${bs(r.total)}`,
      });
      // Limpiar formulario
      setFecha(hoy());
      setIdCliente("");
      setCondicion("contado");
      setLineas([{ id: contadorRef.current++, id_producto: 0, paquetes: 1 }]);
      setCredito(null);
      // Recargar lista y stock
      await Promise.all([recargarVentas(), recargarInventario()]);
    } catch (err) {
      setMensaje({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    }
  }

  // Filtrar lista (solo en el cliente, sin cambiar el GET)
  const ventasFiltradas = (ventas ?? []).filter((v) => {
    if (filtroCliente && !v.cliente.toLowerCase().includes(filtroCliente.toLowerCase()))
      return false;
    if (filtroCond && v.condicion !== filtroCond) return false;
    if (filtroDesde && v.fecha < filtroDesde) return false;
    if (filtroHasta && v.fecha > filtroHasta) return false;
    return true;
  });

  return (
    <>
      <header className="encabezado">
        <h1>Ventas y despachos</h1>
      </header>
      <ResumenVentas ventas={ventas} />

      {/* Panel del formulario */}
      <section className="panel">
        <h2>Nueva venta</h2>
        <form onSubmit={guardar}>
          {/* Campos principales */}
          <div className="formulario">
            <label>
              Fecha
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                required
              />
            </label>
            <label>
              Cliente
              <select
                value={idCliente}
                onChange={(e) => setIdCliente(e.target.value)}
                required
              >
                <option value="">Seleccione un cliente</option>
                {(clientes ?? []).map((c) => (
                  <option key={c.id_cliente} value={c.id_cliente}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Condición
              <select
                value={condicion}
                onChange={(e) => setCondicion(e.target.value as "contado" | "credito")}
              >
                <option value="contado">Contado</option>
                <option value="credito">Crédito</option>
              </select>
            </label>
          </div>

          {/* Información de crédito del cliente */}
          {condicion === "credito" && idCliente !== "" && creditoVisible !== null && (
            <div style={{ marginTop: 10, fontSize: 13.5, color: "var(--texto-suave)" }}>
              Límite: {bs(creditoVisible.limite_credito)}
              {" · "}Saldo actual: {bs(creditoVisible.saldo_actual)}
              {" · "}Disponible:{" "}
              <strong style={{ color: alertaCredito ? "var(--rojo)" : "var(--verde)" }}>
                {bs(creditoVisible.disponible)}
              </strong>
              {alertaCredito && (
                <p className="mensaje-error" style={{ marginTop: 4 }}>
                  {sinCredito
                    ? "Este cliente no tiene crédito habilitado."
                    : `El total de la venta (${bs(totalVenta)}) supera el crédito disponible (${bs(creditoVisible.disponible)}).`}
                </p>
              )}
            </div>
          )}

          {/* Líneas de despacho */}
          <div style={{ marginTop: 16 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <strong style={{ fontSize: 14, color: "var(--azul)" }}>Líneas de despacho</strong>
              <button
                type="button"
                className="boton"
                onClick={agregarLinea}
                disabled={productosDisponibles.length === 0}
                title={
                  productosDisponibles.length === 0
                    ? "No hay más productos disponibles para agregar"
                    : undefined
                }
              >
                Agregar línea
              </button>
            </div>

            <table className="tabla">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th className="der">Saldo disp. (paq.)</th>
                  <th className="der">Paquetes</th>
                  <th className="der">Precio unit. (Bs)</th>
                  <th className="der">Importe (Bs)</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {lineas.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="vacio">
                      Sin líneas. Use «Agregar línea».
                    </td>
                  </tr>
                ) : (
                  lineas.map((linea) => {
                    const prod = mapaProductos.get(linea.id_producto);
                    const stock = mapaStock.get(linea.id_producto) ?? 0;
                    const sinStock = linea.id_producto > 0 && linea.paquetes > stock;
                    const precioUnit = prod?.precio_vigente ?? 0;
                    const imp =
                      prod && linea.paquetes > 0
                        ? Math.round(linea.paquetes * precioUnit * 100) / 100
                        : 0;

                    return (
                      <tr
                        key={linea.id}
                        style={sinStock ? { background: "var(--rojo-fondo)" } : undefined}
                      >
                        <td>
                          <select
                            value={linea.id_producto || ""}
                            onChange={(e) =>
                              actualizarLinea(linea.id, { id_producto: Number(e.target.value) })
                            }
                            style={{
                              width: "100%",
                              padding: "5px 8px",
                              border: "1px solid var(--borde)",
                              borderRadius: 4,
                              font: "inherit",
                              fontSize: 13.5,
                            }}
                          >
                            <option value="">— elegir —</option>
                            {(productos ?? []).map((p) => (
                              <option
                                key={p.id_producto}
                                value={p.id_producto}
                                disabled={
                                  productosSeleccionados.has(p.id_producto) &&
                                  p.id_producto !== linea.id_producto
                                }
                              >
                                {p.nombre} (saldo: {numero(mapaStock.get(p.id_producto) ?? 0)} paq.)
                              </option>
                            ))}
                          </select>
                        </td>
                        <td
                          className="der"
                          style={
                            sinStock ? { color: "var(--rojo)", fontWeight: 600 } : undefined
                          }
                        >
                          {linea.id_producto > 0 ? numero(stock) : "—"}
                        </td>
                        <td className="der">
                          <input
                            type="number"
                            min={1}
                            step={1}
                            placeholder="0"
                            value={linea.paquetes || ""}
                            onChange={(e) =>
                              actualizarLinea(linea.id, {
                                // 0 = campo vacío mientras se escribe; se valida al registrar.
                                paquetes: Math.max(0, Math.trunc(Number(e.target.value) || 0)),
                              })
                            }
                            style={{
                              width: 70,
                              padding: "5px 8px",
                              border: "1px solid var(--borde)",
                              borderRadius: 4,
                              font: "inherit",
                              textAlign: "right",
                            }}
                          />
                        </td>
                        <td className="der">{prod ? importe(precioUnit) : "—"}</td>
                        <td className="der">{imp > 0 ? importe(imp) : "—"}</td>
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            onClick={() => quitarLinea(linea.id)}
                            style={{
                              padding: "4px 10px",
                              border: "none",
                              borderRadius: 4,
                              background: "var(--rojo)",
                              color: "#fff",
                              font: "inherit",
                              fontSize: 13,
                              cursor: "pointer",
                            }}
                          >
                            Quitar
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr>
                  <td
                    colSpan={4}
                    style={{
                      textAlign: "right",
                      fontWeight: 600,
                      padding: "9px 10px",
                      borderTop: "2px solid var(--borde)",
                    }}
                  >
                    Total:
                  </td>
                  <td
                    className="der"
                    style={{
                      fontWeight: 700,
                      fontSize: 16,
                      borderTop: "2px solid var(--borde)",
                    }}
                  >
                    {bs(totalVenta)}
                  </td>
                  <td style={{ borderTop: "2px solid var(--borde)" }}></td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Enviar */}
          <div style={{ marginTop: 14 }}>
            <button
              className="boton"
              disabled={alertaCredito}
              title={alertaCredito ? "El cliente no tiene crédito suficiente" : undefined}
            >
              Registrar venta
            </button>
          </div>
          {mensaje && (
            <p className={mensaje.ok ? "mensaje-ok" : "mensaje-error"}>{mensaje.texto}</p>
          )}
        </form>
      </section>

      {/* Panel de la lista */}
      <section className="panel">
        <h2>
          Ventas registradas{" "}
          <small>
            {ventasFiltradas.length} de {(ventas ?? []).length}
          </small>
        </h2>

        {/* Filtros (solo cliente) */}
        <div className="formulario" style={{ marginBottom: 14 }}>
          <label>
            Cliente
            <input
              placeholder="Buscar..."
              value={filtroCliente}
              onChange={(e) => setFiltroCliente(e.target.value)}
            />
          </label>
          <label>
            Condición
            <select value={filtroCond} onChange={(e) => setFiltroCond(e.target.value)}>
              <option value="">Todas</option>
              <option value="contado">Contado</option>
              <option value="credito">Crédito</option>
            </select>
          </label>
          <label>
            Desde
            <input
              type="date"
              value={filtroDesde}
              onChange={(e) => setFiltroDesde(e.target.value)}
            />
          </label>
          <label>
            Hasta
            <input
              type="date"
              value={filtroHasta}
              onChange={(e) => setFiltroHasta(e.target.value)}
            />
          </label>
        </div>

        {errorVentas && <p className="mensaje-error">{errorVentas}</p>}
        <Tabla
          filas={ventasFiltradas}
          vacio="Sin ventas registradas"
          columnas={[
            { titulo: "Fecha", valor: (v) => fechaCorta(v.fecha) },
            { titulo: "Cliente", valor: (v) => v.cliente },
            { titulo: "Detalle", valor: (v) => v.detalle },
            { titulo: "Total (Bs)", valor: (v) => importe(v.total), derecha: true },
            { titulo: "Saldo (Bs)", valor: (v) => importe(v.saldo), derecha: true },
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
    </>
  );
}
