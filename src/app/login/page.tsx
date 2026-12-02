"use client";
// Pantalla de acceso de la propietaria. La primera vez (sin contraseña creada) pide crearla.
import { Eye, EyeOff, Lock, User } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { LogoSiga } from "@/components/Agua";

export default function PaginaLogin() {
  const [configurado, setConfigurado] = useState<boolean | null>(null);
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [ayuda, setAyuda] = useState(false);

  useEffect(() => {
    fetch("/api/sesion", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { configurado: boolean }) => setConfigurado(d.configurado))
      .catch(() => setConfigurado(true));
  }, []);

  const creando = configurado === false;

  async function ingresar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (creando && clave !== repetir) {
      setError("Las dos contraseñas no son iguales");
      return;
    }
    setEnviando(true);
    try {
      const r = await fetch("/api/sesion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuario, clave }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? `Error ${r.status}`);
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setClave("");
      setRepetir("");
      setEnviando(false);
    }
  }

  return (
    <div className="pantalla-login">
      <div className="fondo-login" />

      <form className="tarjeta-login" onSubmit={ingresar}>
        <div className="login-cabecera">
          <LogoSiga tamano={72} />
          <div>
            <strong>SIGA</strong>
            <span>{creando ? "Crear acceso de la propietaria" : "Acceso de la propietaria"}</span>
          </div>
        </div>

        {creando && (
          <p className="login-nota">
            Es la primera vez que se abre el sistema. Elija un usuario y una contraseña; se pedirán cada vez que se abra
            SIGA.
          </p>
        )}

        <label className="campo-login">
          <User size={18} strokeWidth={1.8} />
          <input
            placeholder="Usuario"
            autoComplete="username"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            required
            autoFocus
          />
        </label>

        <label className="campo-login">
          <Lock size={18} strokeWidth={1.8} />
          <input
            type={verClave ? "text" : "password"}
            placeholder="Contraseña"
            autoComplete={creando ? "new-password" : "current-password"}
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            required
          />
          <button
            type="button"
            className="ver-clave"
            onClick={() => setVerClave((v) => !v)}
            aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {verClave ? <EyeOff size={18} strokeWidth={1.8} /> : <Eye size={18} strokeWidth={1.8} />}
          </button>
        </label>

        {creando && (
          <label className="campo-login">
            <Lock size={18} strokeWidth={1.8} />
            <input
              type={verClave ? "text" : "password"}
              placeholder="Repita la contraseña"
              autoComplete="new-password"
              value={repetir}
              onChange={(e) => setRepetir(e.target.value)}
              required
            />
          </label>
        )}

        {error && <p className="login-error">{error}</p>}

        <button className="boton-login" disabled={enviando || configurado === null}>
          {enviando ? "Ingresando…" : creando ? "Crear y entrar" : "Ingresar"}
        </button>

        {!creando && (
          <button type="button" className="login-olvido" onClick={() => setAyuda((a) => !a)}>
            ¿Olvidó su contraseña?
          </button>
        )}
        {ayuda && (
          <p className="login-nota">
            En la carpeta de SIGA haga doble clic en <strong>Restablecer contraseña</strong>. Los datos no se borran;
            al abrir el sistema podrá crear una contraseña nueva.
          </p>
        )}
      </form>
    </div>
  );
}
