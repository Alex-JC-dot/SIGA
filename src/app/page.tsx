"use client";
// Tablero principal (Figura 5 del informe), con el estilo acuático.
import {
  Banknote,
  Calculator,
  CalendarDays,
  Droplet,
  Factory,
  HandCoins,
  ShoppingCart,
  TriangleAlert,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { Burbujas, LogoGota, NivelLiquido, Olas, Rayos } from "@/components/Agua";
import { AguaOndas } from "@/components/AguaOndas";
import { GraficoVentas } from "@/components/GraficoVentas";
import { Estado, Tabla } from "@/components/Tabla";
import { bs, fechaCorta, importe, numero } from "@/lib/formato";
import type { Movimiento, Tablero } from "@/lib/tipos";
import { useDatos } from "@/lib/useDatos";

const ICONO_TIPO: Record<Movimiento["tipo"], LucideIcon> = {
  Venta: ShoppingCart,
  Producción: Factory,
  Compra: Truck,
  Cobro: HandCoins,
};

export default function PaginaTablero() {
  const { datos: t, error } = useDatos<Tablero>("/api/tablero");

  return (
    <>
      <section className="hero">
        {/* Superficie del agua con sol (se funde hacia abajo con el agua profunda del fondo) */}
        <AguaOndas imagen="/fondos/encabezado.webp" className="hero-agua" gotasCadaMs={2600} perturbacion={0.045} />
        <div className="hero-velo" />
        <Rayos />
        <Burbujas />
        <div className="hero-contenido">
          <div>
            <span className="hero-etiqueta">
              <CalendarDays size={15} strokeWidth={1.8} /> {t ? t.mes : "…"}
            </span>
            <h1>Tablero del mes</h1>
            <p>Envasado, ventas y cobranza de Alcohol 96 grados</p>
          </div>
          <span className="hero-meta">{t ? `${t.registrosMes} registros este mes · Usuario: propietaria` : ""}</span>
        </div>
        <Olas
          alto={110}
          capas={[
            { color: "rgba(143,211,245,0.18)", amplitud: 14, nivel: 34, duracion: 22 },
            { color: "rgba(27,75,155,0.32)", amplitud: 12, nivel: 52, duracion: 15, inversa: true },
            { color: "rgba(8,28,60,0.45)", amplitud: 10, nivel: 70, duracion: 11 },
          ]}
        />
      </section>

      {error && <p className="mensaje-error">No se pudo cargar el tablero: {error}</p>}

      {!t && !error && (
        <div className="cargando">
          <LogoGota tamano={64} />
          <span>Cargando datos…</span>
        </div>
      )}

      {t && (
        <>
          <section className="tarjetas">
            <div className="tarjeta tarjeta-nivel">
              <NivelLiquido porcentaje={t.bidones.porcentaje} etiqueta="capacidad" />
              <div>
                <span className="titulo">Bidones procesados</span>
                <span className="valor">{numero(t.bidones.procesados)}</span>
                <span className="detalle">de {t.bidones.capacidad} bidones/mes</span>
              </div>
            </div>

            <Tarjeta icono={Banknote} tono="verde" titulo="Ventas del mes" valor={bs(t.ventas.total)}>
              {t.ventas.numero} ventas · {numero(t.ventas.paquetes)} paquetes
            </Tarjeta>

            <Tarjeta icono={Calculator} tono="celeste" titulo="Costo unitario" valor={bs(t.costo.unitario)}>
              por paquete equivalente de 1 litro
            </Tarjeta>

            <Tarjeta icono={HandCoins} tono="rojo" titulo="Por cobrar" valor={bs(t.porCobrar.total)}>
              <TriangleAlert size={13} strokeWidth={2} /> {t.porCobrar.clientesVencidos} clientes con saldo vencido
            </Tarjeta>
          </section>

          <div className="fila">
            <section className="panel">
              <h2>
                Ventas diarias <small>últimos 30 días · Bs</small>
              </h2>
              <GraficoVentas datos={t.ventasDiarias} />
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
                    <div className="barra" title={`Mínimo: ${p.stock_minimo} paquetes`}>
                      <div className={bajo ? "bajo" : undefined} style={{ width: `${(p.saldo_paquetes / maximo) * 100}%` }} />
                      <i className="barra-minimo" style={{ left: `${(p.stock_minimo / maximo) * 100}%` }} />
                    </div>
                    <span className="cifra">{numero(p.saldo_paquetes)}</span>
                  </div>
                );
              })}
              <p className="leyenda-minimo">
                <i /> stock mínimo
              </p>

              <div className="granel">
                <Droplet size={22} strokeWidth={1.8} />
                <div>
                  <strong>{numero(t.alcohol.litros)} L</strong>
                  <span>alcohol 96° a granel · alcanza para {Math.floor(t.alcohol.dias)} días</span>
                </div>
              </div>

              {t.alertas.length > 0 && (
                <ul className="alertas">
                  {t.alertas.map((a) => (
                    <li key={a}>
                      <TriangleAlert size={16} strokeWidth={2} />
                      <span>{a.charAt(0).toUpperCase() + a.slice(1)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="panel">
            <h2>
              Últimos movimientos registrados <small>los más recientes de cada tipo</small>
            </h2>
            <Tabla
              filas={t.movimientos}
              columnas={[
                { titulo: "Fecha", valor: (m) => fechaCorta(m.fecha) },
                {
                  titulo: "Tipo",
                  valor: (m) => {
                    const Icono = ICONO_TIPO[m.tipo];
                    return (
                      <span className={`tipo tipo-${m.tipo === "Producción" ? "produccion" : m.tipo.toLowerCase()}`}>
                        <Icono size={14} strokeWidth={2} /> {m.tipo}
                      </span>
                    );
                  },
                },
                { titulo: "Detalle", valor: (m) => m.detalle },
                { titulo: "Cantidad", valor: (m) => m.cantidad, derecha: true },
                { titulo: "Importe (Bs)", valor: (m) => importe(m.importe), derecha: true },
                { titulo: "Estado", valor: (m) => <Estado texto={m.estado} tono={m.tono} /> },
              ]}
            />
          </section>
        </>
      )}
    </>
  );
}

function Tarjeta({
  icono: Icono,
  tono,
  titulo,
  valor,
  children,
}: {
  icono: LucideIcon;
  tono: "verde" | "celeste" | "rojo";
  titulo: string;
  valor: string;
  children: React.ReactNode;
}) {
  const colorOla = { verde: "rgba(106,176,35,0.24)", celeste: "rgba(95,180,229,0.24)", rojo: "rgba(229,72,77,0.24)" }[tono];
  return (
    <div className={`tarjeta tarjeta-${tono}`}>
      <span className="tarjeta-icono">
        <Icono size={20} strokeWidth={1.8} />
      </span>
      <span className="titulo">{titulo}</span>
      <span className="valor">{valor}</span>
      <span className="detalle">{children}</span>
      <Olas alto={34} className="tarjeta-ola" capas={[{ color: colorOla, amplitud: 14, nivel: 45, duracion: 16 }]} />
    </div>
  );
}
