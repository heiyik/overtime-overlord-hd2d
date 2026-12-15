import React, { useEffect, useRef, useState } from 'react';
import { BuildDock } from './components/BuildDock';
import { CodexAndSettingsModal } from './components/CodexAndSettingsModal';
import { EndRunModal } from './components/EndRunModal';
import { MainMenu } from './components/MainMenu';
import { MobileConfirmBar } from './components/MobileConfirmBar';
import { RewardModal } from './components/RewardModal';
import { TopHud } from './components/TopHud';
import { UnlockToast } from './components/UnlockToast';
import { WorldOverlays } from './components/WorldOverlays';
import { getTranslations } from './i18n';
import { HD2DScene, ProjectedOverlay } from './render/HD2DScene';
import { useGameStore } from './store/gameStore';

const EMPTY_OVERLAY: ProjectedOverlay = {
  entities: [],
  bubbles: [],
  floats: [],
  mobileAnchor: null,
};

export const App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [overlay, setOverlay] = useState<ProjectedOverlay>(EMPTY_OVERLAY);

  const phase = useGameStore((s) => s.phase);
  const locale = useGameStore((s) => s.locale);

  useEffect(() => {
    const t = getTranslations(locale);
    document.title = t.meta.pageTitle;
    document.documentElement.lang = locale === 'zh-TW' ? 'zh-Hant' : 'en';
  }, [locale]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new HD2DScene(el, (next) => {
      setOverlay(next);
    });

    return () => {
      scene.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#120F1E]">
      {/* Fullscreen Three.js HD-2D Viewport */}
      <div
        ref={containerRef}
        id="hd2d-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {/* World-projected HP bars, speech bubbles, floating damage */}
      <WorldOverlays overlay={overlay} />

      {/* Mobile anti-fat-finger confirm bar */}
      <MobileConfirmBar anchor={overlay.mobileAnchor} />

      {/* Main Menu vs Active Game HUD */}
      {phase === 'MAIN_MENU' ? (
        <MainMenu />
      ) : (
        <>
          <TopHud />
          <BuildDock />
        </>
      )}

      {/* Modals & Toasts */}
      <RewardModal />
      <EndRunModal />
      <CodexAndSettingsModal />
      <UnlockToast />
    </div>
  );
};

export default App;
