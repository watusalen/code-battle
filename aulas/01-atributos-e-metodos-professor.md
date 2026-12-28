# Prática 1: atributos e métodos

Plano do professor. Duração: 2 horas. Plataforma: Code Battle, https://watusalen.github.io/code-battle/

## Objetivos

Ao final, o aluno consegue:

1. Dizer o que é atributo e o que é método em uma classe.
2. Criar um atributo com valor inicial e alterá-lo com `this`.
3. Explicar a diferença entre um atributo e uma variável criada dentro de um método.
4. Escrever um método próprio, com parâmetro e retorno, e chamá-lo com `this`.
5. Mostrar que cada objeto tem os seus próprios atributos.

**Pré-requisitos:** variáveis, `if` e funções. Herança não é assunto desta aula: basta dizer que `extends Robot` dá ao robô o que ele já sabe fazer.

## Antes da aula

- [ ] Abrir o site em um computador do laboratório, criar um robô e clicar em **Testar na arena**.
- [ ] Definir se o trabalho é individual ou em dupla. Em dupla, trocar quem digita a cada etapa.
- [ ] Entregar a folha do aluno.
- [ ] Combinar por onde os alunos enviam o arquivo `.ts` no final.

## Roteiro

| Tempo | Duração | Momento | O que acontece |
|---|---|---|---|
| 0:00 | 10 min | Abertura | Batalha no projetor e conversa |
| 0:10 | 15 min | Conceito | Atributo e método no quadro |
| 0:25 | 15 min | Etapa 1 | Criar o robô e chamar métodos prontos |
| 0:40 | 20 min | Etapa 2 | Criar o atributo `acertos` |
| 1:00 | 10 min | Experimento | Atributo ou variável? |
| 1:10 | 25 min | Etapa 3 | Escrever métodos próprios |
| 1:35 | 10 min | Etapa 4 | Dois objetos da mesma classe |
| 1:45 | 15 min | Fechamento | Discussão, pergunta de saída e entrega |

Se a turma atrasar, corte o método `mostrarPlacar()` da etapa 3. Não corte o experimento nem a etapa 4: são eles que mostram se o conceito ficou.

## Abertura (10 min)

Rode uma batalha com os robôs prontos no projetor e pergunte: **o que esse robô precisa guardar? O que ele sabe fazer?** Anote as respostas em duas colunas, sem corrigir ainda:

| Guarda | Faz |
|---|---|
| vida, energia, posição | anda, gira, atira, foge |

Depois dê os nomes: a primeira coluna são **atributos**, a segunda são **métodos**.

## Conceito (15 min)

Escreva no quadro e explique linha por linha:

```ts
class Falcao extends Robot {
  private acertos = 0;                          // atributo

  onBulletHit(target: TargetContact): void {    // método
    this.acertos++;                             // o método altera o atributo
  }
}
```

- **Atributo:** fica dentro da classe e fora dos métodos. Dura enquanto o objeto existir.
- **Método:** é uma função da classe. Pode ler e alterar os atributos.
- **`this`:** quer dizer "este robô". Sem ele, o programa procura uma variável comum e não acha.
- **`private`:** indica que só a própria classe deve usar. Basta isso por hoje.

Avise que há métodos que o aluno **chama** (`this.fire(2)`) e métodos que o aluno **escreve e o jogo chama** (`run()`, `onBulletHit()`).

## Etapa 1: criar o robô (15 min)

O aluno cria um robô, troca o nome da classe, apaga as duas linhas com `this.setStatus(...)` e muda os números de `ahead()`, `turnRight()` e `fire()`.

**Por que apagar o `setStatus()`:** a etapa 2 usa essa mensagem para o placar, e as linhas do modelo escreveriam por cima.

**Pergunte:** em `this.ahead(80)`, qual é o método e qual é o argumento?

**Siga adiante quando** quase todos virem "está pronto para a arena!".

## Etapa 2: criar um atributo (20 min)

O aluno cria o contador e o mostra na arena:

```ts
private acertos = 0;

onBulletHit(target: TargetContact): void {
  this.acertos++;
  this.setStatus('Acertos: ' + this.acertos);
}
```

A mensagem aparece no cartão do robô, na tela Arena. Quando ele é destruído, ela vira "Destruído", então o placar deve ser lido durante a luta.

**Desafio da etapa:** criar o atributo `erros`, que aumenta no `onBulletMissed()` e também aparece com `setStatus()`.

**Pergunte:** quem chama o `onBulletHit()`? (O jogo, sempre que uma bala do robô acerta.)

## Experimento: atributo ou variável? (10 min)

Peça que todos **escrevam o palpite antes de rodar**. O que acontece se `acertos` for criado dentro do método?

```ts
onBulletHit(target: TargetContact): void {
  let acertos = 0;
  acertos++;
  this.setStatus('Acertos: ' + acertos);
}
```

**Resultado:** o placar para em "Acertos: 1". A variável nasce e some a cada chamada; o atributo continua no objeto. No fim, todos voltam para a versão com atributo.

## Etapa 3: escrever métodos (25 min)

Primeiro, um método com parâmetro e retorno:

```ts
onScannedRobot(enemy: RadarContact): void {
  this.aimAt(enemy.position);
  this.fire(this.escolherPotencia(enemy.distance));
}

private escolherPotencia(distancia: number): number {
  if (distancia < 200) {
    return 3;
  }
  return 1;
}
```

Depois, um método sem retorno, que acaba com a repetição do `setStatus()`:

```ts
private mostrarPlacar(): void {
  this.setStatus('Acertos: ' + this.acertos + ' | Erros: ' + this.erros);
}
```

**Pergunte:** qual dos dois devolve um valor? Como dá para saber só pela primeira linha? (`number` devolve um número; `void` não devolve nada.)

**Pergunte:** o que melhora ao tirar essa decisão de dentro do `onScannedRobot()`? (O nome explica o que o trecho faz, e a regra muda em um lugar só.)

## Etapa 4: dois objetos da mesma classe (10 min)

Na Arena, o aluno coloca **2** cópias do próprio robô e compara os placares.

**Pergunte:** o código é o mesmo. Por que os números são diferentes? (São dois objetos. Cada um tem o seu `acertos`, e o método altera o do objeto que está em `this`.)

## Fechamento (15 min)

1. Volte às duas colunas do quadro e peça exemplos do código que eles escreveram.
2. Cada aluno responde por escrito, sem consultar: **qual a diferença entre `private acertos = 0` na classe e `let acertos = 0` no método? Quando usar cada um?**
3. O aluno clica em **Salvar e validar**, depois em **Exportar**, e envia o arquivo.

O robô fica salvo só naquele navegador. Quem não exportar pode perder o trabalho.

## Erros mais prováveis

| O que aparece | Causa | Como ajudar |
|---|---|---|
| `acertos is not defined` | Faltou o `this.` | "Esse nome é uma variável ou é do robô?" |
| `this.escolherPotensia is not a function` | Nome do método escrito diferente | Comparar as duas linhas, letra por letra |
| `Potência de tiro inválida (undefined)` | Faltou o `return` | "O que esse método devolve?" |
| "Acertos: NaN" na arena | Atributo sem valor inicial | Colocar `= 0` |
| `Unexpected token` na linha do atributo | Usou `let` direto na classe | Trocar `let` por `private` |
| `sobrou ou faltou uma chave` | Método escrito dentro de outro método | Conferir onde fecha o método anterior e clicar em **Organizar** |
| O placar não aparece | O robô ainda não acertou, ou sobrou outro `setStatus()` | Procurar `setStatus` no código |

O editor não confere tipos: passar um texto onde se espera um número só dá erro quando o código roda.

## Para quem terminar antes

1. Criar o método `pontaria()`, que devolve a porcentagem de acertos. O que fazer quando ainda não houve nenhum tiro?
2. Criar o atributo `lado`, que começa em 1 e troca de sinal quando o robô leva um tiro, para ele andar para o outro lado.

## Avaliação sugerida (10 pontos)

| Critério | Pontos |
|---|---|
| O robô passa em **Salvar e validar** | 2 |
| Tem pelo menos dois atributos, com valor inicial e usados com `this` | 2 |
| Tem um método próprio com parâmetro e retorno, usado no código | 2 |
| Tem um método próprio sem retorno, usado no código | 1 |
| A resposta de saída diferencia atributo de variável | 3 |

Ganhar a batalha não vale ponto: o que se avalia é o uso de atributos e métodos. Se o `mostrarPlacar()` foi cortado por falta de tempo, passe o ponto dele para o primeiro critério.

## Gabarito com os extras

```ts
class Falcao extends Robot {
  private acertos = 0;
  private erros = 0;
  private lado = 1;

  run(): void {
    this.turnGunRight(360);
    this.ahead(80 * this.lado);
    this.turnRight(45);
  }

  onScannedRobot(enemy: RadarContact): void {
    this.aimAt(enemy.position);
    this.fire(this.escolherPotencia(enemy.distance));
  }

  onBulletHit(target: TargetContact): void {
    this.acertos++;
    this.mostrarPlacar();
  }

  onBulletMissed(): void {
    this.erros++;
    this.mostrarPlacar();
  }

  onHitByBullet(bullet: BulletContact): void {
    this.lado = -this.lado;
  }

  onHitWall(wall: WallContact): void {
    this.turnTo(wall.bearing + 180);
    this.ahead(80);
  }

  private escolherPotencia(distancia: number): number {
    if (distancia < 200) {
      return 3;
    }
    return 1;
  }

  private pontaria(): number {
    const tiros = this.acertos + this.erros;
    if (tiros === 0) {
      return 0;
    }
    return Math.round((this.acertos * 100) / tiros);
  }

  private mostrarPlacar(): void {
    this.setStatus('Pontaria: ' + this.pontaria() + '%');
  }
}
```
