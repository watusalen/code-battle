import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RobotBlueprint } from '../../robots/RobotCatalog';
import { compileRobot, type CompileResult } from '../../workshop/RobotCompiler';
import {
  loadInterruptedValidations,
  loadSavedRobots,
  markValidating,
  newRobotId,
  storeSavedRobots,
  type SavedRobot,
} from '../../workshop/robotStorage';

export interface WorkshopRobot extends SavedRobot {
  /** Null while the saved source is still being validated. */
  readonly result: CompileResult | null;
}

export interface Workshop {
  readonly robots: readonly WorkshopRobot[];
  /** The robots that passed validation: these can enter the arena. */
  readonly blueprints: readonly RobotBlueprint[];
  /** False when the browser refused to store the robots (they would be lost on reload). */
  readonly stored: boolean;
  readonly addRobot: (source: string) => string;
  readonly saveRobot: (id: string, source: string) => void;
  readonly removeRobot: (id: string) => void;
  /** Starts over (for instance, a new class): removes every saved robot. */
  readonly removeAll: () => void;
}

type Validated = Readonly<Record<string, { readonly source: string; readonly result: CompileResult }>>;

const CRASHED_THE_PAGE: CompileResult = {
  ok: false,
  errors: ['Este robô derrubou ou travou a página na última validação (por exemplo, usando memória sem parar). Corrija o código e salve de novo.'],
};

/** Keeps the student's robots saved in the browser and validated for the arena. */
export function useWorkshop(): Workshop {
  const [saved, setSaved] = useState<readonly SavedRobot[]>(loadSavedRobots);
  const [stored, setStored] = useState(true);
  const [validated, setValidated] = useState<Validated>(() => {
    const interrupted = new Set(loadInterruptedValidations());
    return Object.fromEntries(
      saved.filter((robot) => interrupted.has(robot.id)).map((robot) => [robot.id, { source: robot.source, result: CRASHED_THE_PAGE }]),
    );
  });

  useEffect(() => setStored(storeSavedRobots(saved)), [saved]);

  // Validates only what changed, one robot at a time: validating many robots together (an import of a
  // whole class) would make honest robots miss their time limits. A robot is flagged in the storage while it
  // is being validated; if it takes the page down, the flag survives the reload and it is not run again.
  const requested = useRef(new Map(Object.entries(validated).map(([id, entry]) => [id, entry.source])));
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    for (const robot of saved) {
      if (requested.current.get(robot.id) === robot.source) continue;
      requested.current.set(robot.id, robot.source);
      queue.current = queue.current.then(async () => {
        if (requested.current.get(robot.id) !== robot.source) return;
        markValidating(robot.id, true);
        const result = await compileRobot(robot.id, robot.source);
        markValidating(robot.id, false);
        if (requested.current.get(robot.id) === robot.source) setValidated((current) => ({ ...current, [robot.id]: { source: robot.source, result } }));
      });
    }
  }, [saved]);

  const robots = useMemo(
    () => saved.map((robot) => ({ ...robot, result: validated[robot.id]?.source === robot.source ? validated[robot.id].result : null })),
    [saved, validated],
  );
  const blueprints = useMemo(() => robots.flatMap((robot) => (robot.result?.ok ? [robot.result.blueprint] : [])), [robots]);

  const addRobot = useCallback((source: string) => {
    const id = newRobotId();
    setSaved((current) => [...current, { id, source }]);
    return id;
  }, []);
  const saveRobot = useCallback((id: string, source: string) => {
    setSaved((current) => current.map((robot) => (robot.id === id ? { id, source } : robot)));
  }, []);
  const removeRobot = useCallback((id: string) => {
    markValidating(id, false);
    setSaved((current) => current.filter((robot) => robot.id !== id));
  }, []);

  const removeAll = useCallback(() => {
    setSaved((current) => {
      for (const robot of current) markValidating(robot.id, false);
      return [];
    });
  }, []);

  return { robots, blueprints, stored, addRobot, saveRobot, removeRobot, removeAll };
}
