"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Menú lateral de la Figura 5. Se agregó "Gastos" para registrar el destino negocio/hogar.
const OPCIONES = [
  { href: "/", icono: "▦", texto: "Tablero" },
  { href: "/compras", icono: "↓", texto: "Compras de alcohol" },
  { href: "/produccion", icono: "⚙", texto: "Producción y envasado" },
  { href: "/ventas", icono: "↑", texto: "Ventas y despachos" },
  { href: "/inventario", icono: "▣", texto: "Inventario" },
  { href: "/cobros", icono: "§", texto: "Cuentas por cobrar" },
  { href: "/cierre", icono: "◫", texto: "Cierre de caja" },
  { href: "/costos", icono: "Bs", texto: "Costos y márgenes" },
  { href: "/gastos", icono: "◧", texto: "Gastos" },
  { href: "/reportes", icono: "▤", texto: "Reportes" },
  { href: "/clientes-proveedores", icono: "⌂", texto: "Clientes y proveedores" },
];

export function MenuLateral() {
  const ruta = usePathname();
  return (
    <nav className="menu">
      <div className="marca">
        <strong>SIGA</strong>
        <span>Alcohol 96 grados · Sucre</span>
      </div>
      <ul>
        {OPCIONES.map((o) => (
          <li key={o.href}>
            <Link href={o.href} className={ruta === o.href ? "activo" : undefined}>
              <span className="icono">{o.icono}</span>
              {o.texto}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
