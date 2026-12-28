# Code Battle

Simulador de batalha de robôs, inspirado no Robocode (projeto independente, sem relação com ele), feito para ensinar Programação Orientada a Objetos com TypeScript.
Como no Robocode, o aluno programa comportamentos e não turnos: `run()` é o que o robô faz normalmente, e métodos como `onScannedRobot()` e `onHitByBullet()` são as reações dele.
O aluno escreve uma classe que estende `Robot`, no editor do próprio jogo, e a coloca para lutar contra os robôs que já vêm prontos ou contra os dos colegas.

## Comece aqui

- Aluno: abra o site do jogo (o endereço fica no campo "About" deste repositório, à direita) e siga o Tutorial. Não precisa instalar nada. O passo a passo está em [LEIA-ME-ALUNO.md](LEIA-ME-ALUNO.md).
- Professor: veja [PROFESSOR.md](PROFESSOR.md), com a sequência de aulas, exercícios, critérios de avaliação e como montar o torneio com os arquivos da turma.
- Quer mexer no código do jogo? Veja "Como rodar" abaixo.

## Como rodar (para desenvolver)

```bash
npm install
npm run dev      # abra o endereço mostrado
npm test         # testes (Vitest)
npm run build    # checagem de tipos + build de produção
```

## Telas

- **Arena**: escolha os participantes, inicie, pause, mude a velocidade e veja o resultado com as estatísticas reais da batalha.
- **Oficina**: editor de código. O robô é salvo no navegador, validado ao salvar e pode ser exportado/importado como arquivo `.ts`. O Guia abre ao lado do código, sem sair do editor.
- **Tutorial**: sete passos, de uma classe vazia a um robô que mira no futuro, e depois composição e herança com classes próprias.
- **Guia**: documentação com busca: regras, tudo o que o robô pode fazer, as reações, o que ele pode consultar, receitas, erros comuns e a galeria de sprites.

## Regras de projeto

- Todos os robôs recebem o mesmo equipamento, definido pela aplicação em `src/core/GameRules.ts`. Só o comportamento muda.
- O motor avança em passos fixos (30 por segundo), mas isso é detalhe interno: nada do que o aluno escreve ou lê fala em turnos.
- As ações (`ahead()`, `aimAt()`, `fire()`...) entram em uma fila e acontecem ao longo do tempo. O corpo e a arma têm filas separadas e trabalham ao mesmo tempo (`src/components/Behavior.ts`).
- As reações têm prioridades, na mesma ordem do Robocode (`src/core/RobotEvents.ts`). O radar fica preso na arma e enxerga um cone à frente dela.
- O sprite (`getSprite()`) e a cor (`getColor()`) são apenas estéticos.
- O estado de `Robot` fica em campos `#privados`, e as ações só funcionam dentro do `run()` e das reações, quando a `Battle` manda o robô agir.
- Um robô escrito no editor roda isolado em um Web Worker (um por robô). O worker recebe só o estado do robô e o que aconteceu com ele, e devolve comandos (mover, girar, mirar, atirar); a página executa esses comandos no robô de verdade, com os limites normais.
- Se o código de um robô lançar erro ou demorar demais para decidir, ele é desligado e o motivo aparece no registro.

## Onde está cada conceito de POO

| Conceito | Onde ver |
|---|---|
| Classes e objetos | `src/core/` (`Robot`, `Bullet`, `Arena`, `Battle`, `Position`); dois robôs do mesmo tipo têm estados independentes |
| Encapsulamento | campos `#privados` em `Robot`; o radar entrega `RadarContact` somente leitura |
| Herança | `abstract class Robot` → `AggressiveRobot`, `DefensiveRobot`, `SniperRobot`, `BalancedRobot` e os robôs dos alunos |
| Polimorfismo | `Battle.runRobotTurns()` chama `act()` em `Robot[]`; cada objeto executa o seu `run()` e as suas reações |
| Abstração | `Robot` abstrata; interfaces `IDamageable`, `IMovable`, `IShootable`, `IDetectable` |
| Composição | `Robot` tem `Weapon`, `Radar`, `MovementSystem` e `Behavior` (`src/components/`) |
| Exceções | `src/core/errors.ts` (`GameError` e subclasses) |

## Estrutura

```
src/
  core/         Robot (abstrata), Battle, Arena, Bullet, Position, Scoreboard, GameRules, RobotEvents, RobotSprite, errors
  robots/       as quatro estratégias prontas, TrainingDummy, SparringDummy, RobotCatalog
  components/   Weapon, Radar, MovementSystem, Behavior
  interfaces/   IDamageable, IMovable, IShootable, IDetectable
  engine/       Simulation (tempo real → passos do motor), CollisionSystem
  renderer/     BattlefieldRenderer, SpriteRenderer, ParticleSystem
  audio/        SoundPlayer (sons sintetizados)
  workshop/     RobotCompiler, RobotBrain, RemoteRobot, brainHost e robotWorker (isolamento), robotStorage, modelo e tutorial
  ui/           telas React
tests/          testes Vitest
```

## Limites conhecidos

- O editor verifica sintaxe e erros de execução, mas não tipos.
- O isolamento impede o robô de alcançar a página, os outros robôs e os robôs salvos. O bloqueio de rede dentro do worker é de melhor esforço.
- Um robô que consome memória sem parar ainda pode deixar o navegador lento.
