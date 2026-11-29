// Tabla reutilizable para listar registros.
//
//   <Tabla
//     filas={compras}
//     columnas={[
//       { titulo: "Fecha", valor: (c) => fechaCorta(c.fecha) },
//       { titulo: "Litros", valor: (c) => numero(c.litros), derecha: true },
//     ]}
//   />
import type { ReactNode } from "react";

export type Columna<T> = {
  titulo: string;
  valor: (fila: T) => ReactNode;
  derecha?: boolean;
};

export function Tabla<T>({ filas, columnas, vacio = "Sin registros" }: { filas: T[]; columnas: Columna<T>[]; vacio?: string }) {
  return (
    <table className="tabla">
      <thead>
        <tr>
          {columnas.map((c) => (
            <th key={c.titulo} className={c.derecha ? "der" : undefined}>
              {c.titulo}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.length === 0 && (
          <tr>
            <td colSpan={columnas.length} className="vacio">
              {vacio}
            </td>
          </tr>
        )}
        {filas.map((f, i) => (
          <tr key={i}>
            {columnas.map((c) => (
              <td key={c.titulo} className={c.derecha ? "der" : undefined}>
                {c.valor(f)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Etiqueta de estado de color (Crédito, Cerrado, Vencido…). */
export function Estado({ texto, tono }: { texto: string; tono: "verde" | "amarillo" | "rojo" | "gris" }) {
  return <span className={`estado ${tono}`}>{texto}</span>;
}
