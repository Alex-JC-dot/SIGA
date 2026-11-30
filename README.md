# SIGA 1.0 — Sistema de Gestión de Alcohol 96°

Sistema de registro e inventario del emprendimiento "Alcohol 96 grados" (capítulo 7 del informe, Proyecto Final IND-210).

**Tecnologías:** Next.js + React + TypeScript, con base de datos local SQLite (`data/siga.db`).

## Cómo arrancarlo

```bash
npm install        # solo la primera vez
npm run dev        # abre http://localhost:3001
```

La primera vez se crea `data/siga.db` con **datos de ejemplo** de las tablas del informe.

| Comando | Para qué |
|---|---|
| `npm run dev` | Trabajar en el sistema (se recarga solo al guardar) |
| `npm run reiniciar-datos` | Borrar la base y volver a los datos de ejemplo (cerrar el sistema antes) |
| `npm run base-limpia -- --confirmar` | **Base para el uso real**: vacía, solo con las 5 presentaciones y sus precios. Guarda antes un respaldo en `respaldos/` |
| `npm run respaldo` | Copia de seguridad en `respaldos/` |
| `npm run respaldo -- E:\SIGA` | Copia de seguridad en la memoria USB |
| `npm run optimizar-imagen -- <entrada> <salida.webp>` | Convertir una imagen de fondo a WebP liviana |
| `npm run lint` | Revisar errores de código |
| `npm run build` y `npm start` | Versión final, más rápida, para el equipo del local |

## Empezar a usarlo con datos reales (implantación, cap. 7.6)

1. Cerrar el sistema y ejecutar `npm run base-limpia -- --confirmar`.
2. Abrir el sistema y, en **Inventario → Catálogo**, revisar los precios vigentes.
3. En **Clientes y proveedores**, cargar los clientes y proveedores.
4. En **Clientes y proveedores → Deudas anteriores al sistema**, cargar lo que cada cliente ya debía (con la fecha en que se originó la deuda). Aparece en Cuentas por cobrar, pero no cuenta como venta del día ni del mes.
5. En **Inventario → Conteo físico**, cargar los paquetes que hay en el local.
6. Registrar la primera **compra de alcohol** (lo que hay en bidones) y empezar a operar.

## Estructura

```
src/
├── app/
│   ├── page.tsx                  Tablero (Figura 5)                    ✅ juntos
│   ├── clientes-proveedores/     EJEMPLO COMPLETO para copiar          ✅
│   ├── compras/                  Compras de alcohol                    ✅ Alex
│   ├── produccion/               Producción y envasado (lotes)         ✅ Alex
│   ├── costos/                   Costos y márgenes                     ✅ Alex
│   ├── gastos/                   Gastos negocio / hogar                ✅ Alex
│   ├── ventas/                   Ventas y despachos                    ✅ Moises
│   ├── cobros/                   Cuentas por cobrar                    ✅ Moises
│   ├── inventario/               Inventario                            ✅ Moises
│   ├── cierre/                   cierre de caja                        ✅ Moises
│   ├── (reportes)                Cubierto por Cierre de caja → pestaña Mes  ✅
│   └── api/<módulo>/route.ts     Servidor de cada módulo (GET listo, POST por hacer)
├── components/                   Menú, Tabla, Estado, Indicador, Agua (olas, gota), AguaOndas, Preloader
└── lib/
    ├── schema.ts                 Las 11 tablas (Figura 4)
    ├── db.ts                     Conexión a SQLite
    ├── inventario.ts             sumarInventario / restarInventario  ← COMPARTIDAS
    ├── costos.ts                 Costo y margen por presentación (lo usan Costos y el Tablero)
    ├── catalogos.ts              Categorías de gasto (negocio / hogar)
    ├── validar.ts                Validaciones de fechas, números y respuestas de error
    ├── seed.ts                   Datos de ejemplo
    ├── tipos.ts                  Tipos de datos de la API
    ├── formato.ts                Bs, fechas, números
    └── useDatos.ts               Hook para leer /api/... y función enviar()
```

Cada página muestra un recuadro **"Módulo en construcción"** con lo que falta. Bórrenlo cuando terminen el módulo.

## Cómo hacer un módulo (patrón)

Copien `clientes-proveedores/page.tsx` y `api/clientes/route.ts`.

1. **API** (`src/app/api/<módulo>/route.ts`):
   - `GET`: empieza con `await leerEnVivo()` y luego hace el `SELECT`.
   - `POST`: lee `await request.json()`, valida, hace el `INSERT` y responde con `Response.json(...)`.
2. **Pantalla** (`src/app/<módulo>/page.tsx`):
   - Lleva `"use client"` arriba.
   - Lee los datos con `useDatos<Tipo[]>("/api/<módulo>")`.
   - Guarda con `await enviar("/api/<módulo>", datos)` y luego `recargar()`.
3. Si guardan en varias tablas a la vez (venta + detalle + inventario), usen `db.transaction(() => { ... })()`.

## Reglas para trabajar en pareja

- Cada uno toca **solo sus carpetas**.
- Los archivos compartidos (`lib/schema.ts`, `lib/inventario.ts`, `lib/tipos.ts`, `globals.css`) se cambian **avisando al otro**.
- **Producción** llama a `sumarInventario` al cerrar un lote. **Ventas** llama a `restarInventario` al registrar una venta.
- Si cambian `schema.ts`, ejecuten `npm run reiniciar-datos` para recrear la base.
