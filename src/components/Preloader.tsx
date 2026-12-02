"use client";
// Pantalla de entrada (≈4,4 s), una vez por sesión:
//   1. la página queda desenfocada detrás de un velo azul;
//   2. la botella aparece en su lugar, de borrosa a nítida;
//   3. las letras S·I·G·A aparecen una tras otra (solo se van haciendo visibles);
//   4. las letras se desvanecen en el mismo orden, luego la botella y el subtítulo,
//      y la página vuelve a enfocarse.
// Se salta con un clic o con Esc. Si el equipo pide "reducir movimiento", no se muestra.
// El script de layout.tsx agrega la clase "sin-intro" si ya se vio en esta sesión.
import { useEffect, useState } from "react";
import { LogoSiga } from "./Agua";

export function Preloader() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    try {
      sessionStorage.setItem("siga-intro", "1");
    } catch {
      // sin sessionStorage (modo privado estricto): se muestra igual, no pasa nada
    }
    const saltar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setVisible(false);
    };
    window.addEventListener("keydown", saltar);
    return () => window.removeEventListener("keydown", saltar);
  }, []);

  if (!visible) return null;

  return (
    <div
      className="preloader"
      aria-hidden="true"
      onClick={() => setVisible(false)}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setVisible(false);
      }}
    >
      <div className="preloader-centro">
        <div className="preloader-marca">
          <div className="preloader-gota">
            <LogoSiga tamano={110} />
          </div>
          <div className="preloader-palabra">
            {/* --i = posición de la letra: el CSS la usa para que aparezcan y se desvanezcan en orden */}
            {"SIGA".split("").map((letra, i) => (
              <span key={i} style={{ "--i": i } as React.CSSProperties}>
                {letra}
              </span>
            ))}
          </div>
        </div>
        <p>Sistema de Gestión de Alcohol 96°</p>
      </div>
    </div>
  );
}
