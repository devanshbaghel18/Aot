import { useState } from 'react';
import { RotateCcw, Home, Play, Camera } from 'lucide-react';
import { QUALITY_PRESETS, type QualityPreset } from '../../config/qualityConfig';
import { useGameStore, type LightingMood } from '../../state/gameStore';
import { useNetStore } from '../../systems/multiplayer/netClient';
import { useVoiceStore } from '../../systems/multiplayer/voiceChat';

type PauseTab = 'play' | 'settings' | 'controls';

const CONTROLS = [
  ['WASD / Arrows', 'Run / aerial steering'],
  ['Mouse / Drag', 'Aim & look (scroll zoom)'],
  ['LMB / RMB', 'ODM hooks (walls, trees, Titans)'],
  ['Shift / C', 'Reel in / release cable slack'],
  ['Space', 'Jump / gas burst / escape grab'],
  ['F / Q', 'Blade slash / reload blades'],
  ['V / G / B', 'Thunder Spear / Flare / Squad'],
  ['H / E', 'Mount horse (Barn) / Refill & Cannon'],
  ['T / M / Z', 'Attack Titan / Mic toggle / PTT'],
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
  const [tab, setTab] = useState<PauseTab>('play');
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
  const roomCode = useNetStore((s) => s.roomCode);
  const members = useNetStore((s) => s.members);
  const selfId = useNetStore((s) => s.selfId);
  const proximityMode = useVoiceStore((s) => s.proximityMode);
  const toggleProximity = useVoiceStore((s) => s.toggleProximity);
  const mutedPeers = useVoiceStore((s) => s.mutedPeers);
  const togglePeerMute = useVoiceStore((s) => s.togglePeerMute);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0F12]/85 backdrop-blur-md p-4 sm:p-6">
      <div className="relative w-full max-w-md border border-[#C9A258]/65 bg-[#12181C] p-5 sm:p-6 text-[#EFE8D5] shadow-2xl rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E8DFCA]/15 pb-3 mb-4">
          <div>
            <p className="font-mono text-[9px] tracking-[0.26em] text-[#DFB86B] uppercase">
              Paused
            </p>
            <h2 className="font-display text-2xl tracking-[0.14em] text-[#FBF4E4]">
              AOT: WALL CITY
            </h2>
          </div>
          <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-[#E8DFCA]/20 text-[#E8DFCA]/65">
            ESC
          </span>
        </div>

        {/* Clean 3-Tab Switcher (zero vertical scrolling!) */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#0E1316] border border-[#E8DFCA]/10 rounded-lg mb-4 font-mono text-[10px] uppercase tracking-[0.16em]">
          {(
            [
              ['play', 'Play'],
              ['settings', 'Settings'],
              ['controls', 'Controls'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`py-1.5 rounded-md cursor-pointer transition-colors ${
                tab === key
                  ? 'bg-[#C9A258] text-[#0F1316] font-bold'
                  : 'text-[#E8DFCA]/70 hover:text-[#FBF4E4]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab 1: Play */}
        {tab === 'play' && (
          <div className="space-y-4">
            <div className="space-y-2 py-2.5 px-3 bg-[#0E1316] border border-[#E8DFCA]/10 rounded-lg font-mono text-[10px] uppercase tracking-[0.16em]">
              <div className="flex items-center justify-between gap-3">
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
              <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-[#E8DFCA]/10">
                <span className="text-[#E8DFCA]/70">Weather</span>
                <div className="flex items-center gap-1">
                  {(['auto', 'clear', 'rain', 'embers'] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setSettings({ weather: w })}
                      className={`px-2 py-1 rounded-full transition-colors cursor-pointer text-[9px] ${
                        (settings.weather ?? 'auto') === w
                          ? 'bg-[#5CC8D7] text-[#0F1316] font-bold'
                          : 'text-[#E8DFCA]/65 hover:text-[#FBF4E4]'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 font-mono text-[11px] tracking-[0.16em] uppercase">
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="inline-flex items-center justify-center gap-1.5 py-3 rounded-lg bg-[#C9A258] text-[#0F1316] font-bold hover:bg-[#DFBA6F] transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" /> Resume
              </button>
              <button
                type="button"
                onClick={togglePhotoMode}
                className="inline-flex items-center justify-center gap-1.5 py-3 rounded-lg border border-[#6CC9D8]/45 text-[#9BE8F5] hover:bg-[#6CC9D8]/15 transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" /> Photo
              </button>
              <button
                type="button"
                onClick={requestReset}
                className="inline-flex items-center justify-center gap-1.5 py-3 rounded-lg border border-[#E8DFCA]/30 text-[#E8DFCA]/85 hover:border-[#C9A258] hover:text-[#DFB86B] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Respawn
              </button>
              <button
                type="button"
                onClick={returnToTitle}
                className="inline-flex items-center justify-center gap-1.5 py-3 rounded-lg border border-[#E8DFCA]/20 text-[#E8DFCA]/70 hover:text-[#FBF4E4] hover:border-[#E8DFCA]/50 transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" /> Title
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Settings */}
        {tab === 'settings' && (
          <div className="space-y-3 font-mono text-[10px] uppercase tracking-[0.14em]">
            <div className="space-y-1.5 py-2.5 px-3 bg-[#0E1316] border border-[#E8DFCA]/10 rounded-lg">
              <div className="text-[#E8DFCA]/70">Graphics Tier</div>
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {QUALITIES.map((q) => (
                  <button
                    key={q.key}
                    type="button"
                    onClick={() => setQuality(q.key)}
                    className={`py-1.5 rounded-md transition-colors cursor-pointer ${
                      quality === q.key
                        ? q.key === 'high'
                          ? 'bg-[#C9A258] text-[#0F1316] font-bold'
                          : 'bg-[#5CC8D7] text-[#0F1316] font-bold'
                        : 'bg-[#171E22] text-[#E8DFCA]/70 hover:text-[#FBF4E4]'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <div className="text-[9px] font-sans normal-case text-[#E8DFCA]/55 pt-0.5">
                {QUALITY_PRESETS[quality].shortDesc}
              </div>
            </div>

            <div className="space-y-3 py-3 px-3 bg-[#0E1316] border border-[#E8DFCA]/10 rounded-lg">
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
                <span className="w-7 text-right text-[#DFB86B]">
                  {settings.fovOffset >= 0 ? `+${settings.fovOffset}` : settings.fovOffset}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#E8DFCA]/70">Adaptive Music</span>
                <button
                  type="button"
                  onClick={() => setSettings({ musicEnabled: !(settings.musicEnabled ?? true) })}
                  className={`px-3 py-1 rounded-full cursor-pointer ${
                    (settings.musicEnabled ?? true) ? 'bg-[#C9A258] text-[#0F1316] font-bold' : 'bg-[#1D2428] text-[#E8DFCA]/65'
                  }`}
                >
                  {(settings.musicEnabled ?? true) ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#E8DFCA]/70">Invert Y-Axis</span>
                <button
                  type="button"
                  onClick={() => setSettings({ invertY: !settings.invertY })}
                  className={`px-3 py-1 rounded-full cursor-pointer ${
                    settings.invertY ? 'bg-[#C9A258] text-[#0F1316] font-bold' : 'bg-[#1D2428] text-[#E8DFCA]/65'
                  }`}
                >
                  {settings.invertY ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#E8DFCA]/70">Touch UI</span>
                <div className="flex items-center gap-1">
                  {(['auto', 'on', 'off'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSettings({ touchControls: m })}
                      className={`px-2.5 py-1 rounded-full cursor-pointer ${
                        (settings.touchControls ?? 'auto') === m
                          ? 'bg-[#5CC8D7] text-[#0F1316] font-bold'
                          : 'bg-[#1D2428] text-[#E8DFCA]/65'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              {roomCode && (
                <div className="pt-2 border-t border-[#E8DFCA]/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#E8DFCA]/70">Voice Mode</span>
                    <button
                      type="button"
                      onClick={toggleProximity}
                      className="px-3 py-1 rounded-full bg-[#1D2428] text-[#9BE8F5] cursor-pointer"
                    >
                      {proximityMode ? 'Proximity' : 'Squad Radio'}
                    </button>
                  </div>
                  {members.filter((m) => m.id !== selfId).map((m) => (
                    <div key={m.id} className="flex items-center justify-between text-[10px]">
                      <span className="truncate text-[#FBF4E4]">{m.name}</span>
                      <button
                        type="button"
                        onClick={() => togglePeerMute(m.id)}
                        className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                          mutedPeers[m.id] ? 'bg-[#3A1412] text-[#FFB2A8]' : 'bg-[#173D28] text-[#9BE8C5]'
                        }`}
                      >
                        {mutedPeers[m.id] ? 'Muted' : 'Unmuted'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Controls */}
        {tab === 'controls' && (
          <div className="grid grid-cols-1 gap-0.5 text-[11px] font-mono">
            {CONTROLS.map(([key, label]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 py-1.5 border-b border-[#E8DFCA]/10 last:border-b-0"
              >
                <span className="text-[#DFB86B] tracking-[0.08em] shrink-0">{key}</span>
                <span className="text-[#E8DFCA]/80 font-sans text-xs text-right">{label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
