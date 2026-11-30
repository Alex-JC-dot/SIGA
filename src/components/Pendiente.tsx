// Recuadro que indica qué falta hacer en un módulo y quién es responsable.
// BORRAR de cada pantalla cuando el módulo esté terminado.
import { Construction } from "lucide-react";

export function Pendiente({ responsable, tareas }: { responsable: string; tareas: string[] }) {
  return (
    <section className="panel pendiente">
      <h2>
        <span className="titulo-icono">
          <Construction size={18} strokeWidth={1.8} /> Módulo en construcción
        </span>
        <span className="responsable">Responsable: {responsable}</span>
      </h2>
      <ul>
        {tareas.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </section>
  );
}
