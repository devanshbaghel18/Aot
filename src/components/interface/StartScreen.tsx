import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { BookOpen, SlidersHorizontal, Users, X } from 'lucide-react';
import { CAMPAIGN_CHAPTERS } from '../../config/campaign';
import { LOADOUTS, LOADOUT_LIST } from '../../config/loadouts';
import { detectGpuInfo, QUALITY_PRESETS, type QualityPreset } from '../../config/qualityConfig';
import { useGameStore } from '../../state/gameStore';
import { useNetStore } from '../../systems/multiplayer/netClient';

export function StartScreen() {
  const enterWorld = useGameStore((s) => s.enterWorld);
  const loadout = useGameStore((s) => s.loadout);
  const setLoadout = useGameStore((s) => s.setLoadout);
  const modifiers = useGameStore((s) => s.modifiers);
  const toggleModifier = useGameStore((s) => s.toggleModifier);
  const quality = useGameStore((s) => s.quality);
  const setQuality = useGameStore((s) => s.setQuality);
  const bestRecord = useGameStore((s) => s.bestRecord);
  const campaignUnlocked = useGameStore((s) => s.campaignUnlocked);
  const setLobbyOpen = useNetStore((s) => s.setLobbyOpen);
  const roomCode = useNetStore((s) => s.roomCode);
  const memberCount = useNetStore((s) => s.members.length);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [campaignOpen, setCampaignOpen] = useState(false);
  const gpuInfo = detectGpuInfo();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.stagger-in',
        { y: 12 },
        { y: 0, duration: 0.65, stagger: 0.06, ease: 'power3.out', clearProps: 'transform' },
      );
    }, el);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && (optionsOpen || campaignOpen)) {
        e.preventDefault();
        setOptionsOpen(false);
        setCampaignOpen(false);
        return;
      }
      if (e.code === 'Enter' && !optionsOpen && !campaignOpen) {
        e.preventDefault();
        useGameStore.getState().enterWorld('hunt');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [optionsOpen, campaignOpen]);

  const activeLoadout = LOADOUTS[loadout];
  const activeQuality = QUALITY_PRESETS[quality];
  const activeModCount = Object.values(modifiers).filter(Boolean).length;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-30 flex flex-col justify-between p-6 md:p-10 pointer-events-none"
    >
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(24,18,12,0.02) 0%, rgba(20,14,10,0.22) 72%, rgba(16,12,10,0.62) 100%)',
        }}
      />

      {/* Minimal Top Bar */}
      <div className="stagger-in flex items-center justify-between gap-4 text-[11px] font-mono tracking-[0.2em] text-[#FFF4DC] uppercase drop-shadow-[0_2px_8px_rgba(20,12,6,0.85)]">
        <span>50m Wall District</span>

        <div className="pointer-events-auto flex items-center gap-3">
          {bestRecord.highScore > 0 && (
            <span className="hidden sm:inline text-[#FFE08A]">
              BEST <b>{bestRecord.bestRank}</b> · {bestRecord.highScore.toLocaleString()}
            </span>
          )}
          <button
            type="button"
            onClick={() => setOptionsOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#FFF4DC]/30 bg-[#12100E]/70 text-[#FFF4DC] hover:border-[#FFE08A] hover:text-[#FFE08A] transition-colors cursor-pointer text-[10px] tracking-[0.14em]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              {activeLoadout.name.split(' ')[0]} · {activeQuality.label}
              {activeModCount > 0 ? ` · +${activeModCount}` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Clean Hero Title + 3 Mode Buttons */}
      <div className="flex flex-col items-center text-center mt-auto mb-5 sm:mb-8">
        <p className="stagger-in font-mono text-[11px] tracking-[0.34em] text-[#FFE09B] uppercase mb-2 drop-shadow-[0_2px_8px_rgba(20,12,6,0.9)]">
          Colossal · Armored · Beast
        </p>

        <h1 className="stagger-in font-display text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-bold tracking-[0.14em] text-[#FFF9EC] drop-shadow-[0_6px_30px_rgba(20,10,4,0.72)]">
          AOT: WALL CITY
        </h1>

        <div className="stagger-in pointer-events-auto mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setCampaignOpen(true)}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full border border-[#FFE08A] bg-[#5C4319]/90 text-[#FFF4DC] font-mono text-xs font-bold tracking-[0.22em] uppercase transition-all duration-200 hover:bg-[#C29F5B] hover:text-[#141210] cursor-pointer shadow-lg"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Campaign
          </button>

          <button
            type="button"
            onClick={() => enterWorld('hunt')}
            className="px-9 py-3.5 rounded-full border border-[#E87A6A] bg-[#A8372D] text-[#FFF8F0] font-mono text-xs font-bold tracking-[0.24em] uppercase transition-all duration-200 hover:bg-[#C24236] hover:shadow-[0_0_24px_rgba(200,76,63,0.5)] cursor-pointer"
          >
            Hunt Mode
          </button>

          <button
            type="button"
            onClick={() => enterWorld('colossal')}
            className="px-7 py-3.5 rounded-full border border-[#FF9F38] bg-[#4B1E14]/90 text-[#FFE4BD] font-mono text-xs font-bold tracking-[0.22em] uppercase transition-all duration-200 hover:bg-[#D95B26] hover:text-[#FFF8F0] cursor-pointer"
          >
            Colossal Raid
          </button>

          <button
            type="button"
            onClick={() => enterWorld('freeroam')}
            className="px-7 py-3.5 rounded-full border border-[#DFC080] bg-[#141210]/75 text-[#FFF4DC] font-mono text-xs font-bold tracking-[0.22em] uppercase transition-all duration-200 hover:bg-[#C29F5B] hover:text-[#141210] cursor-pointer"
          >
            Free Roam
          </button>
        </div>

        <div className="stagger-in pointer-events-auto mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setOptionsOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-[#FFF4DC]/30 bg-[#12100E]/80 text-[#FBF4E4] hover:border-[#FFE08A]/80 hover:text-[#FFE08A] font-mono text-[10px] tracking-[0.18em] uppercase transition-colors cursor-pointer shadow-lg"
          >
            <SlidersHorizontal className="w-3 h-3" />
            Loadout &amp; Settings
          </button>

          <button
            type="button"
            onClick={() => setLobbyOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-[#6CC9D8]/50 bg-[#10242A]/90 text-[#9BE8F5] hover:border-[#8CE2F2] hover:text-white font-mono text-[10px] tracking-[0.16em] uppercase transition-colors cursor-pointer shadow-lg"
          >
            <Users className="w-3 h-3" />
            {roomCode ? `Room ${roomCode} (${memberCount}/5)` : 'Squad Co-Op (5P)'}
          </button>
        </div>
      </div>

      {/* Slim Core Controls Line */}
      <div className="stagger-in flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[10px] font-mono tracking-[0.14em] text-[#FFF1D4]/85 uppercase drop-shadow-[0_1px_4px_rgba(20,12,6,0.9)]">
        <span><b className="text-[#FFD985]">WASD</b> Move</span>
        <span><b className="text-[#FFD985]">LMB/RMB</b> Hooks</span>
        <span><b className="text-[#FF9E8A]">F</b> Slash</span>
        <span><b className="text-[#8CE2F2]">ESC</b> Pause &amp; Controls</span>
      </div>

      {/* 4-Chapter Story Campaign Selector */}
      {campaignOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F12]/85 backdrop-blur-md p-4"
          onClick={() => setCampaignOpen(false)}
        >
          <div
            className="w-full max-w-lg border border-[#C9A258]/70 bg-[#12181C] p-5 sm:p-6 text-[#EFE8D5] shadow-2xl rounded-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E8DFCA]/15 pb-3">
              <div>
                <p className="font-mono text-[9px] tracking-[0.26em] text-[#DFB86B] uppercase">
                  Scout Regiment Archives
                </p>
                <h2 className="font-display text-2xl tracking-[0.12em] text-[#FBF4E4]">
                  Story Campaign
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close campaign selector"
                onClick={() => setCampaignOpen(false)}
                className="p-1.5 rounded-full border border-[#E8DFCA]/20 text-[#E8DFCA]/75 hover:border-[#FFE08A] hover:text-[#FFE08A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {CAMPAIGN_CHAPTERS.map((ch) => {
                const locked = ch.index > campaignUnlocked;
                return (
                  <button
                    key={ch.index}
                    type="button"
                    onClick={() => {
                      setCampaignOpen(false);
                      enterWorld('campaign', ch.index);
                    }}
                    className={`w-full px-4 py-3 rounded-lg border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      locked
                        ? 'bg-[#0E1316]/70 border-[#E8DFCA]/15 hover:border-[#DFB86B]/50'
                        : 'bg-[#191510] border-[#DFB86B]/45 hover:border-[#FFE08A] hover:bg-[#221C14]'
                    }`}
                  >
                    <div>
                      <div className="font-mono text-[10px] tracking-[0.2em] text-[#FFE08A] uppercase">
                        Chapter {ch.roman} · {ch.location}
                      </div>
                      <div className="font-display text-lg text-[#FBF4E4]">{ch.title}</div>
                      <div className="font-mono text-[9px] text-[#E8DFCA]/65 mt-0.5">{ch.objective}</div>
                    </div>
                    <span className="font-mono text-[9px] tracking-[0.16em] uppercase px-2.5 py-1 rounded-full border border-[#FFE08A]/40 text-[#FFE08A] shrink-0">
                      {locked ? 'Jump In' : 'Play'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Loadout & Settings Drawer */}
      {optionsOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F12]/85 backdrop-blur-md p-4"
          onClick={() => setOptionsOpen(false)}
        >
          <div
            className="w-full max-w-md border border-[#C9A258]/65 bg-[#12181C] p-5 sm:p-6 text-[#EFE8D5] shadow-2xl rounded-xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E8DFCA]/15 pb-3">
              <div>
                <p className="font-mono text-[9px] tracking-[0.26em] text-[#DFB86B] uppercase">
                  Pre-Deployment
                </p>
                <h2 className="font-display text-xl tracking-[0.12em] text-[#FBF4E4]">
                  Loadout &amp; Settings
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close settings"
                onClick={() => setOptionsOpen(false)}
                className="p-1.5 rounded-full border border-[#E8DFCA]/20 text-[#E8DFCA]/75 hover:border-[#FFE08A] hover:text-[#FFE08A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Loadouts */}
            <div className="space-y-2">
              <div className="font-mono text-[9px] tracking-[0.22em] text-[#E8DFCA]/60 uppercase">
                ODM Loadout
              </div>
              <div className="grid grid-cols-1 gap-2">
                {LOADOUT_LIST.map((ld) => {
                  const active = loadout === ld.id;
                  return (
                    <button
                      key={ld.id}
                      type="button"
                      onClick={() => setLoadout(ld.id)}
                      className={`px-3.5 py-2.5 rounded-lg border text-left font-mono transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        active
                          ? 'bg-[#1D1812] border-[#FFE08A] shadow'
                          : 'bg-[#0E1316] border-[#E8DFCA]/15 hover:border-[#E8DFCA]/45'
                      }`}
                    >
                      <div>
                        <div className="text-[11px] font-bold tracking-[0.14em] uppercase" style={{ color: ld.accent }}>
                          {ld.name}
                        </div>
                        <div className="text-[10px] text-[#E8DFCA]/70 font-sans mt-0.5">{ld.tagline}</div>
                      </div>
                      {active && <span className="w-2 h-2 rounded-full bg-[#FFE08A] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Graphics Tier */}
            <div className="space-y-2">
              <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.22em] uppercase">
                <span className="text-[#E8DFCA]/60">Graphics Tier</span>
                <span className="text-[#8CE2F2]/80">
                  {gpuInfo.isDedicatedGpu ? 'Dedicated GPU' : 'CPU / iGPU'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em]">
                {(['low', 'balanced', 'high'] as QualityPreset[]).map((preset) => {
                  const p = QUALITY_PRESETS[preset];
                  const active = quality === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setQuality(preset)}
                      title={p.shortDesc}
                      className={`py-2 rounded-lg border cursor-pointer transition-all ${
                        active
                          ? preset === 'high'
                            ? 'bg-[#C9A258] border-[#FFE08A] text-[#0F1316] font-bold'
                            : 'bg-[#5CC8D7] border-[#B4F0F7] text-[#0F1316] font-bold'
                          : 'bg-[#0E1316] border-[#E8DFCA]/15 text-[#E8DFCA]/75 hover:border-[#E8DFCA]/45'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] font-sans text-[#E8DFCA]/60">{activeQuality.shortDesc}</p>
            </div>

            {/* Challenge Modifiers */}
            <div className="space-y-2">
              <div className="font-mono text-[9px] tracking-[0.22em] text-[#E8DFCA]/60 uppercase">
                Challenge Modifiers
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em]">
                {(
                  [
                    ['hardcore', 'Hardcore (2× Dmg)'],
                    ['allAbnormals', 'All Abnormals'],
                    ['nightFog', 'Night Watch'],
                    ['infiniteGas', 'Arcade Gas Regen'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleModifier(key)}
                    className={`px-3 py-1.5 rounded-full border cursor-pointer transition-colors ${
                      modifiers[key]
                        ? 'bg-[#A8372D] border-[#FF9E8A] text-[#FFF8F0] font-bold'
                        : 'bg-[#0E1316] border-[#E8DFCA]/20 text-[#E8DFCA]/70 hover:border-[#E8DFCA]/50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOptionsOpen(false)}
              className="w-full py-2.5 rounded-lg bg-[#C9A258] text-[#0F1316] font-mono text-[11px] font-bold tracking-[0.2em] uppercase hover:bg-[#DFBA6F] transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
