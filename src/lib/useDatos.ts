"use client";
// Hook compartido para que las pantallas lean datos de /api/... y los recarguen
// después de guardar algo.
//
//   const { datos, error, recargar } = useDatos<Compra[]>("/api/compras");
import { useCallback, useEffect, useState } from "react";

export function useDatos<T>(url: string) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      const r = await fetch(url, { cache: "no-store" });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error ?? `Error ${r.status}`);
      setDatos(json as T);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [url]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial de datos desde la API
    void recargar();
  }, [recargar]);

  return { datos, error, recargar };
}

/** Envía datos a una ruta de la API. Lanza un Error con el mensaje del servidor si falla. */
export async function enviar<T = unknown>(url: string, cuerpo: unknown, metodo = "POST"): Promise<T> {
  const r = await fetch(url, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json.error ?? `Error ${r.status}`);
  return json as T;
}
