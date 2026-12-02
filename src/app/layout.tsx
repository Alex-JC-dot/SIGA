import type { Metadata } from "next";
import { Marco } from "@/components/Marco";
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
        <Marco>{children}</Marco>
      </body>
    </html>
  );
}
