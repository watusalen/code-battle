import { Weapon } from '../../components/Weapon';
import { Arena } from '../../core/Arena';
import { Battle } from '../../core/Battle';
import { STANDARD_EQUIPMENT } from '../../core/GameRules';
import { Robot } from '../../core/Robot';
import { Simulation } from '../../engine/Simulation';
import { MAX_SLOW_TURNS, SLOW_TURN_MS, TURN_TIMEOUT_MS } from '../../workshop/RobotBrain';

/**
 * What an example is, so that the tests know how to try it:
 * - turn: statements that go inside executeTurn()
 * - members: attributes and methods that go inside a robot class (it brings its own executeTurn)
 * - class: a whole robot file
 * - crash-alone: valid code that throws when no enemy is on the radar
 * - crash-trial: code that throws as soon as the robot plays
 */
export type ExampleKind = 'turn' | 'members' | 'class' | 'crash-alone' | 'crash-trial';

export interface Example {
  readonly kind: ExampleKind;
  readonly code: string;
}

export interface ApiItem {
  readonly signature: string;
  readonly what: string;
  readonly careful?: string;
  readonly example?: Example;
}

export type Block =
  | { readonly type: 'text'; readonly paragraphs: readonly string[] }
  | { readonly type: 'list'; readonly items: readonly string[] }
  | { readonly type: 'diagram'; readonly code: string }
  | { readonly type: 'example'; readonly title?: string; readonly text?: string; readonly example: Example }
  | { readonly type: 'api'; readonly owner: 'Robot' | 'Position'; readonly items: readonly ApiItem[] }
  | { readonly type: 'table'; readonly head: readonly [string, string, string?]; readonly rows: readonly (readonly [string, string, string?])[] }
  | { readonly type: 'gallery' };

export interface GuideSection {
  readonly id: string;
  readonly title: string;
  readonly blocks: readonly Block[];
}

const turn = (code: string): Example => ({ kind: 'turn', code });
const members = (code: string): Example => ({ kind: 'members', code });

/** Numbers are written the Brazilian way (comma), and always read from the real rules. */
const n = (value: number): string => String(Math.round(value * 100) / 100).replace('.', ',');

const { weapon, movement, radarRange } = STANDARD_EQUIPMENT;
const arena = new Arena();
const half = arena.getHalfSize();
const turnsPerSecond = Simulation.TICKS_PER_SECOND;
const fullPowerShots = Math.floor(Robot.MAX_ENERGY / (Weapon.MAX_POWER * weapon.energyPerPower));

/** The body of the example as it is shown to the student: statements get their executeTurn() around them. */
export function displayCode(example: Example): string {
  if (example.kind === 'class' || example.kind === 'members') return example.code;
  const body = example.code
    .split('\n')
    .map((line) => (line ? `  ${line}` : line))
    .join('\n');
  return `protected executeTurn(): void {\n${body}\n}`;
}

/** The example as a complete robot file, ready to compile. */
export function asRobotFile(example: Example): string {
  if (example.kind === 'class') return example.code;
  const body = example.kind === 'members' ? example.code : displayCode(example);
  const indented = body
    .split('\n')
    .map((line) => (line ? `  ${line}` : line))
    .join('\n');
  return `class Exemplo extends Robot {\n  getName(): string {\n    return 'Exemplo';\n  }\n\n${indented}\n}\n`;
}

/** Short name of each section on the chips of the guide page. */
export const CHIP_LABELS: Readonly<Record<string, string>> = {
  'como-funciona': 'Como funciona',
  anatomia: 'Partes',
  mapa: 'Mapa',
  numeros: 'Números',
  ver: 'Ver',
  contato: 'Contato',
  agir: 'Agir',
  manobras: 'Manobras',
  memoria: 'Memória',
  receitas: 'Receitas',
  erros: 'Erros',
  aparencia: 'Aparência',
  regras: 'Regras',
};

export const GUIDE: readonly GuideSection[] = [
  {
    id: 'como-funciona',
    title: '1. O jogo em um minuto',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          `A batalha é dividida em turnos. Na velocidade normal passam ${turnsPerSecond} turnos por segundo.`,
          'A cada turno, o jogo chama o método `executeTurn()` do seu robô, uma vez. É nele que você olha em volta e decide o que fazer: andar, girar, mirar, atirar. Quando o método termina, o turno do seu robô acaba.',
          'Você não controla o robô durante a luta. Você escreve a lógica no `executeTurn()`, e o robô repete essa lógica sozinho, turno após turno, até a batalha acabar.',
        ],
      },
      {
        type: 'text',
        paragraphs: [
          'Guarde esta regra, porque ela explica muitos erros: o `executeTurn()` começa do zero a cada turno. Tudo o que você cria dentro dele (`const`, `let`) some quando ele termina. Para lembrar de algo de um turno para o outro, use atributos da classe (veja a seção “Lembrar coisas”).',
          'Todos os robôs olham a arena ao mesmo tempo, antes de qualquer um agir. Então não importa quem está primeiro na lista.',
        ],
      },
    ],
  },
  {
    id: 'anatomia',
    title: '2. As partes de um robô',
    blocks: [
      { type: 'text', paragraphs: ['Este é o menor robô que funciona. Logo abaixo, cada parte explicada.'] },
      {
        type: 'example',
        example: {
          kind: 'class',
          code: `class MeuRobo extends Robot {
  getName(): string {
    return 'Meu Robô';
  }

  protected executeTurn(): void {
    const enemy = this.getNearestEnemy();
    if (!enemy) {
      this.searchForEnemies();
      return;
    }
    this.aimAt(enemy.position);
  }
}`,
        },
      },
      {
        type: 'table',
        head: ['Parte', 'O que é'],
        rows: [
          ['class MeuRobo extends Robot', 'Cria o seu robô. `extends Robot` quer dizer: ele herda tudo o que um robô sabe fazer (andar, atirar, usar o radar, ter vida). O nome `MeuRobo` é você quem escolhe.'],
          ['getName()', 'O nome que aparece na arena, com até 18 letras. Escolha um nome só seu: se dois robôs tiverem o mesmo nome, ninguém sabe quem é quem.'],
          ['protected executeTurn(): void', 'O cérebro do robô, chamado uma vez por turno. Escreva exatamente assim, com `protected`.'],
          ['this', 'Quer dizer “este robô”. Tudo o que o robô sabe ou faz começa com `this.` (`this.move()`, `this.getHealth()`...).'],
          ['{ }', 'Cada par de chaves abre e fecha um bloco. Se faltar uma, o editor mostra “Linha N: ... expected”.'],
        ],
      },
      {
        type: 'text',
        paragraphs: [
          'Além desses, existem três métodos opcionais: `getColor()` (a cor do robô), `getSprite()` (o desenho) e `getStrategy()` (uma frase que descreve a sua estratégia). Eles só mudam a aparência e o texto mostrado; não deixam o robô mais forte.',
        ],
      },
    ],
  },
  {
    id: 'mapa',
    title: '3. O mapa, os ângulos e as duas direções',
    blocks: [
      {
        type: 'list',
        items: [
          `A arena é um quadrado de ${arena.getSize()} de lado, e o ponto \`(0, 0)\` fica exatamente no meio dela. As paredes ficam em \`x\` e \`y\` iguais a -${half} e ${half}.`,
          '`x` aumenta para a direita (e fica negativo à esquerda do meio). `y` aumenta para BAIXO (e fica negativo acima do meio), ao contrário do que se aprende em matemática.',
          'Um ângulo é medido em graus. Veja o desenho abaixo. Ângulo positivo gira no sentido horário (para a direita, na tela).',
        ],
      },
      {
        type: 'diagram',
        code: `            y = -${half}   (parede de cima)
          +-------------+-------------+
          |             |             |
          |             |             |
x = -${half}  +-------------+-------------+  x = ${half}
          |           (0, 0)          |
          |             |             |
          +-------------+-------------+
            y = ${half}   (parede de baixo)

Ângulos:     -90° (cima)
                 |
 180° (esquerda) +--- 0° (direita)
                 |
             90° (baixo)`,
      },
      {
        type: 'text',
        paragraphs: [
          'O robô tem duas direções independentes: a do corpo (`getHeading()`: para onde ele anda) e a da arma (`getAimAngle()`: para onde ele atira). Você pode andar para um lado e mirar para outro.',
          'No começo da batalha cada robô aparece em um lugar sorteado da arena, virado para uma direção também sorteada. Você não sabe onde vai começar: seu robô precisa procurar os inimigos.',
          'O radar enxerga em volta inteira. Você não precisa virar para ver um inimigo atrás de você.',
          'Uma posição é um objeto com `x` e `y`. Ela também sabe fazer contas:',
        ],
      },
      {
        type: 'api',
        owner: 'Position',
        items: [
          { signature: 'posicao.x e posicao.y', what: 'As coordenadas.' },
          { signature: 'distanceTo(outra)', what: 'A distância até outra posição.' },
          { signature: 'angleTo(outra)', what: 'O ângulo, em graus, de uma posição até a outra.' },
          { signature: 'translate(ângulo, distância)', what: 'A posição que você alcança se andar essa distância nesse ângulo. Devolve uma posição nova; a original não muda.' },
        ],
      },
      {
        type: 'example',
        example: turn(`const enemy = this.getNearestEnemy();
if (!enemy) return;

const eu = this.getPosition();
const longe = eu.distanceTo(enemy.position);   // igual a enemy.distance
const angulo = eu.angleTo(enemy.position);     // igual a enemy.bearing
this.setStatus('Distância: ' + Math.round(longe));`),
      },
    ],
  },
  {
    id: 'numeros',
    title: '4. Os números do jogo',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Todos os robôs recebem o mesmo equipamento. Não dá para escolher arma melhor: quem ganha é quem tem a melhor estratégia.',
        ],
      },
      {
        type: 'table',
        head: ['O quê', 'Valor', 'Explicando'],
        rows: [
          ['Vida', `${Robot.MAX_HEALTH}`, 'Começa cheia e não se recupera. Chegou a zero, o robô é destruído.'],
          ['Energia', `${Robot.MAX_ENERGY} (volta ${n(Robot.ENERGY_REGEN_PER_TICK)} por turno)`, 'Cada tiro gasta energia. Sem energia suficiente, o `fire()` não atira.'],
          ['Potência do tiro', `de ${n(Weapon.MIN_POWER)} a ${n(Weapon.MAX_POWER)}`, 'Valor que você passa ao `fire()`. Fora dessa faixa, dá erro e o robô é desligado.'],
          ['Dano de um tiro', `potência × ${n(weapon.damagePerPower)}`, `Potência ${n(Weapon.MAX_POWER)} tira ${n(Weapon.MAX_POWER * weapon.damagePerPower)} de vida do inimigo.`],
          ['Energia gasta', `potência × ${n(weapon.energyPerPower)}`, `Potência ${n(Weapon.MAX_POWER)} gasta ${n(Weapon.MAX_POWER * weapon.energyPerPower)}; com energia cheia dá para uns ${fullPowerShots} tiros seguidos.`],
          ['Recarga da arma', `${weapon.cooldownTicks} turnos`, 'Depois de atirar, a arma precisa esperar para atirar de novo.'],
          ['Velocidade da bala', `${weapon.bulletSpeed} por turno`, `Atravessar a arena leva uns ${Math.round(arena.getSize() / weapon.bulletSpeed)} turnos: por isso vale mirar onde o inimigo vai estar.`],
          ['Andar', `até ${n(movement.maxSpeed)} por turno`, 'Limite por turno, somando todas as chamadas de `move()`.'],
          ['Girar o corpo', `até ${movement.maxTurnRate}° por turno`, `Virar 90° leva ${Math.ceil(90 / movement.maxTurnRate)} turnos.`],
          ['Girar a arma', `até ${weapon.turnRate}° por turno`, 'Mirar também leva tempo.'],
          ['Radar', `${radarRange} de alcance`, 'Quem está mais longe que isso não aparece.'],
          ['Tamanho do robô', `raio ${Robot.RADIUS}`, 'A bala acerta se passar a essa distância do centro.'],
          ['Bater na parede', `-${n(Battle.WALL_DAMAGE)} de vida por turno`, 'Não vale a pena ficar encostado.'],
          ['Bater em outro robô', `-${n(Battle.RAM_DAMAGE)} de vida para cada um`, 'Por turno encostados.'],
        ],
      },
    ],
  },
  {
    id: 'ver',
    title: '5. Ver o que está em volta',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Estes métodos só olham: não mudam nada no jogo. Os que devolvem um “contato” estão detalhados na próxima seção.',
        ],
      },
      {
        type: 'api',
        owner: 'Robot',
        items: [
          {
            signature: 'getNearestEnemy()',
            what: 'O inimigo mais próximo dentro do alcance do radar. Se não houver ninguém ao alcance, devolve `undefined`, que quer dizer “nada”.',
            careful: 'Sempre teste se existe antes de usar: `if (!enemy) { ...; return; }`. Usar `enemy.position` sem testar derruba o robô quando o radar está vazio.',
            example: turn(`const enemy = this.getNearestEnemy();
if (!enemy) {
  this.searchForEnemies();
  return;
}
this.setStatus('Vendo ' + enemy.label + ' a ' + Math.round(enemy.distance));`),
          },
          {
            signature: 'getWeakestEnemy()',
            what: 'O inimigo com menos vida entre os que o radar enxerga (ou `undefined`).',
            example: turn(`const alvo = this.getWeakestEnemy();
if (alvo && this.aimAt(alvo.position)) {
  this.fire(2);
}`),
          },
          {
            signature: 'getEnemies()',
            what: 'A lista de todos os inimigos no radar, do mais perto ao mais longe. Pode estar vazia: confira com `.length`.',
            example: turn(`for (const enemy of this.getEnemies()) {
  if (enemy.distance < 200) {
    this.setStatus('Perigo: ' + enemy.label + ' está muito perto!');
  }
}`),
          },
          {
            signature: 'findIncomingBullet()',
            what: `Uma bala de outro robô que está vindo na sua direção e vai passar perto de você (ou \`undefined\`). Ela só aparece quando já está bem perto: a menos de ${Robot.DODGE_RANGE} de distância. Use junto com \`evade()\`.`,
            example: turn(`const bala = this.findIncomingBullet();
if (bala) {
  this.evade(bala);
  return;
}`),
          },
          { signature: 'getIncomingBullets()', what: 'A lista de todas as balas de outros robôs que o radar enxerga.' },
          { signature: 'getHealth()', what: 'Sua vida agora (um número de 0 a 100).' },
          { signature: 'getEnergy()', what: 'Sua energia agora (um número de 0 a 100).' },
          { signature: 'getPosition()', what: 'Onde você está: uma posição com `x` e `y`.' },
          { signature: 'getHeading()', what: 'Para onde o corpo aponta, em graus.' },
          { signature: 'getAimAngle()', what: 'Para onde a arma aponta, em graus.' },
          { signature: 'getSpeed()', what: 'Quanto o robô andou no turno anterior (negativo se foi de ré). Durante o turno atual esse valor não muda, por mais que você ande.' },
          { signature: 'getMaxSpeed()', what: 'O máximo que dá para andar em um turno.' },
          {
            signature: 'canFire(potência)',
            what: '`true` se a arma já recarregou e há energia para um tiro dessa potência.',
            example: turn(`if (this.canFire(3)) {
  this.setStatus('Arma pronta!');
}`),
          },
          {
            signature: 'hasCollided()',
            what: '`true` se, no turno anterior, o robô bateu em uma parede ou em outro robô.',
            example: turn(`if (this.hasCollided()) {
  this.setStatus('Bati em alguma coisa!');
}`),
          },
          {
            signature: 'getArenaSize()',
            what: `O comprimento do lado da arena (um número, ${arena.getSize()}). Como o centro é \`(0, 0)\`, as paredes ficam a metade disso para cada lado.`,
            example: turn(`const limite = this.getArenaSize() / 2;
if (Math.abs(this.getPosition().x) > limite - 60) {
  this.setStatus('Perto da parede');
}`),
          },
          { signature: 'getTurnCount()', what: 'Quantos turnos o seu robô já jogou. O primeiro turno é o 1.' },
        ],
      },
    ],
  },
  {
    id: 'contato',
    title: '6. O que vem dentro de um “contato” do radar',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Quando o radar enxerga algo, você recebe um contato: uma fotografia daquele instante. Os campos são só para ler, e tentar mudar algum deles dá erro.',
          'Exemplo: um inimigo a 300 de distância, exatamente na direção 0° (para a direita, na tela), teria `distance = 300` e `bearing = 0`, não importa para onde o seu robô esteja apontando.',
        ],
      },
      {
        type: 'table',
        head: ['Campo', 'O que é'],
        rows: [
          ['label', 'O nome do robô (nas balas, “Bala”).'],
          ['position', 'Onde ele está (uma posição com `x` e `y`).'],
          ['distance', 'A distância dele até você.'],
          ['bearing', 'O ângulo de você até ele, em graus, contado como no desenho da seção 3. Para virar o corpo ou a arma para ele, use este valor.'],
          ['heading', 'Para onde ele está apontando. Em uma bala, é a direção em que ela viaja.'],
          ['speed', 'Quanto ele andou no último turno.'],
          ['strength', 'A vida dele (em uma bala, o dano que ela causa).'],
          ['id', 'Um número único: serve para saber se é o mesmo robô de um turno para o outro.'],
        ],
      },
    ],
  },
  {
    id: 'agir',
    title: '7. Agir',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Estas são as ações básicas. Elas só funcionam dentro do `executeTurn()`, e cada uma tem um limite por turno: pedir mais do que o limite não adianta, o excesso é ignorado.',
        ],
      },
      {
        type: 'api',
        owner: 'Robot',
        items: [
          {
            signature: 'move(distância)',
            what: `Anda na direção em que o corpo aponta. Valor negativo anda de ré. No máximo ${n(movement.maxSpeed)} por turno, somando todas as chamadas.`,
            example: turn(`this.turn(5);   // gira 5° para a direita
this.move(3);   // anda 3 para a frente`),
          },
          {
            signature: 'turn(graus)',
            what: `Gira o corpo. Positivo gira para a direita, negativo para a esquerda. No máximo ${movement.maxTurnRate}° por turno.`,
          },
          {
            signature: 'turnToward(ângulo)',
            what: 'Gira o corpo em direção a um ângulo, o quanto o limite do turno permitir. Chame em todo turno, e o robô vai virando até chegar.',
            example: turn(`const enemy = this.getNearestEnemy();
if (enemy) {
  this.turnToward(enemy.bearing);   // vira o corpo para o inimigo
  this.move(this.getMaxSpeed());    // e anda na direção dele
}`),
          },
          {
            signature: 'aimAt(posição)',
            what: `Gira a arma em direção a um ponto (no máximo ${weapon.turnRate}° por turno). Devolve \`true\` quando a arma já está apontando para lá, e \`false\` enquanto ainda está girando.`,
            careful: 'A arma gira devagar. Atirar com `aimAt()` devolvendo `false` é atirar para o lado errado. Por isso o padrão é: `if (this.aimAt(...)) { this.fire(...); }`.',
            example: turn(`const enemy = this.getNearestEnemy();
if (!enemy) return;

if (this.aimAt(enemy.position)) {
  this.fire(2);
}`),
          },
          {
            signature: 'aimToward(ângulo)',
            what: 'Como o `aimAt()`, mas recebe um ângulo em vez de uma posição. Devolve quantos graus ainda faltam.',
          },
          {
            signature: 'fire(potência)',
            what: `Atira na direção da arma (não do corpo). A potência vai de ${n(Weapon.MIN_POWER)} a ${n(Weapon.MAX_POWER)}. Devolve \`true\` se o tiro saiu e \`false\` se a arma está recarregando ou falta energia.`,
            careful: `Potência fora da faixa (por exemplo ${n(Weapon.MAX_POWER + 1)}, ou 0) é um erro: o robô é desligado. Se sua potência vem de uma conta, confira os limites.`,
          },
          {
            signature: 'setStatus(texto)',
            what: 'Escreve um texto no cartão do robô, na aba Arena (até 60 letras). É a melhor ferramenta para descobrir o que o robô está pensando: escreva o estado dele em cada ramo do código.',
            example: turn(`this.setStatus('Vida: ' + Math.ceil(this.getHealth()));`),
          },
        ],
      },
    ],
  },
  {
    id: 'manobras',
    title: '8. Manobras prontas',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Estas já vêm prontas, feitas com as ações básicas. Elas respeitam as paredes e os limites do turno, e você pode misturar à vontade com as suas.',
        ],
      },
      {
        type: 'api',
        owner: 'Robot',
        items: [
          {
            signature: 'searchForEnemies()',
            what: 'Vai para o centro da arena girando a arma. Use quando o radar estiver vazio.',
          },
          {
            signature: 'retreatFrom(contato)',
            what: 'Se afasta do contato, contornando as paredes.',
            example: turn(`const enemy = this.getNearestEnemy();
if (enemy && enemy.distance < 150) {
  this.retreatFrom(enemy);
}`),
          },
          {
            signature: 'strafeAround(contato, velocidade)',
            what: 'Circula em volta do contato, de lado, e inverte o sentido de tempos em tempos (ou quando bate em algo). Um alvo em movimento é mais difícil de acertar.',
            example: turn(`const enemy = this.getNearestEnemy();
if (enemy) {
  this.strafeAround(enemy, this.getMaxSpeed());
}`),
          },
          {
            signature: 'evade(bala)',
            what: 'Vira e anda para o lado, saindo do caminho da bala que você recebeu de `findIncomingBullet()`. Como a bala só aparece quando já está muito perto, desviar é o último recurso: se der, mantenha o robô sempre em movimento.',
          },
          {
            signature: 'predictPosition(contato)',
            what: 'Calcula onde o contato vai estar quando uma bala disparada agora chegar até ele. Mire nesse ponto, e não onde ele está agora.',
            example: turn(`const enemy = this.getNearestEnemy();
if (enemy && this.aimAt(this.predictPosition(enemy))) {
  this.fire(2);
}`),
          },
          {
            signature: 'drive(direção, distância)',
            what: 'Vira o corpo em direção a um ângulo (no limite de giro do turno) e anda. Se for mais rápido, vai de ré em vez de dar meia-volta. Se o corpo estiver apontando para longe, o robô só chega à direção pedida depois de alguns turnos.',
            example: turn(`this.drive(0, 4);   // vai para a direita da tela, virando aos poucos`),
          },
          {
            signature: 'findOpenHeading(ângulo)',
            what: 'Devolve a direção mais próxima do ângulo desejado que não bate em parede.',
            example: turn(`const direcao = this.findOpenHeading(0);   // quero ir para a direita, sem bater na parede
this.drive(direcao, this.getMaxSpeed());`),
          },
        ],
      },
    ],
  },
  {
    id: 'memoria',
    title: '9. Lembrar coisas de um turno para o outro',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Lembra da regra da seção 1? Variáveis criadas dentro do `executeTurn()` somem no fim do turno. Para guardar algo, crie um atributo da classe, fora do `executeTurn()`, com `private`.',
          'No exemplo, `tiros` é criado uma vez com valor 0 e vive durante toda a batalha. `this.tiros++` soma 1 a ele.',
          'Repare no `&&`: o `fire(2)` só roda se o `aimAt()` devolver `true`. Então o tiro só é contado quando saiu de verdade.',
        ],
      },
      {
        type: 'example',
        example: members(`private tiros = 0;

protected executeTurn(): void {
  const enemy = this.getNearestEnemy();
  if (!enemy) {
    this.searchForEnemies();
    return;
  }

  if (this.aimAt(enemy.position) && this.fire(2)) {
    this.tiros++;
  }
  this.setStatus('Tiros: ' + this.tiros);
}`),
      },
    ],
  },
  {
    id: 'receitas',
    title: '10. Receitas prontas',
    blocks: [
      { type: 'text', paragraphs: ['Copie, rode, mude um número e veja o que acontece. É a melhor maneira de aprender.'] },
      {
        type: 'example',
        title: 'Atacar quando está bem, fugir quando está mal',
        example: turn(`const enemy = this.getNearestEnemy();
if (!enemy) {
  this.searchForEnemies();
  return;
}

if (this.getHealth() > 50) {
  this.setStatus('Atacando');
  this.turnToward(enemy.bearing);
  this.move(this.getMaxSpeed());
} else {
  this.setStatus('Fugindo');
  this.retreatFrom(enemy);
}

if (this.aimAt(enemy.position)) {
  this.fire(2);
}`),
      },
      {
        type: 'example',
        title: 'Desviar de tiros, circular o inimigo e mirar no futuro',
        example: turn(`const enemy = this.getNearestEnemy();
if (!enemy) {
  this.searchForEnemies();
  return;
}

const bala = this.findIncomingBullet();
if (bala) {
  this.evade(bala);
} else {
  this.strafeAround(enemy, this.getMaxSpeed());
}

if (this.aimAt(this.predictPosition(enemy))) {
  this.fire(2);
}`),
      },
      {
        type: 'example',
        title: 'Gastar energia só quando vale a pena',
        example: turn(`const enemy = this.getNearestEnemy();
if (!enemy) {
  this.searchForEnemies();
  return;
}

const potencia = enemy.distance < 200 ? 3 : 1;
if (this.getEnergy() > 20 && this.aimAt(enemy.position)) {
  this.fire(potencia);
}`),
      },
      {
        type: 'example',
        title: 'Trocar de lado quando bater em algo',
        example: members(`private lado = 1;

protected executeTurn(): void {
  if (this.hasCollided()) {
    this.lado = -this.lado;
  }
  this.turn(10 * this.lado);
  this.move(this.getMaxSpeed());
}`),
      },
    ],
  },
  {
    id: 'erros',
    title: '11. Erros comuns e o que fazer',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Ao clicar em “Salvar e validar”, o robô é testado contra um boneco parado e os erros aparecem embaixo do editor. Erros que só acontecem em situações específicas aparecem no Registro da batalha, na aba Arena, com a palavra “travou”: o robô é desligado e a batalha continua sem ele.',
        ],
      },
      {
        type: 'table',
        head: ['Mensagem', 'O que significa', 'Como resolver'],
        rows: [
          ["Cannot read properties of undefined (reading 'position')", 'Você usou o inimigo sem testar se ele existe. Acontece quando o radar está vazio.', 'Escreva `if (!enemy) { this.searchForEnemies(); return; }` antes de usar.'],
          ['Potência de tiro inválida (99)', 'O número passado ao `fire()` está fora da faixa permitida.', `Use um valor de ${n(Weapon.MIN_POWER)} a ${n(Weapon.MAX_POWER)}.`],
          [`O robô demorou mais de ${TURN_TIMEOUT_MS} ms para responder`, 'O `executeTurn()` não terminou a tempo: quase sempre é um `while (true)` ou um laço que nunca acaba.', 'Revise os laços. No `executeTurn()`, quase nunca é preciso um `while`.'],
          [`O robô demorou mais de ${SLOW_TURN_MS} ms para decidir em mais de ${MAX_SLOW_TURNS} turnos`, 'O robô é lento demais: a cada turno ele faz contas pesadas. Um robô lento atrasaria a batalha de todos.', 'Simplifique as contas do `executeTurn()`. Um turno normal leva menos de 1 ms.'],
          ['O robô pediu ações demais em um turno', 'Mais de 100 chamadas de `move()`, `turn()`, `aimAt()`, `fire()` ou `setStatus()` em um turno, normalmente por causa de um laço.', 'Faça no máximo as ações necessárias: cada ação extra além do limite do turno não faz efeito algum.'],
          ['Linha N: ... expected', 'Erro de escrita: faltou fechar um parêntese, uma chave ou aspas.', 'Olhe a linha indicada e a anterior.'],
          ['Declare uma classe que estende Robot', 'Faltou o `extends Robot` na primeira linha.', 'Escreva `class MeuRobo extends Robot {`'],
          ['Implemente o método executeTurn()', 'A classe não tem o método `executeTurn()`.', 'Acrescente `protected executeTurn(): void { }`'],
        ],
      },
      {
        type: 'text',
        paragraphs: [
          'O robô não anda, não gira ou não atira e não deu erro? Quase sempre é a lógica. Use `setStatus()` em cada ramo do código e observe o cartão do robô: ele mostra qual ramo está rodando.',
          'Dois enganos clássicos: o robô nunca atira porque `aimAt()` nunca devolve `true` (o alvo está sempre em movimento ou a mira está errada), e o robô gira sem parar porque `turn()` recebe sempre um número fixo (para virar até um alvo, use `turnToward()`).',
        ],
      },
      {
        type: 'example',
        title: 'Errado: usar o inimigo sem testar (derruba o robô quando o radar está vazio)',
        example: { kind: 'crash-alone', code: `const enemy = this.getNearestEnemy();\nthis.aimAt(enemy.position);` },
      },
      {
        type: 'example',
        title: 'Errado: potência fora da faixa (o robô é desligado logo no primeiro tiro)',
        example: { kind: 'crash-trial', code: `const enemy = this.getNearestEnemy();\nif (enemy && this.aimAt(enemy.position)) {\n  this.fire(99);\n}` },
      },
    ],
  },
  {
    id: 'aparencia',
    title: '12. Aparência',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'A aparência é só enfeite: escolha qualquer corpo e qualquer arma, sem prejuízo ou vantagem. Escreva estes métodos na sua classe:',
        ],
      },
      {
        type: 'example',
        example: members(`getColor(): string {
  return '#ff922b';
}

getSprite(): RobotSprite {
  return { body: 'bolota', gun: 'rifle' };
}

getStrategy(): string {
  return 'Fica longe e atira com cuidado.';
}

protected executeTurn(): void {
  this.setStatus('Parado');
}`),
      },
      { type: 'gallery' },
    ],
  },
  {
    id: 'regras',
    title: '13. Regras da batalha e como o seu código roda',
    blocks: [
      {
        type: 'list',
        items: [
          'Podem lutar quantos robôs você quiser (no mínimo 2). Com muitos robôs a batalha pode ficar lenta.',
          `Vence o último robô vivo. Depois de ${Battle.DEFAULT_MAX_TICKS / turnsPerSecond / 60} minutos, vence quem tiver mais vida (se empatar, quem causou mais dano; se ainda empatar, é empate).`,
          'Se o `executeTurn()` lançar um erro, ou demorar demais para decidir, o robô é desligado (destruído) e o motivo aparece no Registro da batalha. Os outros continuam lutando.',
          'O código de cada robô roda isolado, longe da página do jogo. A cada turno ele recebe só o que o radar enxerga e devolve as ações que quer fazer. Quem aplica as ações, com todos os limites, é o jogo.',
          'Por isso, redefinir métodos como `getHealth()` ou `receiveDamage()` não dá nenhuma vantagem: só as ações contam.',
          '`getName()`, `getColor()`, `getSprite()` e `getStrategy()` são lidos uma vez, quando o robô é carregado. Se falharem, o jogo usa um valor padrão.',
          'Se o seu robô usa `Math.random()`, a mesma batalha (mesma seed) pode sair diferente a cada vez, porque só as posições iniciais seguem a seed.',
          'O editor encontra erros de escrita e de execução, mas não confere os tipos (se você passar um texto onde se espera um número, ele não avisa).',
        ],
      },
    ],
  },
];

/** Every example of the guide, in order. */
export function allExamples(): Example[] {
  return GUIDE.flatMap((section) => section.blocks.flatMap((block) => (block.type === 'example' ? [block.example] : block.type === 'api' ? block.items.flatMap((item) => (item.example ? [item.example] : [])) : [])));
}
