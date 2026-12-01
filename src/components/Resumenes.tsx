"use client";
// Recuadros de indicadores para las pantallas que no los tenían (Ventas, Inventario,
// Cuentas por cobrar y Clientes). Solo leen datos que esas pantallas ya cargan.
import {
  Banknote,
  Boxes,
  CalendarCheck,
  ClipboardCheck,
  CreditCard,
  HandCoins,
  TriangleAlert,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { IconoBidon } from "./Bidon";
import { Indicador } from "./Indicador";
import { bs, numero } from "@/lib/formato";
import type {
  AjusteInventario,
  AntiguedadCliente,
  Cliente,
  CuentaPorCobrar,
  InventarioFila,
  Proveedor,
  SaldoInicialFila,
  VentaFila,
} from "@/lib/tipos";
import { useDatos } from "@/lib/useDatos";
import { useMesActual } from "@/lib/useHoy";

const pct = (parte: number, total: number) => (total > 0 ? `${numero((parte / total) * 100)} %` : "—");

// ---------- Ventas y despachos ----------
export function ResumenVentas({ ventas }: { ventas: VentaFila[] | null }) {
  const [mes] = useMesActual();
  if (!ventas || !mes) return null;
  const delMes = ventas.filter((v) => v.fecha.startsWith(mes));
  const total = delMes.reduce((s, v) => s + v.total, 0);
  const contado = delMes.filter((v) => v.condicion === "contado").reduce((s, v) => s + v.total, 0);
  const credito = total - contado;
  const pendiente = delMes.reduce((s, v) => s + v.saldo, 0);
  const clientes = new Set(delMes.map((v) => v.cliente)).size;

  return (
    <section className="tarjetas">
      <Indicador icono={Banknote} titulo="Ventas del mes" valor={bs(total)}>
        {delMes.length} {delMes.length === 1 ? "venta" : "ventas"}
      </Indicador>
      <Indicador icono={Wallet} titulo="Al contado" valor={bs(contado)}>
        {pct(contado, total)} de lo vendido
      </Indicador>
      <Indicador icono={CreditCard} titulo="A crédito" valor={bs(credito)}>
        falta cobrar {bs(pendiente)}
      </Indicador>
      <Indicador icono={Users} titulo="Clientes atendidos" valor={numero(clientes)}>
        en el mes
      </Indicador>
    </section>
  );
}

// ---------- Inventario ----------
export function ResumenInventario({
  productos,
  alcoholLitros,
  ajustes,
}: {
  productos: InventarioFila[] | undefined;
  alcoholLitros: number | undefined;
  ajustes: AjusteInventario[] | null;
}) {
  const [mes] = useMesActual();
  if (!productos || alcoholLitros === undefined) return null;
  const paquetes = productos.reduce((s, p) => s + p.saldo_paquetes, 0);
  const reponer = productos.filter((p) => p.saldo_paquetes < p.stock_minimo);
  const ajustesMes = (ajustes ?? []).filter((a) => mes && a.fecha.startsWith(mes));
  const diferencia = ajustesMes.reduce((s, a) => s + a.diferencia, 0);

  return (
    <section className="tarjetas">
      <Indicador icono={Boxes} titulo="Paquetes en almacén" valor={numero(paquetes)}>
        {productos.length} presentaciones
      </Indicador>
      <Indicador icono={IconoBidon} titulo="Alcohol a granel" valor={`${numero(alcoholLitros)} L`}>
        ≈ {numero(alcoholLitros / 200)} bidones sin envasar
      </Indicador>
      <Indicador icono={TriangleAlert} tono={reponer.length > 0 ? "rojo" : "celeste"} titulo="Por reponer" valor={numero(reponer.length)}>
        {reponer.length > 0 ? reponer.map((p) => p.nombre.replace("Alcohol 96° ", "")).join(", ") : "todo sobre el mínimo"}
      </Indicador>
      <Indicador icono={ClipboardCheck} titulo="Ajustes del mes" valor={numero(ajustesMes.length)}>
        {ajustesMes.length > 0 ? `diferencia neta ${diferencia > 0 ? "+" : ""}${numero(diferencia)} paq.` : "sin diferencias en el conteo"}
      </Indicador>
    </section>
  );
}

// ---------- Cuentas por cobrar ----------
export function ResumenCobros({
  cuentas,
  antiguedad,
}: {
  cuentas: CuentaPorCobrar[] | null;
  antiguedad: AntiguedadCliente[] | null;
}) {
  if (!cuentas || !antiguedad) return null;
  const total = cuentas.reduce((s, c) => s + c.saldo, 0);
  const vigente = antiguedad.reduce((s, a) => s + a.tramo_0_30, 0);
  const vencido = antiguedad.reduce((s, a) => s + a.tramo_31_60 + a.tramo_mas_60, 0);
  const clientesVencidos = antiguedad.filter((a) => a.tramo_31_60 + a.tramo_mas_60 > 0).length;
  const mayor = [...cuentas].sort((a, b) => b.saldo - a.saldo)[0];

  return (
    <section className="tarjetas">
      <Indicador icono={HandCoins} titulo="Total por cobrar" valor={bs(total)}>
        {cuentas.length} clientes con saldo
      </Indicador>
      <Indicador icono={CalendarCheck} titulo="Al día (0–30 días)" valor={bs(vigente)}>
        {pct(vigente, total)} del total
      </Indicador>
      <Indicador icono={TriangleAlert} tono={vencido > 0 ? "rojo" : "celeste"} titulo="Vencido (+30 días)" valor={bs(vencido)}>
        {clientesVencidos} {clientesVencidos === 1 ? "cliente" : "clientes"} con saldo vencido
      </Indicador>
      <Indicador icono={Users} titulo="Mayor deudor" valor={mayor ? bs(mayor.saldo) : "—"}>
        {mayor ? mayor.cliente : "nadie debe"}
      </Indicador>
    </section>
  );
}

// ---------- Clientes y proveedores ----------
export function ResumenClientes() {
  const { datos: clientes } = useDatos<Cliente[]>("/api/clientes");
  const { datos: proveedores } = useDatos<Proveedor[]>("/api/proveedores");
  const { datos: saldos } = useDatos<SaldoInicialFila[]>("/api/clientes/saldo-inicial");
  if (!clientes || !proveedores || !saldos) return null;
  const mayoristas = clientes.filter((c) => c.tipo === "mayorista").length;
  const credito = clientes.reduce((s, c) => s + c.limite_credito, 0);
  const deudas = saldos.reduce((s, x) => s + x.saldo, 0);

  return (
    <section className="tarjetas">
      <Indicador icono={Users} titulo="Clientes" valor={numero(clientes.length)}>
        {mayoristas} mayoristas · {clientes.length - mayoristas} minoristas
      </Indicador>
      <Indicador icono={CreditCard} titulo="Crédito otorgado" valor={bs(credito)}>
        suma de los límites de crédito
      </Indicador>
      <Indicador icono={Truck} titulo="Proveedores" valor={numero(proveedores.length)}>
        alcohol, envases y otros
      </Indicador>
      <Indicador icono={HandCoins} titulo="Deudas anteriores" valor={bs(deudas)}>
        por cobrar de antes del sistema
      </Indicador>
    </section>
  );
}
