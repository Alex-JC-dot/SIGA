import type { Metadata } from "next";
import { MenuLateral } from "@/components/MenuLateral";
import "./globals.css";

export const metadata: Metadata = {
  title: "SIGA 1.0 — Sistema de Gestión de Alcohol 96°",
  description: "Sistema de registro e inventario del emprendimiento Alcohol 96 grados",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>
        <div className="ventana">
          <MenuLateral />
          <main className="contenido">{children}</main>
          <footer className="barra-estado">
            <span>Base de datos local con respaldo semanal en memoria externa</span>
            <span>Prototipo desarrollado para el emprendimiento — Proyecto Final IND-210</span>
          </footer>
        </div>
      </body>
    </html>
  );
}
