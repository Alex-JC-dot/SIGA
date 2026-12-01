"use client";
// Compras de alcohol
import { useState, type FormEvent } from "react";
import { Banknote, Truck } from "lucide-react";
import { IconoBidon } from "@/components/Bidon";
import { Indicador } from "@/components/Indicador";
import { Estado, Tabla } from "@/components/Tabla";
import { bs, fechaCorta, importe, numero } from "@/lib/formato";
import type { CompraFila, Proveedor } from "@/lib/tipos";
import { enviar, useDatos } from "@/lib/useDatos";
import { useFechaHoy } from "@/lib/useHoy";

const LITROS_POR_BIDON = 200;

export default function PaginaCompras() {
  const { datos: compras, error, recargar } = useDatos<CompraFila[]>("/api/compras");
  const { datos: proveedores } = useDatos<Proveedor[]>("/api/proveedores");
  const { datos: inventario, recargar: recargarInventario } = useDatos<{ alcoholLitros: number }>("/api/inventario");

  const [fecha, setFecha] = useFechaHoy();
  const [idProveedor, setIdProveedor] = useState("");
  const [bidones, setBidones] = useState("");
  const [litros, setLitros] = useState(""); // vacío = bidones × 200
  const [precio, setPrecio] = useState("");
  const [flete, setFlete] = useState("");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Cálculo en vivo del total
  const litrosEfectivos = litros !== "" ? Number(litros) : Number(bidones || 0) * LITROS_POR_BIDON;
  const total = litrosEfectivos * Number(precio || 0) + Number(flete || 0);
  const costoLitro = litrosEfectivos > 0 ? total / litrosEfectivos : 0;

  // Indicadores del mes (a partir de la lista)
  const mes = fecha.slice(0, 7);
  const delMes = (compras ?? []).filter((c) => c.fecha.startsWith(mes));
  const totalMes = delMes.reduce((s, c) => s + c.total, 0);
  const litrosMes = delMes.reduce((s, c) => s + c.litros, 0);
  const granel = inventario?.alcoholLitros ?? 0;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setMensaje(null);
    try {
      await enviar("/api/compras", {
        fecha,
        id_proveedor: Number(idProveedor),
        bidones: Number(bidones),
        litros: litros === "" ? undefined : Number(litros),
        precio_litro: Number(precio),
        flete: flete === "" ? 0 : Number(flete),
      });
      setMensaje({ ok: true, texto: `Compra registrada: ${numero(litrosEfectivos)} L por ${bs(total)}` });
      setBidones("");
      setLitros("");
      setFlete("");
      await Promise.all([recargar(), recargarInventario()]);
    } catch (err) {
      setMensaje({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <header className="encabezado">
        <h1>Compras de alcohol</h1>
      </header>

      <section className="tarjetas">
        <Indicador icono={IconoBidon} titulo="Alcohol a granel" valor={`${numero(granel)} L`}>
          ≈ {numero(granel / LITROS_POR_BIDON)} bidones en el local
        </Indicador>
        <Indicador icono={Banknote} tono="verde" titulo="Compras del mes" valor={bs(totalMes)}>
          {delMes.length} compras · {numero(litrosMes)} L
        </Indicador>
        <Indicador icono={Truck} titulo="Costo por litro del mes" valor={litrosMes > 0 ? bs(totalMes / litrosMes) : "—"}>
          precio + flete prorrateado
        </Indicador>
      </section>

      <section className="panel">
        <h2>Registrar compra</h2>
        <form className="formulario" onSubmit={guardar}>
          <label>
            Fecha
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </label>
          <label>
            Proveedor
            <select value={idProveedor} onChange={(e) => setIdProveedor(e.target.value)} required>
              <option value="">Seleccione…</option>
              {(proveedores ?? []).map((p) => (
                <option key={p.id_proveedor} value={p.id_proveedor}>
                  {p.nombre}
                  {p.ciudad ? ` (${p.ciudad})` : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            Bidones (200 L)
            <input type="number" min="1" step="1" value={bidones} onChange={(e) => setBidones(e.target.value)} required />
          </label>
          <label>
            Litros
            <input
              type="number"
              min="1"
              step="0.01"
              value={litros}
              placeholder={bidones ? String(Number(bidones) * LITROS_POR_BIDON) : "bidones × 200"}
              onChange={(e) => setLitros(e.target.value)}
            />
          </label>
          <label>
            Precio por litro (Bs)
            <input type="number" min="0.01" step="0.01" value={precio} onChange={(e) => setPrecio(e.target.value)} required />
          </label>
          <label>
            Flete (Bs)
            <input type="number" min="0" step="0.01" value={flete} placeholder="0" onChange={(e) => setFlete(e.target.value)} />
          </label>
          <button className="boton" disabled={guardando || !fecha}>
            {guardando ? "Guardando…" : "Registrar compra"}
          </button>
        </form>
        {litrosEfectivos > 0 && Number(precio) > 0 && (
          <p className="resumen-formulario">
            Total: <strong>{bs(total)}</strong> · {numero(litrosEfectivos)} L · costo real <strong>{bs(costoLitro)}</strong> por
            litro con flete
          </p>
        )}
        {mensaje && <p className={mensaje.ok ? "mensaje-ok" : "mensaje-error"}>{mensaje.texto}</p>}
      </section>

      <section className="panel">
        <h2>
          Compras registradas <small>{compras?.length ?? 0} compras</small>
        </h2>
        {error && <p className="mensaje-error">{error}</p>}
        <Tabla
          filas={compras ?? []}
          columnas={[
            { titulo: "Fecha", valor: (c) => fechaCorta(c.fecha) },
            { titulo: "Proveedor", valor: (c) => c.proveedor },
            { titulo: "Bidones", valor: (c) => c.bidones, derecha: true },
            { titulo: "Litros", valor: (c) => numero(c.litros), derecha: true },
            { titulo: "Bs/litro", valor: (c) => importe(c.precio_litro), derecha: true },
            { titulo: "Flete", valor: (c) => importe(c.flete), derecha: true },
            { titulo: "Total (Bs)", valor: (c) => importe(c.total), derecha: true },
            {
              titulo: "Sin usar",
              valor: (c) =>
                c.litros_restantes > 0 ? (
                  <Estado texto={`${numero(c.litros_restantes)} L`} tono="verde" />
                ) : (
                  <Estado texto="Agotada" tono="gris" />
                ),
            },
          ]}
        />
      </section>
    </>
  );
}
