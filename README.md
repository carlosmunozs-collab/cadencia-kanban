# Cadencia — Sistema Operativo Kanban Local

Plataforma Kanban local-first e independiente construida con **React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + `@dnd-kit`** y un servidor local en **Node.js v26 LTS** (portable e incluido en `.runtime/node`, sin dependencias externas ni cambios globales en tu sistema).

## Cómo abrir y cerrar

- **Iniciar como app de escritorio:** doble clic en [Iniciar-Cadencia.bat](Iniciar-Cadencia.bat)  
  Arranca el servidor local en `http://127.0.0.1:4173` y abre Cadencia en ventana independiente de escritorio (`--app` en Edge o Chrome).
- **Detener servidor local:** doble clic en [Detener-Cadencia.bat](Detener-Cadencia.bat).

## Dónde viven tus datos

- Base de datos JSON atómica: `data/cadencia-db.json`
- Snapshots rotativos automáticos (últimos 15): `data/backups/`
- Exportación/importación manual en JSON y CSV desde **Políticas & Ajustes**.

## Atajos de teclado

| Atajo | Acción |
| :--- | :--- |
| `Ctrl+K` / `Cmd+K` | Paleta de comandos y búsqueda global |
| `C` | Captura rápida (acepta `!urgente`, `!fija`, `!deuda`, `@nombre`, `#etiqueta`, `^AAAA-MM-DD`) |
| `F` | Enfocar buscador |
| `Ctrl+Z` / `Ctrl+Y` | Deshacer / Rehacer |
| `Esc` | Cerrar modal / panel / Daily Walk |

## Capacidades clave incluidas

- **Flight Levels (FL3 / FL2 / FL1):** Portafolio estratégico (*Run / Grow / Transform*), tablero de coordinación multi-equipo y tableros operativos.
- **8 plantillas de industria:** Producto & Ingeniería *Dual-Track*, Marketing & Agencia Creativa, ITSM/SRE, RR. HH., Legal & Compliance, Manufactura *e-Kanban*, Coordinación FL2 y Personal Kanban.
- **Subcolumnas `Doing / Done`** con alerta visual de colas llenas (*swarming*).
- **Límites WIP** suaves o duros (*Expedite* exento) + **Punto de Compromiso** y **Punto de Entrega**.
- **Políticas explícitas (*DoR / DoD*)** visibles y editables por columna.
- **Daily Walk** guiado de derecha a izquierda con desplazamiento automático y foco en bloqueos y riesgo SLE.
- **Analítica real y pronóstico probabilístico:** KPIs, *WIP Aging Chart* con líneas SLE (`p50/p85/p95`), *Cycle Time Scatterplot*, *CFD*, *Throughput* semanal y **Simulador Monte Carlo (5.000 iteraciones)**.
- **Temas duales** *Obsidian Dark* y *Paper Light* con contraste WCAG AA y accesibilidad completa.

## Activar sincronización en la nube (opcional)

Cadencia sigue funcionando en modo local sin configurar Supabase. Para habilitar cuentas y sincronización:

1. Crea un proyecto en Supabase y abre su **SQL Editor**.
2. Ejecuta en orden todos los archivos SQL de `supabase/migrations/` en el **SQL Editor** (incluye el esquema inicial y las tablas normalizadas de detalle).
3. Copia `.env.example` como `.env.local` y reemplaza los valores por el **Project URL** y la **publishable/anon key** del proyecto. No uses una `service_role` key en el frontend.
4. Reinicia Cadencia con `npm run dev` o vuelve a ejecutar `Iniciar-Cadencia.bat` para que Vite lea las variables.
5. Crea una cuenta desde la pantalla de acceso. Supabase aprovisiona un espacio privado y Cadencia inicializa tableros demo en la primera sesión.

Para un despliegue en Vercel, agrega las mismas variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en **Project Settings → Environment Variables** y vuelve a desplegar. Configura también las URL de redirección permitidas en Supabase Auth para el dominio de la app.

El snapshot JSONB del espacio es la fuente de verdad para la aplicación. Las tablas relacionales se mantienen como espejo para consultas y analítica; el guardado del snapshot no depende de que ese espejo se actualice.
