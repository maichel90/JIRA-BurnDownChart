# Burndown Chart — Explicación Técnica Completa

Este documento explica en detalle cómo funciona el sistema: desde la obtención de datos en Jira hasta los cálculos de cada indicador visible en pantalla.

---

## 1. Flujo general de datos

```
Jira Cloud API
      │
      ▼
Express API (Node)
  ├── GET /api/burndown/:sprintId   → serie de puntos para el gráfico
  └── GET /api/sprint/:sprintId/issues → árbol de historias y subtareas
      │
      ▼
React Frontend
  ├── SprintKPIs   → 6 tarjetas de indicadores
  ├── BurndownChart → gráfico ideal vs actual
  └── IssueTree    → listado colapsable
```

Cuando el usuario selecciona un board, el frontend dispara **en paralelo** la consulta del burndown y la del árbol de issues — ambas reaccionan al mismo `sprintId` de forma independiente.

---

## 2. Obtención de datos desde Jira

### Autenticación

Todas las llamadas usan **HTTP Basic Auth** con el email del usuario y un API Token de Jira Cloud. Las credenciales se configuran como variables de entorno y se validan al arrancar el servidor — si falta alguna, la aplicación no inicia.

### Qué se consulta y por qué dos endpoints

Jira separa la información en dos APIs distintas:

| API | Uso |
|---|---|
| `REST API v3` (`/rest/api/3/`) | Detalle de issues individuales (status, fechas, resumen) |
| `Agile API 1.0` (`/rest/agile/1.0/`) | Sprints, boards, issues de un sprint |

### Obtención de subtareas para el burndown

El endpoint agile de sprint (`/sprint/:id/issue`) devuelve **tanto historias como subtareas** en la misma lista. Para separar correctamente:

1. Se filtra por `issuetype.subtask === false` → solo quedan historias y tareas padre
2. De cada historia se extraen las claves de sus subtareas (`fields.subtasks[].key`)
3. Se consulta cada subtarea individualmente en la REST API v3 para obtener `status`, `resolutiondate` y `created`
4. Las consultas de detalle se hacen en **lotes de 10 en paralelo** para respetar los rate limits de Jira

### Campos que se traen de Jira por subtarea

| Campo Jira | Uso en la app |
|---|---|
| `status.statusCategory.key` | Determina si está cerrada (`done`), en progreso (`indeterminate`) o sin iniciar (`new`) |
| `resolutiondate` | Fecha y hora exacta de cierre — clave para el burndown |
| `created` | Fecha y hora de creación — para el indicador "Created today" y los bubbles |

### Obtención de sprints históricos

La API de Jira no permite ordenar ni filtrar por fecha — siempre devuelve sprints en orden ascendente por ID. Para obtener los 20 más recientes sin traer todo el historial:

1. Primera consulta con `maxResults=1` → obtiene el `total` de sprints cerrados
2. Segunda consulta con `startAt = total - 20` → salta directamente al último bloque
3. Se invierte el array resultado → el más reciente queda primero

```
Total sprints cerrados: 47
startAt = 47 - 20 = 27  →  trae los sprints 27..46 (los últimos 20)
.reverse()              →  sprint 46 primero (el más reciente)
```

---

## 3. Cálculo del burndown

### Definición del alcance (scope)

El punto de partida es determinar cuántas subtareas pertenecen realmente al sprint. Se aplican dos filtros:

**Filtro 1 — Exclusión por fecha de cierre anterior al inicio del sprint**

Una subtarea puede aparecer en el sprint de Jira aunque haya sido cerrada antes de que arrancara. Esto ocurre típicamente con tareas de sprints anteriores que quedan "pegadas". Se excluyen comparando el ISO completo (no solo la fecha):

```
resolutiondate >= startDate  (comparación de strings ISO)
```

Usar el ISO completo es importante porque si el sprint inicia a las `10:00`, una tarea cerrada a las `08:00` del mismo día está fuera del alcance aunque compartan fecha (`YYYY-MM-DD`).

**Filtro 2 — Subtareas de tipo subtask vs historias**

El endpoint de sprint de Jira mezcla historias y subtareas. Solo las historias (`issuetype.subtask === false`) se procesan como padres; sus subtareas se consultan por separado.

### Construcción de la serie de días

Se genera un punto por cada día del sprint, de `startDate` a `endDate` inclusive. La iteración usa `setUTCDate` (no `setDate`) para evitar problemas con el horario de verano en servidores no-UTC.

### Línea ideal

Representa cuántas subtareas deberían quedar abiertas si el trabajo se distribuye uniformemente **solo en días laborables** (lunes a viernes).

**Fórmula:**

```
ideal(día) = total × (1 - wde / workingDivisor)

donde:
  wde           = días laborables transcurridos desde el inicio del sprint
                  (no cuenta el día 0, empieza a incrementar el día 1)
  workingDivisor = total de días laborables del sprint - 1
                  (mínimo 1 para evitar división por cero)
```

**Ejemplo — sprint de 10 días con 8 días laborables y 30 subtareas:**

```
workingDivisor = 8 - 1 = 7

Día 1 (lun): wde=1  → ideal = round(30 × (1 - 1/7)) = round(25.7) = 26
Día 2 (mar): wde=2  → ideal = round(30 × (1 - 2/7)) = round(21.4) = 21
Día 3 (mié): wde=3  → ideal = round(30 × (1 - 3/7)) = round(17.1) = 17
Día 7 (sáb): wde=5  → ideal = round(30 × (1 - 5/7)) = round(8.6)  =  9  ← igual que el viernes
Día 8 (dom): wde=5  → ideal = 9                                           ← plano, no cambia
Día 9 (lun): wde=6  → ideal = round(30 × (1 - 6/7)) = round(4.3)  =  4
Día 10(mar): wde=7  → ideal = round(30 × (1 - 7/7)) = 0
```

Los sábados y domingos el contador `wde` no incrementa → la línea ideal permanece plana. En el gráfico esos días se muestran con fondo gris.

### Línea actual (actual)

Representa las subtareas que siguen abiertas al final de cada día:

```
actual(día) = total - cantidad de subtareas con resolutiondate ≤ ese día
```

Solo cuentan subtareas que tienen `resolutiondate` real en Jira. Una subtarea con status `done` pero sin `resolutiondate` (puede ocurrir en cierres manuales o migraciones) se trata como **abierta** — no se asume ninguna fecha de cierre.

Solo se calcula hasta el día de hoy. Los días futuros reciben `null` — la línea se corta y no se proyecta hacia adelante.

### Subtareas creadas por día (createdCount)

Cada punto de la serie incluye cuántas subtareas fueron creadas en ese día específico, usando el campo `created` de Jira. Este valor se usa para:
- Los **bubbles naranjas** en el gráfico (el radio crece con el conteo)
- El tooltip al pasar el cursor
- El KPI "Created today"

---

## 4. KPIs — cálculo de cada indicador

### Subtasks closed

```
closed = total - lastActual.actual
```

Toma el último punto de la serie donde `actual` no es `null` (el día más reciente con datos). El porcentaje de completitud determina el color:

| % cerradas | Color |
|---|---|
| ≥ 70% | Verde |
| 40–69% | Azul |
| < 40% | Gris |

### Subtasks remaining

```
remaining = total - closed
```

Simple complemento. Verde si es 0, azul si quedan tareas.

### Burndown rate

Compara el estado actual contra donde debería estar según la línea ideal:

```
delta = ideal(hoy) - actual(hoy)
```

| delta | Interpretación | Color |
|---|---|---|
| > 0 | Adelantado (se han cerrado más de lo esperado) | Verde |
| = 0 | En línea con el plan | Verde |
| < 0 | Atrasado (quedan más abiertas de lo esperado) | Rojo |

Si hoy no tiene datos (sprint futuro o fin de semana), usa el último punto conocido.

### Stories progress

Cuenta las historias padre cuya `statusCategory === 'done'`:

```
doneStories  = issues.filter(s => s.statusCategory === 'done').length
pendingStories = totalStories - doneStories
```

### Created today

```
createdToday = serie[hoy].createdCount
```

Subtareas cuyo campo `created` de Jira corresponde a la fecha actual. Un valor mayor que 0 indica que el alcance del sprint creció ese día — señal de alerta para el equipo.

### Sprint progress

Porcentaje de tiempo transcurrido del sprint, basado en fechas de calendario (no días laborables):

```
progress = clamp(0, 100, round((now - startDate) / (endDate - startDate) × 100))
```

| % transcurrido | Color |
|---|---|
| ≥ 80% | Rojo — sprint casi terminado |
| 50–79% | Naranja |
| < 50% | Azul |

Combinado con "Subtasks closed", permite identificar rápidamente si el equipo va a tiempo: si el sprint progress es 60% y subtasks closed es 20%, hay un problema.

---

## 5. Visualización del gráfico

### Dos líneas

| Línea | Color | Estilo | Significado |
|---|---|---|---|
| Ideal | Gris `#97a0af` | Discontinua | Ritmo esperado de cierre |
| Actual | Azul `#0052cc` | Sólida | Subtareas realmente abiertas cada día |

### Fines de semana

Los sábados y domingos se identifican verificando el día de la semana con `getUTCDay()` (usando mediodía UTC para evitar cambios de día por timezone). Se renderizan como `ReferenceArea` agrupando pares Sáb-Dom consecutivos en un solo rango con fondo gris `#e8edf3`.

> **Por qué agrupar y no uno por día:** Recharts requiere que `x1 ≠ x2` en un eje categórico para que el área tenga ancho. Un rango `x1=sábado, x2=domingo` da ancho real al área sombreada.

### Bubbles de creación

Cada punto de la línea Actual se reemplaza por un `CreatedBubble`:
- Si ese día no hubo subtareas creadas → invisible (no dibuja nada)
- Si hubo creaciones → círculo naranja semitransparente con el número en el centro
- El radio crece: `r = 6 + count × 2` (más creaciones = círculo más grande)

### Badge de estado en el árbol de issues

El badge de estado de cada subtarea muestra visualmente si está contabilizada en el gráfico:

| Condición | Badge |
|---|---|
| Tiene `resolutiondate` | Fondo de color (verde / azul / gris según categoría) |
| No tiene `resolutiondate` | Sin fondo (transparente) — abierta en el gráfico |

Esto permite identificar de un vistazo qué subtareas ya "bajaron" la línea actual y cuáles siguen pendientes, incluso si su status en Jira es `done` pero sin fecha de cierre registrada.

### Corte de la línea actual

La línea Actual recibe `null` para días futuros. Recharts con `connectNulls={false}` corta la línea en ese punto — nunca se proyecta hacia adelante.

---

## 6. Comparación ideal vs actual — cómo leerlo

```
         ↑ subtareas abiertas
   30 ┤ ●
   25 ┤  \  ← ideal (gris)
   20 ┤   \    ●─● ← actual se "pega" al ideal: equipo al día
   15 ┤    \  /
   10 ┤     \/
    5 ┤      \  ● ← actual por debajo del ideal: adelantados
    0 ┤───────────────────────→ días del sprint
```

| Situación | Actual vs Ideal | Burndown rate |
|---|---|---|
| Equipo al día | Las líneas van juntas | delta ≈ 0 |
| Adelantados | Actual por debajo de ideal | delta > 0 (verde) |
| Atrasados | Actual por encima de ideal | delta < 0 (rojo) |
| Scope creep | La línea actual sube en algún día | createdCount > 0 ese día |

---

## 7. Consideraciones de precisión

- **Timezone:** Todas las fechas se comparan en UTC. Los ticks del eje X y los badges se construyen con `dateStr + 'T12:00:00'` (mediodía local) para evitar que una fecha UTC medianoche aparezca como el día anterior en zonas horarias occidentales.
- **Comparación ISO completa:** El filtro de exclusión de subtareas usa el string ISO completo (`resolutiondate >= startDate`), no solo la parte de fecha, para capturar correctamente tareas cerradas el mismo día del inicio del sprint pero antes de la hora de arranque.
- **Días laborables con UTC:** `isWorkingDay` usa `getUTCDay()` con `T12:00:00Z` para que el cálculo sea consistente independientemente del timezone del servidor.
