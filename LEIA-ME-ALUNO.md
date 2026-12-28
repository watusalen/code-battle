# Code Battle: guia do aluno

Aqui você programa um robô em TypeScript, testa contra os robôs que já vêm no jogo e depois envia o arquivo para o professor.

## 1. Abrir o jogo

O jeito mais simples é abrir o site do jogo no navegador (Chrome, Edge ou Firefox atualizados). O endereço está no topo do repositório no GitHub, e não precisa instalar nada.

Se preferir rodar na sua máquina, para mexer no código do jogo ou trabalhar sem internet:

1. Instale o Node.js (versão 18 ou mais nova; a 20 é a recomendada): https://nodejs.org
2. Baixe ou clone o repositório e abra o terminal dentro da pasta.
3. Rode:

```bash
npm install
npm run dev
```

O terminal mostra um endereço, geralmente `http://localhost:5173`. Abra no navegador e deixe o terminal aberto enquanto usa o jogo; para parar, aperte `Ctrl + C`.

## 2. Seus robôs ficam no navegador

Os robôs ficam salvos no navegador em que você os criou, e somem se você limpar os dados do navegador ou trocar de computador. Exporte sempre (veja o passo 4).

## 3. Criar o seu robô

1. Abra a aba **Tutorial** e siga os sete passos. Cada passo tem o botão "Abrir este robô na Oficina".
2. Na aba **Oficina**, use **Renomear** para dar um nome ao robô. Mude o código (ao digitar `this.`, o editor mostra o que o robô sabe fazer) e clique em **Salvar e validar** (ou Ctrl+S). Se der erro, a mensagem aparece embaixo do editor, com um botão que leva à linha do problema. Se der certo, clique em **Testar na arena**: o robô entra na próxima batalha.
3. Na aba **Arena**, o seu robô aparece na lista de participantes. Use os botões − e + para escolher quantos de cada entram e clique na arena para começar. Clicar na arena de novo pausa e continua, e o botão no canto dela coloca só a arena em tela cheia. No fim da batalha aparece um ícone de repetir no centro da arena: ele refaz a mesma batalha, para você comparar mudanças.
4. A aba **Guia** é a documentação completa: explica cada método, cada número do jogo e os erros mais comuns, com exemplos que você pode copiar para a Oficina. Consulte sempre que ficar em dúvida. Na Oficina, o botão **Abrir guia** mostra a mesma documentação ao lado do código.

## 4. Enviar para o professor

1. Na Oficina, clique em **Salvar e validar** (só o código salvo é exportado).
2. Clique em **Exportar**: o navegador baixa um arquivo `.ts` com o nome da sua classe.
3. Envie esse arquivo para o professor.

## Robôs feitos antes da mudança

O método `executeTurn()` não existe mais. Se o seu robô usa esse método, passe o que ele faz normalmente para o `run()` e o que ele faz ao ver um inimigo para o `onScannedRobot()`. O Tutorial mostra os dois.

## Regras para o robô ser aceito

- Todos os robôs recebem o mesmo equipamento (arma, radar e motor). O que decide a batalha é o **comportamento** que você escreve.
- Troque o texto de `getName()` por um nome **só seu**: se dois robôs tiverem o mesmo nome, ninguém consegue distingui-los na arena.
- O código do robô precisa responder quase na hora. Se travar, ou se demorar mais de 0,12 segundo várias vezes, ele é desligado.
- Não use `eval`, `Function` nem `import()` no código do robô: o arquivo é recusado.
- Só vale o arquivo que passou em "Salvar e validar" sem erros.
- Exporte sempre, para não perder o trabalho: o navegador guarda os robôs só neste computador.
