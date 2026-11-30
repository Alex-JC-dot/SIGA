"use client";
// Costos y márgenes — RESPONSABLE: Alex
// No tiene formulario: calcula todo con compras, producción y gastos del mes (ver src/lib/costos.ts).
import { Calculator, Droplet, Factory, Scale, TriangleAlert } from "lucide-react";
import { BarraHorizontal } from "@/components/BarraHorizontal";
import { Indicador } from "@/components/Indicador";
import { Estado, Tabla } from "@/components/Tabla";
import { bs, importe, numero } from "@/lib/formato";
import type { ResumenCostos } from "@/lib/tipos";
import { useDatos } from "@/lib/useDatos";
import { useMesActual } from "@/lib/useHoy";

export default function PaginaCostos() {
  const [mes, setMes] = useMesActual();
  const { datos: c, error } = useDatos<ResumenCostos>(`/api/costos?mes=${mes}`);
  const listo = c && mes && c.mes === mes;

  const perdida = listo ? c.productos.filter((p) => p.margen_paquete < 0) : [];
  const maximoCategoria = listo ? Math.max(...c.categorias.map((x) => x.total), 1) : 1;

  return (
    <>
      <header className="encabezado">
        <h1>Costos y márgenes</h1>
        <label className="selector-mes">
          Mes
          <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
        </label>
      </header>

      {error && <p className="mensaje-error">{error}</p>}

      {listo && c.lotes === 0 && (
        <section className="panel">
          <p className="vacio">No hay lotes cerrados en este mes: todavía no hay costos que calcular.</p>
        </section>
      )}

      {listo && c.lotes > 0 && (
        <>
          <section className="tarjetas">
            <Indicador
              icono={Calculator}
              tono={c.diferencia_informe_pct !== null && Math.abs(c.diferencia_informe_pct) > 10 ? "rojo" : "verde"}
              titulo="Costo por paquete eq. (1 L)"
              valor={bs(c.costo_paquete_eq)}
            >
              informe: {bs(c.costo_paquete_eq_informe)}
              {c.diferencia_informe_pct !== null && ` (${c.diferencia_informe_pct > 0 ? "+" : ""}${numero(c.diferencia_informe_pct)} %)`}
            </Indicador>
            <Indicador icono={Scale} titulo="Costo total del mes" valor={bs(c.costo_total)}>
              alcohol {bs(c.alcohol)} + gastos {bs(c.gastos_negocio)}
            </Indicador>
            <Indicador icono={Droplet} titulo="Litros envasados" valor={`${numero(c.litros_envasados)} L`}>
              = {numero(c.paquetes_equivalentes)} paquetes equivalentes
            </Indicador>
            <Indicador icono={Factory} titulo="Lotes cerrados" valor={`${c.lotes}`}>
              merma total {numero(c.merma_litros)} L (incluida en el costo)
            </Indicador>
          </section>

          {perdida.length > 0 && (
            <ul className="alertas" style={{ marginTop: 0, marginBottom: 16 }}>
              {perdida.map((p) => (
                <li key={p.id_producto}>
                  <TriangleAlert size={16} strokeWidth={2} />
                  <span>
                    <strong>{p.nombre}</strong> se vende por debajo de su costo: cuesta {bs(p.costo_paquete)} el paquete y se vende a{" "}
                    {bs(p.precio)} (pérdida de {bs(-p.margen_paquete)} por paquete). Conviene revisar su precio.
                  </span>
                </li>
              ))}
            </ul>
          )}

          <section className="panel">
            <h2>
              Costo y margen por presentación <small>Bs por paquete</small>
            </h2>
            <Tabla
              filas={c.productos}
              columnas={[
                { titulo: "Presentación", valor: (p) => p.nombre },
                { titulo: "Paquetes", valor: (p) => numero(p.paquetes), derecha: true },
                { titulo: "Alcohol", valor: (p) => importe(p.costo_alcohol / p.paquetes), derecha: true },
                { titulo: "Mano de obra", valor: (p) => importe(p.costo_mano_obra / p.paquetes), derecha: true },
                { titulo: "Envases y otros", valor: (p) => importe(p.costo_otros / p.paquetes), derecha: true },
                { titulo: "Costo", valor: (p) => <strong>{importe(p.costo_paquete)}</strong>, derecha: true },
                { titulo: "Precio", valor: (p) => importe(p.precio), derecha: true },
                { titulo: "Margen", valor: (p) => importe(p.margen_paquete), derecha: true },
                {
                  titulo: "Margen %",
                  valor: (p) => (
                    <Estado
                      texto={`${numero(p.margen_pct)} %`}
                      tono={p.margen_pct < 0 ? "rojo" : p.margen_pct < 10 ? "amarillo" : "verde"}
                    />
                  ),
                },
              ]}
            />
          </section>

          <div className="fila">
            <section className="panel">
              <h2>
                De dónde sale el costo <small>Bs en el mes</small>
              </h2>
              {c.categorias.map((x) => (
                <BarraHorizontal
                  key={x.categoria}
                  etiqueta={x.categoria}
                  valor={x.total}
                  maximo={maximoCategoria}
                  textoValor={importe(x.total)}
                  tono={x.categoria.startsWith("Alcohol") ? "verde" : "azul"}
                />
              ))}
            </section>

            <section className="panel nota-metodo">
              <h2>Cómo se calcula</h2>
              <ul>
                <li>
                  <strong>Alcohol:</strong> el de cada lote cerrado, al precio de su compra más el flete. La merma queda incluida.
                </li>
                <li>
                  <strong>Mano de obra:</strong> se reparte por paquete, porque se paga a destajo por jaba.
                </li>
                <li>
                  <strong>Envases y demás gastos del negocio:</strong> se reparten por litro envasado.
                </li>
                <li>
                  <strong>Gastos del hogar:</strong> no entran.
                </li>
                <li>
                  Paquete equivalente = 12 L. Mismo criterio que el Tablero y el cierre mensual.
                </li>
              </ul>
            </section>
          </div>
        </>
      )}
    </>
  );
}
