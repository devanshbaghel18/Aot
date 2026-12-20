import { RotateCcw, Home, Play, Camera } from 'lucide-react';
import type { QualityPreset } from '../../config/qualityConfig';
import { useGameStore, type LightingMood } from '../../state/gameStore';

const CONTROLS = [
  ['WASD / Arrows', 'Run / aerial swing steering'],
  ['Mouse / Drag', 'Aim & look (scroll to zoom)'],
  ['LMB / RMB', 'Fire ODM hooks (buildings, trees, Titans)'],
  ['Shift / C (Ctrl)', 'Reel in / Reel out cable slack'],
  ['Space', 'Jump / gas burst / Hook Drive / Escape'],
  ['F', 'Slash (nape/eyes/ankles)'],
  ['V / G / B', 'Thunder Spear / Flare / Squad Assist'],
  ['Q', 'Reload spare steel blades'],
  ['E', 'Refill at Depot / Fire 50m Wall Cannon'],
  ['P / R / F3', 'Photo Mode / Respawn / Telemetry'],
];

const MOODS: Array<{ key: LightingMood; label: string }> = [
  { key: 'day', label: 'Day' },
  { key: 'sunset', label: 'Sunset' },
  { key: 'night', label: 'Night' },
];

const QUALITIES: Array<{ key: QualityPreset; label: string }> = [
  { key: 'low', label: 'CPU Safe' },
  { key: 'balanced', label: 'Balanced' },
  { key: 'high', label: 'GPU Real' },
];

export function PauseMenu() {
  const setPaused = useGameStore((s) => s.setPaused);
  const requestReset = useGameStore((s) => s.requestReset);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const quality = useGameStore((s) => s.quality);
  const setQuality = useGameStore((s) => s.setQuality);
  const mood = useGameStore((s) => s.mood);
  const setMood = useGameStore((s) => s.setMood);
  const settings = useGameStore((s) => s.settings);
  const setSettings = useGameStore((s) => s.setSettings);
  const togglePhotoMode = useGameStore((s) => s.togglePhotoMode);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0F12]/76 backdrop-blur-md p-4 sm:p-6">
      <div className="relative w-full max-w-md border border-[#C9A258]/65 bg-[#12181C]/96 p-6 sm:p-7 text-[#EFE8D5] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8DFCA]/14 pb-3.5 mb-5">
          <div>
            <p className="font-mono text-[10px] tracking-[0.26em] text-[#DFB86B] uppercase">
              Paused
            </p>
            <h2 className="font-display text-2xl tracking-[0.14em] text-[#FBF4E4]">
              AOT: WALL CITY
            </h2>
          </div>
          <span className="font-mono text-[10px] px-2 py-1 border border-[#E8DFCA]/20 text-[#E8DFCA]/65">
            ESC
          </span>
        </div>

        {/* Lighting Mood Preset */}
        <div className="flex items-center justify-between gap-3 py-2 px-3 bg-[#0E1316] border border-[#E8DFCA]/12 mb-2.5 font-mono text-[10px] uppercase tracking-[0.16em]">
          <span className="text-[#E8DFCA]/70">Atmosphere</span>
          <div className="flex items-center gap-1">
            {MOODS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setMood(m.key)}
                className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  mood === m.key
                    ? 'bg-[#C9A258] text-[#0F1316] font-bold'
                    : 'text-[#E8DFCA]/65 hover:text-[#FBF4E4]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Graphics Quality Preset */}
        <div className="flex items-center justify-between gap-3 py-2 px-3 bg-[#0E1316] border border-[#E8DFCA]/12 mb-4 font-mono text-[10px] uppercase tracking-[0.16em]">
          <span className="text-[#E8DFCA]/70">Graphics</span>
          <div className="flex items-center gap-1">
            {QUALITIES.map((q) => (
              <button
                key={q.key}
                type="button"
                onClick={() => setQuality(q.key)}
                className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  quality === q.key
                    ? 'bg-[#C9A258] text-[#0F1316] font-bold'
                    : 'text-[#E8DFCA]/65 hover:text-[#FBF4E4]'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        {/* Camera & Input Settings */}
        <div className="space-y-2 py-2.5 px-3 bg-[#0E1316] border border-[#E8DFCA]/12 mb-4 font-mono text-[10px] uppercase tracking-[0.14em]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#E8DFCA]/70">Mouse Sens</span>
            <input
              type="range"
              min="0.4"
              max="2.0"
              step="0.1"
              value={settings.mouseSensitivity}
              onChange={(e) => setSettings({ mouseSensitivity: Number(e.target.value) })}
              className="w-32 accent-[#C9A258]"
            />
            <span className="w-7 text-right text-[#DFB86B]">{settings.mouseSensitivity.toFixed(1)}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#E8DFCA]/70">FOV Offset</span>
            <input
              type="range"
              min="-8"
              max="16"
              step="2"
              value={settings.fovOffset}
              onChange={(e) => setSettings({ fovOffset: Number(e.target.value) })}
              className="w-32 accent-[#C9A258]"
            />
            <span className="w-7 text-right text-[#DFB86B]">{settings.fovOffset >= 0 ? `+${settings.fovOffset}` : settings.fovOffset}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#E8DFCA]/70">Invert Y-Axis</span>
            <button
              type="button"
              onClick={() => setSettings({ invertY: !settings.invertY })}
              className={`px-3 py-0.5 rounded-full cursor-pointer ${
                settings.invertY ? 'bg-[#C9A258] text-[#0F1316] font-bold' : 'bg-[#1D2428] text-[#E8DFCA]/65'
              }`}
            >
              {settings.invertY ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Compact Controls Reference */}
        <div className="grid grid-cols-1 gap-1 mb-5 text-[11px] font-mono max-h-36 overflow-y-auto">
          {CONTROLS.map(([key, label]) => (
            <div
              key={key}
              className="flex items-center justify-between gap-4 py-1 border-b border-[#E8DFCA]/8"
            >
              <span className="text-[#DFB86B] tracking-[0.1em] shrink-0">{key}</span>
              <span className="text-[#E8DFCA]/78 font-sans text-xs text-right">{label}</span>
            </div>
          ))}
        </div>

        {/* Primary Actions (Clean 2x2 grid — no orphaned button!) */}
        <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tracking-[0.16em] uppercase">
          <button
            type="button"
            onClick={() => setPaused(false)}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 bg-[#C9A258] text-[#0F1316] font-bold hover:bg-[#DFBA6F] transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" /> Resume
          </button>
          <button
            type="button"
            onClick={togglePhotoMode}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 border border-[#6CC9D8]/45 text-[#9BE8F5] hover:bg-[#6CC9D8]/16 transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> Photo
          </button>
          <button
            type="button"
            onClick={requestReset}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 border border-[#E8DFCA]/30 text-[#E8DFCA]/85 hover:border-[#C9A258] hover:text-[#DFB86B] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Respawn
          </button>
          <button
            type="button"
            onClick={returnToTitle}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 border border-[#E8DFCA]/22 text-[#E8DFCA]/68 hover:text-[#FBF4E4] hover:border-[#E8DFCA]/50 transition-colors cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" /> Title
          </button>
        </div>
      </div>
    </div>
  );
}
