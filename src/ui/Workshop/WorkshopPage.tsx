import { useRef, useState, type ChangeEvent } from 'react';
import { BUILT_IN_ROBOTS } from '../../robots/RobotCatalog';
import { findRepeatedNames, isRepeatedName, summarizeImport } from '../../workshop/importReport';
import { newRobotSource } from '../../workshop/robotTemplate';
import { createZip } from '../../workshop/zip';
import { SpritePreview } from '../shared/SpritePreview';
import { CodeEditor } from './CodeEditor';
import type { Workshop, WorkshopRobot } from './useWorkshop';

interface WorkshopPageProps {
  readonly workshop: Workshop;
  readonly selectedId: string | null;
  readonly onSelect: (id: string | null) => void;
}

const CLASS_NAME = /class\s+([A-Za-z_$][\w$]*)\s+extends\b/g;
const DOWNLOAD_CLEANUP_MS = 10_000;

/** The validated class name when there is one; otherwise the last class declared in the text. */
function classNameOf(robot: Pick<WorkshopRobot, 'source'> & Partial<Pick<WorkshopRobot, 'result'>>): string {
  if (robot.result?.ok) return robot.result.blueprint.className;
  return [...robot.source.matchAll(CLASS_NAME)].pop()?.[1] ?? 'Robo';
}

const BUILT_IN_NAMES = BUILT_IN_ROBOTS.map((blueprint) => blueprint.preview.label);

function downloadSource(fileName: string, source: BlobPart, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([source], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Some browsers start the download only after this handler returns: keep the URL alive for a while.
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_CLEANUP_MS);
}

export function WorkshopPage({ workshop, selectedId, onSelect }: WorkshopPageProps) {
  const { robots } = workshop;
  const selected = robots.find((robot) => robot.id === selectedId) ?? robots[0] ?? null;
  // Unsaved edits live per robot, so switching robots (or opening one from the tutorial) never throws them away.
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lastImport, setLastImport] = useState<readonly string[]>([]);
  const repeated = findRepeatedNames(robots, BUILT_IN_NAMES);
  const report = lastImport.length > 0 ? summarizeImport(robots, lastImport, BUILT_IN_NAMES) : null;
  const draft = selected ? (drafts[selected.id] ?? selected.source) : '';
  const unsaved = selected !== null && draft !== selected.source;

  const setDraft = (value: string) => {
    if (selected) setDrafts((current) => ({ ...current, [selected.id]: value }));
  };
  const dropDraft = (id: string) =>
    setDrafts((current) => {
      const { [id]: _gone, ...rest } = current;
      return rest;
    });

  const select = (id: string) => onSelect(id);

  const importFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    if (files.length === 0) return;
    const sources = await Promise.all(files.map((file) => file.text()));
    const ids = sources.map((source) => workshop.addRobot(source));
    setLastImport(ids);
    onSelect(ids[ids.length - 1]);
  };

  const exportAll = () => {
    const used = new Map<string, number>();
    const entries = robots.map((robot) => {
      const base = classNameOf(robot);
      const times = (used.get(base) ?? 0) + 1;
      used.set(base, times);
      return { name: `${times === 1 ? base : `${base}-${times}`}.ts`, content: robot.source };
    });
    downloadSource('robos.zip', createZip(entries), 'application/zip');
  };

  const removeAll = () => {
    if (!window.confirm(`Excluir os ${robots.length} robôs salvos neste navegador? Essa ação não pode ser desfeita. Exporte antes, se quiser guardá-los.`)) return;
    workshop.removeAll();
    setDrafts({});
    setLastImport([]);
    onSelect(null);
  };

  const remove = (robot: WorkshopRobot) => {
    if (!window.confirm(`Excluir ${classNameOf(robot)}? Essa ação não pode ser desfeita.`)) return;
    workshop.removeRobot(robot.id);
    dropDraft(robot.id);
    onSelect(null);
  };

  return (
    <>
      <header className="page-head">
        <div className="page-head-title">
          <h1 className="page-title">Oficina de robôs</h1>
          {unsaved && <span className="badge">alterações não salvas</span>}
        </div>
        {selected && (
          <div className="controls-group">
            <button
              type="button"
              className="button"
              disabled={unsaved}
              title={unsaved ? 'Salve antes de exportar' : 'Baixa o arquivo .ts do robô salvo'}
              onClick={() => downloadSource(`${classNameOf(selected)}.ts`, selected.source)}
            >
              Exportar
            </button>
            <button type="button" className="button danger" onClick={() => remove(selected)}>
              Excluir
            </button>
            <button type="button" className="button primary" disabled={!unsaved} onClick={() => {
                workshop.saveRobot(selected.id, draft);
                dropDraft(selected.id);
              }}>
              Salvar e validar
            </button>
          </div>
        )}
      </header>

      {report && <ImportReportPanel report={report} robots={robots} onClose={() => setLastImport([])} />}

      <div className="workshop">
        <aside className="workshop-list">
          <h2 className="panel-title" style={{ marginBottom: 0 }}>
            Meus robôs
          </h2>
          {robots.length === 0 && <p className="muted">Você ainda não criou nenhum robô.</p>}
          <ul>
            {robots.map((robot) => (
              <li key={robot.id}>
                <button type="button" className={robot.id === selected?.id ? 'robot-pick active' : 'robot-pick'} onClick={() => select(robot.id)}>
                  {robot.result?.ok ? <SpritePreview appearance={robot.result.blueprint.preview.appearance} size={62} /> : <span className="robot-pick-placeholder">{robot.result === null ? '...' : '!'}</span>}
                  <span>
                    <strong>{classNameOf(robot)}</strong>
                    <small className="muted">
                      {robot.result === null ? 'validando...' : robot.result.ok ? 'pronto para a arena' : 'tem erros'}
                      {robot.result?.ok && isRepeatedName(robot.result.blueprint.preview.label, repeated) && ' · nome repetido'}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="button blue wide" onClick={() => onSelect(workshop.addRobot(newRobotSource(robots.map((robot) => robot.source))))}>
            + Novo robô
          </button>
          <button type="button" className="button wide" onClick={() => fileInputRef.current?.click()}>
            Importar arquivo .ts
          </button>
          <input ref={fileInputRef} type="file" accept=".ts,.txt" multiple hidden onChange={importFiles} />
          {robots.length > 0 && (
            <>
              <button type="button" className="button wide" disabled={robots.some((robot) => robot.result === null)} title="Baixa um .zip com o código de todos os robôs salvos" onClick={exportAll}>
                Exportar todos (.zip)
              </button>
              <button type="button" className="button danger wide" onClick={removeAll}>
                Excluir todos
              </button>
            </>
          )}
          <p className="muted small">Os robôs ficam salvos neste navegador. Para competir com colegas, exporte o arquivo e importe os deles.</p>
          {!workshop.stored && (
            <p className="storage-warning" role="alert">
              O navegador não permitiu salvar. Exporte seus robôs para não perdê-los ao fechar a página.
            </p>
          )}
        </aside>

        {selected ? (
          <section className="workshop-main">
            <div className="panel workshop-editor">
              <div className="workshop-toolbar">
                <span className="sig">{classNameOf({ source: draft })}.ts</span>
                <span className="muted small">{draft.split('\n').length} linhas · TypeScript</span>
              </div>
              <CodeEditor value={draft} onChange={setDraft} />
            </div>
            <ValidationPanel robot={selected} />
          </section>
        ) : (
          <section className="panel workshop-empty">
            <h2>Crie o seu robô</h2>
            <p>Clique em “Novo robô” para começar com um modelo que já funciona, ou siga o Tutorial passo a passo.</p>
          </section>
        )}
      </div>
    </>
  );
}

function ValidationPanel({ robot }: { readonly robot: WorkshopRobot }) {
  const { result } = robot;
  if (result === null) {
    return (
      <div className="panel validation" role="status">
        Validando o código salvo (o robô é testado contra um boneco)...
      </div>
    );
  }
  if (!result.ok) {
    return (
      <div className="panel validation validation-error" role="alert">
        <h3>O código salvo tem problemas e o robô não pode entrar na arena</h3>
        <ul>
          {result.errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="panel validation validation-ok" role="status">
      <SpritePreview appearance={result.blueprint.preview.appearance} size={84} />
      <div>
        <h3>{result.blueprint.preview.label} está pronto para a arena!</h3>
        <p>{result.blueprint.preview.strategy}</p>
        <p className="muted small">Ele aparece na lista de participantes da aba Arena e entra na próxima batalha.</p>
      </div>
    </div>
  );
}

function ImportReportPanel({ report, robots, onClose }: { readonly report: ReturnType<typeof summarizeImport>; readonly robots: readonly WorkshopRobot[]; readonly onClose: () => void }) {
  const nameOf = (id: string) => {
    const robot = robots.find((candidate) => candidate.id === id);
    return robot ? classNameOf(robot) : 'Robô';
  };
  const problems = report.failed.length > 0 || report.repeatedNames.length > 0;
  return (
    <div className={problems ? 'panel validation validation-error' : 'panel validation validation-ok'} role="status">
      <div>
        <h3>
          {report.total} {report.total === 1 ? 'arquivo importado' : 'arquivos importados'}: {report.ready} pronto{report.ready === 1 ? '' : 's'} para a arena
          {report.failed.length > 0 && `, ${report.failed.length} com erros`}
          {report.pending > 0 && `, ${report.pending} ainda validando`}
        </h3>
        {report.failed.length > 0 && (
          <ul>
            {report.failed.map((failure) => (
              <li key={failure.id}>
                <strong>{nameOf(failure.id)}</strong>: {failure.error}
              </li>
            ))}
          </ul>
        )}
        {report.repeatedNames.length > 0 && (
          <p>
            Nome repetido: {report.repeatedNames.map((name) => `“${name}”`).join(', ')}. Dois robôs com o mesmo nome ficam difíceis de distinguir na arena; peça para o aluno trocar o texto de getName().
          </p>
        )}
        <button type="button" className="button" onClick={onClose}>
          Fechar resumo
        </button>
      </div>
    </div>
  );
}
