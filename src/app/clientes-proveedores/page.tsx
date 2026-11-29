"use client";
// MÓDULO DE EJEMPLO COMPLETO: formulario + lista, conectado a /api/clientes y /api/proveedores.
// Copien este patrón para sus módulos.
import { useState, type FormEvent } from "react";
import { Tabla } from "@/components/Tabla";
import { bs } from "@/lib/formato";
import type { Cliente, Proveedor } from "@/lib/tipos";
import { enviar, useDatos } from "@/lib/useDatos";

export default function PaginaClientesProveedores() {
  return (
    <>
      <header className="encabezado">
        <h1>Clientes y proveedores</h1>
      </header>
      <SeccionClientes />
      <SeccionProveedores />
    </>
  );
}

function SeccionClientes() {
  const { datos: clientes, error, recargar } = useDatos<Cliente[]>("/api/clientes");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    try {
      await enviar("/api/clientes", {
        nombre: f.get("nombre"),
        ciudad: f.get("ciudad"),
        tipo: f.get("tipo"),
        limite_credito: Number(f.get("limite_credito") || 0),
      });
      form.reset();
      setMensaje({ ok: true, texto: "Cliente registrado" });
      await recargar();
    } catch (err) {
      setMensaje({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <section className="panel">
      <h2>
        Clientes <small>{clientes?.length ?? 0} registrados</small>
      </h2>
      <form className="formulario" onSubmit={guardar}>
        <label>
          Nombre
          <input name="nombre" required />
        </label>
        <label>
          Ciudad
          <input name="ciudad" />
        </label>
        <label>
          Tipo
          <select name="tipo" defaultValue="mayorista">
            <option value="mayorista">Mayorista</option>
            <option value="minorista">Minorista</option>
          </select>
        </label>
        <label>
          Límite de crédito (Bs)
          <input name="limite_credito" type="number" min="0" step="0.01" />
        </label>
        <button className="boton">Registrar cliente</button>
      </form>
      {mensaje && <p className={mensaje.ok ? "mensaje-ok" : "mensaje-error"}>{mensaje.texto}</p>}
      {error && <p className="mensaje-error">{error}</p>}

      <div style={{ marginTop: 16 }}>
        <Tabla
          filas={clientes ?? []}
          columnas={[
            { titulo: "Nombre", valor: (c) => c.nombre },
            { titulo: "Ciudad", valor: (c) => c.ciudad ?? "—" },
            { titulo: "Tipo", valor: (c) => c.tipo },
            { titulo: "Límite de crédito", valor: (c) => bs(c.limite_credito), derecha: true },
          ]}
        />
      </div>
    </section>
  );
}

function SeccionProveedores() {
  const { datos: proveedores, error, recargar } = useDatos<Proveedor[]>("/api/proveedores");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    try {
      await enviar("/api/proveedores", { nombre: f.get("nombre"), ciudad: f.get("ciudad"), contacto: f.get("contacto") });
      form.reset();
      setMensaje({ ok: true, texto: "Proveedor registrado" });
      await recargar();
    } catch (err) {
      setMensaje({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <section className="panel">
      <h2>
        Proveedores <small>{proveedores?.length ?? 0} registrados</small>
      </h2>
      <form className="formulario" onSubmit={guardar}>
        <label>
          Nombre
          <input name="nombre" required />
        </label>
        <label>
          Ciudad
          <input name="ciudad" />
        </label>
        <label>
          Contacto
          <input name="contacto" />
        </label>
        <button className="boton">Registrar proveedor</button>
      </form>
      {mensaje && <p className={mensaje.ok ? "mensaje-ok" : "mensaje-error"}>{mensaje.texto}</p>}
      {error && <p className="mensaje-error">{error}</p>}

      <div style={{ marginTop: 16 }}>
        <Tabla
          filas={proveedores ?? []}
          columnas={[
            { titulo: "Nombre", valor: (p) => p.nombre },
            { titulo: "Ciudad", valor: (p) => p.ciudad ?? "—" },
            { titulo: "Contacto", valor: (p) => p.contacto ?? "—" },
          ]}
        />
      </div>
    </section>
  );
}
