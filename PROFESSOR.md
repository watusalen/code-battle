# Code Battle: guia do professor

Este arquivo não vai no pacote do aluno. Ele organiza o uso do jogo numa sequência de aulas, com exercícios por conceito de POO, critérios de avaliação e o que conferir nos arquivos recebidos.

## Sequência sugerida

| Aula | Conceito | O que o aluno faz | Onde olhar no código |
|---|---|---|---|
| 1 | Classes e objetos | Tutorial, passos 1 e 2. Cria o primeiro robô e muda cor e sprite. Coloca dois robôs do mesmo tipo na arena e vê que cada um tem vida, energia e posição próprias. | `src/core/Robot.ts` |
| 2 | Herança | Tutorial, passos 3 e 4. Usa o que `Robot` já oferece (radar, mira, tiro, movimento) sem escrever nada disso, e sobrescreve as primeiras reações. | `Robot` e `src/robots/` |
| 3 | Encapsulamento | Lê por que o estado de `Robot` é privado e as ações só valem dentro do `run()` e das reações, e discute o que aconteceria se qualquer robô pudesse alterar a vida de outro. | campos `#privados` em `Robot`; `OutOfTurnError` |
| 4 | Abstração e polimorfismo | Tutorial, passo 5. Compara os robôs prontos: o jogo chama os mesmos `run()` e `onScannedRobot()` e cada um se comporta diferente. | `Battle.runRobotTurns()`; `AggressiveRobot`, `DefensiveRobot` |
| 5 | Composição | Tutorial, passo 6. Cria a classe auxiliar e vê que ela não depende de `Robot`. | `Robot` tem `Weapon`, `Radar`, `MovementSystem` e `Behavior` |
| 6 | Herança própria, `super` e polimorfismo | Tutorial, passo 7. Monta uma base e um filho. | `BalancedRobot`, `RobotCatalog` |
| 7 | Exceções | Provoca de propósito os erros do guia (tiro com potência inválida, um `while (true)` no `run()`) e lê a mensagem. | `src/core/errors.ts` |
| 8 | Torneio | Cada aluno exporta o `.ts`; a turma luta na arena. | arena + estatísticas finais |

## Práticas prontas

Cada prática tem o plano do professor, com horário e gabarito, e a folha do aluno, sem respostas.

| Prática | Duração | Professor | Aluno |
|---|---|---|---|
| 1. Atributos e métodos | 2 h | [plano](aulas/01-atributos-e-metodos-professor.md) | [folha](aulas/01-atributos-e-metodos-aluno.md) |

## Exercícios por conceito

Os exercícios usam só o que o aluno já viu. Cada um pede um robô que passa em "Salvar e validar".

Classes e objetos
1. Escreva um robô com um campo `private acertos = 0` que conta, no `onBulletHit()`, quantos tiros acertaram e o mostra com `setStatus()`.
2. Explique por que dois robôs da mesma classe, na mesma batalha, não têm o mesmo número de acertos.

Herança
1. Troque a estratégia do passo 4 sem copiar nenhum método de `Robot`. Liste o que você usou da classe base.
2. Crie `RoboFugitivo` que só foge e nunca atira. Quais métodos de `Robot` você deixou de usar?

Encapsulamento
1. Num robô seu, crie um campo `private raiva` que sobe a cada tiro que o robô leva (use `onHitByBullet()`) e muda a potência do tiro. Explique por que só os métodos da própria classe mexem nele. O editor não confere tipos, então esta é uma explicação, não um teste.
2. Por que o jogo entrega `RadarContact` somente leitura em vez do objeto do inimigo?

Abstração
1. Escreva em português o contrato de `run()` e de `onScannedRobot()`: quando cada um é chamado, o que pode fazer, o que acontece se demorar.
2. Por que `Robot` é abstrata e não pode ser instanciada?

Polimorfismo
1. Crie uma base `BaseCacador` com `escolherPotencia()` e dois filhos que a sobrescrevem de formas diferentes. Faça-os lutar entre si.
2. Onde, no código do jogo, acontece a chamada polimórfica? (Resposta: `Battle.runRobotTurns()`.)

Composição
1. Extraia a decisão de movimento para uma classe `Navegador`, no estilo do passo 6.
2. Troque o `Artilheiro` por outro sem mexer na classe do robô. O que isso mostra sobre acoplamento?
3. Qual a diferença entre "Cacador é um Robot" e "Cacador tem um Artilheiro"?

Exceções
1. Coloque `this.fire(99)` num robô e clique em "Salvar e validar". Leia a mensagem. O arquivo é recusado, e é o efeito esperado: a regra de potência é do jogo, não do robô.
2. Abra `src/core/errors.ts` e desenhe a hierarquia: `GameError` e suas filhas. Por que uma classe base única permite tratar todas as violações de regra de uma vez? (O código do aluno não enxerga essas classes; o exercício é de leitura.)

## Critérios de avaliação (exemplo, 10 pontos)

| Critério | Pontos |
|---|---|
| O arquivo passa em "Salvar e validar" e o robô não é desligado durante a batalha | 1 |
| Nome próprio na classe, sem copiar o de um colega | 1 |
| Usa herança de forma correta (`extends`, `override`, `super` quando faz sentido) | 2 |
| Tem pelo menos uma classe auxiliar usada por composição | 2 |
| Estado em campos `private`, sem expor o que não precisa | 1 |
| Métodos pequenos e com nome que diz o que fazem | 1 |
| A estratégia é explicada em `getStrategy()` e bate com o que o robô faz | 1 |
| Desempenho no torneio (bônus, não decide a nota) | 1 |

O desempenho na arena pesa pouco de propósito: o objetivo é a qualidade do desenho das classes, não ganhar a luta.

## Conferindo os arquivos recebidos

1. Cada aluno envia um `.ts` exportado da Oficina.
2. Na Oficina, clique em "Importar arquivo .ts" e selecione todos os arquivos da turma de uma vez. Ao terminar aparece um resumo: quantos estão prontos para a arena, quais foram recusados (com o primeiro erro de cada um) e quais nomes se repetem, inclusive com os robôs que já vêm no jogo. Um arquivo recusado não entra na arena.
3. Nomes repetidos atrapalham a leitura da arena. Peça para trocar antes do torneio.
4. O código do robô não pode usar `eval`, `Function` nem `import()`; o arquivo é recusado.
5. Um robô que trava ou passa de 0,12 s para responder várias vezes é desligado, e o motivo aparece no registro da batalha. Isso conta como falha de validação, não como derrota.
6. Os robôs ficam salvos no navegador de cada computador. Peça exportação sempre ao fim da aula.

## Torneio

- "Exportar todos (.zip)" baixa o código de todos os robôs da Oficina de uma vez, como backup da turma. Faça antes de trocar de turma ou limpar o navegador.
- "Excluir todos" esvazia a Oficina (pede confirmação) para começar uma turma nova.
- Escolha os participantes na tela Arena. Há limite por robô e por total, para a página não travar.
- A mesma batalha pode ser refeita pelo ícone de repetir, com a mesma semente, para comparar mudanças.
- O resultado mostra estatísticas reais (tiros dados, tiros certeiros, dano, tempo de sobrevivência).
- A posição na lista de participantes não dá vantagem; isso é coberto por teste.

## Pontos de atenção

- O editor checa sintaxe e erros de execução, mas não tipos. Um erro de tipo só aparece quando o código roda.
- O isolamento em Web Worker impede o robô de acessar a página e os outros robôs. O bloqueio de rede dentro dele é de melhor esforço.
- Um robô que consome memória sem parar ainda pode deixar o navegador lento. Se acontecer, feche a aba e remova o arquivo do torneio.
