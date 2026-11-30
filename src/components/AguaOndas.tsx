"use client";
// Imagen de fondo con efecto de ondas de agua (WebGL), como en la referencia "fondo_idea".
//
// Cómo funciona:
//   - Una textura pequeña guarda la "altura" del agua en cada punto.
//   - En cada cuadro, cada punto se promedia con sus vecinos: así las ondas se propagan y se apagan.
//   - Al dibujar, la imagen se desplaza según la pendiente del agua (refracción) y se agrega un brillo.
//   - Las gotas las provoca el mouse (al moverse o hacer clic) y algunas caen solas cada tanto.
//
// Para no gastar recursos:
//   - La simulación solo corre unos segundos después de cada gota; si el agua está quieta, se detiene.
//   - Se pausa si la pestaña no está visible.
//   - Si el equipo pide "reducir movimiento" o no soporta WebGL2, se muestra la imagen fija (sin ondas).
import { useEffect, useRef } from "react";

type Props = {
  imagen: string; // ruta en /public, ej. "/fondos/fondo.webp"
  className?: string;
  gotasCadaMs?: number; // cada cuánto cae una gota sola (0 = nunca)
  perturbacion?: number; // cuánto deforma la imagen (0.02 sutil … 0.08 fuerte)
};

const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

// Suma una gota (forma de campana) a la altura del agua.
const FRAG_GOTA = `#version 300 es
precision highp float;
uniform sampler2D uAgua; uniform vec2 uCentro; uniform float uRadio; uniform float uFuerza; uniform float uAspecto;
in vec2 vUv; out vec4 color;
void main() {
  vec4 info = texture(uAgua, vUv);
  vec2 d = uCentro - vUv; d.x *= uAspecto;
  float gota = max(0.0, 1.0 - length(d) / uRadio);
  gota = 0.5 - cos(gota * 3.14159265) * 0.5;
  info.r += gota * uFuerza;
  color = info;
}`;

// Propaga las ondas: r = altura, g = velocidad.
const FRAG_ACTUALIZAR = `#version 300 es
precision highp float;
uniform sampler2D uAgua; uniform vec2 uDelta;
in vec2 vUv; out vec4 color;
void main() {
  vec4 info = texture(uAgua, vUv);
  vec2 dx = vec2(uDelta.x, 0.0), dy = vec2(0.0, uDelta.y);
  float promedio = (texture(uAgua, vUv - dx).r + texture(uAgua, vUv - dy).r +
                    texture(uAgua, vUv + dx).r + texture(uAgua, vUv + dy).r) * 0.25;
  info.g += (promedio - info.r) * 2.0;
  info.g *= 0.985;   // amortiguación: las ondas se apagan solas
  info.r += info.g;
  color = info;
}`;

// Dibuja la imagen deformada por las ondas, ajustada "cover" al tamaño del lienzo.
const FRAG_DIBUJAR = `#version 300 es
precision highp float;
uniform sampler2D uAgua; uniform sampler2D uImagen; uniform vec2 uDelta;
uniform vec2 uEscala; uniform vec2 uDesplazamiento; uniform float uPerturbacion;
in vec2 vUv; out vec4 color;
void main() {
  float h = texture(uAgua, vUv).r;
  float hx = texture(uAgua, vUv + vec2(uDelta.x, 0.0)).r;
  float hy = texture(uAgua, vUv + vec2(0.0, uDelta.y)).r;
  vec3 ddx = vec3(uDelta.x, hx - h, 0.0);
  vec3 ddy = vec3(0.0, hy - h, uDelta.y);
  vec2 desvio = -normalize(cross(ddy, ddx)).xz;
  float brillo = pow(max(0.0, dot(desvio, normalize(vec2(-0.6, 1.0)))), 4.0);
  vec2 uvImagen = vUv * uEscala + uDesplazamiento + desvio * uPerturbacion;
  color = texture(uImagen, uvImagen) + vec4(vec3(brillo * 0.35), 0.0);
}`;

function compilar(gl: WebGL2RenderingContext, fragmento: string): WebGLProgram {
  const crear = (tipo: number, fuente: string) => {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, fuente);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, crear(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(p, crear(gl.FRAGMENT_SHADER, fragmento));
  gl.bindAttribLocation(p, 0, "aPos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "programa");
  return p;
}

export function AguaOndas({ imagen, className, gotasCadaMs = 6000, perturbacion = 0.035 }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = lienzo.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const gl = canvas.getContext("webgl2", { premultipliedAlpha: false, antialias: false });
    if (!gl || !gl.getExtension("EXT_color_buffer_float")) return; // sin soporte: queda la imagen fija

    let p: { gota: WebGLProgram; actualizar: WebGLProgram; dibujar: WebGLProgram };
    try {
      p = { gota: compilar(gl, FRAG_GOTA), actualizar: compilar(gl, FRAG_ACTUALIZAR), dibujar: compilar(gl, FRAG_DIBUJAR) };
    } catch {
      return;
    }

    // Rectángulo que cubre todo el lienzo
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Dos texturas de agua que se alternan (una se lee, la otra se escribe)
    let simAncho = 256;
    let simAlto = 256;
    let agua: { tex: WebGLTexture; fbo: WebGLFramebuffer }[] = [];
    const crearAgua = () => {
      agua.forEach((a) => (gl.deleteTexture(a.tex), gl.deleteFramebuffer(a.fbo)));
      agua = [0, 1].map(() => {
        const tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, simAncho, simAlto, 0, gl.RGBA, gl.HALF_FLOAT, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fbo = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        return { tex, fbo };
      });
    };

    const pasoSim = (programa: WebGLProgram, asignar: () => void) => {
      gl.useProgram(programa);
      gl.bindFramebuffer(gl.FRAMEBUFFER, agua[1].fbo);
      gl.viewport(0, 0, simAncho, simAlto);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, agua[0].tex);
      gl.uniform1i(gl.getUniformLocation(programa, "uAgua"), 0);
      asignar();
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      agua.reverse();
    };

    // Imagen de fondo
    const texImagen = gl.createTexture();
    let imgAncho = 1;
    let imgAlto = 1;
    let lista = false;
    let desmontado = false;
    const img = new Image();
    img.onload = () => {
      if (desmontado || gl.isContextLost()) return; // llegó tarde: el componente ya se desmontó
      gl.bindTexture(gl.TEXTURE_2D, texImagen);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      imgAncho = img.naturalWidth;
      imgAlto = img.naturalHeight;
      lista = true;
      dibujar();
      canvas.classList.add("listo"); // aparece suavemente sobre la imagen fija
    };
    img.src = imagen;

    const dibujar = () => {
      if (!lista) return;
      const cw = canvas.width;
      const ch = canvas.height;
      const s = Math.max(cw / imgAncho, ch / imgAlto); // ajuste "cover"
      const ex = cw / (imgAncho * s);
      const ey = ch / (imgAlto * s);
      gl.useProgram(p.dibujar);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cw, ch);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, agua[0].tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texImagen);
      gl.uniform1i(gl.getUniformLocation(p.dibujar, "uAgua"), 0);
      gl.uniform1i(gl.getUniformLocation(p.dibujar, "uImagen"), 1);
      gl.uniform2f(gl.getUniformLocation(p.dibujar, "uDelta"), 1 / simAncho, 1 / simAlto);
      gl.uniform2f(gl.getUniformLocation(p.dibujar, "uEscala"), ex, ey);
      gl.uniform2f(gl.getUniformLocation(p.dibujar, "uDesplazamiento"), (1 - ex) / 2, (1 - ey) / 2);
      gl.uniform1f(gl.getUniformLocation(p.dibujar, "uPerturbacion"), perturbacion);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    // Tamaño: el lienzo sigue a su contenedor (resolución 1x: es un fondo suave)
    const ajustar = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(r.width));
      canvas.height = Math.max(1, Math.round(r.height));
      simAncho = 256;
      simAlto = Math.max(32, Math.round((256 * r.height) / Math.max(1, r.width)));
      crearAgua();
      dibujar();
    };
    const ro = new ResizeObserver(ajustar);
    ro.observe(canvas);
    ajustar();

    // Bucle: solo corre mientras el agua se mueve
    let activoHasta = 0;
    let cuadro = 0;
    const bucle = () => {
      cuadro = 0;
      if (document.hidden || performance.now() > activoHasta) return;
      pasoSim(p.actualizar, () => gl.uniform2f(gl.getUniformLocation(p.actualizar, "uDelta"), 1 / simAncho, 1 / simAlto));
      dibujar();
      cuadro = requestAnimationFrame(bucle);
    };
    const despertar = () => {
      activoHasta = performance.now() + 5000;
      if (!cuadro) cuadro = requestAnimationFrame(bucle);
    };

    const gota = (x: number, y: number, radioPx: number, fuerza: number) => {
      if (!lista) return;
      const r = canvas.getBoundingClientRect();
      const u = (x - r.left) / r.width;
      const v = 1 - (y - r.top) / r.height;
      if (u < 0 || u > 1 || v < 0 || v > 1) return;
      pasoSim(p.gota, () => {
        gl.uniform2f(gl.getUniformLocation(p.gota, "uCentro"), u, v);
        gl.uniform1f(gl.getUniformLocation(p.gota, "uRadio"), radioPx / r.height);
        gl.uniform1f(gl.getUniformLocation(p.gota, "uFuerza"), fuerza);
        gl.uniform1f(gl.getUniformLocation(p.gota, "uAspecto"), r.width / r.height);
      });
      despertar();
    };

    // El lienzo está detrás del contenido, así que se escucha el mouse en toda la ventana
    let ultimo = 0;
    const alMover = (e: PointerEvent) => {
      const ahora = performance.now();
      if (ahora - ultimo < 24) return; // como máximo ~40 gotas por segundo
      ultimo = ahora;
      gota(e.clientX, e.clientY, 16, 0.012);
    };
    const alPresionar = (e: PointerEvent) => gota(e.clientX, e.clientY, 26, 0.12);
    window.addEventListener("pointermove", alMover, { passive: true });
    window.addEventListener("pointerdown", alPresionar, { passive: true });

    const lluvia =
      gotasCadaMs > 0
        ? window.setInterval(() => {
            if (document.hidden) return;
            const r = canvas.getBoundingClientRect();
            gota(r.left + Math.random() * r.width, r.top + Math.random() * r.height, 22, 0.08);
          }, gotasCadaMs)
        : 0;

    const alVolver = () => {
      if (!document.hidden && performance.now() < activoHasta) despertar();
    };
    document.addEventListener("visibilitychange", alVolver);

    return () => {
      desmontado = true;
      img.onload = null;
      cancelAnimationFrame(cuadro);
      window.clearInterval(lluvia);
      ro.disconnect();
      window.removeEventListener("pointermove", alMover);
      window.removeEventListener("pointerdown", alPresionar);
      document.removeEventListener("visibilitychange", alVolver);
      // Se liberan los recursos pero NO se "mata" el contexto: React (en desarrollo) monta
      // el componente dos veces y el segundo montaje reutiliza este mismo contexto.
      agua.forEach((a) => (gl.deleteTexture(a.tex), gl.deleteFramebuffer(a.fbo)));
      gl.deleteTexture(texImagen);
      gl.deleteBuffer(vbo);
      Object.values(p).forEach((prog) => gl.deleteProgram(prog));
      canvas.classList.remove("listo");
    };
  }, [imagen, gotasCadaMs, perturbacion]);

  return (
    <div className={`agua-ondas ${className ?? ""}`} style={{ backgroundImage: `url(${imagen})` }} aria-hidden="true">
      <canvas ref={lienzo} />
    </div>
  );
}
