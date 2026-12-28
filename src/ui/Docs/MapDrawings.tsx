import { Arena } from '../../core/Arena';

const HALF = new Arena().getHalfSize();
const QUARTER = HALF / 2;

/** Drawing units: the floor is a square of 280 centred in a 400 x 400 picture. */
const CENTER = 200;
const FLOOR = 280;
const FLOOR_START = CENTER - FLOOR / 2;
const FLOOR_END = CENTER + FLOOR / 2;
const TILES = 8;
const TILE = FLOOR / TILES;

/** From a coordinate of the game to a coordinate of the drawing. */
const at = (value: number): number => CENTER + (value / HALF) * (FLOOR / 2);

const DARK_TILES = Array.from({ length: TILES * TILES }, (_, index) => ({ column: index % TILES, row: Math.floor(index / TILES) })).filter(({ column, row }) => (column + row) % 2 === 1);

export function MapDrawings() {
  return (
    <div className="map-drawings">
      <figure className="panel">
        <figcaption>O mapa</figcaption>
        <MapDrawing />
      </figure>
      <figure className="panel">
        <figcaption>Os ângulos</figcaption>
        <AnglesDrawing />
      </figure>
    </div>
  );
}

function MapDrawing() {
  return (
    <svg
      viewBox="0 0 400 400"
      role="img"
      aria-label={`A arena vista de cima. O ponto (0, 0) fica no meio. x aumenta para a direita, de -${HALF} na parede esquerda a ${HALF} na parede direita. y aumenta para baixo, de -${HALF} na parede de cima a ${HALF} na parede de baixo.`}
    >
      <rect className="draw-floor" x={FLOOR_START} y={FLOOR_START} width={FLOOR} height={FLOOR} />
      {DARK_TILES.map(({ column, row }) => (
        <rect key={`${column}-${row}`} className="draw-tile" x={FLOOR_START + column * TILE} y={FLOOR_START + row * TILE} width={TILE} height={TILE} />
      ))}
      <rect className="draw-wall" x={FLOOR_START} y={FLOOR_START} width={FLOOR} height={FLOOR} rx={6} />

      <line className="draw-guide" x1={FLOOR_START} y1={CENTER} x2={CENTER} y2={CENTER} />
      <line className="draw-guide" x1={CENTER} y1={FLOOR_START} x2={CENTER} y2={CENTER} />
      <Arrow className="draw-x" x={FLOOR_END - 14} y={CENTER} length={FLOOR / 2 - 14} rotation={0} />
      <Arrow className="draw-y" x={CENTER} y={FLOOR_END - 14} length={FLOOR / 2 - 14} rotation={90} />
      <text className="draw-code draw-x" x={FLOOR_END - 26} y={CENTER - 14} textAnchor="end">
        x aumenta
      </text>
      <text className="draw-code draw-y" x={CENTER + 14} y={FLOOR_END - 22}>
        y aumenta
      </text>

      <Point x={0} y={0} labelX={-12} labelY={-12} anchor="end" />
      <Point x={QUARTER} y={-QUARTER} labelX={0} labelY={-14} anchor="middle" />
      <Point x={-QUARTER} y={QUARTER} labelX={0} labelY={-14} anchor="middle" />

      <WallLabel wall="de cima" value={`y = -${HALF}`} transform={`translate(${CENTER} 28)`} />
      <WallLabel wall="de baixo" value={`y = ${HALF}`} transform={`translate(${CENTER} 368)`} />
      <WallLabel wall="da esquerda" value={`x = -${HALF}`} transform={`translate(28 ${CENTER}) rotate(-90)`} />
      <WallLabel wall="da direita" value={`x = ${HALF}`} transform={`translate(372 ${CENTER}) rotate(90)`} />
    </svg>
  );
}

function AnglesDrawing() {
  return (
    <svg
      viewBox="0 0 400 400"
      role="img"
      aria-label="Um robô visto de cima, virado para a direita, que é 0 graus. Para baixo é 90 graus, para a esquerda é 180 graus e para cima é -90 graus. Ângulo positivo gira no sentido horário; negativo, no anti-horário."
    >
      <circle className="draw-dial" cx={CENTER} cy={CENTER} r={118} />
      <line className="draw-guide" x1={CENTER - 118} y1={CENTER} x2={CENTER + 118} y2={CENTER} />
      <line className="draw-guide" x1={CENTER} y1={CENTER - 118} x2={CENTER} y2={CENTER + 118} />

      {/* Quarter turns, stopping short of the axes so the arrowheads stay visible. */}
      <path className="draw-arc draw-x" d={arc(80, 8, 74)} />
      <Arrowhead className="draw-x" x={CENTER + 80 * cos(82)} y={CENTER + 80 * sin(82)} rotation={170} />
      <path className="draw-arc draw-y" d={arc(80, -8, -74)} />
      <Arrowhead className="draw-y" x={CENTER + 80 * cos(-82)} y={CENTER + 80 * sin(-82)} rotation={-170} />
      <text className="draw-sign draw-x" x={CENTER + 72} y={CENTER + 84} textAnchor="middle">
        +
      </text>
      <text className="draw-sign draw-y" x={CENTER + 72} y={CENTER - 68} textAnchor="middle">
        −
      </text>

      <g className="draw-robot">
        <rect className="draw-track" x={CENTER - 26} y={CENTER - 28} width={52} height={14} rx={5} />
        <rect className="draw-track" x={CENTER - 26} y={CENTER + 14} width={52} height={14} rx={5} />
        <rect className="draw-body" x={CENTER - 22} y={CENTER - 20} width={44} height={40} rx={9} />
        <rect className="draw-body" x={CENTER + 6} y={CENTER - 5} width={42} height={10} rx={3} />
        <circle className="draw-turret" cx={CENTER} cy={CENTER} r={12} />
      </g>

      <AngleLabel x={CENTER} y={46} angle="-90°" side="cima" />
      <AngleLabel x={CENTER} y={346} angle="90°" side="baixo" />
      <AngleLabel x={38} y={CENTER - 4} angle="180°" side="esquerda" />
      <AngleLabel x={362} y={CENTER - 4} angle="0°" side="direita" />
    </svg>
  );
}

const cos = (degrees: number): number => Math.cos((degrees * Math.PI) / 180);
const sin = (degrees: number): number => Math.sin((degrees * Math.PI) / 180);

/** An arc around the centre. As in the game, y grows downwards, so positive angles go clockwise. */
function arc(radius: number, from: number, to: number): string {
  const clockwise = to > from ? 1 : 0;
  return `M ${CENTER + radius * cos(from)} ${CENTER + radius * sin(from)} A ${radius} ${radius} 0 0 ${clockwise} ${CENTER + radius * cos(to)} ${CENTER + radius * sin(to)}`;
}

interface ArrowheadProps {
  readonly className: string;
  /** Where the tip is. */
  readonly x: number;
  readonly y: number;
  readonly rotation: number;
}

function Arrowhead({ className, x, y, rotation }: ArrowheadProps) {
  return <path className={`draw-head ${className}`} d="M 0 0 L -16 -9 L -16 9 Z" transform={`translate(${x} ${y}) rotate(${rotation})`} />;
}

function Arrow({ length, ...head }: ArrowheadProps & { readonly length: number }) {
  return (
    <>
      <line className={`draw-arrow ${head.className}`} x1={-length} y1={0} x2={-14} y2={0} transform={`translate(${head.x} ${head.y}) rotate(${head.rotation})`} />
      <Arrowhead {...head} />
    </>
  );
}

interface PointProps {
  readonly x: number;
  readonly y: number;
  readonly labelX: number;
  readonly labelY: number;
  readonly anchor: 'middle' | 'end';
}

function Point({ x, y, labelX, labelY, anchor }: PointProps) {
  return (
    <>
      <circle className="draw-point" cx={at(x)} cy={at(y)} r={6} />
      <text className="draw-code" x={at(x) + labelX} y={at(y) + labelY} textAnchor={anchor}>
        ({x}, {y})
      </text>
    </>
  );
}

function WallLabel({ wall, value, transform }: { readonly wall: string; readonly value: string; readonly transform: string }) {
  return (
    <g transform={transform}>
      <text className="draw-code" textAnchor="middle">
        {value}
      </text>
      <text className="draw-note" y={18} textAnchor="middle">
        parede {wall}
      </text>
    </g>
  );
}

function AngleLabel({ x, y, angle, side }: { readonly x: number; readonly y: number; readonly angle: string; readonly side: string }) {
  return (
    <>
      <text className="draw-angle" x={x} y={y} textAnchor="middle">
        {angle}
      </text>
      <text className="draw-note" x={x} y={y + 20} textAnchor="middle">
        {side}
      </text>
    </>
  );
}
