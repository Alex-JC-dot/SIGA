"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  Calculator,
  CircleUserRound,
  Factory,
  FileText,
  HandCoins,
  LayoutDashboard,
  Receipt,
  ShoppingCart,
  Truck,
  Users,
  Vault,
  type LucideIcon,
} from "lucide-react";
import { Burbujas, LogoGota, Olas } from "./Agua";

type Opcion = { href: string; icono: LucideIcon; texto: string };

// Menú de la Figura 5, agrupado por secciones. Se agregaron "Gastos" (destino negocio/hogar)
// y "Cierre de caja" (módulo de Moises).
const GRUPOS: { titulo?: string; opciones: Opcion[] }[] = [
  { opciones: [{ href: "/", icono: LayoutDashboard, texto: "Tablero" }] },
  {
    titulo: "Operación",
    opciones: [
      { href: "/compras", icono: Truck, texto: "Compras de alcohol" },
      { href: "/produccion", icono: Factory, texto: "Producción y envasado" },
      { href: "/ventas", icono: ShoppingCart, texto: "Ventas y despachos" },
      { href: "/inventario", icono: Boxes, texto: "Inventario" },
    ],
  },
  {
    titulo: "Finanzas",
    opciones: [
      { href: "/cobros", icono: HandCoins, texto: "Cuentas por cobrar" },
      { href: "/cierre", icono: Vault, texto: "Cierre de caja" },
      { href: "/costos", icono: Calculator, texto: "Costos y márgenes" },
      { href: "/gastos", icono: Receipt, texto: "Gastos" },
      { href: "/reportes", icono: FileText, texto: "Reportes" },
    ],
  },
  { titulo: "Catálogos", opciones: [{ href: "/clientes-proveedores", icono: Users, texto: "Clientes y proveedores" }] },
];

export function MenuLateral() {
  const ruta = usePathname();
  return (
    <nav className="menu">
      <div className="marca">
        <LogoGota tamano={42} />
        <div>
          <strong>SIGA</strong>
          <span>Alcohol 96 grados · Sucre</span>
        </div>
      </div>

      <div className="menu-grupos">
        {GRUPOS.map((g, i) => (
          <div key={i} className="menu-grupo">
            {g.titulo && <span className="menu-titulo">{g.titulo}</span>}
            <ul>
              {g.opciones.map(({ href, icono: Icono, texto }) => (
                <li key={href}>
                  <Link href={href} className={ruta === href ? "activo" : undefined} aria-current={ruta === href ? "page" : undefined}>
                    <Icono size={18} strokeWidth={1.8} />
                    {texto}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="menu-pie">
        <Burbujas cantidad={6} />
        <Olas
          alto={110}
          capas={[
            { color: "rgba(95,180,229,0.26)", amplitud: 10, nivel: 28, duracion: 18 },
            { color: "rgba(47,111,181,0.5)", amplitud: 8, nivel: 46, duracion: 13, inversa: true },
            { color: "rgba(4,13,32,0.92)", amplitud: 7, nivel: 64, duracion: 10 },
          ]}
        />
        <div className="usuario">
          <CircleUserRound size={30} strokeWidth={1.5} />
          <div>
            <strong>Propietaria</strong>
            <span>Administración</span>
          </div>
        </div>
      </div>
    </nav>
  );
}
