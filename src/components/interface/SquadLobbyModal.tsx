import { useEffect, useState } from 'react';
import { Copy, Check, Crown, Mic, MicOff, Users, X, LogOut } from 'lucide-react';
import { LOADOUTS } from '../../config/loadouts';
import { useGameStore, type GameMode } from '../../state/gameStore';
import { netClient, useNetStore } from '../../systems/multiplayer/netClient';
import { MAX_ROOM_PLAYERS } from '../../systems/multiplayer/netTypes';
import { useVoiceStore, voiceChat } from '../../systems/multiplayer/voiceChat';

export function SquadLobbyModal() {
  const lobbyOpen = useNetStore((s) => s.lobbyOpen);
  const setLobbyOpen = useNetStore((s) => s.setLobbyOpen);
  const callsign = useNetStore((s) => s.callsign);
  const setCallsign = useNetStore((s) => s.setCallsign);
  const roomCode = useNetStore((s) => s.roomCode);
  const hostId = useNetStore((s) => s.hostId);
  const isHost = useNetStore((s) => s.isHost);
  const mode = useNetStore((s) => s.mode);
  const members = useNetStore((s) => s.members);
  const error = useNetStore((s) => s.error);
  const connecting = useNetStore((s) => s.connecting);
  const loadout = useGameStore((s) => s.loadout);

  const micEnabled = useVoiceStore((s) => s.micEnabled);
  const speaking = useVoiceStore((s) => s.speaking);
  const voiceErr = useVoiceStore((s) => s.error);
  const toggleMic = useVoiceStore((s) => s.toggleMic);

  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  // Auto-open lobby if friend opens an invite URL (?room=XXXX)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) {
      setJoinCode(code.toUpperCase().slice(0, 6));
      setLobbyOpen(true);
    }
  }, [setLobbyOpen]);

  // Hook match_start event so all guests drop into the match automatically when Host launches!
  useEffect(() => {
    voiceChat.init();
    netClient.onMatchStart((launchMode) => {
      useGameStore.getState().enterWorld(launchMode);
    });
    return () => netClient.onMatchStart(null);
  }, []);

  if (!lobbyOpen) return null;

  const handleCopyInvite = async () => {
    if (!roomCode) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors on non-HTTPS browsers
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F12]/85 backdrop-blur-md p-4"
      onClick={() => setLobbyOpen(false)}
    >
      <div
        className="w-full max-w-md border border-[#C9A258]/65 bg-[#12181C] p-5 sm:p-6 text-[#EFE8D5] shadow-2xl rounded-xl space-y-4 font-mono"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E8DFCA]/15 pb-3">
          <div>
            <p className="text-[9px] tracking-[0.25em] text-[#DFB86B] uppercase">
              Co-Op Squad · Up to {MAX_ROOM_PLAYERS}
            </p>
            <h2 className="font-display text-xl tracking-[0.12em] text-[#FBF4E4] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#6CC9D8]" />
              {roomCode ? `ROOM ${roomCode}` : 'SQUAD LOBBY'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close squad lobby"
            onClick={() => setLobbyOpen(false)}
            className="p-1.5 rounded-full border border-[#E8DFCA]/20 text-[#E8DFCA]/75 hover:border-[#FFE08A] hover:text-[#FFE08A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Callsign + Opt-in Mic Toggle */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={callsign}
            maxLength={14}
            onChange={(e) => {
              setCallsign(e.target.value);
              if (roomCode) netClient.updateMeta({ name: e.target.value });
            }}
            placeholder="Callsign"
            className="flex-1 px-3 py-2 rounded-lg bg-[#0E1316] border border-[#E8DFCA]/20 text-xs text-[#FBF4E4] outline-none focus:border-[#DFB86B]"
          />
          <button
            type="button"
            onClick={() => void toggleMic()}
            title="Toggle Squad Mic (M)"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[10px] font-bold uppercase cursor-pointer transition-colors ${
              micEnabled
                ? speaking
                  ? 'bg-[#173D28] border-[#6ED3A5] text-[#9BE8C5]'
                  : 'bg-[#12272D] border-[#6CC9D8] text-[#9BE8F5]'
                : 'bg-[#0E1316] border-[#E8DFCA]/20 text-[#E8DFCA]/70 hover:border-[#E8DFCA]/50'
            }`}
          >
            {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            {micEnabled ? 'Mic On' : 'Mic Off'}
          </button>
        </div>

        {error && (
          <div className="px-3 py-2 rounded-lg bg-[#3A1412] border border-[#E85A4A]/60 text-[#FFB2A8] text-[10px]">
            {error}
          </div>
        )}
        {voiceErr && (
          <div className="px-3 py-1.5 rounded-lg bg-[#2B1F10] border border-[#DFB86B]/50 text-[#FFE08A] text-[10px]">
            Voice: {voiceErr}
          </div>
        )}

        {/* Not in room yet: Create or Join */}
        {!roomCode ? (
          <div className="space-y-3">
            <button
              type="button"
              disabled={connecting}
              onClick={() => void netClient.createRoom(callsign, loadout, useGameStore.getState().mode)}
              className="w-full py-3 rounded-lg bg-[#A8372D] border border-[#E87A6A] text-[#FFF8F0] text-xs font-bold tracking-[0.2em] uppercase hover:bg-[#C24236] transition-colors cursor-pointer disabled:opacity-50"
            >
              {connecting ? 'Connecting...' : 'Host New Squad Room'}
            </button>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={joinCode}
                maxLength={6}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ROOM CODE (e.g. A7K2)"
                className="flex-1 px-3 py-2.5 rounded-lg bg-[#0E1316] border border-[#E8DFCA]/20 text-xs tracking-[0.18em] uppercase text-[#FFE08A] outline-none focus:border-[#6CC9D8]"
              />
              <button
                type="button"
                disabled={connecting || joinCode.trim().length < 3}
                onClick={() => void netClient.joinRoom(joinCode, callsign, loadout)}
                className="px-5 py-2.5 rounded-lg bg-[#5CC8D7] text-[#0F1316] text-xs font-bold tracking-[0.16em] uppercase hover:bg-[#8CE2F2] cursor-pointer disabled:opacity-40"
              >
                Join
              </button>
            </div>
            <p className="text-[10px] font-sans text-[#E8DFCA]/60">
              Works on PC &amp; phones through the same server URL. Run <code className="text-[#FFE08A]">npm run dev:mp</code> when hosting locally.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Invite Row */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0E1316] border border-[#DFB86B]/35">
              <div className="text-[10px] text-[#E8DFCA]/70">
                CODE: <b className="text-sm text-[#FFE08A] tracking-[0.22em] ml-1">{roomCode}</b>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1C2428] border border-[#E8DFCA]/20 text-[10px] text-[#9BE8F5] hover:border-[#6CC9D8] cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-[#6ED3A5]" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
            </div>

            {/* Roster (1/5 .. 5/5) */}
            <div className="space-y-1.5">
              <div className="text-[9px] tracking-[0.2em] text-[#E8DFCA]/60 uppercase">
                Squad ({members.length}/{MAX_ROOM_PLAYERS})
              </div>
              <div className="space-y-1">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0E1316] border border-[#E8DFCA]/15 text-[11px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {m.id === hostId && <Crown className="w-3.5 h-3.5 text-[#FFE08A] shrink-0" />}
                      <span className="truncate font-bold text-[#FBF4E4]">{m.name}</span>
                      <span className="text-[9px] uppercase" style={{ color: LOADOUTS[m.loadout].accent }}>
                        {m.loadout}
                      </span>
                    </div>
                    <span className={m.muted ? 'text-[#E8DFCA]/40' : 'text-[#6ED3A5]'}>
                      {m.muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Mode picker (Host only) */}
            <div className="grid grid-cols-4 gap-1.5 text-[10px] uppercase tracking-[0.08em]">
              {(['hunt', 'colossal', 'campaign', 'freeroam'] as GameMode[]).map((gm) => (
                <button
                  key={gm}
                  type="button"
                  disabled={!isHost}
                  onClick={() => netClient.setMode(gm)}
                  className={`py-1.5 rounded-md border transition-colors ${
                    mode === gm
                      ? 'bg-[#C9A258] border-[#FFE08A] text-[#0F1316] font-bold'
                      : 'bg-[#0E1316] border-[#E8DFCA]/15 text-[#E8DFCA]/70'
                  } ${isHost ? 'cursor-pointer' : 'opacity-70 cursor-default'}`}
                >
                  {gm === 'colossal' ? 'Raid' : gm === 'campaign' ? 'Story' : gm === 'freeroam' ? 'Roam' : 'Hunt'}
                </button>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  voiceChat.teardown();
                  netClient.leaveRoom();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#E8DFCA]/25 text-[#E8DFCA]/75 hover:border-[#E85A4A] hover:text-[#FFB2A8] text-[10px] uppercase cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Leave
              </button>
              {isHost ? (
                <button
                  type="button"
                  onClick={() => netClient.startMatch()}
                  className="flex-1 py-2.5 rounded-lg bg-[#A8372D] border border-[#E87A6A] text-[#FFF8F0] text-xs font-bold tracking-[0.2em] uppercase hover:bg-[#C24236] cursor-pointer"
                >
                  Launch Expedition
                </button>
              ) : (
                <div className="flex-1 py-2.5 rounded-lg bg-[#0E1316] border border-[#E8DFCA]/15 text-center text-[10px] text-[#E8DFCA]/65 uppercase tracking-[0.14em]">
                  Waiting for Host...
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
