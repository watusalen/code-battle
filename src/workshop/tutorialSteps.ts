export interface TutorialStep {
  readonly title: string;
  readonly text: readonly string[];
  readonly code: string;
}

const LOOKS = `
  getColor(): string {
    return '#ff922b';
  }

  getSprite(): RobotSprite {
    return { body: 'mecha', gun: 'twin' };
  }
`;

const header = (body: string) => `class Cacador extends Robot {
  getName(): string {
    return 'Caçador';
  }
${body}}
`;

/** Each step is a complete robot: every snippet on the tutorial page compiles and fights as shown. */
export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    title: '1. A menor classe possível',
    text: [
      'Todo robô é uma classe que estende `Robot`. A classe base já sabe andar, atirar, levar dano e usar o radar: você herda tudo isso.',
      'Só dois métodos são obrigatórios: `getName()`, que diz como o robô se chama, e `run()`, que diz o que ele faz normalmente. Quando o `run()` termina, ele recomeça sozinho.',
      'Este robô anda para a frente e vira à direita, sem parar: ele faz um quadrado.',
    ],
    code: header(`
  run(): void {
    this.ahead(100);
    this.turnRight(90);
  }
`),
  },
  {
    title: '2. Cor e aparência',
    text: [
      '`getColor()` e `getSprite()` são opcionais e puramente estéticos: escolha o corpo (`tank`, `bolota` ou `mecha`) e a arma (`blaster`, `cannon`, `rifle` ou `twin`) que quiser. Nenhuma combinação deixa o robô mais forte.',
      'Todos os robôs recebem do jogo o mesmo equipamento. O que diferencia o seu é só o comportamento.',
    ],
    code: header(`${LOOKS}
  run(): void {
    this.ahead(100);
    this.turnRight(90);
  }
`),
  },
  {
    title: '3. Enxergar, mirar e atirar',
    text: [
      'O radar olha para onde a arma aponta. Por isso, para procurar inimigos, o robô gira a arma: `turnGunRight(360)` dá uma volta completa.',
      'Quando o radar vê alguém, o jogo chama o método `onScannedRobot()` e entrega o inimigo que foi visto. Isso é uma reação: você escreve o que fazer, e o jogo chama na hora certa.',
      '`aimAt(posição)` aponta a arma e `fire(potência)` atira. A potência vai de 0.5 a 3: quanto maior, mais dano e mais energia gasta.',
    ],
    code: header(`${LOOKS}
  run(): void {
    this.setStatus('Procurando');
    this.turnGunRight(360);
  }

  onScannedRobot(enemy: RadarContact): void {
    this.setStatus('Mirando em ' + enemy.label);
    this.aimAt(enemy.position);
    this.fire(2);
  }
`),
  },
  {
    title: '4. Andar e procurar ao mesmo tempo',
    text: [
      'Robô parado é alvo fácil. O corpo e a arma trabalham ao mesmo tempo: enquanto o corpo anda e vira, a arma gira procurando.',
      'Se o robô bate na parede, o jogo chama `onHitWall()`. O `wall.bearing` é a direção da parede; somando 180, o robô vira para o lado contrário.',
    ],
    code: header(`${LOOKS}
  run(): void {
    this.setStatus('Procurando');
    this.turnGunRight(360);
    this.ahead(100);
    this.turnRight(45);
  }

  onScannedRobot(enemy: RadarContact): void {
    this.setStatus('Mirando em ' + enemy.label);
    this.aimAt(enemy.position);
    this.fire(2);
  }

  onHitWall(wall: WallContact): void {
    this.turnTo(wall.bearing + 180);
    this.ahead(80);
  }
`),
  },
  {
    title: '5. Mirar onde o alvo vai estar e fugir de tiros',
    text: [
      'A bala demora para chegar. `predictPosition(inimigo)` calcula onde o alvo estará quando ela chegar: mire nesse ponto em vez da posição atual.',
      'Quando uma bala acerta o robô, o jogo chama `onHitByBullet()`. Aqui ele sai de lado com `evade()`, para a próxima não acertar.',
      'Organize o código em métodos próprios, como `atirar()` abaixo: a classe é sua.',
    ],
    code: header(`${LOOKS}
  getStrategy(): string {
    return 'Circula o alvo, foge dos tiros e mira na posição futura do inimigo.';
  }

  run(): void {
    this.setStatus('Procurando');
    this.turnGunRight(360);
    this.ahead(100);
    this.turnRight(45);
  }

  onScannedRobot(enemy: RadarContact): void {
    this.setStatus('Cercando ' + enemy.label);
    this.atirar(enemy);
    this.strafeAround(enemy, 30);
  }

  onHitByBullet(bullet: BulletContact): void {
    this.setStatus('Fugindo do tiro!');
    this.evade(bullet, 60);
  }

  onHitWall(wall: WallContact): void {
    this.turnTo(wall.bearing + 180);
    this.ahead(80);
  }

  private atirar(enemy: RadarContact): void {
    this.aimAt(this.predictPosition(enemy));
    this.fire(enemy.distance < 200 ? 3 : 1.5);
  }
`),
  },
  {
    title: '6. Composição: uma classe auxiliar',
    text: [
      'Seu robô não precisa fazer tudo sozinho. Quando uma decisão ganha regras próprias, tire-a de dentro do robô e coloque numa classe separada: o robô passa a ter um objeto auxiliar, em vez de ser uma versão dele. Isso é composição ("tem um"), diferente de herança ("é um").',
      'Aqui a classe `Artilheiro` só decide a potência do tiro. Ela não sabe nada sobre o robô: recebe números e devolve um número. A classe auxiliar vem antes da classe do robô, porque o jogo usa a última classe do arquivo que estende `Robot`.',
      'Repare que o campo `artilheiro` é `private`: quem está fora do robô não mexe nele. Isso é encapsulamento.',
    ],
    code: `class Artilheiro {
  private readonly energiaMinima: number;

  constructor(energiaMinima: number) {
    this.energiaMinima = energiaMinima;
  }

  escolherPotencia(distancia: number, energia: number): number {
    if (energia <= this.energiaMinima) return 0;
    return distancia < 200 ? 3 : 1.5;
  }
}

class Cacador extends Robot {
  private readonly artilheiro = new Artilheiro(20);

  getName(): string {
    return 'Caçador';
  }
${LOOKS}
  run(): void {
    this.turnGunRight(360);
    this.ahead(100);
    this.turnRight(45);
  }

  onScannedRobot(enemy: RadarContact): void {
    this.aimAt(this.predictPosition(enemy));
    const potencia = this.artilheiro.escolherPotencia(enemy.distance, this.getEnergy());
    if (potencia > 0) {
      this.fire(potencia);
    }
    this.strafeAround(enemy, 30);
  }
}
`,
  },
  {
    title: '7. Herança e polimorfismo: sua própria hierarquia',
    text: [
      'Você também pode criar uma classe base sua. Aqui `BaseCacador` guarda o que todo caçador faz (procurar, circular e atirar) e tem uma regra padrão para a potência do tiro, `escolherPotencia()`, que cada filho pode trocar. É o mesmo mecanismo que o jogo usa em `Robot` e nos robôs prontos.',
      '`CacadorCauteloso` estende `BaseCacador`, sobrescreve `escolherPotencia()` e chama `super` para reaproveitar a regra do pai. A chamada `this.escolherPotencia()` no pai executa o método do filho: isso é polimorfismo.',
      'O jogo usa a última classe do arquivo que estende `Robot`, então o robô que entra na batalha é o `CacadorCauteloso`.',
    ],
    code: `class BaseCacador extends Robot {${LOOKS}
  protected escolherPotencia(distancia: number): number {
    return distancia < 200 ? 3 : 1.5;
  }

  run(): void {
    this.turnGunRight(360);
    this.ahead(100);
    this.turnRight(45);
  }

  onScannedRobot(enemy: RadarContact): void {
    this.aimAt(this.predictPosition(enemy));
    this.fire(this.escolherPotencia(enemy.distance));
    this.strafeAround(enemy, 30);
  }
}

class CacadorCauteloso extends BaseCacador {
  getName(): string {
    return 'Cauteloso';
  }

  protected escolherPotencia(distancia: number): number {
    const normal = super.escolherPotencia(distancia);
    return this.getEnergy() < 30 ? Math.min(normal, 1) : normal;
  }
}
`,
  },
];
