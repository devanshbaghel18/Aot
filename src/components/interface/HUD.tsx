import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Pause, RotateCcw, Heart, Sword, Flame, Mic, MicOff } from 'lucide-react';
import { COMBAT_CONFIG, ODM_CONFIG } from '../../config/gameConfig';
import { CAMPAIGN_CHAPTERS } from '../../config/campaign';
import { CITY_LAYOUT } from '../../data/cityLayout';
import { playerRuntime, useGameStore } from '../../state/gameStore';
import { soundEngine } from '../../systems/audio/soundEngine';
import { liveTitans } from '../../systems/titans/titanTypes';
import { useDeviceCapabilities } from '../../systems/input/useDeviceCapabilities';
import { netRuntime, useNetStore } from '../../systems/multiplayer/netClient';
import { useVoiceStore } from '../../systems/multiplayer/voiceChat';

/**
 * High-speed AoT combat HUD updated via DOM refs & mini-radar canvas inside rAF
 * for zero React re-renders at 60fps.
 * Includes: Colossal Boss HP bar, Directional Danger Arc, Floating Damage/CRIT pop-ups,
 * Nape-lock reticle, tactical radar, and resource gauges.
 */
export function HUD() {
  const mode = useGameStore((s) => s.mode);
  const campaignChapter = useGameStore((s) => s.campaignChapter);
  const activeChapter = CAMPAIGN_CHAPTERS[campaignChapter] ?? CAMPAIGN_CHAPTERS[0];
  const health = useGameStore((s) => s.health);
  const maxHealth = useGameStore((s) => s.maxHealth);
  const spareBlades = useGameStore((s) => s.spareBlades);
  const thunderSpears = useGameStore((s) => s.thunderSpears);
  const kills = useGameStore((s) => s.kills);
  const score = useGameStore((s) => s.score);
  const combo = useGameStore((s) => s.combo);
  const rankGrade = useGameStore((s) => s.rankGrade);
  const wave = useGameStore((s) => s.wave);
  const titansAlive = useGameStore((s) => s.titansAlive);
  const nearDepotName = useGameStore((s) => s.nearDepotName);
  const nearCannonIdx = useGameStore((s) => s.nearCannonIdx);
  const grabbedActive = useGameStore((s) => s.grabbedActive);
  const grabProgress = useGameStore((s) => s.grabProgress);
  const buddyCooldown = useGameStore((s) => s.buddyCooldown);
  const onHorse = useGameStore((s) => s.onHorse);
  const horseHp = useGameStore((s) => s.horseHp);
  const horseMaxHp = useGameStore((s) => s.horseMaxHp);
  const nearHorseName = useGameStore((s) => s.nearHorseName);
  const shifterRage = useGameStore((s) => s.shifterRage);
  const shifterActive = useGameStore((s) => s.shifterActive);
  const titanStamina = useGameStore((s) => s.titanStamina);
  const ringIdx = useGameStore((s) => s.ringIdx);
  const ringTotal = useGameStore((s) => s.ringTotal);
  const ringTimer = useGameStore((s) => s.ringTimer);
  const ringBestTime = useGameStore((s) => s.ringBestTime);
  const bossActive = useGameStore((s) => s.bossActive);
  const bossHp = useGameStore((s) => s.bossHp);
  const bossMaxHp = useGameStore((s) => s.bossMaxHp);
  const bossStateLabel = useGameStore((s) => s.bossStateLabel);
  const setPaused = useGameStore((s) => s.setPaused);
  const requestReset = useGameStore((s) => s.requestReset);
  const { showTouchControls } = useDeviceCapabilities();
  const roomCode = useNetStore((s) => s.roomCode);
  const members = useNetStore((s) => s.members);
  const selfId = useNetStore((s) => s.selfId);
  const netNotice = useNetStore((s) => s.notice);
  const micEnabled = useVoiceStore((s) => s.micEnabled);
  const speaking = useVoiceStore((s) => s.speaking);
  const toggleMic = useVoiceStore((s) => s.toggleMic);
  const [muted, setMuted] = useState(soundEngine.isMuted());

  const reticleRef = useRef<HTMLDivElement>(null);
  const aimDistRef = useRef<HTMLSpanElement>(null);
  const aimTagRef = useRef<HTMLSpanElement>(null);
  const leftHookRef = useRef<HTMLSpanElement>(null);
  const rightHookRef = useRef<HTMLSpanElement>(null);
  const gasFillRef = useRef<HTMLDivElement>(null);
  const bladeFillRef = useRef<HTMLDivElement>(null);
  const speedRef = useRef<HTMLSpanElement>(null);
  const speedLinesRef = useRef<HTMLDivElement>(null);
  const damageVignetteRef = useRef<HTMLDivElement>(null);
  const killFlashRef = useRef<HTMLDivElement>(null);
  const dangerArcRef = useRef<HTMLDivElement>(null);
  const popupContainerRef = useRef<HTMLDivElement>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      const {
        aimInRange,
        aimDistance,
        aimOnTitan,
        aimOnNape,
        hooks,
        gas,
        gasExhausted,
        bladeDurability,
        reloadTimer,
        speed,
        damageFlash,
        killFlash,
        dangerActive,
        dangerAngle,
        position,
        yaw,
        damagePopups,
      } = playerRuntime;

      if (reticleRef.current) {
        reticleRef.current.dataset.locked = aimInRange ? 'true' : 'false';
        reticleRef.current.dataset.hooked =
          hooks.left.attached || hooks.right.attached ? 'true' : 'false';
        reticleRef.current.dataset.nape = aimOnNape ? 'true' : 'false';
        reticleRef.current.dataset.titan = aimOnTitan ? 'true' : 'false';
      }
      if (aimDistRef.current) aimDistRef.current.textContent = aimInRange ? `${Math.round(aimDistance)}m` : '';
      if (aimTagRef.current) aimTagRef.current.textContent = aimOnNape ? 'NAPE [F]' : aimOnTitan ? 'TITAN' : '';
      if (leftHookRef.current) leftHookRef.current.dataset.active = hooks.left.attached ? 'true' : 'false';
      if (rightHookRef.current) rightHookRef.current.dataset.active = hooks.right.attached ? 'true' : 'false';

      const gasRatio = Math.max(0, Math.min(1, gas / ODM_CONFIG.maxGas));
      if (gasFillRef.current) {
        gasFillRef.current.style.transform = `scaleX(${gasRatio})`;
        gasFillRef.current.style.backgroundColor = gasExhausted
          ? '#C84C3F'
          : gasRatio < 0.25
            ? '#E09F3E'
            : '#6CC9D8';
      }

      const bladeRatio =
        reloadTimer > 0
          ? 1 - reloadTimer / COMBAT_CONFIG.reloadDuration
          : Math.max(0, Math.min(1, bladeDurability / COMBAT_CONFIG.maxBladeDurability));
      if (bladeFillRef.current) {
        bladeFillRef.current.style.transform = `scaleX(${bladeRatio})`;
        bladeFillRef.current.style.backgroundColor =
          reloadTimer > 0 ? '#DFB86B' : bladeRatio < 0.25 ? '#E85A4A' : '#E6ECEF';
      }

      if (speedRef.current) speedRef.current.textContent = `${Math.round(speed * 3.6)}`;

      if (speedLinesRef.current) {
        const rush = Math.max(0, Math.min(1, (speed - 19) / 26));
        speedLinesRef.current.style.opacity = (rush * 0.65).toFixed(2);
      }
      if (damageVignetteRef.current) {
        damageVignetteRef.current.style.opacity = Math.max(0, Math.min(1, damageFlash)).toFixed(2);
      }
      if (killFlashRef.current) {
        killFlashRef.current.style.opacity = Math.max(0, Math.min(0.45, killFlash * 0.45)).toFixed(2);
      }

      // Directional Danger Warning Arc rotating around center reticle
      if (dangerArcRef.current) {
        dangerArcRef.current.style.opacity = dangerActive ? '0.92' : '0';
        dangerArcRef.current.style.transform = `translate(-50%, -50%) rotate(${dangerAngle}rad)`;
      }

      // Update floating AoTTG 2-style damage/CRIT pop-ups cleanly via DOM refs
      const popEl = popupContainerRef.current;
      if (popEl) {
        for (let i = damagePopups.length - 1; i >= 0; i--) {
          damagePopups[i].age += 0.016;
          if (damagePopups[i].age >= damagePopups[i].maxAge) {
            damagePopups.splice(i, 1);
          }
        }
        if (damagePopups.length === 0) {
          if (popEl.childElementCount > 0) popEl.innerHTML = '';
        } else {
          popEl.innerHTML = damagePopups
            .map((p, idx) => {
              const prog = p.age / p.maxAge;
              const yOff = -48 - prog * 54 - idx * 14;
              const scale = p.subtext === 'CRIT!' ? 1.18 - prog * 0.15 : 1.0 - prog * 0.12;
              const alpha = (1 - prog * prog).toFixed(2);
              return `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,${yOff}px) scale(${scale.toFixed(2)});opacity:${alpha};color:${p.color};text-shadow:0 2px 10px rgba(0,0,0,0.9);font-weight:800;font-family:monospace;white-space:nowrap;text-align:center;">
                <div style="font-size:20px;line-height:1;">${p.text}</div>
                ${p.subtext ? `<div style="font-size:10px;letter-spacing:0.2em;">${p.subtext}</div>` : ''}
              </div>`;
            })
            .join('');
        }
      }

      // Compact rotating tactical radar
      const canvas = radarCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const size = canvas.width;
          const half = size * 0.5;
          const radarRange = 260;
          const scale = (half - 6) / radarRange;

          ctx.clearRect(0, 0, size, size);
          ctx.fillStyle = 'rgba(12, 16, 18, 0.72)';
          ctx.beginPath();
          ctx.arc(half, half, half - 1, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = 'rgba(232, 223, 202, 0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(half, half, half * 0.5, 0, Math.PI * 2);
          ctx.stroke();

          const cosY = Math.cos(yaw);
          const sinY = Math.sin(yaw);

          const plotPoint = (wx: number, wz: number, color: string, r: number) => {
            const dx = wx - position.x;
            const dz = wz - position.z;
            const rx = dx * cosY - dz * sinY;
            const ry = dx * sinY + dz * cosY;
            let px = rx * scale;
            let py = ry * scale;
            const dist = Math.hypot(px, py);
            const maxR = half - 6;
            if (dist > maxR) {
              px = (px / dist) * maxR;
              py = (py / dist) * maxR;
            }
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(half + px, half + py, r, 0, Math.PI * 2);
            ctx.fill();
          };

          for (const st of CITY_LAYOUT.supplyStations) {
            plotPoint(st.x, st.z, '#6CC9D8', 3.1);
          }
          plotPoint(CITY_LAYOUT.stableBarn.x, CITY_LAYOUT.stableBarn.z, '#DFB86B', 3.4);

          for (const t of liveTitans) {
            if (t.state === 'dead' || t.state === 'dying') continue;
            const col =
              t.kind === 'colossal'
                ? '#FF3D2E'
                : t.kind === 'abnormal' || t.kind === 'crawler'
                  ? '#FF9F38'
                  : '#E85A4A';
            const dotR = t.kind === 'colossal' ? 6.0 : t.kind === 'small' ? 2.5 : 3.4;
            plotPoint(t.position.x, t.position.z, col, dotR);
          }

          // Remote Co-Op Scout dots (green; pulsing ring when speaking!)
          for (const [peerId, rec] of netRuntime.remotePlayers) {
            plotPoint(rec.targetPos[0], rec.targetPos[2], rec.state.dn ? '#FFB2A8' : '#4DFF9B', 3.4);
            if (netRuntime.speakingPeers.has(peerId)) {
              const dx = rec.targetPos[0] - position.x;
              const dz = rec.targetPos[2] - position.z;
              const rx = dx * cosY - dz * sinY;
              const ry = dx * sinY + dz * cosY;
              let px = rx * scale;
              let py = ry * scale;
              const d = Math.hypot(px, py);
              const maxR = half - 6;
              if (d > maxR) {
                px = (px / d) * maxR;
                py = (py / d) * maxR;
              }
              ctx.strokeStyle = '#4DFF9B';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(half + px, half + py, 6.2, 0, Math.PI * 2);
              ctx.stroke();
            }
          }

          ctx.fillStyle = '#FBF4E4';
          ctx.beginPath();
          ctx.moveTo(half, half - 5);
          ctx.lineTo(half - 4, half + 4);
          ctx.lineTo(half + 4, half + 4);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(223, 184, 107, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(half, half, half - 1, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(update);
    };

    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const hpRatio = Math.max(0, Math.min(1, health / Math.max(1, maxHealth)));
  const hpColor = hpRatio < 0.3 ? '#E0483E' : hpRatio < 0.6 ? '#E09F3E' : '#58C48B';
  const bossRatio = Math.max(0, Math.min(1, bossHp / Math.max(1, bossMaxHp)));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none font-sans">
      <div
        ref={speedLinesRef}
        className="absolute inset-0 transition-opacity duration-150"
        style={{
          opacity: 0,
          background:
            'radial-gradient(circle at center, transparent 52%, rgba(220,245,255,0.2) 88%, rgba(124,232,255,0.36) 100%)',
        }}
      />

      <div
        ref={damageVignetteRef}
        className="absolute inset-0"
        style={{
          opacity: 0,
          background:
            'radial-gradient(circle at center, transparent 42%, rgba(190, 35, 30, 0.72) 100%)',
        }}
      />

      <div
        ref={killFlashRef}
        className="absolute inset-0"
        style={{
          opacity: 0,
          background:
            'radial-gradient(circle at center, transparent 56%, rgba(255, 224, 138, 0.68) 100%)',
        }}
      />

      {/* Top Bar (safe-area aware) */}
      <header
        className="pointer-events-auto fixed top-0 left-0 right-0 flex items-center justify-between px-3 sm:px-6 py-2.5 bg-gradient-to-b from-[#0E1316]/70 to-transparent"
        style={{
          paddingTop: 'max(10px, env(safe-area-inset-top))',
          paddingLeft: 'max(12px, env(safe-area-inset-left))',
          paddingRight: 'max(12px, env(safe-area-inset-right))',
        }}
      >
        <div className="flex items-start gap-2 select-none">
          <span className="w-2 h-2 mt-1 bg-[#DFB86B] rotate-45 shrink-0" />
          <div className="leading-none">
            <div className="font-display text-xs sm:text-base font-bold tracking-[0.14em] text-[#FBF4E4] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
              {mode === 'campaign'
                ? `CH ${activeChapter.roman} · ${activeChapter.title.toUpperCase()}`
                : mode === 'colossal'
                  ? 'COLOSSAL RAID'
                  : mode === 'hunt'
                    ? `WAVE ${wave}`
                    : 'FREE ROAM'}
              <span className="ml-2 font-mono text-[10px] sm:text-[11px] font-medium text-[#E87A6A]">
                {titansAlive} TITAN{titansAlive === 1 ? '' : 'S'}
              </span>
            </div>
            {mode === 'campaign' && !showTouchControls && (
              <div className="text-[9px] font-mono tracking-[0.14em] text-[#FFE08A]/85 uppercase mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                {activeChapter.objective}
              </div>
            )}
            {mode !== 'freeroam' && kills > 0 && !showTouchControls && (
              <div className="text-[9px] font-mono tracking-[0.18em] text-[#E8DFCA]/75 uppercase mt-0.5">
                {kills} KILL{kills === 1 ? '' : 'S'}
              </div>
            )}
            {mode === 'freeroam' && (ringIdx > 0 || ringTimer > 0) && (
              <div className="text-[9px] font-mono tracking-[0.16em] text-[#FFE08A] uppercase mt-0.5">
                RING {ringIdx}/{ringTotal} · {ringTimer.toFixed(1)}s
                {ringBestTime !== null ? ` (BEST ${ringBestTime.toFixed(1)}s)` : ''}
              </div>
            )}
            {/* Compact Mobile Top-Left Vital Bars (keeps bottom corners 100% clear for thumbs!) */}
            {showTouchControls && (
              <div className="flex flex-wrap items-center gap-1 mt-1.5 font-mono text-[9px] text-[#EFE8D5]">
                <div className="flex items-center gap-1 bg-[#0E1316]/85 px-1.5 py-0.5 rounded-full border border-[#E8DFCA]/20">
                  <Heart className="w-2.5 h-2.5 shrink-0" style={{ color: hpColor }} />
                  <div className="w-10 sm:w-14 h-1.5 bg-[#20292F] rounded-full overflow-hidden">
                    <div className="h-full" style={{ width: `${hpRatio * 100}%`, backgroundColor: hpColor }} />
                  </div>
                </div>
                <div className="flex items-center gap-1 bg-[#0E1316]/85 px-1.5 py-0.5 rounded-full border border-[#E8DFCA]/20">
                  <Sword className="w-2.5 h-2.5 text-[#E6ECEF] shrink-0" />
                  <div className="relative w-8 sm:w-10 h-1.5 bg-[#20292F] rounded-full overflow-hidden">
                    <div ref={bladeFillRef} className="h-full w-full origin-left bg-[#E6ECEF]" />
                    <span className="absolute top-0 bottom-0 left-1/3 w-px bg-[#0E1316]/80 pointer-events-none" />
                    <span className="absolute top-0 bottom-0 left-2/3 w-px bg-[#0E1316]/80 pointer-events-none" />
                  </div>
                  <span className="text-[#DFB86B]">×{spareBlades}</span>
                </div>
                <div className="flex items-center gap-1 bg-[#0E1316]/85 px-1.5 py-0.5 rounded-full border border-[#6CC9D8]/30">
                  <span className="text-[#6CC9D8]">G</span>
                  <div className="w-8 sm:w-10 h-1.5 bg-[#20292F] rounded-full overflow-hidden">
                    <div ref={gasFillRef} className="h-full w-full origin-left bg-[#6CC9D8]" />
                  </div>
                </div>
                {shifterActive && (
                  <>
                    <div className="flex items-center gap-1 bg-[#10291D]/90 px-1.5 py-0.5 rounded-full border border-[#4DFF9B]/45">
                      <span className="text-[#4DFF9B] font-bold">T</span>
                      <div className="w-8 h-1.5 bg-[#0C1A13] rounded-full overflow-hidden">
                        <div className="h-full bg-[#4DFF9B]" style={{ width: `${Math.min(100, shifterRage)}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 bg-[#261D0D]/90 px-1.5 py-0.5 rounded-full border border-[#FFE08A]/45">
                      <span className="text-[#FFE08A] font-bold">S</span>
                      <div className="w-8 h-1.5 bg-[#171208] rounded-full overflow-hidden">
                        <div className="h-full bg-[#FFE08A]" style={{ width: `${Math.min(100, titanStamina)}%` }} />
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 font-mono text-[10px] uppercase shrink-0">
          {mode !== 'freeroam' && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#18120C]/85 border border-[#DFB86B]/35 text-[#FBF4E4]">
              <span className="text-[#FFE08A] font-bold text-xs">{rankGrade}</span>
              <span className="opacity-35">|</span>
              <span className="text-[#DFB86B]">SCORE</span>
              <b className="text-xs">{score.toLocaleString()}</b>
              {combo > 1 && <span className="text-[#FF9E8A] font-bold">×{combo}</span>}
            </div>
          )}

          {roomCode && (
            <button
              type="button"
              title="Toggle Squad Mic (M)"
              onClick={() => void toggleMic()}
              className={`p-2 rounded-full border shadow-lg transition-colors cursor-pointer ${
                micEnabled
                  ? speaking
                    ? 'border-[#4DFF9B] bg-[#143624] text-[#4DFF9B]'
                    : 'border-[#6CC9D8] bg-[#102830] text-[#8CE2F2]'
                  : 'border-[#E8DFCA]/30 bg-[#18120C]/85 text-[#E8DFCA]/65 hover:border-[#6CC9D8]'
              }`}
            >
              {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            type="button"
            title="Respawn at HQ (R)"
            onClick={() => requestReset()}
            className="p-2 rounded-full border border-[#E8DFCA]/30 bg-[#18120C]/85 text-[#FAF2E0] hover:border-[#D4A048] shadow-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            title="Toggle Audio"
            onClick={() => {
              soundEngine.unlock();
              const next = !muted;
              setMuted(next);
              soundEngine.setMuted(next);
            }}
            className="p-2 rounded-full border border-[#E8DFCA]/30 bg-[#18120C]/85 text-[#FAF2E0] hover:border-[#D4A048] shadow-lg transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-[#F0886B]" /> : <Volume2 className="w-3.5 h-3.5 text-[#78E2B2]" />}
          </button>

          <button
            type="button"
            title="Pause (ESC)"
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              setPaused(true);
            }}
            className="p-2 rounded-full border border-[#E8DFCA]/30 bg-[#18120C]/85 text-[#FAF2E0] hover:border-[#D4A048] shadow-lg transition-colors cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Squad HP Pips (only in Co-Op with >= 2 players) */}
      {roomCode && members.length >= 2 && (
        <div
          className="fixed top-20 left-3 sm:left-6 flex flex-col gap-1 pointer-events-none font-mono text-[9px]"
          style={{ left: 'max(12px, env(safe-area-inset-left))' }}
        >
          {members.filter((m) => m.id !== selfId).map((m) => (
            <div key={m.id} className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#0E1316]/80 border border-[#E8DFCA]/15 w-32">
              <span className="truncate flex-1 text-[#FBF4E4]">{m.name}</span>
              <div className="w-10 h-1.5 bg-[#20292F] rounded-full overflow-hidden shrink-0">
                <div
                  className="h-full"
                  style={{
                    width: `${Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100))}%`,
                    backgroundColor: m.downed ? '#FF5A4E' : '#4DFF9B',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Subtle Co-Op Host Migration / Reconnect Toast */}
      {netNotice && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-[#12272D]/95 border border-[#6CC9D8] text-[#CCF4FA] font-mono text-[10px] tracking-[0.14em] uppercase shadow-xl whitespace-nowrap">
          {netNotice}
        </div>
      )}

      {/* Colossal Titan Boss Bar */}
      {bossActive && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 w-[min(92vw,420px)] px-4 py-2 rounded-xl bg-[#1A0D0A]/85 border border-[#FF6B4A]/55 shadow-2xl">
          <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.18em] uppercase mb-1">
            <span className="text-[#FFBDA8] font-bold">{bossStateLabel}</span>
            <span className="text-[#FFF4DC]">{Math.round(bossHp)} / {bossMaxHp}</span>
          </div>
          <div className="h-2.5 bg-[#2A1612] rounded-full overflow-hidden">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${bossRatio * 100}%`,
                background: 'linear-gradient(90deg, #9C261F 0%, #E85A3A 60%, #FF9F38 100%)',
              }}
            />
          </div>
        </div>
      )}

      {/* Top-right Tactical Mini-Radar (compact & legend-free on phones to save space!) */}
      <div
        className="flex fixed top-12 sm:top-14 flex-col items-center gap-1"
        style={{ right: 'max(12px, env(safe-area-inset-right))' }}
      >
        <canvas
          ref={radarCanvasRef}
          width={showTouchControls ? 72 : 96}
          height={showTouchControls ? 72 : 96}
          className="rounded-full shadow-lg"
        />
        {!showTouchControls && (
          <span className="px-2 py-0.5 rounded-full bg-[#0E1316]/80 border border-[#E8DFCA]/15 font-mono text-[8px] tracking-[0.16em] text-[#EFE8D5] uppercase shadow">
            <b className="text-[#E85A4A]">●</b> Titan · <b className="text-[#6CC9D8]">●</b> Depot · <b className="text-[#DFB86B]">●</b> Barn
          </span>
        )}
      </div>

      {/* Directional Danger Warning Arc */}
      <div
        ref={dangerArcRef}
        className="absolute top-1/2 left-1/2 w-36 h-36 pointer-events-none transition-opacity duration-100"
        style={{ opacity: 0, transform: 'translate(-50%, -50%)' }}
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-2 rounded-full bg-[#FF4236] shadow-[0_0_16px_rgba(255,66,54,0.95)]" />
      </div>

      {/* Floating AoTTG 2 Damage / CRIT Pop-ups */}
      <div ref={popupContainerRef} className="absolute inset-0 pointer-events-none overflow-hidden" />

      {/* Center Grapple & Nape-Lock Reticle */}
      <div
        ref={reticleRef}
        data-locked="false"
        data-hooked="false"
        data-titan="false"
        data-nape="false"
        className="group absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center opacity-75 data-[locked=true]:opacity-100 transition-opacity duration-100"
      >
        <div className="relative w-11 h-11 flex items-center justify-center">
          <span className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-[#6CC9D8] opacity-0 transition-all duration-75 group-data-[locked=true]:opacity-100 group-data-[hooked=true]:border-[#DFB86B] group-data-[nape=true]:border-[#FF5A4E]" />
          <span className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-[#6CC9D8] opacity-0 transition-all duration-75 group-data-[locked=true]:opacity-100 group-data-[hooked=true]:border-[#DFB86B] group-data-[nape=true]:border-[#FF5A4E]" />
          <span className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-[#6CC9D8] opacity-0 transition-all duration-75 group-data-[locked=true]:opacity-100 group-data-[hooked=true]:border-[#DFB86B] group-data-[nape=true]:border-[#FF5A4E]" />
          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-[#6CC9D8] opacity-0 transition-all duration-75 group-data-[locked=true]:opacity-100 group-data-[hooked=true]:border-[#DFB86B] group-data-[nape=true]:border-[#FF5A4E]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#FBF4E4] shadow-[0_0_4px_rgba(0,0,0,0.9)] group-data-[locked=true]:bg-[#6CC9D8] group-data-[titan=true]:bg-[#FF9F38] group-data-[nape=true]:bg-[#FF4A3D]" />
        </div>
        <span
          ref={aimTagRef}
          className="text-[9px] font-mono font-bold tracking-[0.22em] text-[#FF8A7A] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
        />
        <span
          ref={aimDistRef}
          className="text-[10px] font-mono tracking-[0.18em] text-[#9BE8F5] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
        />
      </div>

      {/* Contextual World Interaction Prompts (desktop only — phones get real touch buttons!) */}
      {!showTouchControls && nearDepotName && !grabbedActive && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-[#0F2A30]/90 border border-[#6CC9D8] text-[#CCF4FA] font-mono text-[11px] tracking-[0.14em] uppercase shadow-xl whitespace-nowrap">
          Hold <b className="text-white">E</b> · Refill ({nearDepotName})
        </div>
      )}
      {!showTouchControls && nearCannonIdx >= 0 && !nearDepotName && !grabbedActive && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-[#2A1D12]/90 border border-[#DFB86B] text-[#FFE8B8] font-mono text-[11px] tracking-[0.14em] uppercase shadow-xl whitespace-nowrap">
          Press <b className="text-white">E</b> · Fire Cannon
        </div>
      )}
      {!showTouchControls && nearHorseName && !onHorse && !nearDepotName && nearCannonIdx < 0 && !grabbedActive && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-[#251C14]/90 border border-[#DFB86B] text-[#F5DFB0] font-mono text-[11px] tracking-[0.14em] uppercase shadow-xl whitespace-nowrap">
          Press <b className="text-white">H / E</b> · Mount {nearHorseName}
        </div>
      )}

      {/* Dramatic Titan Grab Escape QTE Overlay! */}
      {grabbedActive && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 translate-y-12 z-40 w-72 sm:w-80 px-5 py-4 rounded-2xl bg-[#2A0808]/95 border-2 border-[#FF4A3D] text-center shadow-2xl font-mono space-y-2.5">
          <div className="text-xs font-bold tracking-[0.22em] text-[#FFB2A8] uppercase animate-pulse leading-snug">
            {showTouchControls ? 'GRABBED! TAP SLASH / JUMP' : 'GRABBED! MASH [SPACE / F]'}
          </div>
          <div className="h-3 bg-[#160505] rounded-full overflow-hidden border border-[#FF4A3D]/40">
            <div
              className="h-full bg-[#FFE08A] transition-all duration-75"
              style={{ width: `${Math.min(100, grabProgress)}%` }}
            />
          </div>
          <div className="text-[10px] tracking-[0.14em] text-[#8CE2F2] uppercase leading-snug pb-0.5">
            {showTouchControls ? 'Or tap RESCUE!' : <>Or press <b>[B]</b> for Ally Rescue</>}
          </div>
        </div>
      )}

      {/* Minimal Bottom-left Combat Cluster (desktop only — moved to top strip on phones!) */}
      {!showTouchControls && (
      <div className="fixed bottom-3.5 left-4 sm:left-5 flex flex-col gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#0E1316]/90 backdrop-blur-md border border-[#E8DFCA]/25 text-[#EFE8D5] font-mono text-[10px] min-w-[168px] shadow-xl">
        <div className="flex items-center gap-2">
          <Heart className="w-3.5 h-3.5 shrink-0" style={{ color: hpColor }} />
          <div className="flex-1 h-2 bg-[#20292F] rounded-full overflow-hidden">
            <div
              className="h-full origin-left transition-all duration-150"
              style={{ width: `${hpRatio * 100}%`, backgroundColor: hpColor }}
            />
          </div>
          <span className="w-7 text-right text-[10px] font-bold">{health}</span>
        </div>

        <div className="flex items-center gap-2">
          <Sword className="w-3.5 h-3.5 text-[#E6ECEF] shrink-0" />
          <div className="relative flex-1 h-1.5 bg-[#20292F] rounded-full overflow-hidden">
            <div
              ref={bladeFillRef}
              className="h-full w-full origin-left bg-[#E6ECEF]"
              style={{ transform: 'scaleX(1)' }}
            />
            {/* Box-cutter 3-segment snap-blade notches */}
            <span className="absolute top-0 bottom-0 left-1/3 w-px bg-[#0E1316]/80 pointer-events-none" />
            <span className="absolute top-0 bottom-0 left-2/3 w-px bg-[#0E1316]/80 pointer-events-none" />
          </div>
          <span className="w-7 text-right text-[10px] text-[#DFB86B]">×{spareBlades}</span>
        </div>

        <div className="flex items-center gap-1.5 text-[9px] pt-0.5">
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#20292F]/85 text-[#FFB266]">
            <Flame className="w-2.5 h-2.5" /> V:{thunderSpears}
          </span>
          <span className={`px-1.5 py-0.5 rounded bg-[#20292F]/85 ${buddyCooldown > 0 ? 'text-[#E8DFCA]/45' : 'text-[#8CE2F2]'}`}>
            B:{buddyCooldown > 0 ? `${Math.ceil(buddyCooldown)}s` : 'RDY'}
          </span>
          {onHorse && (
            <span className="px-1.5 py-0.5 rounded bg-[#183324]/90 text-[#6ED3A5] font-bold">
              HORSE {Math.round((horseHp / Math.max(1, horseMaxHp)) * 100)}%
            </span>
          )}
        </div>

        {/* Contextual Attack Titan Shifter Rage Gauge (shown in combat or when ready/active!) */}
        {(shifterActive || (mode !== 'freeroam' && shifterRage > 0) || (mode === 'freeroam' && shifterRage >= 100)) && (
          <div className="pt-0.5">
            <div className="flex justify-between text-[8px] font-mono uppercase tracking-[0.16em] mb-0.5">
              <span className={shifterActive ? 'text-[#4DFF9B] font-bold' : shifterRage >= 100 ? 'text-[#FFE08A] animate-pulse font-bold' : 'text-[#E8DFCA]/70'}>
                {shifterActive ? 'TITAN ACTIVE' : shifterRage >= 100 ? '[T] SHIFT!' : 'RAGE'}
              </span>
              <span className="text-[#FFE08A]">{Math.round(shifterRage)}%</span>
            </div>
            <div className="h-1 bg-[#20292F] rounded-full overflow-hidden">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${Math.min(100, shifterRage)}%`,
                  backgroundColor: shifterActive ? '#4DFF9B' : shifterRage >= 100 ? '#FFE08A' : '#E09F3E',
                }}
              />
            </div>
            {shifterActive && (
              <div className="mt-1">
                <div className="flex justify-between text-[7px] font-mono uppercase tracking-[0.14em] text-[#9BE8C5]/80 mb-0.5">
                  <span>STAMINA</span>
                  <span>{Math.round(titanStamina)}%</span>
                </div>
                <div className="h-1 bg-[#182921] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#FFE08A] transition-all duration-100"
                    style={{ width: `${Math.min(100, titanStamina)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Compact bottom-center Attack Titan Brawler Moveset Bar (desktop only while shifted!) */}
      {shifterActive && !showTouchControls && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0E1316]/85 border border-[#4DFF9B]/45 font-mono text-[9px] uppercase tracking-[0.1em] text-[#E8DFCA] shadow-lg">
          <span className={titanStamina >= 18 ? 'text-[#FFE08A] font-bold' : 'text-[#E8DFCA]/35'}>F Punch</span>
          <span className="text-[#E8DFCA]/30">·</span>
          <span className={titanStamina >= 38 ? 'text-[#FFB266] font-bold' : 'text-[#E8DFCA]/35'}>B Charge</span>
          <span className="text-[#E8DFCA]/30">·</span>
          <span className={titanStamina >= 32 ? 'text-[#FF9F38] font-bold' : 'text-[#E8DFCA]/35'}>V Slam</span>
          <span className="text-[#E8DFCA]/30">·</span>
          <span className={titanStamina >= 28 ? 'text-[#4DFF9B] font-bold' : 'text-[#E8DFCA]/35'}>G Roar</span>
          <span className="text-[#E8DFCA]/30">·</span>
          <span className="text-[#E8DFCA]/60">T Exit</span>
        </div>
      )}

      {/* Bottom-right Speed / Gas / Hook Indicators (desktop only) */}
      {!showTouchControls && (
      <div className="fixed bottom-3.5 right-4 sm:right-5 flex items-center gap-3 px-3.5 py-2.5 rounded-full bg-[#0E1316]/80 backdrop-blur-md border border-[#E8DFCA]/25 text-[#EFE8D5] font-mono text-[10px]">
        <div className="flex items-baseline gap-1 min-w-[48px]">
          <span ref={speedRef} className="text-sm font-semibold leading-none text-[#FBF4E4]">0</span>
          <span className="text-[8px] text-[#DFB86B]">KM/H</span>
        </div>

        <div className="w-20 h-1.5 bg-[#20292F] rounded-full overflow-hidden" title="ODM Gas Reserve">
          <div
            ref={gasFillRef}
            className="h-full w-full origin-left bg-[#6CC9D8] transition-colors"
            style={{ transform: 'scaleX(1)' }}
          />
        </div>

        <div className="flex items-center gap-1.5 text-[9px] tracking-wider">
          <span
            ref={leftHookRef}
            data-active="false"
            className="w-4 h-4 rounded-full flex items-center justify-center border border-[#E8DFCA]/25 text-[#E8DFCA]/55 data-[active=true]:bg-[#6CC9D8] data-[active=true]:border-[#6CC9D8] data-[active=true]:text-[#0F1316] font-bold"
          >
            L
          </span>
          <span
            ref={rightHookRef}
            data-active="false"
            className="w-4 h-4 rounded-full flex items-center justify-center border border-[#E8DFCA]/25 text-[#E8DFCA]/55 data-[active=true]:bg-[#DFB86B] data-[active=true]:border-[#DFB86B] data-[active=true]:text-[#0F1316] font-bold"
          >
            R
          </span>
        </div>
      </div>
      )}
    </div>
  );
}
