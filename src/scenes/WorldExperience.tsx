import { Component, type ErrorInfo, type ReactNode } from 'react';
import { GameScene } from './GameScene';
import { StartScreen } from '../components/interface/StartScreen';
import { HUD } from '../components/interface/HUD';
import { PauseMenu } from '../components/interface/PauseMenu';
import { DebugTelemetry } from '../components/interface/DebugTelemetry';
import { MobileControls } from '../components/interface/MobileControls';
import { SquadLobbyModal } from '../components/interface/SquadLobbyModal';
import { CAMPAIGN_CHAPTERS } from '../config/campaign';
import { useGameStore } from '../state/gameStore';
import { netClient, useNetStore } from '../systems/multiplayer/netClient';
import { Crown } from 'lucide-react';

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AOT Game WebGL Error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#0E1012] text-[#F2EBDC] p-8 text-center font-mono">
          <h1 className="font-display text-3xl text-[#C29F5B] mb-3">
            3D Scene Unavailable
          </h1>
          <p className="max-w-md text-xs text-[#E5DEC9]/75 mb-6">
            {this.state.error.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 border border-[#C29F5B] text-xs tracking-[0.2em] uppercase hover:bg-[#C29F5B] hover:text-[#141210]"
          >
            Retry 3D
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function WorldExperience() {
  const phase = useGameStore((s) => s.phase);
  const mode = useGameStore((s) => s.mode);
  const paused = useGameStore((s) => s.paused);
  const photoMode = useGameStore((s) => s.photoMode);
  const isDead = useGameStore((s) => s.isDead);
  const kills = useGameStore((s) => s.kills);
  const score = useGameStore((s) => s.score);
  const wave = useGameStore((s) => s.wave);
  const rankGrade = useGameStore((s) => s.rankGrade);
  const bestRecord = useGameStore((s) => s.bestRecord);
  const requestReset = useGameStore((s) => s.requestReset);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const campaignChapter = useGameStore((s) => s.campaignChapter);
  const campaignBriefingOpen = useGameStore((s) => s.campaignBriefingOpen);
  const campaignStageCleared = useGameStore((s) => s.campaignStageCleared);
  const campaignVictory = useGameStore((s) => s.campaignVictory);
  const dismissBriefing = useGameStore((s) => s.dismissBriefing);
  const startNextChapter = useGameStore((s) => s.startNextChapter);
  const enterWorld = useGameStore((s) => s.enterWorld);
  const activeChapter = CAMPAIGN_CHAPTERS[campaignChapter] ?? CAMPAIGN_CHAPTERS[0];
  const roomCode = useNetStore((s) => s.roomCode);
  const members = useNetStore((s) => s.members);
  const hostId = useNetStore((s) => s.hostId);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#141210]">
      <SceneErrorBoundary>
        <GameScene />
      </SceneErrorBoundary>

      {phase === 'title' && <StartScreen />}
      <SquadLobbyModal />
      {phase === 'playing' && !photoMode && <HUD />}
      {phase === 'playing' && !photoMode && <DebugTelemetry />}
      {phase === 'playing' && !photoMode && <MobileControls />}
      {phase === 'playing' && paused && !photoMode && !isDead && !campaignBriefingOpen && !campaignStageCleared && !campaignVictory && <PauseMenu />}

      {/* Campaign Chapter Briefing Card */}
      {phase === 'playing' && campaignBriefingOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D0F]/80 backdrop-blur-md p-6">
          <div className="w-full max-w-lg border border-[#C9A258]/75 bg-[#121619]/95 p-7 sm:p-8 text-center text-[#F2EBDC] shadow-2xl rounded-xl space-y-4">
            <p className="font-mono text-[10px] tracking-[0.3em] text-[#FFE08A] uppercase">
              Chapter {activeChapter.roman} · {activeChapter.location}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[0.12em] text-[#FFF9EC]">
              {activeChapter.title}
            </h2>
            <p className="text-sm text-[#E8DFCA]/85 leading-relaxed max-w-md mx-auto">
              {activeChapter.briefing}
            </p>
            <div className="px-4 py-2 rounded-lg bg-[#1A2024] border border-[#DFB86B]/35 font-mono text-[10px] tracking-[0.16em] text-[#FFE08A] uppercase">
              Objective: {activeChapter.objective}
            </div>
            <div className="pt-2 flex flex-wrap justify-center gap-3 font-mono text-xs tracking-[0.2em] uppercase">
              <button
                type="button"
                onClick={dismissBriefing}
                className="px-9 py-3 rounded-full bg-[#C29F5B] text-[#141210] font-bold hover:bg-[#DFB86B] transition-colors cursor-pointer"
              >
                Deploy
              </button>
              <button
                type="button"
                onClick={returnToTitle}
                className="px-6 py-3 rounded-full border border-[#E8DFCA]/30 text-[#E8DFCA] hover:border-[#DFB86B] cursor-pointer"
              >
                Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Campaign Chapter Cleared / Final Victory Screen */}
      {phase === 'playing' && (campaignStageCleared || campaignVictory) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1410]/85 backdrop-blur-md p-6">
          <div className="w-full max-w-md border border-[#FFE08A]/75 bg-[#121614]/95 p-8 text-center text-[#F2EBDC] shadow-2xl rounded-xl space-y-4">
            <p className="font-mono text-[10px] tracking-[0.3em] text-[#4DFF9B] uppercase">
              {campaignVictory ? 'Wall Maria Reclaimed' : `Chapter ${activeChapter.roman} Complete`}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[0.14em] text-[#FFF4DC]">
              {campaignVictory ? 'CAMPAIGN VICTORY' : 'SECTOR SECURED'}
            </h2>
            <div className="inline-block font-display text-5xl font-bold text-[#FFE08A] drop-shadow-[0_0_18px_rgba(255,224,138,0.45)]">
              {rankGrade}
            </div>
            <div className="flex justify-center gap-6 font-mono text-xs text-[#E8DFCA]/85">
              <div><div className="text-[9px] text-[#DFB86B]">KILLS</div><b className="text-lg">{kills}</b></div>
              <div><div className="text-[9px] text-[#DFB86B]">SCORE</div><b className="text-lg">{score.toLocaleString()}</b></div>
            </div>
            <div className="pt-2 flex flex-wrap gap-3 justify-center font-mono text-xs tracking-[0.2em] uppercase">
              {campaignVictory ? (
                <button
                  type="button"
                  onClick={() => enterWorld('campaign', 0)}
                  className="px-8 py-3 rounded-full bg-[#C29F5B] text-[#141210] font-bold hover:bg-[#DFB86B] cursor-pointer"
                >
                  Replay Campaign
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const nextCh = Math.min(CAMPAIGN_CHAPTERS.length - 1, campaignChapter + 1);
                    startNextChapter();
                    if (netClient.isCoopActive() && useNetStore.getState().isHost) {
                      netClient.sendCombat({ kind: 'chapter_next', chapter: nextCh });
                    }
                  }}
                  className="px-8 py-3 rounded-full bg-[#4DFF9B] text-[#0E1812] font-bold hover:bg-[#7DFFBA] cursor-pointer"
                >
                  Chapter {CAMPAIGN_CHAPTERS[Math.min(CAMPAIGN_CHAPTERS.length - 1, campaignChapter + 1)].roman} →
                </button>
              )}
              <button
                type="button"
                onClick={returnToTitle}
                className="px-6 py-3 rounded-full border border-[#E8DFCA]/30 text-[#E8DFCA] hover:border-[#DFB86B] cursor-pointer"
              >
                Title
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'playing' && photoMode && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-[#0E1316]/70 border border-[#DFB86B]/55 text-[#FFF4DC] font-mono text-[10px] tracking-[0.2em] uppercase">
          Photo Mode · Drag to Orbit · Scroll Zoom · Press <b className="text-[#FFE08A]">P</b> to Exit
        </div>
      )}

      {phase === 'playing' && isDead && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#180808]/80 backdrop-blur-md p-6">
          <div className="w-full max-w-md border border-[#C84C3F]/75 bg-[#161110]/95 p-8 text-center text-[#F2EBDC] shadow-2xl">
            <p className="font-mono text-[10px] tracking-[0.3em] text-[#E87A6A] uppercase mb-2">
              Scout Fallen
            </p>
            <h2 className="font-display text-4xl font-bold tracking-[0.14em] text-[#FFF4DC] mb-2">
              DEFEATED
            </h2>
            <div className="inline-block font-display text-5xl font-bold text-[#FFE08A] my-2 drop-shadow-[0_0_18px_rgba(255,224,138,0.45)]">
              {rankGrade}
            </div>
            <div className="flex justify-center gap-6 font-mono text-xs my-5 text-[#E8DFCA]/85">
              <div><div className="text-[9px] text-[#DFB86B]">WAVE</div><b className="text-lg">{wave}</b></div>
              <div><div className="text-[9px] text-[#DFB86B]">KILLS</div><b className="text-lg">{kills}</b></div>
              <div><div className="text-[9px] text-[#DFB86B]">SCORE</div><b className="text-lg">{score.toLocaleString()}</b></div>
            </div>
            <p className="font-mono text-[10px] text-[#E8DFCA]/60 uppercase mb-4">
              Personal Best: {bestRecord.bestRank} · {bestRecord.highScore.toLocaleString()}
            </p>
            {roomCode && members.length >= 2 && (
              <div className="mb-5 text-left font-mono text-[10px] bg-[#0E1316] border border-[#E8DFCA]/15 rounded-lg p-2.5 space-y-1">
                <div className="text-[8px] tracking-[0.2em] text-[#DFB86B] uppercase pb-1 border-b border-[#E8DFCA]/10">
                  Squad Scoreboard ({roomCode})
                </div>
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 truncate text-[#FBF4E4]">
                      {m.id === hostId && <Crown className="w-3 h-3 text-[#FFE08A] shrink-0" />}
                      <span className="truncate">{m.name}</span>
                    </span>
                    <span className="text-[#E8DFCA]/70 shrink-0">
                      {m.kills}K · <b className={m.downed ? 'text-[#FF5A4E]' : 'text-[#4DFF9B]'}>{m.downed ? 'DOWN' : `${m.hp} HP`}</b>
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-3 justify-center font-mono text-xs tracking-[0.2em] uppercase">
              <button
                type="button"
                onClick={requestReset}
                className="px-8 py-3 bg-[#C84C3F] text-[#FFF8F0] font-bold hover:bg-[#DC5A4C] transition-colors cursor-pointer"
              >
                {mode === 'campaign' ? 'Retry Chapter' : mode === 'colossal' ? 'Retry Raid' : 'Retry Hunt'}
              </button>
              <button
                type="button"
                onClick={returnToTitle}
                className="px-6 py-3 border border-[#E8DFCA]/30 text-[#E8DFCA] hover:border-[#DFB86B] transition-colors cursor-pointer"
              >
                Title
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
