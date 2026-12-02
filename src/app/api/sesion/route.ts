// Inicio y cierre de sesión de la propietaria.
//   GET    → { configurado }  (false la primera vez: hay que crear la contraseña)
//   POST   { usuario, clave } → crea el acceso (primera vez) o lo verifica, y abre la sesión
//   DELETE → cierra la sesión
import { connection, NextResponse } from "next/server";
import {
  accesoConfigurado,
  COOKIE_SESION,
  crearAcceso,
  crearToken,
  LARGO_MINIMO_CLAVE,
  verificarClave,
} from "@/lib/acceso";
import { leerCuerpo } from "@/lib/validar";

// Freno contra probar contraseñas al azar: tras 5 intentos fallidos, espera de 30 s.
const g = globalThis as unknown as { __sigaIntentos?: { fallos: number; bloqueadoHasta: number } };
const intentos = (g.__sigaIntentos ??= { fallos: 0, bloqueadoHasta: 0 });

function abrirSesion(): NextResponse {
  const r = NextResponse.json({ ok: true });
  // Sin maxAge: la cookie se borra al cerrar el navegador. El token además vence a las 12 h.
  r.cookies.set({ name: COOKIE_SESION, value: crearToken(), httpOnly: true, sameSite: "strict", path: "/" });
  return r;
}

export async function GET() {
  await connection();
  return Response.json({ configurado: accesoConfigurado() });
}

export async function POST(request: Request) {
  const cuerpo = (await leerCuerpo(request)) ?? {};
  const usuario = typeof cuerpo.usuario === "string" ? cuerpo.usuario.trim() : "";
  const clave = typeof cuerpo.clave === "string" ? cuerpo.clave : "";
  if (!usuario || !clave) return Response.json({ error: "Escriba el usuario y la contraseña" }, { status: 400 });

  // Primera vez: se crea el acceso con lo que escriba.
  if (!accesoConfigurado()) {
    if (clave.length < LARGO_MINIMO_CLAVE) {
      return Response.json(
        { error: `La contraseña debe tener al menos ${LARGO_MINIMO_CLAVE} caracteres` },
        { status: 400 }
      );
    }
    try {
      crearAcceso(usuario, clave);
    } catch {
      return Response.json({ error: "El acceso ya fue creado. Recargue la página." }, { status: 409 });
    }
    return abrirSesion();
  }

  const ahora = Date.now();
  if (intentos.bloqueadoHasta > ahora) {
    const s = Math.ceil((intentos.bloqueadoHasta - ahora) / 1000);
    return Response.json({ error: `Demasiados intentos. Espere ${s} segundos.` }, { status: 429 });
  }
  if (!verificarClave(usuario, clave)) {
    intentos.fallos += 1;
    if (intentos.fallos >= 5) {
      intentos.fallos = 0;
      intentos.bloqueadoHasta = ahora + 30_000;
    }
    await new Promise((r) => setTimeout(r, 400));
    return Response.json({ error: "Usuario o contraseña incorrectos" }, { status: 401 });
  }
  intentos.fallos = 0;
  return abrirSesion();
}

export async function DELETE() {
  const r = NextResponse.json({ ok: true });
  r.cookies.delete(COOKIE_SESION);
  return r;
}
