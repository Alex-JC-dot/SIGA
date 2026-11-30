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

## Instalar en la PC del local (una sola vez, sin terminal)

La instalación la hace el equipo del proyecto en la semana 4 (cap. 7.6). La propietaria solo usa el acceso directo "SIGA" del escritorio. Requisitos: Windows 10 de 64 bits e internet (solo la primera vez).

1. **Instalar Node.js**
   - Entrar a [nodejs.org](https://nodejs.org) y descargar la versión **LTS** para Windows (archivo `.msi`).
   - Abrir el archivo y seguir el asistente: **Siguiente → Siguiente → … → Finalizar**.
   - La casilla *"Tools for native modules"* se puede dejar **sin marcar**.
2. **Copiar el sistema a la PC**
   - Desde GitHub: botón verde **Code → Download ZIP**, y descomprimirlo; o copiar la carpeta `siga` desde una memoria USB.
   - Dejarlo en una carpeta fija, por ejemplo `C:\SIGA` (no en Descargas ni en el escritorio).
3. **Crear los accesos directos**: doble clic en **`Crear acceso directo.bat`**. Aparecen en el escritorio "SIGA" y "Respaldar SIGA en USB".
4. **Primer inicio**: doble clic en **"SIGA"**. La primera vez tarda unos minutos porque instala y prepara el sistema solo (necesita internet). Las siguientes veces abre en segundos.
5. **Dejarlo listo para datos reales**: seguir los pasos de [Empezar a usarlo con datos reales](#empezar-a-usarlo-con-datos-reales-implantación-cap-76) (base limpia, precios, clientes, deudas anteriores e inventario inicial).

Si Windows muestra *"Windows protegió su PC"* al abrir un `.bat`: **Más información → Ejecutar de todas formas** (pasa con archivos descargados de internet; solo la primera vez).

## Uso diario en el equipo del local (doble clic, sin comandos)

| Archivo | Para qué |
|---|---|
| `Crear acceso directo.bat` | **Una sola vez**: pone en el escritorio "SIGA" y "Respaldar SIGA en USB" con el ícono de la gota |
| `Iniciar SIGA.bat` (o "SIGA" en el escritorio) | Abre el sistema como ventana. La primera vez instala lo necesario; si el código cambió (después de `git pull`), vuelve a compilar solo. Si ya está abierto, solo muestra la ventana |
| `Cerrar SIGA.bat` | Apaga el sistema. Los datos ya están guardados: cada registro se guarda al momento |
| `Preparar base limpia.bat` | **Una sola vez, al instalar**: borra los datos de ejemplo y deja solo las 5 presentaciones. Pide escribir **SI**, cierra SIGA si está abierto y guarda antes un respaldo en `respaldos` |
| `Respaldar en USB.bat` (o el acceso del escritorio) | **Cada semana**: copia la base de datos a la memoria USB, en la carpeta `SIGA-respaldos`. Se puede hacer con el sistema abierto |

Requisito: **Node.js 20 o superior** instalado ([nodejs.org](https://nodejs.org)). El sistema se abre con Microsoft Edge (viene con Windows 10); si no está, con Chrome o el navegador por defecto.

Para recuperar un respaldo: cerrar SIGA y copiar el archivo de la USB a `data\siga.db`.

## Empezar a usarlo con datos reales (implantación, cap. 7.6)

1. Doble clic en **`Preparar base limpia.bat`** y escribir **SI** (o, desde la terminal, `npm run base-limpia -- --confirmar`).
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
