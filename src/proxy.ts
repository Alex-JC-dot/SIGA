// Protege todo el sistema: sin sesión de la propietaria, las pantallas llevan a /login
// y la API responde 401. Solo /login y /api/sesion quedan libres.
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESION, tokenValido } from "@/lib/acceso";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const conSesion = tokenValido(request.cookies.get(COOKIE_SESION)?.value);

  if (pathname === "/api/sesion") return NextResponse.next();
  if (pathname === "/login") {
    return conSesion ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }
  if (conSesion) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return Response.json({ error: "La sesión terminó. Vuelva a ingresar." }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // Todo menos los archivos estáticos de Next y el ícono.
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico).*)"],
};
