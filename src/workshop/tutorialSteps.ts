export interface TutorialStep {
  readonly title: string;
  readonly text: readonly string[];
  readonly code: string;
}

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
      'Todo robô é uma classe que estende `Robot`. A classe base já sabe se mover, atirar, levar dano e usar o radar: você herda tudo isso.',
      'Só dois métodos são obrigatórios: `getName()`, que diz como o robô se chama, e `executeTurn()`, que é chamado uma vez por turno e decide o que fazer. Este robô ainda não faz nada.',
    ],
    code: header(`
  protected executeTurn(): void {
    this.setStatus('Pensando...');
  }
`),
  },
  {
    title: '2. Cor e aparência',
    text: [
      '`getColor()` e `getSprite()` são opcionais e puramente estéticos: escolha o corpo (`tank`, `bolota` ou `mecha`) e a arma (`blaster`, `cannon`, `rifle` ou `twin`) que quiser. Nenhuma combinação deixa o robô mais forte.',
      'Todos os robôs recebem do jogo o mesmo equipamento. O que diferencia o seu é só a estratégia.',
    ],
    code: header(`
  getColor(): string {
    return '#ff922b';
  }

  getSprite(): RobotSprite {
    return { body: 'mecha', gun: 'twin' };
  }

  protected executeTurn(): void {
    this.setStatus('Pensando...');
  }
`),
  },
  {
    title: '3. Enxergar, mirar e atirar',
    text: [
      'O radar entrega contatos: `getNearestEnemy()` devolve o inimigo mais próximo (ou `undefined`, se não houver nenhum ao alcance). Cada contato traz posição, distância, direção e vida.',
      '`aimAt(posição)` gira a arma um pouco por turno e devolve `true` quando ela está alinhada. `fire(potência)` aceita de 0.5 a 3: quanto maior, mais dano e mais energia gasta.',
      'Sem inimigo no radar, `searchForEnemies()` leva o robô para o centro girando a arma.',
    ],
    code: header(`
  getColor(): string {
    return '#ff922b';
  }

  getSprite(): RobotSprite {
    return { body: 'mecha', gun: 'twin' };
  }

  protected executeTurn(): void {
    const enemy = this.getNearestEnemy();
    if (!enemy) {
      this.searchForEnemies();
      return;
    }

    this.setStatus('Mirando em ' + enemy.label);
    if (this.aimAt(enemy.position)) {
      this.fire(2);
    }
  }
`),
  },
  {
    title: '4. Movimento',
    text: [
      'Robô parado é alvo fácil. `strafeAround(inimigo, velocidade)` circula em volta do alvo; `retreatFrom(inimigo)` se afasta desviando das paredes.',
      'Aqui o robô recua quando o inimigo chega perto demais e circula quando está a uma distância confortável.',
    ],
    code: header(`
  getColor(): string {
    return '#ff922b';
  }

  getSprite(): RobotSprite {
    return { body: 'mecha', gun: 'twin' };
  }

  protected executeTurn(): void {
    const enemy = this.getNearestEnemy();
    if (!enemy) {
      this.searchForEnemies();
      return;
    }

    if (enemy.distance < 180) {
      this.setStatus('Recuando de ' + enemy.label);
      this.retreatFrom(enemy);
    } else {
      this.setStatus('Cercando ' + enemy.label);
      this.strafeAround(enemy, this.getMaxSpeed());
    }

    if (this.aimAt(enemy.position)) {
      this.fire(2);
    }
  }
`),
  },
  {
    title: '5. Mirar onde o alvo vai estar e desviar de tiros',
    text: [
      'A bala demora para chegar. `predictPosition(inimigo)` calcula onde o alvo estará quando ela chegar: mire nesse ponto em vez da posição atual.',
      '`findIncomingBullet()` avisa quando há uma bala prestes a acertar você, e `evade(bala)` dá um passo para o lado.',
      'Organize o código em métodos próprios, como `atirar()` abaixo: a classe é sua. Só não é permitido redefinir os métodos da classe base que são regras do jogo, como `takeTurn()` ou `receiveDamage()`.',
    ],
    code: header(`
  getColor(): string {
    return '#ff922b';
  }

  getSprite(): RobotSprite {
    return { body: 'mecha', gun: 'twin' };
  }

  getStrategy(): string {
    return 'Circula o alvo, desvia de tiros e mira na posição futura do inimigo.';
  }

  protected executeTurn(): void {
    const enemy = this.getNearestEnemy();
    if (!enemy) {
      this.searchForEnemies();
      return;
    }

    const bullet = this.findIncomingBullet();
    if (bullet) {
      this.setStatus('Desviando!');
      this.evade(bullet);
    } else if (enemy.distance < 180) {
      this.setStatus('Recuando de ' + enemy.label);
      this.retreatFrom(enemy);
    } else {
      this.setStatus('Cercando ' + enemy.label);
      this.strafeAround(enemy, this.getMaxSpeed());
    }

    this.atirar(enemy);
  }

  private atirar(enemy: RadarContact): void {
    if (!this.aimAt(this.predictPosition(enemy))) return;
    const potencia = enemy.distance < 200 ? 3 : 1.5;
    if (this.getEnergy() > 20) {
      this.fire(potencia);
    }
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

  getColor(): string {
    return '#ff922b';
  }

  getSprite(): RobotSprite {
    return { body: 'mecha', gun: 'twin' };
  }

  protected executeTurn(): void {
    const enemy = this.getNearestEnemy();
    if (!enemy) {
      this.searchForEnemies();
      return;
    }

    this.strafeAround(enemy, this.getMaxSpeed());

    if (this.aimAt(this.predictPosition(enemy))) {
      const potencia = this.artilheiro.escolherPotencia(enemy.distance, this.getEnergy());
      if (potencia > 0) {
        this.fire(potencia);
      }
    }
  }
}
`,
  },
  {
    title: '7. Herança e polimorfismo: sua própria hierarquia',
    text: [
      'Você também pode criar uma classe base sua. Aqui `BaseCacador` guarda o que todo caçador faz (circular e atirar) e tem uma regra padrão para a potência do tiro, `escolherPotencia()`, que cada filho pode trocar. É o mesmo mecanismo que o jogo usa em `Robot` e nos robôs prontos.',
      '`CacadorCauteloso` estende `BaseCacador`, sobrescreve `escolherPotencia()` e chama `super` para reaproveitar a regra do pai. A chamada `this.escolherPotencia()` no pai executa o método do filho: isso é polimorfismo.',
      'O jogo usa a última classe do arquivo que estende `Robot`, então o robô que entra na batalha é o `CacadorCauteloso`.',
    ],
    code: `class BaseCacador extends Robot {
  getColor(): string {
    return '#ff922b';
  }

  getSprite(): RobotSprite {
    return { body: 'mecha', gun: 'twin' };
  }

  protected escolherPotencia(distancia: number): number {
    return distancia < 200 ? 3 : 1.5;
  }

  protected executeTurn(): void {
    const enemy = this.getNearestEnemy();
    if (!enemy) {
      this.searchForEnemies();
      return;
    }

    this.strafeAround(enemy, this.getMaxSpeed());

    if (this.aimAt(this.predictPosition(enemy))) {
      this.fire(this.escolherPotencia(enemy.distance));
    }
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
