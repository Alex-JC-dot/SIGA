# SIGA 1.0 — Sistema de Gestión de Alcohol 96°

Sistema de registro e inventario para el emprendimiento de envasado y distribución de alcohol etílico **"Alcohol 96 grados"** (Sucre). Funciona en una sola computadora con Windows, con la base de datos guardada en el mismo equipo: no necesita internet para el uso diario.

![Tablero del mes](docs/capturas/tablero.webp)

## Qué hace

| Pantalla | Para qué sirve |
|---|---|
| **Tablero** | Resumen del mes: bidones procesados frente a la capacidad, ventas, costo unitario, saldo por cobrar, ventas diarias, inventario y alertas |
| **Compras de alcohol** | Registro de compras a granel (bidones, precio por litro y flete) y litros disponibles de cada compra |
| **Producción y envasado** | Abrir un lote al posicionar un bidón y cerrarlo con lo envasado, la merma y el tiempo; los paquetes entran solos al inventario |
| **Ventas y despachos** | Ventas al contado o a crédito por cliente y presentación, con control de stock y de límite de crédito |
| **Inventario** | Saldo por presentación, stock mínimo, conteo físico con ajustes y precios vigentes |
| **Cuentas por cobrar** | Cobros, estado de cuenta por cliente y antigüedad de saldos |
| **Cierre de caja** | Cierre del día con arqueo de billetes y monedas; vista **mensual** (resultado, flujo de caja, producción) y **anual** (los 12 meses, totales del año, comparación con el año anterior y con el informe); exporta a Excel e imprime |
| **Costos y márgenes** | Costo y margen por presentación; avisa si una presentación se vende por debajo de su costo |
| **Gastos** | Gastos del mes separados entre **negocio** y **hogar** |
| **Reportes** | Reportes del **mes** y del **año**: resultado, flujo de caja, ventas por producto y cliente, producción, inventario valorizado y contraste con el informe; exporta a Excel e imprime |
| **Clientes y proveedores** | Catálogos y carga de deudas anteriores al sistema |

<table>
  <tr>
    <td><img src="docs/capturas/produccion_envasado.webp" alt="Producción y envasado"></td>
    <td><img src="docs/capturas/cierre_de_caja.webp" alt="Cierre de caja"></td>
  </tr>
  <tr>
    <td align="center">Producción y envasado</td>
    <td align="center">Cierre de caja</td>
  </tr>
</table>

## Instalar en la PC del local (una sola vez, sin terminal)

Requisitos: Windows 10 de 64 bits e internet (solo durante la instalación).

1. **Instalar Node.js**
   - Entrar a [nodejs.org](https://nodejs.org) y descargar la versión **LTS** para Windows (archivo `.msi`).
   - Abrir el archivo y seguir el asistente: **Siguiente → Siguiente → … → Finalizar**.
   - La casilla *"Tools for native modules"* se puede dejar **sin marcar**.
2. **Copiar el sistema a la PC**
   - Desde GitHub: botón verde **Code → Download ZIP**, y descomprimirlo; o copiar la carpeta `siga` desde una memoria USB.
   - Dejarlo en una carpeta fija, por ejemplo `C:\SIGA` (no en Descargas ni en el escritorio).
3. **Crear los accesos directos**: doble clic en **`Crear acceso directo.bat`**. Aparecen en el escritorio "SIGA" y "Respaldar SIGA en USB".
4. **Primer inicio**: doble clic en **"SIGA"**. La primera vez tarda unos minutos porque instala y prepara el sistema solo. Las siguientes veces abre en segundos.
5. **Dejarlo listo para datos reales**: seguir los pasos de [Empezar con datos reales](#empezar-con-datos-reales).

Si Windows muestra *"Windows protegió su PC"* al abrir un `.bat`: **Más información → Ejecutar de todas formas** (pasa con archivos descargados de internet; solo la primera vez).

## Uso diario (doble clic, sin comandos)

| Archivo | Para qué |
|---|---|
| **"SIGA"** en el escritorio (`Iniciar SIGA.bat`) | Abre el sistema como ventana. Si ya está abierto, solo la muestra. Si el sistema se actualizó, se prepara solo |
| `Cerrar SIGA.bat` | Apaga el sistema. Los datos ya están guardados: cada registro se guarda al momento |
| **"Respaldar SIGA en USB"** en el escritorio (`Respaldar en USB.bat`) | **Cada semana**: copia la base de datos a la memoria USB, en la carpeta `SIGA-respaldos`. Se puede hacer con el sistema abierto |
| `Crear acceso directo.bat` | **Una sola vez**: crea los accesos del escritorio con el ícono de la gota |
| `Preparar base limpia.bat` | **Una sola vez, al instalar**: borra los datos de ejemplo y deja solo las 5 presentaciones. Pide escribir **SI**, cierra SIGA si está abierto y guarda antes un respaldo |
| `Restablecer contraseña.bat` | **Si se olvida la contraseña**: la borra (pide escribir **SI**). Los datos no se tocan; al abrir SIGA se crea una nueva |

### Acceso con contraseña

SIGA pide **usuario y contraseña** cada vez que se abre.

- **La primera vez** pide crearlos (contraseña de al menos 4 caracteres).
- La sesión se cierra al cerrar la ventana, con el botón de salida junto a "Propietaria" en el menú, o sola a las 12 horas.
- Tras 5 intentos fallidos seguidos, hay que esperar 30 segundos.
- La contraseña se guarda cifrada en `data\acceso.json`, aparte de la base de datos: **Preparar base limpia no la borra**, y los respaldos al USB no la llevan.

El sistema se abre con Microsoft Edge (viene con Windows 10); si no está, con Chrome o el navegador por defecto.

**Recuperar un respaldo:** cerrar SIGA y copiar el archivo de la memoria USB a `data\siga.db`.

## Empezar con datos reales

1. Doble clic en **`Preparar base limpia.bat`** y escribir **SI**.
2. Abrir SIGA, crear el usuario y la contraseña de la propietaria y, en **Inventario → Catálogo**, revisar los precios vigentes.
3. En **Clientes y proveedores**, cargar los clientes y proveedores.
4. En **Clientes y proveedores → Deudas anteriores al sistema**, cargar lo que cada cliente ya debía, con la fecha en que se originó la deuda. Aparece en Cuentas por cobrar, pero no cuenta como venta del día ni del mes.
5. En **Inventario → Conteo físico**, cargar los paquetes que hay en el local.
6. Registrar la primera **compra de alcohol** (lo que hay en bidones) y empezar a operar.

---

## Información técnica

**Tecnologías:** Next.js 16 + React 19 + TypeScript, base de datos SQLite local (`data/siga.db`).

### Comandos

```bash
npm install        # dependencias (la primera vez)
npm run dev        # modo desarrollo en http://localhost:3001
```

| Comando | Para qué |
|---|---|
| `npm run dev` | Modo desarrollo (se recarga al guardar) |
| `npm run build` y `npm start` | Versión final, más rápida |
| `npm run reiniciar-datos` | Borrar la base y volver a los datos de ejemplo (con el sistema cerrado) |
| `npm run base-limpia -- --confirmar` | Base vacía con solo las 5 presentaciones (respalda antes) |
| `npm run respaldo` | Copia de seguridad en `respaldos/` (o `npm run respaldo -- E:\carpeta`) |
| `npm run optimizar-imagen -- <entrada> <salida.webp>` | Convertir una imagen a WebP liviana |
| `npm run lint` | Revisar el código |

Se usa el puerto **3001**. La primera vez que se abre, la base se crea con **datos de ejemplo**.

### Estructura

```
src/
├── app/
│   ├── page.tsx                  Tablero
│   ├── compras/                  Compras de alcohol
│   ├── produccion/               Producción y envasado (lotes)
│   ├── ventas/                   Ventas y despachos
│   ├── inventario/               Inventario
│   ├── cobros/                   Cuentas por cobrar
│   ├── cierre/                   Cierre de caja (día, mes y año)
│   ├── costos/                   Costos y márgenes
│   ├── gastos/                   Gastos negocio / hogar
│   ├── reportes/                 Reportes del mes y del año (usan las vistas del cierre)
│   ├── clientes-proveedores/     Clientes, proveedores y deudas anteriores
│   └── api/<módulo>/route.ts     Servidor de cada módulo
├── components/                   Menú, tablas, indicadores, bidón y logo de la gota, pantalla de entrada
└── lib/
    ├── schema.ts                 Las 13 tablas de la base de datos
    ├── db.ts                     Conexión a SQLite y migraciones
    ├── inventario.ts             Movimientos de inventario (producción suma, ventas restan)
    ├── costos.ts                 Costo y margen por presentación
    ├── cierre.ts                 Cálculos del cierre de caja
    ├── catalogos.ts              Categorías de gasto
    ├── validar.ts                Validaciones
    ├── seed.ts                   Datos de ejemplo y catálogo inicial
    ├── tipos.ts                  Tipos de datos
    └── formato.ts                Formato de bolivianos, fechas y números
scripts/                          Respaldo, base limpia, reinicio de datos, optimizar imágenes
instalacion/                      Ícono del acceso directo
docs/capturas/                    Capturas de pantalla
```
