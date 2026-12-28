import { useState } from 'react';
import { classNameFor, MAX_NAME_LENGTH } from '../../workshop/renameRobot';

interface RenameFormProps {
  readonly currentName: string;
  readonly onRename: (name: string) => void;
  readonly onCancel: () => void;
}

export function RenameForm({ currentName, onRename, onCancel }: RenameFormProps) {
  const [name, setName] = useState(currentName);
  const wanted = name.trim();
  return (
    <form
      className="panel rename-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (wanted !== '') onRename(wanted);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel();
      }}
    >
      <label htmlFor="robot-name">Nome do robô</label>
      <input id="robot-name" autoFocus autoComplete="off" value={name} maxLength={MAX_NAME_LENGTH} onFocus={(event) => event.target.select()} onChange={(event) => setName(event.target.value)} />
      <button type="submit" className="button primary" disabled={wanted === ''}>
        Renomear
      </button>
      <button type="button" className="button" onClick={onCancel}>
        Cancelar
      </button>
      {wanted !== '' && (
        <p className="muted small">
          No código, a classe passa a se chamar <code className="inline-code">{classNameFor(wanted)}</code>.
        </p>
      )}
    </form>
  );
}
