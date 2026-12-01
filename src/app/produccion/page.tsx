"use client";
// Producción y envasado
// Un lote = un bidón de 200 L: se ABRE al posicionarlo en la línea y se CIERRA al terminar de envasar.
import { useRef, useState, type FormEvent } from "react";
import { Clock, Droplets, PackageOpen } from "lucide-react";
import { IconoBidon } from "@/components/Bidon";
import { Indicador } from "@/components/Indicador";
import { Estado, Tabla } from "@/components/Tabla";
import { fechaCorta, numero } from "@/lib/formato";
import type { CompraFila, LoteFila, Producto, ResumenProduccion } from "@/lib/tipos";
import { enviar, useDatos } from "@/lib/useDatos";
import { useFechaHoy } from "@/lib/useHoy";

const MERMA_META = 2; // % (informe)
const MINUTOS_REFERENCIA = 650; // min-hombre por bidón (estudio de tiempos, cap. 8)

export default function PaginaProduccion() {
  const { datos: r, error, recargar } = useDatos<ResumenProduccion>("/api/produccion");
  const { datos: compras, recargar: recargarCompras } = useDatos<CompraFila[]>("/api/compras");
  const { datos: productos } = useDatos<Producto[]>("/api/productos");
  const [cerrando, setCerrando] = useState<number | null>(null);

  const abiertos = (r?.lotes ?? []).filter((l) => l.estado === "abierto");
  const recargarTodo = async () => {
    await Promise.all([recargar(), recargarCompras()]);
  };

  return (
    <>
      <header className="encabezado">
        <h1>Producción y envasado</h1>
        {r && <span className="info">Mes {r.mes}</span>}
      </header>

      {r && (
        <section className="tarjetas">
          <Indicador icono={IconoBidon} titulo="Bidones procesados" valor={`${r.bidones_mes}`}>
            {numero((r.bidones_mes / r.capacidad_mes) * 100)} % de la capacidad ({r.capacidad_mes}/mes)
          </Indicador>
          <Indicador
            icono={Droplets}
            tono={r.merma_pct !== null && r.merma_pct > MERMA_META + 0.5 ? "rojo" : "verde"}
            titulo="Merma del mes"
            valor={r.merma_pct === null ? "—" : `${numero(r.merma_pct)} %`}
          >
            meta del informe: {MERMA_META} %
          </Indicador>
          <Indicador icono={Clock} titulo="Tiempo por bidón" valor={r.minutos_promedio ? `${r.minutos_promedio} min` : "—"}>
            referencia del estudio de tiempos: {MINUTOS_REFERENCIA} min-hombre
          </Indicador>
          <Indicador icono={PackageOpen} titulo="Lotes abiertos" valor={`${r.abiertos}`}>
            bidones en la línea ahora
          </Indicador>
        </section>
      )}

      <AbrirLote compras={compras ?? []} sugerencia={r?.siguiente_bidon ?? ""} alAbrir={recargarTodo} />

      {abiertos.length > 0 && (
        <section className="panel">
          <h2>
            Lotes abiertos <small>ciérrelos al terminar de envasar</small>
          </h2>
          {abiertos.map((l) =>
            cerrando === l.id_lote ? (
              <CerrarLote
                key={l.id_lote}
                lote={l}
                productos={productos ?? []}
                alCancelar={() => setCerrando(null)}
                alCerrar={async () => {
                  setCerrando(null);
                  await recargarTodo();
                }}
              />
            ) : (
              <LoteAbierto key={l.id_lote} lote={l} alCerrar={() => setCerrando(l.id_lote)} alAnular={recargarTodo} />
            )
          )}
        </section>
      )}

      <section className="panel">
        <h2>
          Lotes del mes <small>{r?.lotes.length ?? 0} lotes</small>
        </h2>
        {error && <p className="mensaje-error">{error}</p>}
        <Tabla
          filas={r?.lotes ?? []}
          columnas={[
            { titulo: "Fecha", valor: (l) => fechaCorta(l.fecha) },
            { titulo: "Lote", valor: (l) => l.id_lote },
            { titulo: "Bidón", valor: (l) => l.nro_bidon ?? "—" },
            { titulo: "Entrada (L)", valor: (l) => numero(l.litros_entrada), derecha: true },
            { titulo: "Merma (L)", valor: (l) => (l.estado === "cerrado" ? numero(l.litros_merma) : "—"), derecha: true },
            { titulo: "Minutos", valor: (l) => l.minutos_ciclo ?? "—", derecha: true },
            { titulo: "Envasado", valor: (l) => l.envasado ?? "—" },
            {
              titulo: "Estado",
              valor: (l) => (
                <Estado texto={l.estado === "cerrado" ? "Cerrado" : "Abierto"} tono={l.estado === "cerrado" ? "verde" : "amarillo"} />
              ),
            },
          ]}
        />
      </section>
    </>
  );
}

// ---------- Abrir lote ----------

function AbrirLote({ compras, sugerencia, alAbrir }: { compras: CompraFila[]; sugerencia: string; alAbrir: () => Promise<void> }) {
  const [fecha, setFecha] = useFechaHoy();
  const [idCompra, setIdCompra] = useState("");
  const [nroBidon, setNroBidon] = useState("");
  const [litros, setLitros] = useState("200");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  // Solo compras a las que les queda alcohol; la más antigua primero (primero en entrar, primero en salir)
  const disponibles = compras.filter((c) => c.litros_restantes > 0).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const compraElegida = idCompra || String(disponibles[0]?.id_compra ?? "");

  async function abrir(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    try {
      await enviar("/api/produccion", {
        fecha,
        id_compra: Number(compraElegida),
        nro_bidon: nroBidon || sugerencia,
        litros_entrada: Number(litros),
      });
      setMensaje({ ok: true, texto: `Lote abierto: bidón ${nroBidon || sugerencia}` });
      setNroBidon("");
      setIdCompra("");
      await alAbrir();
    } catch (err) {
      setMensaje({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <section className="panel">
      <h2>
        Abrir lote <small>al posicionar un bidón en la línea</small>
      </h2>
      {disponibles.length === 0 ? (
        <p className="vacio">No hay alcohol a granel disponible. Registre primero una compra.</p>
      ) : (
        <form className="formulario" onSubmit={abrir}>
          <label>
            Fecha
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </label>
          <label>
            Compra de origen
            <select value={compraElegida} onChange={(e) => setIdCompra(e.target.value)} required>
              {disponibles.map((c) => (
                <option key={c.id_compra} value={c.id_compra}>
                  {fechaCorta(c.fecha)} · {numero(c.litros_restantes)} L disponibles
                </option>
              ))}
            </select>
          </label>
          <label>
            N.º de bidón
            <input value={nroBidon} placeholder={sugerencia} onChange={(e) => setNroBidon(e.target.value)} />
          </label>
          <label>
            Litros del bidón
            <input type="number" min="1" step="0.01" value={litros} onChange={(e) => setLitros(e.target.value)} required />
          </label>
          <button className="boton" disabled={!fecha}>
            Abrir lote
          </button>
        </form>
      )}
      {mensaje && <p className={mensaje.ok ? "mensaje-ok" : "mensaje-error"}>{mensaje.texto}</p>}
    </section>
  );
}

// ---------- Lote abierto (fila) ----------

function LoteAbierto({ lote, alCerrar, alAnular }: { lote: LoteFila; alCerrar: () => void; alAnular: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  async function anular() {
    if (!window.confirm(`¿Anular el lote ${lote.id_lote} (bidón ${lote.nro_bidon ?? "sin número"})? Úselo solo si se abrió por error.`)) return;
    try {
      await enviar(`/api/produccion?id_lote=${lote.id_lote}`, {}, "DELETE");
      await alAnular();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }
  return (
    <div className="lote-abierto">
      <div>
        <strong>Bidón {lote.nro_bidon ?? "sin número"}</strong>
        <span>
          lote {lote.id_lote} · abierto el {fechaCorta(lote.fecha)} · {numero(lote.litros_entrada)} L
        </span>
        {error && <span className="mensaje-error">{error}</span>}
      </div>
      <div className="acciones">
        <button className="boton-secundario" onClick={anular}>
          Anular
        </button>
        <button className="boton" onClick={alCerrar}>
          Cerrar lote
        </button>
      </div>
    </div>
  );
}

// ---------- Cerrar lote ----------

type Linea = { id: number; id_producto: string; paquetes: string };

function CerrarLote({
  lote,
  productos,
  alCancelar,
  alCerrar,
}: {
  lote: LoteFila;
  productos: Producto[];
  alCancelar: () => void;
  alCerrar: () => Promise<void>;
}) {
  const siguienteId = useRef(1);
  const [lineas, setLineas] = useState<Linea[]>([{ id: 0, id_producto: String(productos[0]?.id_producto ?? ""), paquetes: "" }]);
  const [merma, setMerma] = useState<string | null>(null); // null = usar la sugerida
  const [minutos, setMinutos] = useState("");
  const [mensaje, setMensaje] = useState<string | null>(null);

  const litrosPorPaquete = (idProducto: string) => {
    const p = productos.find((x) => String(x.id_producto) === idProducto);
    return p ? (p.presentacion_ml * p.unid_por_paquete) / 1000 : 0;
  };
  const envasados = lineas.reduce((s, l) => s + Number(l.paquetes || 0) * litrosPorPaquete(l.id_producto), 0);
  const mermaSugerida = Math.max(0, Math.round((lote.litros_entrada - envasados) * 10) / 10);
  const mermaValor = merma === null ? mermaSugerida : Number(merma || 0);
  const diferencia = lote.litros_entrada - envasados - mermaValor;
  const mermaPct = (mermaValor / lote.litros_entrada) * 100;

  const cambiar = (id: number, campo: "id_producto" | "paquetes", valor: string) =>
    setLineas((ls) => ls.map((l) => (l.id === id ? { ...l, [campo]: valor } : l)));

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    try {
      await enviar(
        "/api/produccion",
        {
          id_lote: lote.id_lote,
          litros_merma: mermaValor,
          minutos_ciclo: minutos === "" ? null : Number(minutos),
          envasado: lineas
            .filter((l) => l.id_producto && l.paquetes)
            .map((l) => ({ id_producto: Number(l.id_producto), paquetes: Number(l.paquetes) })),
        },
        "PATCH"
      );
      await alCerrar();
    } catch (err) {
      setMensaje(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <form className="cerrar-lote" onSubmit={guardar}>
      <h3>
        Cerrar bidón {lote.nro_bidon ?? "sin número"} <small>· {numero(lote.litros_entrada)} L</small>
      </h3>

      <p className="subtitulo-form">¿Qué se envasó?</p>
      {lineas.map((l) => (
        <div className="linea-envasado" key={l.id}>
          <select value={l.id_producto} onChange={(e) => cambiar(l.id, "id_producto", e.target.value)} required>
            {productos.map((p) => (
              <option key={p.id_producto} value={p.id_producto}>
                {p.nombre}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            step="1"
            placeholder="paquetes"
            value={l.paquetes}
            onChange={(e) => cambiar(l.id, "paquetes", e.target.value)}
            required
          />
          <span className="litros-linea">{numero(Number(l.paquetes || 0) * litrosPorPaquete(l.id_producto))} L</span>
          {lineas.length > 1 && (
            <button type="button" className="boton-secundario" onClick={() => setLineas((ls) => ls.filter((x) => x.id !== l.id))}>
              Quitar
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        className="boton-secundario"
        onClick={() =>
          setLineas((ls) => [...ls, { id: siguienteId.current++, id_producto: String(productos[0]?.id_producto ?? ""), paquetes: "" }])
        }
      >
        + Otra presentación
      </button>

      <div className="formulario" style={{ marginTop: 14 }}>
        <label>
          <span>Merma (L) {merma === null && <em>· sugerida</em>}</span>
          <input type="number" min="0" step="0.1" value={merma ?? String(mermaSugerida)} onChange={(e) => setMerma(e.target.value)} />
        </label>
        <label>
          Minutos-hombre del ciclo
          <input type="number" min="1" step="1" placeholder={String(MINUTOS_REFERENCIA)} value={minutos} onChange={(e) => setMinutos(e.target.value)} />
        </label>
      </div>

      <p className={`cuadre ${Math.abs(diferencia) <= 2 && diferencia > -0.01 ? "ok" : "mal"}`}>
        Envasado {numero(envasados)} L + merma {numero(mermaValor)} L ({numero(mermaPct)} %) ={" "}
        {numero(envasados + mermaValor)} de {numero(lote.litros_entrada)} L
        {diferencia > 2 && ` · faltan ${numero(diferencia)} L`}
        {diferencia < -0.01 && ` · sobran ${numero(-diferencia)} L`}
        {mermaPct > MERMA_META * 2 && " · la merma es alta, revise"}
      </p>

      {mensaje && <p className="mensaje-error">{mensaje}</p>}
      <div className="acciones">
        <button type="button" className="boton-secundario" onClick={alCancelar}>
          Cancelar
        </button>
        <button className="boton">Guardar y cerrar lote</button>
      </div>
    </form>
  );
}
