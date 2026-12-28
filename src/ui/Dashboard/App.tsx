import { useLayoutEffect, useState, type ReactNode } from 'react';
import { BattleScreen } from '../Battlefield/BattleScreen';
import { DocsPage } from '../Docs/DocsPage';
import { TutorialPage } from '../Tutorial/TutorialPage';
import { useWorkshop } from '../Workshop/useWorkshop';
import { WorkshopPage } from '../Workshop/WorkshopPage';

type TabId = 'battle' | 'workshop' | 'tutorial' | 'docs';

function Icon({ children }: { readonly children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const TABS: readonly { id: TabId; label: string; icon: ReactNode }[] = [
  {
    id: 'battle',
    label: 'Arena',
    icon: (
      <Icon>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 4v4M12 16v4M4 12h4M16 12h4" />
      </Icon>
    ),
  },
  {
    id: 'workshop',
    label: 'Oficina',
    icon: (
      <Icon>
        <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />
      </Icon>
    ),
  },
  {
    id: 'tutorial',
    label: 'Tutorial',
    icon: (
      <Icon>
        <path d="M6 3v18M6 4h12l-3 4 3 4H6" />
      </Icon>
    ),
  },
  {
    id: 'docs',
    label: 'Guia',
    icon: (
      <Icon>
        <path d="M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3V4zM8 8h6M8 12h6" />
      </Icon>
    ),
  },
];

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('battle');
  const workshop = useWorkshop();
  const [selectedRobotId, setSelectedRobotId] = useState<string | null>(null);

  const [entrant, setEntrant] = useState<{ readonly id: string } | null>(null);

  // Each section starts at its top, instead of at the height the previous one was scrolled to.
  useLayoutEffect(() => {
    // Braces on purpose: recent browsers return a promise here, and React would take it for a clean-up function.
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  const testInArena = (id: string) => {
    setEntrant({ id });
    setActiveTab('battle');
  };

  const openInWorkshop = (source: string) => {
    setSelectedRobotId(workshop.addRobot(source));
    setActiveTab('workshop');
  };

  return (
    <div className="shell">
      <nav className="rail" aria-label="Seções">
        <div className="rail-logo" title="Code Battle" aria-hidden="true">
          R
        </div>
        {TABS.map((tab) => (
          <button key={tab.id} type="button" className={tab.id === activeTab ? 'nav-item active' : 'nav-item'} aria-current={tab.id === activeTab ? 'page' : undefined} onClick={() => setActiveTab(tab.id)}>
            <span className="nav-icon">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Every section stays mounted: a running match, unsaved code, the tutorial step and the guide search survive a visit to the other tabs. */}
      <main className="content">
        <div hidden={activeTab !== 'battle'}>
          <BattleScreen visible={activeTab === 'battle'} customRobots={workshop.blueprints} entrant={entrant} />
        </div>
        <div hidden={activeTab !== 'workshop'}>
          <WorkshopPage workshop={workshop} selectedId={selectedRobotId} onSelect={setSelectedRobotId} onTest={testInArena} />
        </div>
        <div hidden={activeTab !== 'tutorial'}>
          <TutorialPage onOpenInWorkshop={openInWorkshop} />
        </div>
        <div hidden={activeTab !== 'docs'}>
          <DocsPage />
        </div>
      </main>
    </div>
  );
}
