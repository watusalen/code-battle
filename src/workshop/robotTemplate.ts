/** The starting point for a new robot in the editor. It compiles and fights as it is. */
export const ROBOT_TEMPLATE = `class MeuRobo extends Robot {
  getName(): string {
    return 'Meu Robô';
  }

  getColor(): string {
    return '#ffd43b';
  }

  getSprite(): RobotSprite {
    return { body: 'bolota', gun: 'twin' };
  }

  getStrategy(): string {
    return 'Mira no inimigo mais próximo e atira.';
  }

  protected executeTurn(): void {
    const enemy = this.getNearestEnemy();
    if (!enemy) {
      this.searchForEnemies();
      return;
    }

    this.setStatus('Atacando ' + enemy.label);
    if (this.aimAt(enemy.position)) {
      this.fire(2);
    }
  }
}
`;
