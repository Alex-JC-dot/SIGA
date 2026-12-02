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
  LogOut,
  Receipt,
  ShoppingCart,
  Users,
  Vault,
} from "lucide-react";
import type { ComponentType } from "react";
import { LogoSiga } from "./Agua";
import { IconoBidon } from "./Bidon";

type Opcion = { href: string; icono: ComponentType<{ size?: number; strokeWidth?: number }>; texto: string };

// Menú de la Figura 5, agrupado por secciones. Se agregaron "Gastos" (destino negocio/hogar)
// y "Cierre de caja".
const GRUPOS: { titulo?: string; opciones: Opcion[] }[] = [
  { opciones: [{ href: "/", icono: LayoutDashboard, texto: "Tablero" }] },
  {
    titulo: "Operación",
    opciones: [
      { href: "/compras", icono: IconoBidon, texto: "Compras de alcohol" },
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

async function cerrarSesion() {
  await fetch("/api/sesion", { method: "DELETE" }).catch(() => {});
  window.location.href = "/login";
}

export function MenuLateral() {
  const ruta = usePathname();
  return (
    <nav className="menu">
      <div className="marca">
        <LogoSiga tamano={58} />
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

      <div className="usuario">
        <span className="usuario-avatar">
          <CircleUserRound size={22} strokeWidth={1.6} />
        </span>
        <div>
          <strong>Propietaria</strong>
          <span>Administración</span>
        </div>
        <button type="button" className="boton-salir" onClick={cerrarSesion} title="Cerrar sesión" aria-label="Cerrar sesión">
          <LogOut size={18} strokeWidth={1.8} />
        </button>
      </div>
    </nav>
  );
}
