"use client";
// Tablero principal (Figura 5 del informe).
import { Estado, Tabla } from "@/components/Tabla";
import { bs, fechaCorta, importe, numero } from "@/lib/formato";
import type { Tablero } from "@/lib/tipos";
import { useDatos } from "@/lib/useDatos";

export default function PaginaTablero() {
  const { datos: t, error } = useDatos<Tablero>("/api/tablero");

  return (
    <>
      <header className="encabezado">
        <h1>Tablero del mes{t ? ` — ${t.mes}` : ""}</h1>
        <span className="info">Usuario: propietaria · {t ? `Registros del mes: ${t.registrosMes}` : "Cargando…"}</span>
      </header>

      {error && <p className="mensaje-error">No se pudo cargar el tablero: {error}</p>}

      {t && (
        <>
          <section className="tarjetas">
            <div className="tarjeta">
              <span className="titulo">Bidones procesados</span>
              <span className="valor">{numero(t.bidones.procesados)}</span>
              <span className="detalle">
                {numero(t.bidones.porcentaje)} % de la capacidad ({t.bidones.capacidad} bidones/mes)
              </span>
            </div>
            <div className="tarjeta dorado">
              <span className="titulo">Ventas del mes</span>
              <span className="valor">{bs(t.ventas.total)}</span>
              <span className="detalle">
                {t.ventas.numero} ventas · {numero(t.ventas.paquetes)} paquetes
              </span>
            </div>
            <div className="tarjeta">
              <span className="titulo">Costo unitario</span>
              <span className="valor">{bs(t.costo.unitario)}</span>
              <span className="detalle">por paquete equivalente de 1 litro</span>
            </div>
            <div className="tarjeta rojo">
              <span className="titulo">Por cobrar</span>
              <span className="valor">{bs(t.porCobrar.total)}</span>
              <span className="detalle">{t.porCobrar.clientesVencidos} clientes con saldo vencido</span>
            </div>
          </section>

          <div className="fila">
            <section className="panel">
              <h2>
                Últimos movimientos registrados <small>los más recientes de cada tipo</small>
              </h2>
              <Tabla
                filas={t.movimientos}
                columnas={[
                  { titulo: "Fecha", valor: (m) => fechaCorta(m.fecha) },
                  { titulo: "Tipo", valor: (m) => m.tipo },
                  { titulo: "Detalle", valor: (m) => m.detalle },
                  { titulo: "Cantidad", valor: (m) => m.cantidad, derecha: true },
                  { titulo: "Importe (Bs)", valor: (m) => importe(m.importe), derecha: true },
                  { titulo: "Estado", valor: (m) => <Estado texto={m.estado} tono={m.tono} /> },
                ]}
              />
            </section>

            <section className="panel">
              <h2>
                Inventario por presentación <small>paquetes</small>
              </h2>
              {t.inventario.map((p) => {
                const maximo = Math.max(...t.inventario.map((x) => Math.max(x.saldo_paquetes, x.stock_minimo)), 1);
                const bajo = p.saldo_paquetes < p.stock_minimo;
                return (
                  <div className="barra-fila" key={p.id_producto}>
                    <span>{p.nombre.replace("Alcohol 96° ", "").replace(" 1 litro", "")}</span>
                    <div className="barra">
                      <div className={bajo ? "bajo" : undefined} style={{ width: `${(p.saldo_paquetes / maximo) * 100}%` }} />
                    </div>
                    <span className="cifra">{numero(p.saldo_paquetes)}</span>
                  </div>
                );
              })}
              <div className="barra-fila" style={{ marginTop: 16 }}>
                <span>Alcohol 96° granel</span>
                <div className="barra">
                  <div className="dorado" style={{ width: `${Math.min(t.alcohol.litros / 10000, 1) * 100}%` }} />
                </div>
                <span className="cifra">{numero(t.alcohol.litros)} L</span>
              </div>

              {t.alertas.length > 0 && (
                <div className="alertas">
                  <strong>Alertas:</strong>
                  {t.alertas.join(" · ")}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
