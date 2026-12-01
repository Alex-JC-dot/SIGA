"use client";
// Clientes, proveedores y deudas anteriores al sistema.
import { useState, type FormEvent } from "react";
import { ResumenClientes } from "@/components/Resumenes";
import { Tabla } from "@/components/Tabla";
import { bs, fechaCorta } from "@/lib/formato";
import type { Cliente, Proveedor, SaldoInicialFila } from "@/lib/tipos";
import { enviar, useDatos } from "@/lib/useDatos";
import { useFechaHoy } from "@/lib/useHoy";

export default function PaginaClientesProveedores() {
  return (
    <>
      <header className="encabezado">
        <h1>Clientes y proveedores</h1>
      </header>
      <ResumenClientes />
      <SeccionClientes />
      <SeccionSaldosIniciales />
      <SeccionProveedores />
    </>
  );
}

// Deudas que los clientes ya tenían antes de empezar a usar el sistema (se carga al implantarlo).
function SeccionSaldosIniciales() {
  const { datos: clientes } = useDatos<Cliente[]>("/api/clientes");
  const { datos: saldos, error, recargar } = useDatos<SaldoInicialFila[]>("/api/clientes/saldo-inicial");
  const [idCliente, setIdCliente] = useState("");
  const [fecha, setFecha] = useFechaHoy();
  const [monto, setMonto] = useState("");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  const pendiente = (saldos ?? []).reduce((s, x) => s + x.saldo, 0);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    try {
      await enviar("/api/clientes/saldo-inicial", { id_cliente: Number(idCliente), fecha, importe: Number(monto) });
      setMensaje({ ok: true, texto: `Saldo inicial registrado: ${bs(Number(monto))}` });
      setMonto("");
      await recargar();
    } catch (err) {
      setMensaje({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    }
  }

  async function borrar(s: SaldoInicialFila) {
    if (!window.confirm(`¿Borrar el saldo inicial de ${s.cliente} por ${bs(s.total)}?`)) return;
    try {
      await enviar(`/api/clientes/saldo-inicial?id_venta=${s.id_venta}`, {}, "DELETE");
      await recargar();
    } catch (err) {
      setMensaje({ ok: false, texto: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <section className="panel">
      <h2>
        Deudas anteriores al sistema <small>por cobrar: {bs(pendiente)}</small>
      </h2>
      <p className="ayuda">
        Lo que cada cliente ya debía antes de empezar a usar SIGA. Aparece en Cuentas por cobrar y se cobra igual que una
        venta a crédito, pero no se cuenta como venta del día ni del mes.
      </p>
      <form className="formulario" onSubmit={guardar}>
        <label>
          Cliente
          <select value={idCliente} onChange={(e) => setIdCliente(e.target.value)} required>
            <option value="">Seleccione…</option>
            {(clientes ?? []).map((c) => (
              <option key={c.id_cliente} value={c.id_cliente}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fecha de la deuda
          <input type="date" value={fecha} max={fecha || undefined} onChange={(e) => setFecha(e.target.value)} required />
        </label>
        <label>
          Monto que debe (Bs)
          <input type="number" min="0.01" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} required />
        </label>
        <button className="boton" disabled={!fecha}>
          Registrar deuda
        </button>
      </form>
      {mensaje && <p className={mensaje.ok ? "mensaje-ok" : "mensaje-error"}>{mensaje.texto}</p>}
      {error && <p className="mensaje-error">{error}</p>}

      <div style={{ marginTop: 16 }}>
        <Tabla
          filas={saldos ?? []}
          vacio="No hay deudas anteriores registradas"
          columnas={[
            { titulo: "Cliente", valor: (s) => s.cliente },
            { titulo: "Fecha", valor: (s) => fechaCorta(s.fecha) },
            { titulo: "Monto inicial", valor: (s) => bs(s.total), derecha: true },
            { titulo: "Falta cobrar", valor: (s) => bs(s.saldo), derecha: true },
            {
              titulo: "",
              valor: (s) =>
                s.saldo === s.total ? (
                  <button className="boton-mini" onClick={() => borrar(s)}>
                    Borrar
                  </button>
                ) : (
                  <span className="ayuda">con cobros</span>
                ),
            },
          ]}
        />
      </div>
    </section>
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
