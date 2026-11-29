// Recuadro que indica qué falta hacer en un módulo y quién es responsable.
// BORRAR de cada pantalla cuando el módulo esté terminado.

export function Pendiente({ responsable, tareas }: { responsable: string; tareas: string[] }) {
  return (
    <section className="panel pendiente">
      <h2>
        Módulo en construcción <span className="responsable">Responsable: {responsable}</span>
      </h2>
      <ul>
        {tareas.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </section>
  );
}
