import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const SCROLL_KEY = 'robocode-ts.scroll';

type Heights = Partial<Record<string, number>>;

function loadHeights(): Heights {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? '{}');
    return typeof parsed === 'object' && parsed !== null ? (parsed as Heights) : {};
  } catch {
    return {};
  }
}

/**
 * The section on screen, kept in the address (#oficina): the browser's Back button and a reload lead to where
 * the student was. Each section also comes back at the height it was left.
 */
export function useSection<Id extends string>(sections: readonly Id[], first: Id) {
  const fromAddress = useCallback((): Id => sections.find((id) => `#${id}` === window.location.hash) ?? first, [sections, first]);
  const [active, setActive] = useState<Id>(fromAddress);
  const current = useRef(active);
  const heights = useRef<Heights | null>(null);
  heights.current ??= loadHeights();

  const show = useCallback((id: Id) => {
    heights.current![current.current] = window.scrollY;
    current.current = id;
    setActive(id);
  }, []);

  /** `fromTop` is for new content: the height the section was left at means nothing there. */
  const goTo = useCallback(
    (id: Id, { fromTop = false } = {}) => {
      if (id === current.current) return;
      show(id);
      if (fromTop) heights.current![id] = 0;
      window.history.pushState(null, '', `#${id}`);
    },
    [show],
  );

  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    const follow = () => {
      if (fromAddress() !== current.current) show(fromAddress());
    };
    const remember = () => {
      try {
        sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ ...heights.current, [current.current]: window.scrollY }));
      } catch {
        /* without storage, a reload starts at the top */
      }
    };
    window.addEventListener('popstate', follow);
    window.addEventListener('pagehide', remember);
    return () => {
      window.removeEventListener('popstate', follow);
      window.removeEventListener('pagehide', remember);
    };
  }, [fromAddress, show]);

  useLayoutEffect(() => {
    // Braces on purpose: recent browsers return a promise here, and React would take it for a clean-up function.
    window.scrollTo({ top: heights.current?.[active] ?? 0, behavior: 'instant' });
  }, [active]);

  return [active, goTo] as const;
}
