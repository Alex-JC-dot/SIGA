import type { Metadata } from "next";
import { MenuLateral } from "@/components/MenuLateral";
import { AguaOndas } from "@/components/AguaOndas";
import { Preloader } from "@/components/Preloader";
import "./globals.css";

export const metadata: Metadata = {
  title: "SIGA 1.0 — Sistema de Gestión de Alcohol 96°",
  description: "Sistema de registro e inventario del emprendimiento Alcohol 96 grados",
};

// Se ejecuta antes de pintar la página: si la intro ya se vio en esta sesión,
// marca <html class="sin-intro"> y el CSS la oculta sin que alcance a parpadear.
const SALTAR_INTRO = `try{if(sessionStorage.getItem("siga-intro"))document.documentElement.classList.add("sin-intro")}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SALTAR_INTRO }} />
      </head>
      <body>
        <Preloader />
        {/* Fondo del área de trabajo: agua profunda con ondas al pasar el mouse + velo oscuro */}
        <div className="fondo-app" aria-hidden="true">
          <AguaOndas imagen="/fondos/fondo.webp" gotasCadaMs={7000} perturbacion={0.03} />
          <div className="fondo-velo" />
        </div>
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
