"use client";
// Gastos — RESPONSABLE: Alex
// El destino (negocio / hogar) es obligatorio: separa ambas economías (problema P3 del informe).
import { useState, type FormEvent } from "react";
import { Briefcase, House, Receipt } from "lucide-react";
import { BarraHorizontal } from "@/components/BarraHorizontal";
import { Indicador } from "@/components/Indicador";
import { Estado, Tabla } from "@/components/Tabla";
import { CATEGORIAS_GASTO, type DestinoGasto } from "@/lib/catalogos";
import { bs, fechaCorta, importe, numero } from "@/lib/formato";
import type { GastoFila } from "@/lib/tipos";
import { enviar, useDatos } from "@/lib/useDatos";
import { useFechaHoy, useMesActual } from "@/lib/useHoy";

export default function PaginaGastos() {
  const [mes, setMes] = useMesActual();
  const { datos: gastos, error, recargar } = useDatos<GastoFila[]>(`/api/gastos?mes=${mes}`);

  const lista = mes ? (gastos ?? []) : [];
  const negocio = lista.filter((g) => g.destino === "negocio").reduce((s, g) => s + g.importe, 0);
  const hogar = lista.filter((g) => g.destino === "hogar").reduce((s, g) => s + g.importe, 0);
  const total = negocio + hogar;

  // Totales por categoría (para las barras)
  const porCategoria = Object.entries(
    lista.reduce<Record<string, { total: number; destino: DestinoGasto }>>((acc, g) => {
      acc[g.categoria] ??= { total: 0, destino: g.destino };
      acc[g.categoria].total += g.importe;
      return acc;
    }, {})
  ).sort((a, b) => b[1].total - a[1].total);
  const maximo = porCategoria[0]?.[1].total ?? 0;

  async function borrar(g: GastoFila) {
    if (!window.confirm(`¿Borrar el gasto "${g.concepto ?? g.categoria}" de ${bs(g.importe)}?`)) return;
    try {
      await enviar(`/api/gastos?id_gasto=${g.id_gasto}`, {}, "DELETE");
      await recargar();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <>
      <header className="encabezado">
        <h1>Gastos</h1>
        <label className="selector-mes">
          Mes
          <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
        </label>
      </header>

      <section className="tarjetas">
        <Indicador icono={Briefcase} titulo="Gastos del negocio" valor={bs(negocio)}>
          entran al costo y al resultado del mes
        </Indicador>
        <Indicador icono={House} tono="rojo" titulo="Gastos del hogar" valor={bs(hogar)}>
          {total > 0 ? `${numero((hogar / total) * 100)} % de lo gastado · no entran al costo` : "no entran al costo"}
        </Indicador>
        <Indicador icono={Receipt} tono="verde" titulo="Total gastado" valor={bs(total)}>
          {lista.length} registros en el mes
        </Indicador>
      </section>

      <NuevoGasto alGuardar={recargar} />

      <div className="fila">
        <section className="panel">
          <h2>
            Gastos del mes <small>{lista.length} registros</small>
          </h2>
          {error && <p className="mensaje-error">{error}</p>}
          <Tabla
            filas={lista}
            vacio="No hay gastos registrados en este mes"
            columnas={[
              { titulo: "Fecha", valor: (g) => fechaCorta(g.fecha) },
              { titulo: "Categoría", valor: (g) => g.categoria },
              { titulo: "Concepto", valor: (g) => g.concepto ?? "—" },
              { titulo: "Importe (Bs)", valor: (g) => importe(g.importe), derecha: true },
              {
                titulo: "Destino",
                valor: (g) => <Estado texto={g.destino === "negocio" ? "Negocio" : "Hogar"} tono={g.destino === "negocio" ? "verde" : "rojo"} />,
              },
              {
                titulo: "",
                valor: (g) => (
                  <button className="boton-mini" onClick={() => borrar(g)} title="Borrar gasto">
                    Borrar
                  </button>
                ),
              },
            ]}
          />
        </section>

        <section className="panel">
          <h2>
            Por categoría <small>Bs</small>
          </h2>
          {porCategoria.length === 0 && <p className="vacio">Sin datos</p>}
          {porCategoria.map(([categoria, c]) => (
            <BarraHorizontal
              key={categoria}
              etiqueta={categoria}
              valor={c.total}
              maximo={maximo}
              textoValor={importe(c.total)}
              tono={c.destino === "hogar" ? "rojo" : "azul"}
            />
          ))}
        </section>
      </div>
    </>
  );
}

function NuevoGasto({ alGuardar }: { alGuardar: () => Promise<void> }) {
  const [fecha, setFecha] = useFechaHoy();
  const [destino, setDestino] = useState<DestinoGasto>("negocio");
  const [categoria, setCategoria] = useState<string>(CATEGORIAS_GASTO.negocio[0]);
  const [concepto, setConcepto] = useState("");
  const [monto, setMonto] = useState("");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  function cambiarDestino(d: DestinoGasto) {
    setDestino(d);
    setCategoria(CATEGORIAS_GASTO[d][0]);
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    try {
      await enviar("/api/gastos", { fecha, destino, categoria, concepto, importe: Number(monto) });
      setMensaje({ ok: true, texto: `Gasto ${destino === "negocio" ? "del negocio" : "del hogar"} registrado: ${bs(Number(monto))}` });
      setConcepto("");
      setMonto("");
      await alGuardar();
    } catch (err) {
      setMensaje({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <section className="panel">
      <h2>Registrar gasto</h2>
      <form className="formulario" onSubmit={guardar}>
        <div className="campo">
          <span>¿De quién es el gasto?</span>
          <div className="selector-destino" role="radiogroup" aria-label="Destino del gasto">
            {(["negocio", "hogar"] as const).map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={destino === d}
                className={destino === d ? `activo ${d}` : undefined}
                onClick={() => cambiarDestino(d)}
              >
                {d === "negocio" ? "Negocio" : "Hogar"}
              </button>
            ))}
          </div>
        </div>
        <label>
          Fecha
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </label>
        <label>
          Categoría
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {CATEGORIAS_GASTO[destino].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Concepto
          <input value={concepto} placeholder="ej. luz de noviembre" onChange={(e) => setConcepto(e.target.value)} />
        </label>
        <label>
          Importe (Bs)
          <input type="number" min="0.01" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} required />
        </label>
        <button className="boton" disabled={!fecha}>
          Registrar gasto
        </button>
      </form>
      {mensaje && <p className={mensaje.ok ? "mensaje-ok" : "mensaje-error"}>{mensaje.texto}</p>}
    </section>
  );
}
