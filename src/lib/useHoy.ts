"use client";
// Fecha / mes de hoy para inicializar formularios.
// Se asignan después de montar (no durante el render): leer la hora actual al renderizar
// rompe la compilación de Next ("unstable value new Date()").
import { useEffect, useState } from "react";
import { hoy } from "./formato";

/** [fecha 'YYYY-MM-DD', cambiarFecha]. Empieza vacía y se llena con hoy al montar. */
export function useFechaHoy() {
  const [fecha, setFecha] = useState("");
  useEffect(() => {
    let cancelado = false;
    queueMicrotask(() => {
      if (!cancelado) setFecha(hoy());
    });
    return () => {
      cancelado = true;
    };
  }, []);
  return [fecha, setFecha] as const;
}

/** [mes 'YYYY-MM', cambiarMes]. Empieza vacío y se llena con el mes actual al montar. */
export function useMesActual() {
  const [mes, setMes] = useState("");
  useEffect(() => {
    let cancelado = false;
    queueMicrotask(() => {
      if (!cancelado) setMes(hoy().slice(0, 7));
    });
    return () => {
      cancelado = true;
    };
  }, []);
  return [mes, setMes] as const;
}
