"use client";
// Marco de la aplicación: menú lateral + contenido + barra de estado.
// En /login no se muestra el menú: solo la pantalla de acceso.
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { MenuLateral } from "./MenuLateral";

export function Marco({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  if (ruta === "/login") return <>{children}</>;
  return (
    <div className="ventana">
      <MenuLateral />
      <main className="contenido">{children}</main>
      <footer className="barra-estado">
        <span>Base de datos local con respaldo semanal en memoria externa</span>
        <span>Prototipo desarrollado para el emprendimiento — Proyecto Final IND-210</span>
      </footer>
    </div>
  );
}
