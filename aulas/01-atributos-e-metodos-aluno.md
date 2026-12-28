# Prática 1: atributos e métodos

Folha do aluno. Site: https://watusalen.github.io/code-battle/

**Atributo** é o que o robô guarda. **Método** é o que o robô faz.

## Etapa 1: crie o seu robô

1. Abra a **Oficina** e clique em **+ Novo robô**.
2. Troque `MeuRobo` por um nome só seu, sem espaços.
3. Apague as duas linhas que começam com `this.setStatus`.
4. Mude os números de `ahead()`, `turnRight()` e `fire()`. O `fire()` aceita de 0.5 a 3.
5. Clique em **Salvar e validar** e depois em **Testar na arena**.

## Etapa 2: faça o robô contar os acertos

1. Logo abaixo da linha `class`, crie o atributo:

```ts
private acertos = 0;
```

2. Antes da última chave do arquivo, escreva o método:

```ts
onBulletHit(target: TargetContact): void {
  this.acertos++;
  this.setStatus('Acertos: ' + this.acertos);
}
```

3. Teste na arena e olhe o cartão do seu robô durante a luta.
4. Agora sozinho: crie o atributo `erros`. Ele aumenta no método `onBulletMissed()`, que não recebe nada entre os parênteses. Mostre o valor com `setStatus()`, como no outro.

## Experimento

Troque o seu `onBulletHit()` por este:

```ts
onBulletHit(target: TargetContact): void {
  let acertos = 0;
  acertos++;
  this.setStatus('Acertos: ' + acertos);
}
```

**Antes de rodar, meu palpite é:** ______________________________________________

**O que aconteceu:** ______________________________________________

Depois, volte para a versão da etapa 2.

## Etapa 3: escreva os seus métodos

1. Crie um método que **recebe** a distância e **devolve** a potência do tiro. Complete os espaços:

```ts
private escolherPotencia(distancia: number): number {
  if (distancia < 200) {
    return ____;
  }
  return ____;
}
```

2. Use o método no `onScannedRobot()`, no lugar do número fixo:

```ts
this.fire(this.escolherPotencia(enemy.distance));
```

3. O `setStatus()` está repetido em dois métodos. Crie o método `mostrarPlacar()`, que mostra acertos e erros, e chame-o nos dois lugares. Ele não devolve nada, então termina em `: void`.

## Etapa 4: dois robôs iguais

1. Na **Arena**, clique em **Nova batalha** e coloque **2** do seu robô.
2. Compare os placares dos dois durante a luta.

**O código é o mesmo. Por que os números são diferentes?** ______________________________________________

## Terminou antes?

1. Crie o método `pontaria()`, que devolve a porcentagem de acertos. Cuidado: e se ainda não houve nenhum tiro?
2. Crie o atributo `lado`, que começa em 1. Quando o robô levar um tiro, no `onHitByBullet()`, troque o sinal dele. Use `lado` no `run()` para andar para o outro lado.

## Entrega

1. Clique em **Salvar e validar** e depois em **Exportar**.
2. Envie o arquivo `.ts` ao professor.
