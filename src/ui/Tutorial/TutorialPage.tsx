import { useState } from 'react';
import { TUTORIAL_STEPS } from '../../workshop/tutorialSteps';
import { CodeBlock } from '../shared/CodeBlock';
import { InlineText } from '../shared/InlineText';
import { SpritePreview } from '../shared/SpritePreview';

const MASCOT = { sprite: { body: 'mecha', gun: 'twin' }, color: '#ff922b' } as const;

/** Short names for the path under the progress circles. */
const STEP_LABELS = ['Classe vazia', 'Aparência', 'Enxergar e atirar', 'Movimento', 'Prever e desviar', 'Composição', 'Herança'];

export function TutorialPage({ onOpenInWorkshop }: { readonly onOpenInWorkshop: (source: string) => void }) {
  const [current, setCurrent] = useState(0);
  const step = TUTORIAL_STEPS[current];
  const last = current === TUTORIAL_STEPS.length - 1;

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Crie o seu primeiro robô</h1>
        </div>
        <span className="sticker">
          Passo {current + 1} de {TUTORIAL_STEPS.length}
        </span>
      </header>

      <nav className="path" aria-label="Progresso">
        {TUTORIAL_STEPS.map((item, index) => (
          <PathNode key={item.title} index={index} current={current} onPick={setCurrent} />
        ))}
      </nav>

      <div className="step">
        <section className="panel step-text">
          <h2>{step.title}</h2>
          {step.text.map((paragraph) => (
            <p key={paragraph}>
              <InlineText text={paragraph} />
            </p>
          ))}
          <div className="step-nav">
            <button type="button" className="button" disabled={current === 0} onClick={() => setCurrent(current - 1)}>
              ← Anterior
            </button>
            {last ? (
              <button type="button" className="button blue" onClick={() => setCurrent(0)}>
                Recomeçar
              </button>
            ) : (
              <button type="button" className="button blue" onClick={() => setCurrent(current + 1)}>
                Passo {current + 2} →
              </button>
            )}
          </div>
        </section>

        <section className="step-code">
          <CodeBlock code={step.code} />
          <button type="button" className="button primary wide" onClick={() => onOpenInWorkshop(step.code)}>
            Abrir este robô na Oficina
          </button>
          <div className="mascot-note">
            <SpritePreview appearance={MASCOT} size={72} />
            <span>Cada passo é um robô completo. Abra, salve e coloque na arena para ver o que mudou.</span>
          </div>
        </section>
      </div>

      {last && (
        <section className="panel" style={{ marginTop: 24 }}>
          <h2 className="panel-title">E agora?</h2>
          <ul className="plain-list">
            <li>Na aba Arena, coloque o seu robô contra os quatro que vêm com o jogo e observe o painel de resultados.</li>
            <li>Mude uma coisa de cada vez (distância de recuo, potência do tiro), salve e, ao fim da batalha, clique no ícone de repetir no centro da arena: ela recomeça com a mesma seed, então dá para comparar.</li>
            <li>Exporte o arquivo <code className="inline-code">.ts</code> e troque com colegas para disputar na mesma arena.</li>
            <li>A aba Guia explica tudo o que o robô pode consultar e fazer.</li>
          </ul>
        </section>
      )}
    </>
  );
}

interface PathNodeProps {
  readonly index: number;
  readonly current: number;
  readonly onPick: (index: number) => void;
}

/** One column of the path: the circle, its name centred below and the line that comes from the previous circle. */
function PathNode({ index, current, onPick }: PathNodeProps) {
  const state = index < current ? 'done' : index === current ? 'now' : '';
  return (
    <div className="path-step">
      {index > 0 && <span className={index <= current ? 'path-line' : 'path-line off'} />}
      <button type="button" className={`node ${state}`} aria-current={index === current ? 'step' : undefined} aria-label={state === 'done' ? `Passo ${index + 1}, concluído` : `Passo ${index + 1}`} onClick={() => onPick(index)}>
        {state === 'done' ? '✓' : index + 1}
      </button>
      <span className="path-label" aria-hidden="true">
        {STEP_LABELS[index]}
      </span>
    </div>
  );
}
