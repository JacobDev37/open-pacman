# SPEC 01 — Cuatro fantasmas con comportamientos distintos

> **Estado:** Approved
> **Depende de:** Ninguna
> **Fecha:** 2026-12-21
> **Objetivo:** Incorporar cuatro fantasmas con arquetipos clásicos distintos —perseguidor agresivo con anticipación, emboscador, flanqueador y huidizo— que navegan por la ruta más corta mediante BFS.

## Por qué existe esta especificación

El juego actual solo tiene dos fantasmas: `hunter`, que persigue con distancia Manhattan, y `random`, que elige direcciones al azar. El azar no produce comportamientos claramente diferenciables ni un perseguidor constante.

Esta spec define cuatro arquetipos observables y una navegación común. Las diferencias entre fantasmas provienen únicamente de su celda objetivo, no de reglas de movimiento duplicadas.

## Alcance

**Dentro:**

- Cuatro fantasmas con kind, color, celda de aparición y objetivo propios.
- Navegación común mediante BFS sobre la rejilla transitable para fantasmas.
- Recalcular el objetivo en cada celda alineada.
- Reglas de objetivo para `aggressive`, `ambusher`, `flanker` y `shy`.
- Mantener velocidad, colisiones, vidas, reinicio, victoria y derrota actuales.
- Mantener el paso por la puerta de la pen y el túnel para los fantasmas.

**Fuera del alcance (para futuras specs):**

- Potenciadores, modo asustado, comer fantasmas y ojos que regresan a la pen.
- Ciclos alternos de persecución y dispersión.
- Temporizadores de liberación o salida escalonada de la pen.
- Velocidades distintas entre fantasmas.
- Nombres, leyendas, sprites o sonidos nuevos en la interfaz.
- Cambios en el laberinto, puntuación, controles o pantallas de estado.

## Modelo de datos

En `src/js/maze.js`, `GHOST_STARTS` pasa a tener cuatro entradas. El orden coincide con `GHOST_COLORS` de `src/js/render.js`: rojo, cian, rosa y naranja.

```js
const GHOST_STARTS = [
  { x: 13, y: 14, kind: 'aggressive' }, // rojo, dentro de la pen
  { x: 12, y: 14, kind: 'flanker' },    // cian, dentro de la pen
  { x: 14, y: 14, kind: 'ambusher' },   // rosa, dentro de la pen
  { x: 15, y: 14, kind: 'shy' },        // naranja, dentro de la pen
];
```

- Las cuatro celdas son transitables y distintas.
- Todos empiezan con `dir: 'up'` y salen de la pen sin esperas.
- El estado de cada fantasma sigue siendo `{ x, y, dir, speed, kind }`; no se añaden modos ni temporizadores.
- `GHOST_SPEED` sigue siendo `0.1` celdas por frame.
- `resetPositions` reutiliza `GHOST_STARTS` y restaura `dir: 'up'` para los cuatro.

En `src/js/game.js` se añaden estos conceptos con nombres concretos:

- `ghostCell(g)`: celda redondeada actual del fantasma.
- `pacmanCell(game)`: celda redondeada actual de Pac-Man.
- `projectedCell(cell, dir, n)`: punto bruto a `n` celdas en la dirección indicada. Puede caer sobre un muro o fuera del mapa.
- `nearestWalkable(grid, point)`: celda transitable para fantasmas más cercana al punto bruto por distancia Manhattan. Una celda es transitable si está dentro de los límites y su valor no es `1`; la puerta `3` cuenta como transitable. Empates: menor `y`, luego menor `x`.
- `ghostTarget(game, g)`: celda objetivo final y transitable según el `kind`.
- `bfsDistances(grid, target)`: distancias BFS desde `target` a todas las celdas transitables para fantasmas. El grafo permite la puerta `3`, los bordes del túnel y bloquea únicamente muros y fuera de límites.
- `chooseGhostDir(game, g, target)`: entre las direcciones permitidas, excluye la opuesta a `g.dir` salvo que no haya otra opción. Elige la dirección cuya celda vecina tenga menor distancia BFS a `target`. Empates en orden `up`, `left`, `down`, `right`. Si el objetivo es inalcanzable, elige la primera dirección permitida en ese mismo orden. Sin direcciones permitidas, revierte en sentido contrario.

La dirección que se usa para anticipar a Pac-Man es siempre `pacman.dir`, nunca `nextDir`.

### Objetivos por arquetipo

| Kind | Color | Objetivo bruto | Ajuste |
| --- | --- | --- | --- |
| `aggressive` | Rojo | `pacmanCell + 2 × dirPacman` | `nearestWalkable` si no es transitable |
| `ambusher` | Rosa | `pacmanCell + 4 × dirPacman` | `nearestWalkable` si no es transitable |
| `flanker` | Cian | `2 × (pacmanCell + 2 × dirPacman) − ghostCell(aggressive)` | `nearestWalkable` si no es transitable |
| `shy` | Naranja | Si distancia BFS a Pac-Man > 8: `pacmanCell`; si ≤ 8: `{ x: 1, y: 29 }` | El objetivo ya es transitable |

Para `flanker`, el punto de 2 celdas delante de Pac-Man se calcula sin ajustar antes de aplicar el vector. El fantasma rojo de referencia es siempre el de `kind: 'aggressive'`.

## Plan de implementación

1. **Datos de los cuatro fantasmas.** Sustituir `GHOST_STARTS` en `src/js/maze.js` por las cuatro entradas. En `src/js/game.js`, adaptar la condición existente de `hunter` a `aggressive` para que el juego siga siendo jugable mientras los demás usan el comportamiento aleatorio actual. Prueba manual: iniciar partida, ver cuatro fantasmas con colores y celdas distintas, y comprobar que reaparecen en esas celdas tras perder una vida.
2. **Utilidades de celdas y ajuste de objetivo.** Añadir `ghostCell`, `pacmanCell`, `projectedCell` y `nearestWalkable` en `src/js/game.js`. Prueba manual: cargar el juego y comprobar que no hay errores en consola.
3. **Búsqueda BFS y selección de dirección.** Añadir `bfsDistances` y `chooseGhostDir` en `src/js/game.js` sin cambiar todavía el comportamiento visible. Prueba manual: cargar el juego y comprobar que no hay errores en consola.
4. **Fantasma agresivo.** Implementar la rama `aggressive` de `ghostTarget` con objetivo a 2 celdas delante y ajuste `nearestWalkable`. Hacer que `decideGhost` use BFS para `aggressive`. Prueba manual: el fantasma rojo sale de la pen y persigue a Pac-Man anticipando su dirección, sin revertir salvo en callejones sin salida.
5. **Fantasma emboscador.** Implementar la rama `ambusher` con objetivo a 4 celdas delante y ajuste. Prueba manual: el fantasma rosa sale de la pen y se dirige a la zona hacia la que avanza Pac-Man.
6. **Fantasma flanqueador.** Implementar la rama `flanker` con el vector clásico desde el fantasma rojo y ajuste. Prueba manual: el fantasma cian sale de la pen y su objetivo cambia según la posición del rojo y la dirección de Pac-Man.
7. **Fantasma huidizo y despacho completo.** Implementar la rama `shy` con umbral BFS de 8 y esquina `{ x: 1, y: 29 }`. Dejar `decideGhost` despachando explícitamente los cuatro kinds. Prueba manual: con Pac-Man lejos el naranja persigue y al acercarse se dirige a la esquina inferior izquierda; los cuatro fantasmas conviven, colisionan y reinician correctamente.

## Criterios de aceptación

- [ ] El juego carga sin errores en consola al servirlo desde `src/`.
- [ ] Al iniciar aparecen cuatro fantasmas, uno por cada color: rojo, cian, rosa y naranja.
- [ ] Los cuatro aparecen en celdas distintas dentro de la pen: `(13,14)`, `(12,14)`, `(14,14)` y `(15,14)`.
- [ ] Al comenzar la partida los cuatro salen de la pen sin temporizadores de espera.
- [ ] Tras perder una vida, cada fantasma reaparece en su celda inicial y con dirección `up`.
- [ ] El fantasma `aggressive` apunta a la celda transitable más cercana a 2 celdas delante de Pac-Man y elige la dirección de menor distancia BFS a ese objetivo.
- [ ] El fantasma `ambusher` apunta a la celda transitable más cercana a 4 celdas delante de Pac-Man.
- [ ] El fantasma `flanker` apunta a la celda transitable más cercana al resultado de `2 × (pacman + 2 × dirección) − posición del rojo`.
- [ ] El fantasma `shy` persigue la celda actual de Pac-Man cuando la distancia BFS es mayor que 8 y apunta a `(1,29)` cuando es 8 o menor.
- [ ] Ningún fantasma revierte su dirección en un cruce si existe otra dirección permitida.
- [ ] Los fantasmas atraviesan la puerta de la pen y usan el túnel como parte de las rutas BFS.
- [ ] Los cuatro fantasmas se mueven a `0.1` celdas por frame.
- [ ] Las colisiones siguen reduciendo vidas y los estados `playing`, `won` y `lost` funcionan igual que antes.
- [ ] El laberinto, los dots, la puntuación, los controles y la interfaz no cambian.

## Decisiones tomadas y descartadas

- **Sí:** cuatro arquetipos clásicos con kinds `aggressive`, `ambusher`, `flanker` y `shy`. Son reconocibles y producen comportamientos distintos sin reglas arbitrarias.
- **Sí:** BFS para todos los fantasmas. Calcula rutas reales teniendo en cuenta muros, puerta y túnel.
- **No:** mantener la heurística Manhattan actual como navegación principal. Puede quedar atrapada en rutas no óptimas y no permite diferenciar bien los objetivos.
- **Sí:** el agresivo anticipa 2 celdas. Aporta presión sin volverse tan predecible como una anticipación de 4 celdas.
- **No:** que el agresivo apunte solo a la celda actual de Pac-Man. Se descartó por ser menos agresivo.
- **Sí:** el emboscador clásico apunta a 4 celdas delante. Es su rasgo distintivo frente al agresivo.
- **Sí:** los objetivos brutos inválidos se ajustan a la celda transitable más cercana. Mantiene la intención de la anticipación mejor que volver a la celda actual de Pac-Man.
- **No:** recortar el objetivo al borde del mapa. Puede producir objetivos poco relacionados con la dirección real de Pac-Man.
- **Sí:** el flanqueador usa el vector clásico que duplica la distancia entre el rojo y el punto a 2 celdas delante de Pac-Man. Genera flanqueos distintos según la posición del rojo.
- **Sí:** el naranja usa distancia BFS y umbral 8. Es coherente con la navegación común y con su comportamiento clásico.
- **Sí:** comportamientos permanentes sin fases de dispersión. El alcance se mantiene acotado y cada fantasma conserva siempre su identidad.
- **Sí:** los cuatro empiezan dentro de la pen sin salida escalonada. La regla de cada fantasma decide su salida.
- **Sí:** misma velocidad para todos. La agresividad del rojo proviene de su objetivo y navegación, no de una ventaja de velocidad.
- **No:** velocidad mayor para el agresivo. Rompería la alineación actual basada en `0.1` y sería menos justo para el jugador.
- **Sí:** mantener la regla de no revertir salvo en callejón sin salida. Es el comportamiento clásico y evita oscilaciones.
- **No:** eliminar la regla de no revertir. El BFS podría hacer que los fantasmas dudaran o volvieran atrás constantemente.
- **No:** conservar el fantasma `random`. Se sustituye por los cuatro arquetipos definidos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El grafo BFS no coincide con el movimiento real en túnel o puerta | Construir los vecinos con la misma lógica de `canMove(..., 'ghost')` y envolver el túnel; probar una ruta que cruce ambos. |
| Un objetivo proyectado cae fuera del mapa o sobre un muro | Aplicar siempre `nearestWalkable` antes de ejecutar BFS, salvo en objetivos ya transitables como Pac-Man o la esquina. |
| El objetivo BFS es inalcanzable | `chooseGhostDir` elige la primera dirección permitida en el orden fijo y revierte solo si no existe ninguna. |
| La anticipación usa una dirección pendiente que Pac-Man todavía no puede tomar | Usar exclusivamente `pacman.dir`; la regla queda explícita y no requiere estado adicional. |
| Cambios futuros en las velocidades rompen la alineación de celdas | Mantener `GHOST_SPEED = 0.1` y no introducir multiplicadores de velocidad en esta spec. |

## Lo que **no** está en esta spec

- Potenciadores, modo asustado o fantasmas comestibles.
- Ojos que regresan a la pen.
- Ciclos de dispersión y persecución.
- Temporizadores de liberación de la pen.
- Velocidades distintas entre fantasmas.
- Nombres o leyendas en la interfaz.
- Cambios en el laberinto, puntuación o controles.

Cada uno de esos puntos, si se implementa, irá en su propia spec.
