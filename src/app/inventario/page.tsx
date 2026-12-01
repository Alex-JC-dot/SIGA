"use client";
// Inventario
import { useEffect, useState, type FormEvent } from "react";
import { ResumenInventario } from "@/components/Resumenes";
import { Estado, Tabla } from "@/components/Tabla";
import { bs, fechaCorta, hoy, importe, numero } from "@/lib/formato";
import type { AjusteInventario, InventarioFila, Producto } from "@/lib/tipos";
import { enviar, useDatos } from "@/lib/useDatos";

export default function PaginaInventario() {
  const { datos, error, recargar } = useDatos<{
    productos: InventarioFila[];
    alcoholLitros: number;
  }>("/api/inventario");
  const {
    datos: catalogo,
    error: errorCatalogo,
    recargar: recargarCatalogo,
  } = useDatos<Producto[]>("/api/productos");
  const {
    datos: ajustes,
    error: errorAjustes,
    recargar: recargarAjustes,
  } = useDatos<AjusteInventario[]>("/api/inventario/ajustes");

  // Edición inline de stock mínimo y ubicación por fila
  const [editId, setEditId] = useState<number | null>(null);
  const [editUbicacion, setEditUbicacion] = useState("");
  const [editStockMin, setEditStockMin] = useState("");
  const [msgTabla, setMsgTabla] = useState<{ ok: boolean; texto: string } | null>(null);

  // Formulario de conteo físico
  const [conteoProdId, setConteoProdId] = useState("");
  const [conteoCantidad, setConteoCantidad] = useState("");
  const [conteoMotivo, setConteoMotivo] = useState("");
  const [conteoFecha, setConteoFecha] = useState("");
  const [msgConteo, setMsgConteo] = useState<{ ok: boolean; texto: string } | null>(null);

  // Edición de precio vigente en catálogo de productos (con confirmación)
  const [precioEditId, setPrecioEditId] = useState<number | null>(null);
  const [precioNuevo, setPrecioNuevo] = useState("");
  const [precioConfirmando, setPrecioConfirmando] = useState(false);
  const [msgPrecio, setMsgPrecio] = useState<{ ok: boolean; texto: string } | null>(null);

  // Inicializar fecha en el cliente para evitar error de cacheComponents
  useEffect(() => {
    let cancelado = false;
    queueMicrotask(() => {
      if (!cancelado) setConteoFecha(hoy());
    });
    return () => {
      cancelado = true;
    };
  }, []);

  // --- Acciones de edición en tabla de saldos ---
  function iniciarEdicion(fila: InventarioFila) {
    setEditId(fila.id_producto);
    setEditUbicacion(fila.ubicacion ?? "");
    setEditStockMin(String(fila.stock_minimo));
    setMsgTabla(null);
  }

  function cancelarEdicion() {
    setEditId(null);
    setEditUbicacion("");
    setEditStockMin("");
  }

  async function guardarFila(idProducto: number) {
    setMsgTabla(null);
    const stockMin = Number(editStockMin);
    if (!Number.isInteger(stockMin) || stockMin < 0) {
      setMsgTabla({
        ok: false,
        texto: "El stock mínimo debe ser un número entero mayor o igual a cero.",
      });
      return;
    }

    try {
      await enviar(
        "/api/inventario",
        {
          id_producto: idProducto,
          stock_minimo: stockMin,
          ubicacion: editUbicacion.trim(),
        },
        "PATCH"
      );
      setEditId(null);
      setMsgTabla({ ok: true, texto: "Stock mínimo y ubicación actualizados." });
      await recargar();
    } catch (err) {
      setMsgTabla({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    }
  }

  // --- Conteo físico ---
  const productoConteo =
    (datos?.productos ?? []).find((p) => String(p.id_producto) === conteoProdId) ?? null;
  const conteoNum = conteoCantidad === "" ? null : Number(conteoCantidad);
  const conteoValido = conteoNum !== null && Number.isInteger(conteoNum) && conteoNum >= 0;
  const diferencia =
    productoConteo && conteoValido ? conteoNum - productoConteo.saldo_paquetes : null;

  async function guardarConteo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsgConteo(null);

    if (!productoConteo) {
      setMsgConteo({ ok: false, texto: "Seleccione un producto." });
      return;
    }
    if (!conteoValido || conteoNum === null) {
      setMsgConteo({
        ok: false,
        texto: "La cantidad contada debe ser un número entero mayor o igual a cero.",
      });
      return;
    }
    if (diferencia !== 0 && !conteoMotivo.trim()) {
      setMsgConteo({
        ok: false,
        texto: "El motivo es obligatorio cuando existe diferencia con el saldo del sistema.",
      });
      return;
    }

    try {
      const r = await enviar<{ ok: boolean; diferencia?: number }>(
        "/api/inventario",
        {
          id_producto: productoConteo.id_producto,
          saldo_conteo: conteoNum,
          motivo: conteoMotivo.trim(),
          fecha: conteoFecha,
        },
        "PATCH"
      );
      const dif = r.diferencia ?? 0;
      const difTexto = dif === 0 ? "sin diferencia" : `diferencia: ${dif > 0 ? `+${dif}` : dif} paq.`;
      setMsgConteo({
        ok: true,
        texto: `Conteo registrado para ${productoConteo.nombre} (${difTexto}).`,
      });
      setConteoProdId("");
      setConteoCantidad("");
      setConteoMotivo("");
      setConteoFecha(hoy());
      await Promise.all([recargar(), recargarAjustes()]);
    } catch (err) {
      setMsgConteo({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    }
  }

  // --- Catálogo de productos (precio vigente) ---
  function iniciarEdicionPrecio(p: Producto) {
    setPrecioEditId(p.id_producto);
    setPrecioNuevo(p.precio_vigente.toFixed(2));
    setPrecioConfirmando(false);
    setMsgPrecio(null);
  }

  function cancelarEdicionPrecio() {
    setPrecioEditId(null);
    setPrecioNuevo("");
    setPrecioConfirmando(false);
  }

  function solicitarConfirmacionPrecio() {
    setMsgPrecio(null);
    const val = Math.round(Number(precioNuevo) * 100) / 100;
    if (!Number.isFinite(val) || val <= 0) {
      setMsgPrecio({ ok: false, texto: "El precio vigente debe ser mayor que cero." });
      return;
    }
    setPrecioConfirmando(true);
  }

  async function confirmarPrecio(idProducto: number) {
    setMsgPrecio(null);
    const val = Math.round(Number(precioNuevo) * 100) / 100;
    if (!Number.isFinite(val) || val <= 0) {
      setMsgPrecio({ ok: false, texto: "El precio vigente debe ser mayor que cero." });
      return;
    }

    try {
      await enviar(
        "/api/productos",
        {
          id_producto: idProducto,
          precio_vigente: val,
        },
        "PATCH"
      );
      setPrecioEditId(null);
      setPrecioNuevo("");
      setPrecioConfirmando(false);
      setMsgPrecio({
        ok: true,
        texto: `Precio actualizado a ${bs(val)}. Las ventas ya registradas conservan su precio original.`,
      });
      await recargarCatalogo();
    } catch (err) {
      setMsgPrecio({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <>
      <header className="encabezado">
        <h1>Inventario</h1>
        {datos && <span className="info">Alcohol a granel: {numero(datos.alcoholLitros)} L</span>}
      </header>
      <ResumenInventario productos={datos?.productos} alcoholLitros={datos?.alcoholLitros} ajustes={ajustes} />

      {/* Saldos por presentación con edición de stock mínimo y ubicación */}
      <section className="panel">
        <h2>Saldo por presentación</h2>
        {error && <p className="mensaje-error">{error}</p>}
        <Tabla
          filas={datos?.productos ?? []}
          columnas={[
            { titulo: "Presentación", valor: (p) => p.nombre },
            {
              titulo: "Ubicación",
              valor: (p) =>
                editId === p.id_producto ? (
                  <input
                    value={editUbicacion}
                    onChange={(e) => setEditUbicacion(e.target.value)}
                    placeholder="Ej. Estante A"
                    style={{
                      width: "100%",
                      minWidth: 110,
                      padding: "4px 8px",
                      border: "1px solid var(--borde)",
                      borderRadius: 4,
                      font: "inherit",
                      fontSize: 13.5,
                    }}
                  />
                ) : (
                  p.ubicacion ?? "—"
                ),
            },
            { titulo: "Saldo (paq.)", valor: (p) => numero(p.saldo_paquetes), derecha: true },
            {
              titulo: "Stock mínimo",
              valor: (p) =>
                editId === p.id_producto ? (
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={editStockMin}
                    onChange={(e) => setEditStockMin(e.target.value)}
                    style={{
                      width: 75,
                      padding: "4px 8px",
                      border: "1px solid var(--borde)",
                      borderRadius: 4,
                      font: "inherit",
                      fontSize: 13.5,
                      textAlign: "right",
                    }}
                  />
                ) : (
                  numero(p.stock_minimo)
                ),
              derecha: true,
            },
            {
              titulo: "Estado",
              valor: (p) =>
                p.saldo_paquetes < p.stock_minimo ? (
                  <Estado texto="Reponer" tono="rojo" />
                ) : (
                  <Estado texto="Suficiente" tono="verde" />
                ),
            },
            {
              titulo: "Acciones",
              valor: (p) =>
                editId === p.id_producto ? (
                  <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="boton"
                      onClick={() => void guardarFila(p.id_producto)}
                      style={{ padding: "4px 10px", fontSize: 13 }}
                    >
                      Guardar
                    </button>
                    <button
                      type="button"
                      onClick={cancelarEdicion}
                      style={{
                        padding: "4px 10px",
                        border: "1px solid var(--borde)",
                        borderRadius: 4,
                        background: "transparent",
                        color: "var(--texto)",
                        font: "inherit",
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <div style={{ textAlign: "right" }}>
                    <button
                      type="button"
                      onClick={() => iniciarEdicion(p)}
                      style={{
                        padding: "4px 10px",
                        border: "1px solid var(--azul)",
                        borderRadius: 4,
                        background: "transparent",
                        color: "var(--azul)",
                        font: "inherit",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Editar
                    </button>
                  </div>
                ),
              derecha: true,
            },
          ]}
        />
        {msgTabla && (
          <p className={msgTabla.ok ? "mensaje-ok" : "mensaje-error"}>{msgTabla.texto}</p>
        )}
      </section>

      {/* Conteo físico */}
      <section className="panel">
        <h2>Conteo físico</h2>
        <form onSubmit={guardarConteo}>
          <div className="formulario">
            <label>
              Producto
              <select
                value={conteoProdId}
                onChange={(e) => {
                  setConteoProdId(e.target.value);
                  setConteoCantidad("");
                  setMsgConteo(null);
                }}
                required
              >
                <option value="">Seleccione un producto</option>
                {(datos?.productos ?? []).map((p) => (
                  <option key={p.id_producto} value={p.id_producto}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Saldo del sistema (paq.)
              <input
                value={productoConteo ? String(productoConteo.saldo_paquetes) : "—"}
                readOnly
                style={{ background: "var(--nieve)", color: "var(--texto-suave)" }}
              />
            </label>

            <label>
              Cantidad contada (paq.)
              <input
                type="number"
                min="0"
                step="1"
                value={conteoCantidad}
                onChange={(e) => setConteoCantidad(e.target.value)}
                disabled={!productoConteo}
                required
              />
            </label>

            <label>
              Diferencia (paq.)
              <input
                value={
                  diferencia === null
                    ? "—"
                    : diferencia > 0
                      ? `+${diferencia}`
                      : String(diferencia)
                }
                readOnly
                style={{
                  background: "var(--nieve)",
                  fontWeight: 600,
                  color:
                    diferencia === null || diferencia === 0
                      ? "var(--texto-suave)"
                      : diferencia < 0
                        ? "var(--rojo)"
                        : "var(--verde)",
                }}
              />
            </label>

            <label>
              Fecha
              <input
                type="date"
                value={conteoFecha}
                onChange={(e) => setConteoFecha(e.target.value)}
                required
              />
            </label>

            <label>
              Motivo {diferencia !== null && diferencia !== 0 ? "(obligatorio)" : "(opcional)"}
              <input
                value={conteoMotivo}
                onChange={(e) => setConteoMotivo(e.target.value)}
                placeholder="Ej. Paquetes dañados, error de despacho"
                required={diferencia !== null && diferencia !== 0}
              />
            </label>

            <button className="boton" disabled={!productoConteo}>
              Registrar conteo
            </button>
          </div>
          {msgConteo && (
            <p className={msgConteo.ok ? "mensaje-ok" : "mensaje-error"}>{msgConteo.texto}</p>
          )}
        </form>
      </section>

      {/* Catálogo de productos */}
      <section className="panel">
        <h2>
          Catálogo de productos{" "}
          <small>Las ventas ya registradas conservan su precio unitario</small>
        </h2>
        {errorCatalogo && <p className="mensaje-error">{errorCatalogo}</p>}
        <Tabla
          filas={catalogo ?? []}
          columnas={[
            { titulo: "Presentación", valor: (p) => p.nombre },
            { titulo: "Contenido (ml)", valor: (p) => numero(p.presentacion_ml), derecha: true },
            {
              titulo: "Unid. / paquete",
              valor: (p) => numero(p.unid_por_paquete),
              derecha: true,
            },
            {
              titulo: "Precio vigente (Bs)",
              valor: (p) =>
                precioEditId === p.id_producto ? (
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={precioNuevo}
                    onChange={(e) => {
                      setPrecioNuevo(e.target.value);
                      setPrecioConfirmando(false);
                    }}
                    style={{
                      width: 90,
                      padding: "4px 8px",
                      border: "1px solid var(--borde)",
                      borderRadius: 4,
                      font: "inherit",
                      fontSize: 13.5,
                      textAlign: "right",
                    }}
                  />
                ) : (
                  importe(p.precio_vigente)
                ),
              derecha: true,
            },
            {
              titulo: "Acciones",
              valor: (p) =>
                precioEditId === p.id_producto ? (
                  <div
                    style={{
                      display: "flex",
                      gap: 6,
                      justifyContent: "flex-end",
                      alignItems: "center",
                    }}
                  >
                    {precioConfirmando ? (
                      <>
                        <span style={{ fontSize: 12.5, color: "var(--rojo)", fontWeight: 600 }}>
                          ¿Confirmar?
                        </span>
                        <button
                          type="button"
                          className="boton"
                          onClick={() => void confirmarPrecio(p.id_producto)}
                          style={{
                            padding: "4px 10px",
                            fontSize: 13,
                            background: "var(--verde)",
                          }}
                        >
                          Sí, actualizar
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="boton"
                        onClick={solicitarConfirmacionPrecio}
                        style={{ padding: "4px 10px", fontSize: 13 }}
                      >
                        Guardar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={cancelarEdicionPrecio}
                      style={{
                        padding: "4px 10px",
                        border: "1px solid var(--borde)",
                        borderRadius: 4,
                        background: "transparent",
                        color: "var(--texto)",
                        font: "inherit",
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <div style={{ textAlign: "right" }}>
                    <button
                      type="button"
                      onClick={() => iniciarEdicionPrecio(p)}
                      style={{
                        padding: "4px 10px",
                        border: "1px solid var(--azul)",
                        borderRadius: 4,
                        background: "transparent",
                        color: "var(--azul)",
                        font: "inherit",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Cambiar precio
                    </button>
                  </div>
                ),
              derecha: true,
            },
          ]}
        />
        {msgPrecio && (
          <p className={msgPrecio.ok ? "mensaje-ok" : "mensaje-error"}>{msgPrecio.texto}</p>
        )}
      </section>

      {/* Historial de ajustes recientes */}
      <section className="panel">
        <h2>
          Historial de ajustes recientes <small>{ajustes?.length ?? 0} registros</small>
        </h2>
        {errorAjustes && <p className="mensaje-error">{errorAjustes}</p>}
        <Tabla
          filas={ajustes ?? []}
          vacio="Sin ajustes de inventario registrados"
          columnas={[
            { titulo: "Fecha", valor: (a) => fechaCorta(a.fecha) },
            { titulo: "Producto", valor: (a) => a.producto },
            { titulo: "Sistema (paq.)", valor: (a) => numero(a.saldo_sistema), derecha: true },
            { titulo: "Contado (paq.)", valor: (a) => numero(a.saldo_contado), derecha: true },
            {
              titulo: "Diferencia",
              valor: (a) => (
                <Estado
                  texto={a.diferencia > 0 ? `+${a.diferencia}` : String(a.diferencia)}
                  tono={a.diferencia === 0 ? "gris" : a.diferencia > 0 ? "verde" : "rojo"}
                />
              ),
              derecha: true,
            },
            { titulo: "Motivo", valor: (a) => a.motivo ?? "—" },
          ]}
        />
      </section>
    </>
  );
}
