import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { LOADOUT_LIST } from '../../config/loadouts';
import { detectGpuInfo, QUALITY_PRESETS, type QualityPreset } from '../../config/qualityConfig';
import { useGameStore } from '../../state/gameStore';

export function StartScreen() {
  const enterWorld = useGameStore((s) => s.enterWorld);
  const loadout = useGameStore((s) => s.loadout);
  const setLoadout = useGameStore((s) => s.setLoadout);
  const modifiers = useGameStore((s) => s.modifiers);
  const toggleModifier = useGameStore((s) => s.toggleModifier);
  const quality = useGameStore((s) => s.quality);
  const setQuality = useGameStore((s) => s.setQuality);
  const bestRecord = useGameStore((s) => s.bestRecord);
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
      if (e.code === 'Enter') {
        e.preventDefault();
        useGameStore.getState().enterWorld('hunt');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-30 flex flex-col justify-between p-6 md:p-10 pointer-events-none"
    >
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(24,18,12,0.02) 0%, rgba(20,14,10,0.26) 72%, rgba(16,12,10,0.68) 100%)',
        }}
      />

      <div className="stagger-in flex items-center justify-between text-[11px] font-mono tracking-[0.22em] text-[#FFF4DC] uppercase drop-shadow-[0_2px_8px_rgba(20,12,6,0.8)]">
        <span>50m Wall District · Giant Forest</span>
        {bestRecord.highScore > 0 ? (
          <span className="text-[#FFE08A]">
            BEST RANK <b className="text-sm">{bestRecord.bestRank}</b> · {bestRecord.highScore.toLocaleString()}
          </span>
        ) : (
          <span className="hidden sm:inline text-[#FFE9BE]/88">Omni-Directional Mobility</span>
        )}
      </div>

      <div className="flex flex-col items-center text-center mt-auto mb-4 sm:mb-7">
        <p className="stagger-in font-mono text-[11px] tracking-[0.34em] text-[#FFE09B] uppercase mb-2 drop-shadow-[0_2px_8px_rgba(20,12,6,0.9)]">
          Colossal · Armored · Beast
        </p>

        <h1 className="stagger-in font-display text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-bold tracking-[0.14em] text-[#FFF9EC] drop-shadow-[0_6px_30px_rgba(20,10,4,0.72)]">
          AOT: WALL CITY
        </h1>

        {/* 3 Playable ODM Loadouts */}
        <div className="stagger-in pointer-events-auto mt-5 flex flex-wrap items-center justify-center gap-2">
          {LOADOUT_LIST.map((ld) => {
            const active = loadout === ld.id;
            return (
              <button
                key={ld.id}
                type="button"
                onClick={() => setLoadout(ld.id)}
                className={`px-4 py-2 rounded-xl border text-left font-mono transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1C1610]/94 border-[#FFE08A] shadow-lg'
                    : 'bg-[#12100E]/68 border-[#FFF4DC]/22 hover:border-[#FFF4DC]/55'
                }`}
              >
                <div className="text-[10px] font-bold tracking-[0.16em] uppercase" style={{ color: ld.accent }}>
                  {ld.name}
                </div>
                <div className="text-[9px] text-[#E8DFCA]/78 font-sans mt-0.5">{ld.tagline}</div>
              </button>
            );
          })}
        </div>

        {/* Optional Challenge Modifiers */}
        <div className="stagger-in pointer-events-auto mt-3 flex flex-wrap items-center justify-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em]">
          {(
            [
              ['hardcore', 'Hardcore (2× Dmg)'],
              ['allAbnormals', 'All Abnormals'],
              ['nightFog', 'Night Watch'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => toggleModifier(key)}
              className={`px-2.5 py-1 rounded-full border cursor-pointer transition-colors ${
                modifiers[key]
                  ? 'bg-[#A8372D] border-[#FF9E8A] text-[#FFF8F0] font-bold'
                  : 'bg-[#12100E]/65 border-[#FFF4DC]/20 text-[#E8DFCA]/70 hover:border-[#FFF4DC]/50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Dual-Tier Graphics Selector (CPU Safe vs Balanced vs GPU Realistic) */}
        <div className="stagger-in pointer-events-auto mt-3 flex flex-col items-center gap-1 font-mono text-[9px] uppercase tracking-[0.14em]">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {(['low', 'balanced', 'high'] as QualityPreset[]).map((preset) => {
              const p = QUALITY_PRESETS[preset];
              const active = quality === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setQuality(preset)}
                  title={p.shortDesc}
                  className={`px-3 py-1 rounded-full border cursor-pointer transition-all ${
                    active
                      ? preset === 'high'
                        ? 'bg-[#C9A258] border-[#FFE08A] text-[#0F1316] font-bold shadow'
                        : 'bg-[#5CC8D7] border-[#B4F0F7] text-[#0F1316] font-bold shadow'
                      : 'bg-[#12100E]/65 border-[#FFF4DC]/22 text-[#E8DFCA]/75 hover:border-[#FFF4DC]/55'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <span className="text-[8px] text-[#E8DFCA]/60 tracking-[0.12em]">
            {QUALITY_PRESETS[quality].shortDesc} · {gpuInfo.isDedicatedGpu ? 'Dedicated GPU detected' : 'CPU / iGPU detected'}
          </span>
        </div>

        <div className="stagger-in pointer-events-auto mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => enterWorld('hunt')}
            className="px-10 py-3.5 rounded-full border border-[#E87A6A] bg-[#A8372D] text-[#FFF8F0] font-mono text-xs font-bold tracking-[0.24em] uppercase transition-all duration-200 hover:bg-[#C24236] hover:shadow-[0_0_24px_rgba(200,76,63,0.5)] cursor-pointer"
          >
            Hunt Mode
          </button>

          <button
            type="button"
            onClick={() => enterWorld('colossal')}
            className="px-8 py-3.5 rounded-full border border-[#FF9F38] bg-[#4B1E14]/90 text-[#FFE4BD] font-mono text-xs font-bold tracking-[0.22em] uppercase transition-all duration-200 hover:bg-[#D95B26] hover:text-[#FFF8F0] cursor-pointer"
          >
            Colossal Raid
          </button>

          <button
            type="button"
            onClick={() => enterWorld('freeroam')}
            className="px-7 py-3.5 rounded-full border border-[#DFC080] bg-[#141210]/74 text-[#FFF4DC] font-mono text-xs font-bold tracking-[0.22em] uppercase transition-all duration-200 hover:bg-[#C29F5B] hover:text-[#141210] cursor-pointer"
          >
            Free Roam
          </button>
        </div>
      </div>

      <div className="stagger-in flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[10px] font-mono tracking-[0.14em] text-[#FFF1D4]/85 uppercase drop-shadow-[0_1px_4px_rgba(20,12,6,0.9)]">
        <span><b className="text-[#FFD985]">LMB/RMB</b> Hooks</span>
        <span><b className="text-[#FFD985]">Shift/C</b> Reel</span>
        <span><b className="text-[#FF9E8A]">F</b> Slash</span>
        <span><b className="text-[#FF9F38]">V</b> Spear</span>
        <span><b className="text-[#FFD985]">H</b> Horse</span>
        <span><b className="text-[#FFE08A]">T</b> Shifter</span>
        <span><b className="text-[#8CE2F2]">B</b> Squad</span>
        <span><b className="text-[#8CE2F2]">G</b> Flare</span>
        <span><b className="text-[#8CE2F2]">P</b> Photo</span>
        <span><b className="text-[#8CE2F2]">E</b> Refill/Cannon</span>
      </div>
    </div>
  );
}
