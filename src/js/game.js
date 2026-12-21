// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125; // 1/8 celda/frame -> alinea cada 8 frames
const GHOST_SPEED = 0.1;    // 1/10 celda/frame
const GHOST_DIR_ORDER = [ 'up', 'left', 'down', 'right' ];

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  for ( const row of grid ) for ( const v of row ) if ( v === 2 ) dots++;

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    grid,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map( ( g ) => ( {
      x: g.x,
      y: g.y,
      dir: 'up',
      speed: GHOST_SPEED,
      kind: g.kind,
    } ) ),
  };
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman: bloqueado por pared (1) y puerta (3)
//   ghost:  bloqueado solo por pared (1)
function isWall( grid, x, y, actor ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && actor === 'pacman' ) return true;
  return false;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty, actor );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function isGhostWalkable( grid, x, y ) {
  return y >= 0 && y < grid.length &&
    x >= 0 && x < grid[ 0 ].length &&
    grid[ y ][ x ] !== 1;
}

function wrapCellX( x, y, width ) {
  if ( y === TUNNEL_ROW ) {
    if ( x < 0 ) x += width;
    else if ( x >= width ) x -= width;
  }
  return x;
}

function stepCell( x, y, dir, width ) {
  const d = DIRS[ dir ];
  const nx = x + d.x;
  const ny = y + d.y;
  return { x: wrapCellX( nx, ny, width ), y: ny };
}

function ghostCell( g ) {
  const width = MAZE[ 0 ].length;
  const y = Math.round( g.y );
  return { x: wrapCellX( Math.round( g.x ), y, width ), y };
}

function pacmanCell( game ) {
  const p = game.pacman;
  const width = game.grid[ 0 ].length;
  const y = Math.round( p.y );
  return { x: wrapCellX( Math.round( p.x ), y, width ), y };
}

function projectedCell( cell, dir, n ) {
  const d = DIRS[ dir ] || { x: 0, y: 0 };
  return { x: cell.x + d.x * n, y: cell.y + d.y * n };
}

function nearestWalkable( grid, point ) {
  let best = null;
  let bestDist = Infinity;
  for ( let y = 0; y < grid.length; y++ ) {
    for ( let x = 0; x < grid[ 0 ].length; x++ ) {
      if ( !isGhostWalkable( grid, x, y ) ) continue;
      const dist = Math.abs( x - point.x ) + Math.abs( y - point.y );
      if ( dist < bestDist ) {
        bestDist = dist;
        best = { x, y };
      }
    }
  }
  return best;
}

function targetOrNearest( grid, point ) {
  if ( isGhostWalkable( grid, point.x, point.y ) ) return { x: point.x, y: point.y };
  return nearestWalkable( grid, point );
}

function bfsDistances( grid, target ) {
  const width = grid[ 0 ].length;
  const dist = Array.from( { length: grid.length }, () => new Array( width ).fill( Infinity ) );
  if ( !target || !isGhostWalkable( grid, target.x, target.y ) ) return dist;

  const queue = [ { x: target.x, y: target.y } ];
  dist[ target.y ][ target.x ] = 0;
  for ( let head = 0; head < queue.length; head++ ) {
    const cell = queue[ head ];
    for ( const dir of GHOST_DIR_ORDER ) {
      if ( !canMove( grid, cell.x, cell.y, dir, 'ghost' ) ) continue;
      const next = stepCell( cell.x, cell.y, dir, width );
      if ( !isGhostWalkable( grid, next.x, next.y ) ) continue;
      if ( dist[ next.y ][ next.x ] !== Infinity ) continue;
      dist[ next.y ][ next.x ] = dist[ cell.y ][ cell.x ] + 1;
      queue.push( next );
    }
  }
  return dist;
}

function ghostTarget( game, g ) {
  const grid = game.grid;
  const pCell = pacmanCell( game );
  const pDir = game.pacman.dir;

  if ( g.kind === 'aggressive' ) {
    return targetOrNearest( grid, projectedCell( pCell, pDir, 2 ) );
  }

  if ( g.kind === 'ambusher' ) {
    return targetOrNearest( grid, projectedCell( pCell, pDir, 4 ) );
  }

  if ( g.kind === 'flanker' ) {
    const red = game.ghosts.find( ( ghost ) => ghost.kind === 'aggressive' );
    const redCell = ghostCell( red );
    const ahead = projectedCell( pCell, pDir, 2 );
    const raw = {
      x: 2 * ahead.x - redCell.x,
      y: 2 * ahead.y - redCell.y,
    };
    return targetOrNearest( grid, raw );
  }

  if ( g.kind === 'shy' ) {
    const dist = bfsDistances( grid, pCell );
    const own = ghostCell( g );
    if ( dist[ own.y ][ own.x ] > 8 ) return pCell;
    return { x: 1, y: 29 };
  }

  return pCell;
}

function chooseGhostDir( game, g, target ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;
  const options = GHOST_DIR_ORDER.filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost' )
  );
  // Sin salida (callejon): permitir el giro de 180.
  if ( !options.length ) return OPPOSITE[ g.dir ];

  const dist = bfsDistances( grid, target );
  let best = options[ 0 ];
  let bestDist = Infinity;
  for ( const dir of options ) {
    const next = stepCell( g.x, g.y, dir, width );
    const d = dist[ next.y ][ next.x ];
    if ( d < bestDist ) {
      bestDist = d;
      best = dir;
    }
  }
  return best;
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot.
    if ( grid[ p.y ][ p.x ] === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

function decideGhost( game, g ) {
  const target = ghostTarget( game, g );
  g.dir = chooseGhostDir( game, g, target );
}

function moveGhost( game, g ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );
    decideGhost( game, g );
    if ( !canMove( grid, g.x, g.y, g.dir, 'ghost' ) ) return;
  }

  const d = DIRS[ g.dir ];
  g.x += d.x * g.speed;
  g.y += d.y * g.speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.ghosts.forEach( ( g, i ) => {
    g.x = GHOST_STARTS[ i ].x;
    g.y = GHOST_STARTS[ i ].y;
    g.dir = 'up';
  } );
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function update( game ) {
  movePacman( game );
  game.ghosts.forEach( ( g ) => moveGhost( game, g ) );

  for ( const g of game.ghosts ) {
    if ( collides( game.pacman, g ) ) {
      game.lives--;
      if ( game.lives <= 0 ) {
        game.state = 'lost';
        return;
      }
      resetPositions( game );
      break;
    }
  }

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
