"use client";
// Tablero principal (Figura 5 del informe): resumen del mes.
import { Calculator, CalendarDays, Factory, HandCoins, ShoppingCart, TriangleAlert, Truck, type LucideIcon } from "lucide-react";
import { LogoSiga } from "@/components/Agua";
import { Bidon, IconoBidon } from "@/components/Bidon";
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

  if (error) return <p className="mensaje-error">No se pudo cargar el tablero: {error}</p>;
  if (!t) {
    return (
      <div className="cargando">
        <LogoSiga tamano={76} />
        <span>Cargando datos…</span>
      </div>
    );
  }

  return (
    <>
      {/* ---------- Bienvenida + bidón de capacidad ---------- */}
      <section className="bienvenida">
        <div className="bienvenida-texto">
          <span className="etiqueta-mes">
            <CalendarDays size={14} strokeWidth={2} /> {t.mes}
          </span>
          <h1>Hola, bienvenida</h1>
          <p>Así va el envasado, las ventas y la cobranza de Alcohol 96 grados este mes.</p>
          <div className="chips">
            <span>{t.registrosMes} registros este mes</span>
            <span>Usuario: propietaria</span>
          </div>
        </div>
        <div className="bienvenida-bidon">
          <Bidon nivel={t.bidones.porcentaje} ancho={104} etiqueta={`${Math.round(t.bidones.porcentaje)} % de la capacidad`} />
          <div>
            <span className="titulo">Bidones procesados</span>
            <strong>{numero(t.bidones.procesados)}</strong>
            <span className="detalle">de {t.bidones.capacidad} por mes</span>
            <span className="capacidad">{numero(t.bidones.porcentaje)} % de la capacidad</span>
          </div>
        </div>
      </section>

      {/* ---------- Indicadores ---------- */}
      <section className="tarjetas tarjetas-3">
        <div className="tarjeta tarjeta-destacada">
          <span className="titulo">Ventas del mes</span>
          <span className="valor">{bs(t.ventas.total)}</span>
          <span className="detalle">
            {t.ventas.numero} ventas · {numero(t.ventas.paquetes)} paquetes
          </span>
          <MiniLinea valores={t.ventasDiarias.map((d) => d.total)} />
        </div>

        <Tarjeta icono={Calculator} titulo="Costo unitario" valor={bs(t.costo.unitario)}>
          por paquete equivalente de 1 litro
        </Tarjeta>

        <Tarjeta icono={HandCoins} titulo="Por cobrar" valor={bs(t.porCobrar.total)} alerta={t.porCobrar.clientesVencidos > 0}>
          {t.porCobrar.clientesVencidos > 0 && <TriangleAlert size={13} strokeWidth={2} />}
          {t.porCobrar.clientesVencidos} clientes con saldo vencido
        </Tarjeta>
      </section>

      {/* ---------- Gráfico e inventario ---------- */}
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
                <span className={bajo ? "cifra texto-rojo" : "cifra"}>{numero(p.saldo_paquetes)}</span>
              </div>
            );
          })}
          <p className="leyenda-minimo">
            <i /> stock mínimo
          </p>

          <div className="granel">
            <span className="granel-icono">
              <IconoBidon size={22} strokeWidth={1.8} />
            </span>
            <div>
              <strong>{numero(t.alcohol.litros)} L</strong>
              <span>
                alcohol 96° a granel · ≈ {numero(t.alcohol.litros / 200)} bidones · alcanza para {Math.floor(t.alcohol.dias)} días
              </span>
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

      {/* ---------- Movimientos ---------- */}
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
                  <span className="tipo">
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
  );
}

function Tarjeta({
  icono: Icono,
  titulo,
  valor,
  alerta = false,
  children,
}: {
  icono: LucideIcon;
  titulo: string;
  valor: string;
  alerta?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={alerta ? "tarjeta tarjeta-rojo" : "tarjeta"}>
      <span className="tarjeta-icono">
        <Icono size={20} strokeWidth={1.8} />
      </span>
      <span className="titulo">{titulo}</span>
      <span className="valor">{valor}</span>
      <span className="detalle">{children}</span>
    </div>
  );
}

/** Línea pequeña de tendencia (sin ejes) para la tarjeta destacada. */
function MiniLinea({ valores }: { valores: number[] }) {
  if (valores.length < 2) return null;
  const max = Math.max(...valores, 1);
  const puntos = valores.map((v, i) => `${(i / (valores.length - 1)) * 100},${36 - (v / max) * 32}`).join(" ");
  return (
    <svg className="mini-linea" viewBox="0 0 100 38" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={puntos} />
    </svg>
  );
}
