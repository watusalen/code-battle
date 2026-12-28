import { Weapon } from '../../components/Weapon';
import { Arena } from '../../core/Arena';
import { Battle } from '../../core/Battle';
import { STANDARD_EQUIPMENT, TICKS_PER_SECOND } from '../../core/GameRules';
import { MAX_ACTIONS_AT_ONCE, Robot } from '../../core/Robot';
import { MAX_SLOW_TURNS, SLOW_TURN_MS, TURN_TIMEOUT_MS } from '../../workshop/RobotBrain';

/**
 * What an example is, so that the tests know how to try it:
 * - run: statements that go inside run()
 * - scan: statements that go inside onScannedRobot(), with the enemy that was seen
 * - members: attributes and methods that go inside a robot class (with or without its own run)
 * - class: a whole robot file
 * - crash: code that gets the robot shut down in the trial
 */
export type ExampleKind = 'run' | 'scan' | 'members' | 'class' | 'crash';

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
  | { readonly type: 'map' }
  | { readonly type: 'example'; readonly title?: string; readonly text?: string; readonly example: Example }
  | { readonly type: 'api'; readonly owner: 'Robot' | 'Position'; readonly items: readonly ApiItem[] }
  | { readonly type: 'table'; readonly head: readonly [string, string, string?]; readonly rows: readonly (readonly [string, string, string?])[] }
  | { readonly type: 'gallery' };

export interface GuideSection {
  readonly id: string;
  readonly title: string;
  readonly blocks: readonly Block[];
}

const run = (code: string): Example => ({ kind: 'run', code });
const scan = (code: string): Example => ({ kind: 'scan', code });
const members = (code: string): Example => ({ kind: 'members', code });

/** Numbers are written the Brazilian way (comma), and always read from the real rules. */
const n = (value: number): string => String(Math.round(value * 100) / 100).replace('.', ',');

const { weapon, movement, radarRange, radarArc } = STANDARD_EQUIPMENT;
const arena = new Arena();
const half = arena.getHalfSize();
/** The rules count in ticks; the student only ever reads seconds. */
const perSecond = (perTick: number): string => n(perTick * TICKS_PER_SECOND);
const fullPowerShots = Math.floor(Robot.MAX_ENERGY / (Weapon.MAX_POWER * weapon.energyPerPower));

const indent = (code: string): string =>
  code
    .split('\n')
    .map((line) => (line ? `  ${line}` : line))
    .join('\n');

/** The body of the example as it is shown to the student: statements get their method around them. */
export function displayCode(example: Example): string {
  if (example.kind === 'run') return `run(): void {\n${indent(example.code)}\n}`;
  if (example.kind === 'scan') return `onScannedRobot(enemy: RadarContact): void {\n${indent(example.code)}\n}`;
  return example.code;
}

/** The example as a complete robot file, ready to compile. */
export function asRobotFile(example: Example): string {
  if (example.kind === 'class') return example.code;
  let body = displayCode(example);
  // A robot needs run(), but an example about something else should not have to show one.
  if (!body.includes('run()')) body += '\n\nrun(): void {\n  this.turnGunRight(360);\n}';
  return `class Exemplo extends Robot {\n  getName(): string {\n    return 'Exemplo';\n  }\n\n${indent(body)}\n}\n`;
}

/** Short name of each section on the chips of the guide page. */
export const CHIP_LABELS: Readonly<Record<string, string>> = {
  'como-funciona': 'Como funciona',
  anatomia: 'Partes',
  mapa: 'Mapa',
  numeros: 'Números',
  agir: 'Agir',
  reagir: 'Reagir',
  contato: 'Contato',
  ver: 'Consultar',
  contas: 'Contas',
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
          'Você não controla o robô durante a luta. Você escreve como ele se comporta, e ele luta sozinho.',
          'O comportamento tem duas partes. O `run()` é o que o robô faz normalmente: procurar, andar, vigiar. Quando ele termina, recomeça sozinho. As reações são o que o robô faz quando algo acontece: viu um inimigo, levou um tiro, bateu na parede.',
        ],
      },
      {
        type: 'example',
        example: members(`run(): void {
  this.turnGunRight(360);   // normalmente: procura em volta
}

onScannedRobot(enemy: RadarContact): void {
  this.aimAt(enemy.position);   // viu alguém: mira
  this.fire(2);                 // e atira
}`),
      },
      {
        type: 'text',
        paragraphs: ['Uma reação interrompe o `run()`. Quando ela acaba, o robô volta ao que estava fazendo.'],
      },
    ],
  },
  {
    id: 'anatomia',
    title: '2. As partes de um robô',
    blocks: [
      { type: 'text', paragraphs: ['Este é um robô pequeno e completo. Logo abaixo, cada parte explicada.'] },
      {
        type: 'example',
        example: {
          kind: 'class',
          code: `class MeuRobo extends Robot {
  getName(): string {
    return 'Meu Robô';
  }

  run(): void {
    this.turnGunRight(360);
  }

  onScannedRobot(enemy: RadarContact): void {
    this.aimAt(enemy.position);
    this.fire(2);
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
          ['run()', 'O que o robô faz normalmente. É obrigatório.'],
          ['onScannedRobot(enemy)', 'Uma reação: o jogo chama quando o radar vê um inimigo. As reações são opcionais, e todas estão na seção 6.'],
          ['this', 'Quer dizer “este robô”. Tudo o que o robô sabe ou faz começa com `this.` (`this.ahead()`, `this.getHealth()`...).'],
          ['{ }', 'Cada par de chaves abre e fecha um bloco. Se faltar uma, o editor mostra o erro na linha.'],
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
          'Um ângulo é medido em graus. Veja os desenhos abaixo. Ângulo positivo gira no sentido horário (para a direita, na tela).',
        ],
      },
      {
        type: 'map',
      },
      {
        type: 'text',
        paragraphs: [
          'O robô tem duas direções independentes: a do corpo (`getHeading()`: para onde ele anda) e a da arma (`getAimAngle()`: para onde ele atira). Você pode andar para um lado e mirar para outro.',
          `O radar fica preso na arma: ele só enxerga na direção em que ela aponta, numa abertura de ${radarArc}°. Para procurar em volta, gire a arma. Na aba Arena, clique em um robô para ver o radar dele.`,
          'No começo da batalha cada robô aparece em um lugar sorteado da arena, virado para uma direção também sorteada. Seu robô precisa procurar os inimigos.',
        ],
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
          'Todos os robôs recebem o mesmo equipamento. Não dá para escolher arma melhor: quem ganha é quem tem o melhor comportamento.',
        ],
      },
      {
        type: 'table',
        head: ['O quê', 'Valor', 'Explicando'],
        rows: [
          ['Vida', `${Robot.MAX_HEALTH}`, 'Começa cheia e não se recupera. Chegou a zero, o robô é destruído.'],
          ['Energia', `${Robot.MAX_ENERGY} (volta ${perSecond(Robot.ENERGY_REGEN_PER_TICK)} por segundo)`, 'Cada tiro gasta energia. Sem energia suficiente, o `fire()` não atira.'],
          ['Potência do tiro', `de ${n(Weapon.MIN_POWER)} a ${n(Weapon.MAX_POWER)}`, 'Valor que você passa ao `fire()`. Fora dessa faixa, dá erro e o robô é desligado.'],
          ['Dano de um tiro', `potência × ${n(weapon.damagePerPower)}`, `Potência ${n(Weapon.MAX_POWER)} tira ${n(Weapon.MAX_POWER * weapon.damagePerPower)} de vida do inimigo.`],
          ['Energia gasta', `potência × ${n(weapon.energyPerPower)}`, `Potência ${n(Weapon.MAX_POWER)} gasta ${n(Weapon.MAX_POWER * weapon.energyPerPower)}; com energia cheia dá para uns ${fullPowerShots} tiros seguidos.`],
          ['Recarga da arma', `${n(weapon.cooldownTicks / TICKS_PER_SECOND)} segundo`, 'Depois de atirar, a arma precisa esperar para atirar de novo.'],
          ['Velocidade da bala', `${perSecond(weapon.bulletSpeed)} por segundo`, `Atravessar a arena leva ${n(arena.getSize() / (weapon.bulletSpeed * TICKS_PER_SECOND))} segundo: por isso vale mirar onde o inimigo vai estar.`],
          ['Andar', `${perSecond(movement.maxSpeed)} por segundo`, `Atravessar a arena leva uns ${Math.round(arena.getSize() / (movement.maxSpeed * TICKS_PER_SECOND))} segundos.`],
          ['Girar o corpo', `${perSecond(movement.maxTurnRate)}° por segundo`, 'Uma volta completa leva pouco mais de 1 segundo.'],
          ['Girar a arma', `${perSecond(weapon.turnRate)}° por segundo`, 'Uma volta completa leva 1 segundo.'],
          ['Radar', `${radarRange} de alcance, ${radarArc}° de abertura`, 'Quem está mais longe, ou fora da abertura, não é visto.'],
          ['Tamanho do robô', `raio ${Robot.RADIUS}`, 'A bala acerta se passar a essa distância do centro.'],
          ['Bater na parede', `-${n(Battle.WALL_DAMAGE)} de vida`, 'A cada batida.'],
          ['Bater em outro robô', `-${n(Battle.RAM_DAMAGE)} de vida para cada um`, 'Vai somando enquanto um empurra o outro.'],
        ],
      },
    ],
  },
  {
    id: 'agir',
    title: '5. Agir',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'As ações funcionam dentro do `run()` e das reações. O corpo faz as dele uma depois da outra, na ordem em que você escreveu. A arma também. Os dois trabalham ao mesmo tempo.',
        ],
      },
      {
        type: 'example',
        example: run(`this.ahead(100);          // corpo: anda...
this.turnRight(90);       // corpo: ...e depois vira
this.turnGunRight(360);   // arma: gira enquanto o corpo anda`),
      },
      {
        type: 'api',
        owner: 'Robot',
        items: [
          { signature: 'ahead(distância)', what: 'Anda para a frente, na direção em que o corpo aponta. Se bater em algo, para ali.' },
          { signature: 'back(distância)', what: 'Anda de ré.' },
          { signature: 'turnRight(graus)', what: 'Vira o corpo para a direita (sentido horário).' },
          { signature: 'turnLeft(graus)', what: 'Vira o corpo para a esquerda (sentido anti-horário).' },
          {
            signature: 'turnTo(ângulo)',
            what: 'Vira o corpo até apontar para um ângulo do mapa, pelo lado mais curto.',
            example: scan(`this.turnTo(enemy.bearing);   // vira para o inimigo
this.ahead(40);               // e anda na direção dele`),
          },
          { signature: 'turnGunRight(graus)', what: 'Gira a arma para a direita. O radar gira junto.' },
          { signature: 'turnGunLeft(graus)', what: 'Gira a arma para a esquerda. O radar gira junto.' },
          { signature: 'turnGunTo(ângulo)', what: 'Gira a arma até apontar para um ângulo do mapa, pelo lado mais curto.' },
          {
            signature: 'aimAt(posição)',
            what: 'Gira a arma até apontar para um ponto. O `fire()` escrito depois dele só acontece com a arma já apontada.',
            example: scan(`this.aimAt(enemy.position);
this.fire(2);`),
          },
          {
            signature: 'fire(potência)',
            what: `Atira na direção da arma (não do corpo). A potência vai de ${n(Weapon.MIN_POWER)} a ${n(Weapon.MAX_POWER)}. Se a arma está recarregando ou falta energia, nada acontece.`,
            careful: `Potência fora da faixa (por exemplo ${n(Weapon.MAX_POWER + 1)}, ou 0) é um erro: o robô é desligado. Se sua potência vem de uma conta, confira os limites.`,
          },
          {
            signature: 'setStatus(texto)',
            what: 'Escreve um texto no cartão do robô, na aba Arena (até 60 letras). É a melhor ferramenta para descobrir o que o robô está fazendo.',
            example: run(`this.setStatus('Vida: ' + Math.ceil(this.getHealth()));`),
          },
        ],
      },
    ],
  },
  {
    id: 'reagir',
    title: '6. Reagir ao que acontece',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Escreva na sua classe só as reações que quiser usar. O jogo chama cada uma na hora certa: você nunca chama uma reação.',
        ],
      },
      {
        type: 'api',
        owner: 'Robot',
        items: [
          {
            signature: 'onScannedRobot(enemy: RadarContact)',
            what: 'O radar está vendo um inimigo. Se houver mais de um na frente do radar, é o mais próximo.',
            example: scan(`this.aimAt(enemy.position);
this.fire(2);`),
          },
          {
            signature: 'onHitByBullet(bullet: BulletContact)',
            what: 'Uma bala acertou você.',
            example: members(`onHitByBullet(bullet: BulletContact): void {
  this.setStatus('Levei um tiro de ' + bullet.label);
  this.evade(bullet, 60);
}`),
          },
          {
            signature: 'onHitWall(wall: WallContact)',
            what: 'Você bateu na parede. O `wall.bearing` é a direção dela: some 180 para virar para o lado contrário.',
            example: members(`onHitWall(wall: WallContact): void {
  this.turnTo(wall.bearing + 180);
  this.ahead(80);
}`),
          },
          {
            signature: 'onHitRobot(enemy: RadarContact)',
            what: 'Você e outro robô se bateram.',
            example: members(`onHitRobot(enemy: RadarContact): void {
  this.aimAt(enemy.position);
  this.fire(3);
}`),
          },
          { signature: 'onBulletHit(target: TargetContact)', what: 'Uma bala sua acertou um inimigo.' },
          { signature: 'onBulletMissed()', what: 'Uma bala sua saiu da arena sem acertar ninguém.' },
          { signature: 'onRobotDeath(name: string)', what: 'Um robô foi destruído. Você recebe o nome dele.' },
        ],
      },
      {
        type: 'text',
        paragraphs: [
          'Uma reação não recomeça antes de terminar. Enquanto o robô anda 200 dentro do `onScannedRobot()`, ele não reage a outro inimigo. Prefira passos curtos: ele olha de novo depois de cada um.',
          'Se duas reações querem o corpo (ou a arma) ao mesmo tempo, vence a mais urgente, e a outra continua depois. Da mais urgente para a menos: `onRobotDeath()`, `onBulletMissed()`, `onBulletHit()`, `onHitByBullet()`, `onHitWall()`, `onHitRobot()`, `onScannedRobot()`.',
          'Uma reação que só usa a arma não atrapalha o corpo: ele continua o que estava fazendo.',
        ],
      },
    ],
  },
  {
    id: 'contato',
    title: '7. O que vem dentro de cada reação',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'No `onScannedRobot()` e no `onHitRobot()` você recebe o inimigo: uma fotografia daquele instante. Os campos são só para ler, e tentar mudar algum deles dá erro.',
        ],
      },
      {
        type: 'table',
        head: ['Campo', 'O que é'],
        rows: [
          ['label', 'O nome do robô.'],
          ['position', 'Onde ele está (uma posição com `x` e `y`).'],
          ['distance', 'A distância dele até você.'],
          ['bearing', 'O ângulo de você até ele, em graus, contado como no desenho da seção 3. Não importa para onde o seu robô esteja apontando.'],
          ['heading', 'Para onde ele está apontando.'],
          ['speed', 'Quanto ele anda por segundo (negativo se está de ré).'],
          ['strength', 'A vida dele.'],
          ['id', 'Um número único: serve para saber se é o mesmo robô que você viu antes.'],
        ],
      },
      { type: 'text', paragraphs: ['Nas outras reações:'] },
      {
        type: 'table',
        head: ['Campo', 'O que é'],
        rows: [
          ['bullet.label', 'O nome de quem atirou em você.'],
          ['bullet.bearing', 'O ângulo de você até o lugar de onde a bala veio.'],
          ['bullet.heading', 'A direção em que a bala viajava.'],
          ['bullet.damage', 'O dano que ela causou.'],
          ['wall.bearing', 'O ângulo de você até a parede: 0, 90, 180 ou -90.'],
          ['target.label', 'O nome de quem a sua bala acertou.'],
          ['target.damage', 'O dano que você causou.'],
          ['target.strength', 'A vida que sobrou para ele.'],
        ],
      },
    ],
  },
  {
    id: 'ver',
    title: '8. Consultar o próprio robô',
    blocks: [
      {
        type: 'text',
        paragraphs: ['Estes métodos só olham: não mudam nada no jogo. Eles respondem como o robô está agora, antes de fazer as ações que você acabou de pedir.'],
      },
      {
        type: 'api',
        owner: 'Robot',
        items: [
          { signature: 'getHealth()', what: 'Sua vida agora (um número de 0 a 100).' },
          { signature: 'getEnergy()', what: 'Sua energia agora (um número de 0 a 100).' },
          { signature: 'getPosition()', what: 'Onde você está: uma posição com `x` e `y`.' },
          { signature: 'getHeading()', what: 'Para onde o corpo aponta, em graus.' },
          { signature: 'getAimAngle()', what: 'Para onde a arma aponta, em graus.' },
          { signature: 'getSpeed()', what: 'Quanto você está andando por segundo (negativo se está de ré).' },
          {
            signature: 'canFire(potência)',
            what: '`true` se a arma já recarregou e há energia para um tiro dessa potência.',
            example: scan(`if (this.canFire(3)) {
  this.setStatus('Arma pronta!');
}`),
          },
          {
            signature: 'getArenaSize()',
            what: `O comprimento do lado da arena (um número, ${arena.getSize()}). Como o centro é \`(0, 0)\`, as paredes ficam a metade disso para cada lado.`,
            example: run(`const limite = this.getArenaSize() / 2;
if (Math.abs(this.getPosition().x) > limite - 60) {
  this.setStatus('Perto da parede');
}
this.ahead(50);`),
          },
          { signature: 'getTime()', what: 'Quantos segundos a batalha já tem.' },
        ],
      },
    ],
  },
  {
    id: 'contas',
    title: '9. Fazer contas com posições',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Uma posição é um objeto com `x` e `y`. Você recebe uma em `enemy.position` (onde o inimigo está) e outra em `this.getPosition()` (onde você está). Ela também sabe fazer contas:',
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
        example: scan(`const eu = this.getPosition();
const longe = eu.distanceTo(enemy.position);   // igual a enemy.distance
const angulo = eu.angleTo(enemy.position);     // igual a enemy.bearing
this.setStatus('Distância: ' + Math.round(longe));`),
      },
    ],
  },
  {
    id: 'manobras',
    title: '10. Manobras prontas',
    blocks: [
      {
        type: 'text',
        paragraphs: ['Estas já vêm prontas. São ações do corpo, entram na fila como as outras, e as que recebem um contato contornam as paredes.'],
      },
      {
        type: 'api',
        owner: 'Robot',
        items: [
          {
            signature: 'retreatFrom(contato, distância)',
            what: 'Se afasta do inimigo.',
            example: scan(`if (enemy.distance < 150) {
  this.retreatFrom(enemy, 40);
}`),
          },
          {
            signature: 'strafeAround(contato, distância)',
            what: 'Circula em volta do inimigo, de lado, e inverte o sentido de tempos em tempos (ou quando bate em algo). Um alvo em movimento é mais difícil de acertar.',
            example: scan(`this.strafeAround(enemy, 30);`),
          },
          {
            signature: 'evade(bala, distância)',
            what: 'Sai de lado da linha de tiro. Use no `onHitByBullet()`.',
          },
          {
            signature: 'predictPosition(contato)',
            what: 'Calcula onde o inimigo vai estar quando uma bala disparada agora chegar até ele. Mire nesse ponto, e não onde ele está agora.',
            example: scan(`this.aimAt(this.predictPosition(enemy));
this.fire(2);`),
          },
          {
            signature: 'drive(direção, distância)',
            what: 'Vai para um ângulo do mapa, virando enquanto anda. Se for mais rápido, vai de ré em vez de dar meia-volta.',
            example: run(`this.drive(0, 100);   // vai para a direita da tela`),
          },
          {
            signature: 'findOpenHeading(ângulo)',
            what: 'Devolve a direção mais próxima do ângulo desejado que não bate em parede.',
            example: run(`const direcao = this.findOpenHeading(0);   // quero ir para a direita, sem bater na parede
this.drive(direcao, 60);`),
          },
        ],
      },
    ],
  },
  {
    id: 'memoria',
    title: '11. Lembrar do que aconteceu',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Tudo o que você cria dentro de um método (`const`, `let`) some quando ele termina. Para uma reação contar algo para o `run()`, ou para a próxima vez, crie um atributo da classe, fora dos métodos, com `private`.',
          'No exemplo, `acertos` é criado uma vez com valor 0 e vive durante toda a batalha. `this.acertos++` soma 1 a ele.',
        ],
      },
      {
        type: 'example',
        example: members(`private acertos = 0;

run(): void {
  this.setStatus('Acertos: ' + this.acertos);
  this.turnGunRight(360);
}

onScannedRobot(enemy: RadarContact): void {
  this.aimAt(enemy.position);
  this.fire(2);
}

onBulletHit(target: TargetContact): void {
  this.acertos++;
}`),
      },
    ],
  },
  {
    id: 'receitas',
    title: '12. Receitas prontas',
    blocks: [
      { type: 'text', paragraphs: ['Copie, rode, mude um número e veja o que acontece. É a melhor maneira de aprender.'] },
      {
        type: 'example',
        title: 'Atacar quando está bem, fugir quando está mal',
        example: scan(`this.aimAt(enemy.position);
this.fire(2);

if (this.getHealth() > 50) {
  this.setStatus('Atacando');
  this.drive(enemy.bearing, 30);
} else {
  this.setStatus('Fugindo');
  this.retreatFrom(enemy, 30);
}`),
      },
      {
        type: 'example',
        title: 'Circular o inimigo e mirar no futuro',
        example: scan(`this.aimAt(this.predictPosition(enemy));
this.fire(2);
this.strafeAround(enemy, 30);`),
      },
      {
        type: 'example',
        title: 'Gastar energia só quando vale a pena',
        example: scan(`const potencia = enemy.distance < 200 ? 3 : 1;
this.aimAt(enemy.position);
if (this.getEnergy() > 20) {
  this.fire(potencia);
}`),
      },
      {
        type: 'example',
        title: 'Trocar de lado quando levar um tiro',
        example: members(`private lado = 1;

run(): void {
  this.turnGunRight(360);
  this.ahead(80 * this.lado);
  this.turnRight(30);
}

onHitByBullet(bullet: BulletContact): void {
  this.lado = -this.lado;
}`),
      },
      {
        type: 'example',
        title: 'Virar a arma para quem atirou em você',
        example: members(`onHitByBullet(bullet: BulletContact): void {
  this.turnGunTo(bullet.bearing);
  this.fire(2);
}`),
      },
    ],
  },
  {
    id: 'erros',
    title: '13. Erros comuns e o que fazer',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Ao clicar em “Salvar e validar”, o robô é testado contra um boneco que atira fraco, e os erros aparecem embaixo do editor. Erros que só acontecem em situações específicas aparecem no Registro da batalha, na aba Arena, com a palavra “travou”: o robô é desligado e a batalha continua sem ele.',
        ],
      },
      {
        type: 'table',
        head: ['Mensagem', 'O que significa', 'Como resolver'],
        rows: [
          ['Este robô é da versão antiga', 'Ele usa o método `executeTurn()`, que não existe mais.', 'Passe o que ele faz normalmente para o `run()` e o que ele faz ao ver um inimigo para o `onScannedRobot()`.'],
          ['Implemente o método run()', 'A classe não tem o método `run()`.', 'Acrescente `run(): void { }` e escreva nele o que o robô faz.'],
          ['O robô pediu ações demais de uma vez', `Mais de ${MAX_ACTIONS_AT_ONCE} ações juntas, quase sempre por causa de um \`while (true)\`.`, 'Tire o laço: o `run()` já se repete sozinho.'],
          ['Potência de tiro inválida (99)', 'O número passado ao `fire()` está fora da faixa permitida.', `Use um valor de ${n(Weapon.MIN_POWER)} a ${n(Weapon.MAX_POWER)}.`],
          ['ahead() precisa de um número', 'O valor não é um número: um texto, uma variável vazia ou uma conta que deu errado.', 'Mostre o valor com `setStatus()` para ver o que chegou.'],
          ["Cannot read properties of undefined (reading 'position')", 'Você usou algo que ainda não existe. É comum quando se guarda o inimigo em um atributo e ele é usado antes de o radar ver alguém.', 'Teste antes: `if (this.alvo) { ... }`.'],
          [`O robô demorou mais de ${TURN_TIMEOUT_MS} ms para responder`, 'Um laço nunca acaba.', 'Revise os `while` e os `for` do seu código.'],
          [`O robô demorou mais de ${SLOW_TURN_MS} ms para reagir mais de ${MAX_SLOW_TURNS} vezes`, 'O robô é lento demais: ele faz contas pesadas. Um robô lento atrasaria a batalha de todos.', 'Simplifique as contas.'],
          ['Linha N: Erro de sintaxe', 'Erro de escrita: faltou fechar um parêntese, uma chave ou aspas.', 'Olhe a linha indicada e a anterior.'],
          ['Declare uma classe que estende Robot', 'Faltou o `extends Robot` na primeira linha.', 'Escreva `class MeuRobo extends Robot {`'],
        ],
      },
      {
        type: 'text',
        paragraphs: [
          'O robô não faz o que você queria e não deu erro? Use `setStatus()` no começo do `run()` e de cada reação, e observe o cartão do robô: ele mostra o que está acontecendo.',
          'Dois enganos clássicos: o robô nunca vê ninguém porque a arma não gira (o radar olha para onde ela aponta), e o robô demora a reagir porque a reação anda uma distância grande demais.',
        ],
      },
      {
        type: 'example',
        title: 'Errado: repetir com while (o robô é desligado; o run() já se repete)',
        example: { kind: 'crash', code: `run(): void {\n  while (true) {\n    this.ahead(100);\n  }\n}` },
      },
      {
        type: 'example',
        title: 'Errado: potência fora da faixa (o robô é desligado logo no primeiro tiro)',
        example: { kind: 'crash', code: `onScannedRobot(enemy: RadarContact): void {\n  this.fire(99);\n}` },
      },
    ],
  },
  {
    id: 'aparencia',
    title: '14. Aparência',
    blocks: [
      {
        type: 'text',
        paragraphs: [
          'Estes três métodos são opcionais. Eles só mudam a aparência e o texto mostrado: nenhuma escolha deixa o robô mais forte ou mais fraco.',
        ],
      },
      {
        type: 'table',
        head: ['Método', 'O que muda'],
        rows: [
          ['getColor()', 'A cor do robô.'],
          ['getSprite()', 'O desenho: o corpo e a arma. Todas as combinações estão no fim desta página.'],
          ['getStrategy()', 'Uma frase que descreve a sua estratégia.'],
        ],
      },
      { type: 'text', paragraphs: ['Escreva os que quiser dentro da sua classe:'] },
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
}`),
      },
      { type: 'gallery' },
    ],
  },
  {
    id: 'regras',
    title: '15. Regras da batalha e como o seu código roda',
    blocks: [
      {
        type: 'list',
        items: [
          'Todos os robôs olham a arena ao mesmo tempo, antes de qualquer um agir. Então não importa quem está primeiro na lista.',
          'Podem lutar quantos robôs você quiser (no mínimo 2). Com muitos robôs a batalha pode ficar lenta.',
          `Vence o último robô vivo. Depois de ${Battle.DEFAULT_MAX_TICKS / TICKS_PER_SECOND / 60} minutos, vence quem tiver mais vida (se empatar, quem causou mais dano; se ainda empatar, é empate).`,
          'Se o código do robô lançar um erro, ou demorar demais para responder, o robô é desligado (destruído) e o motivo aparece no Registro da batalha. Os outros continuam lutando.',
          'O código de cada robô roda isolado, longe da página do jogo. Ele recebe só o que acontece com o robô e devolve as ações que quer fazer. Quem aplica as ações, com todos os limites, é o jogo.',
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
