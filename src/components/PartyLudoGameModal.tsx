import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Bot,
  Crown,
  Dices,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  LUDO_COLOR_META,
  LUDO_OUTER_TRACK,
  LUDO_STAR_INDICES,
  applyLudoDiceRoll,
  applyLudoTokenMove,
  chooseSmartBotTokenIndex,
  createEmptyLudoGame,
  getMovableLudoTokenIndices,
  getTokenBoardCoord,
} from "../lib/partyLudoEngine";
import type {
  PartyLudoColor,
  PartyLudoGameState,
  PartyLudoPlayerState,
  PartyRoomSnapshot,
  PartyUserProfile,
} from "../types/party";
import { PartyAvatar } from "./PartyLevelBadge";

interface PartyLudoGameModalProps {
  profile: PartyUserProfile;
  activeRoom?: PartyRoomSnapshot | null;
  defaultMode?: "solo" | "room";
  sendWsMessage?: (payload: Record<string, unknown>) => void;
  onClose: () => void;
}

const COLOR_ORDER: PartyLudoColor[] = ["red", "green", "yellow", "blue"];

const COLOR_STYLES: Record<
  PartyLudoColor,
  {
    name: string;
    fill: string;
    light: string;
    ring: string;
    text: string;
    badgeBg: string;
  }
> = {
  red: {
    name: "Ruby Red",
    fill: "#DC2626",
    light: "#FEE2E2",
    ring: "ring-red-400",
    text: "text-red-200",
    badgeBg: "bg-red-600",
  },
  green: {
    name: "Emerald",
    fill: "#16A34A",
    light: "#DCFCE7",
    ring: "ring-emerald-400",
    text: "text-emerald-200",
    badgeBg: "bg-emerald-600",
  },
  yellow: {
    name: "Royal Gold",
    fill: "#D97706",
    light: "#FEF3C7",
    ring: "ring-amber-300",
    text: "text-amber-200",
    badgeBg: "bg-amber-600",
  },
  blue: {
    name: "Sapphire",
    fill: "#2563EB",
    light: "#DBEAFE",
    ring: "ring-blue-400",
    text: "text-blue-200",
    badgeBg: "bg-blue-600",
  },
};

function createSoloLudoMatch(
  profile: PartyUserProfile,
  playerCount: 2 | 3 | 4
): PartyLudoGameState {
  const chosenColors: PartyLudoColor[] =
    playerCount === 2
      ? ["red", "yellow"]
      : playerCount === 3
        ? ["red", "green", "yellow"]
        : ["red", "green", "yellow", "blue"];

  const botNames = ["Raja Bot", "Rani Bot", "Shera Bot"];
  const players: PartyLudoPlayerState[] = chosenColors.map((color, idx) =>
    idx === 0
      ? {
          partyId: profile.partyId,
          name: profile.name || "You",
          dp: profile.dp,
          color,
          tokens: [-1, -1, -1, -1],
          finishedCount: 0,
        }
      : {
          partyId: `BOT-${idx}`,
          name: botNames[idx - 1] || `Bot ${idx}`,
          dp: "avatar:champagne-crown",
          color,
          tokens: [-1, -1, -1, -1],
          finishedCount: 0,
        }
  );

  return {
    phase: "playing",
    players,
    turnIndex: 0,
    diceValue: null,
    hasRolled: false,
    consecutiveSixes: 0,
    winnerPartyId: null,
    winnerName: null,
    lastEvent: `${profile.name || "You"} starts! Tap Roll Dice (6 opens a token).`,
    updatedAtMs: Date.now(),
  };
}

function DiceFace({ value, rolling }: { value: number | null; rolling: boolean }) {
  const pipsByVal: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const activePips = value && pipsByVal[value] ? pipsByVal[value] : [];
  return (
    <div
      className={`grid h-11 w-11 grid-cols-3 grid-rows-3 gap-1 rounded-xl border-2 border-[#E2B257] bg-[#FFFDF7] p-1.5 shadow-inner ${
        rolling ? "animate-spin" : ""
      }`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={`h-full w-full rounded-full ${
            activePips.includes(i)
              ? value === 6
                ? "bg-rose-600"
                : "bg-[#2C101D]"
              : value === null && i === 4
                ? "bg-amber-400/50"
                : "bg-transparent"
          }`}
        />
      ))}
    </div>
  );
}

export function PartyLudoGameModal({
  profile,
  activeRoom,
  defaultMode = "solo",
  sendWsMessage,
  onClose,
}: PartyLudoGameModalProps) {
  const canUseRoomTable = Boolean(activeRoom && sendWsMessage);
  const [mode, setMode] = useState<"solo" | "room">(
    defaultMode === "room" && canUseRoomTable ? "room" : "solo"
  );
  const [soloPlayerCount, setSoloPlayerCount] = useState<2 | 3 | 4>(4);
  const [soloGame, setSoloGame] = useState<PartyLudoGameState>(() =>
    createSoloLudoMatch(profile, 4)
  );
  const [sfxMuted, setSfxMuted] = useState(false);
  const [rollingAnim, setRollingAnim] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playSfx = useCallback(
    (kind: "roll" | "hop" | "capture" | "win") => {
      if (sfxMuted) return;
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }
        const now = ctx.currentTime;
        const playTone = (freq: number, start: number, dur: number, type: OscillatorType = "sine", gainVal = 0.08) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(gainVal, start);
          gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + dur);
        };
        if (kind === "roll") {
          playTone(290, now, 0.05, "triangle", 0.06);
          playTone(390, now + 0.06, 0.06, "triangle", 0.06);
        } else if (kind === "hop") {
          playTone(540, now, 0.08, "sine", 0.07);
        } else if (kind === "capture") {
          playTone(240, now, 0.14, "sawtooth", 0.08);
          playTone(150, now + 0.08, 0.18, "sawtooth", 0.07);
        } else if (kind === "win") {
          [523, 659, 784, 1046].forEach((f, idx) =>
            playTone(f, now + idx * 0.11, 0.25, "triangle", 0.09)
          );
        }
      } catch {
        // Ignore audio context block
      }
    },
    [sfxMuted]
  );

  // Sync live room table open when switching into Room Table mode if none open yet
  useEffect(() => {
    if (mode === "room" && canUseRoomTable && activeRoom && !activeRoom.ludoGame) {
      sendWsMessage?.({ type: "ludo_open", roomId: activeRoom.roomId });
    }
  }, [activeRoom, canUseRoomTable, mode, sendWsMessage]);

  const currentGame: PartyLudoGameState = useMemo(() => {
    if (mode === "room" && activeRoom) {
      return activeRoom.ludoGame || createEmptyLudoGame();
    }
    return soloGame;
  }, [activeRoom, mode, soloGame]);

  const currentPlayer =
    currentGame.phase === "playing" && currentGame.players.length > 0
      ? currentGame.players[currentGame.turnIndex] || null
      : null;

  const isMyTurn = Boolean(
    currentPlayer && currentPlayer.partyId.toLowerCase() === profile.partyId.toLowerCase()
  );
  const amISeatedInRoom = Boolean(
    currentGame.players.some((p) => p.partyId.toLowerCase() === profile.partyId.toLowerCase())
  );
  const isHost = Boolean(
    activeRoom && activeRoom.hostPartyId.toLowerCase() === profile.partyId.toLowerCase()
  );

  const movableTokenIndices = useMemo(() => {
    if (!currentPlayer || !currentGame.hasRolled || currentGame.diceValue === null || !isMyTurn) {
      return [];
    }
    return getMovableLudoTokenIndices(currentPlayer, currentGame.diceValue);
  }, [currentGame.diceValue, currentGame.hasRolled, currentPlayer, isMyTurn]);

  // Bot turn automation in Solo mode
  useEffect(() => {
    if (mode !== "solo") return;
    if (soloGame.phase !== "playing" || soloGame.winnerPartyId) return;
    const activePlayer = soloGame.players[soloGame.turnIndex];
    if (!activePlayer || !activePlayer.partyId.startsWith("BOT-")) return;

    const timer = window.setTimeout(() => {
      if (!soloGame.hasRolled) {
        const dice = 1 + Math.floor(Math.random() * 6);
        playSfx("roll");
        setSoloGame((prev) => applyLudoDiceRoll(prev, dice).nextState);
      } else if (soloGame.diceValue !== null) {
        const pick = chooseSmartBotTokenIndex(soloGame);
        setSoloGame((prev) => {
          const res = applyLudoTokenMove(prev, pick);
          if (res.nextState.winnerPartyId) playSfx("win");
          else if (res.capturedOpponent) playSfx("capture");
          else playSfx("hop");
          return res.nextState;
        });
      }
    }, 640);

    return () => window.clearTimeout(timer);
  }, [mode, playSfx, soloGame]);

  // Sound feedback when winner triggers
  useEffect(() => {
    if (currentGame.phase === "finished" && currentGame.winnerPartyId) {
      playSfx("win");
    }
  }, [currentGame.phase, currentGame.winnerPartyId, playSfx]);

  const handleRollDice = () => {
    if (!isMyTurn || currentGame.hasRolled || rollingAnim) return;
    playSfx("roll");
    setRollingAnim(true);
    window.setTimeout(() => setRollingAnim(false), 260);
    if (mode === "room" && activeRoom && sendWsMessage) {
      sendWsMessage({ type: "ludo_roll", roomId: activeRoom.roomId });
      return;
    }
    const dice = 1 + Math.floor(Math.random() * 6);
    setSoloGame((prev) => applyLudoDiceRoll(prev, dice).nextState);
  };

  const handleMoveToken = (tokenIndex: number) => {
    if (!isMyTurn || !currentGame.hasRolled) return;
    if (!movableTokenIndices.includes(tokenIndex)) return;
    if (mode === "room" && activeRoom && sendWsMessage) {
      playSfx("hop");
      sendWsMessage({ type: "ludo_move", roomId: activeRoom.roomId, tokenIndex });
      return;
    }
    setSoloGame((prev) => {
      const res = applyLudoTokenMove(prev, tokenIndex);
      if (res.nextState.winnerPartyId) playSfx("win");
      else if (res.capturedOpponent) playSfx("capture");
      else playSfx("hop");
      return res.nextState;
    });
  };

  const handleRestartSolo = (count: 2 | 3 | 4 = soloPlayerCount) => {
    setSoloPlayerCount(count);
    setSoloGame(createSoloLudoMatch(profile, count));
  };

  // Precompute all 15x15 cells & placed tokens with slight stacking offsets
  const boardTokensByCoord = useMemo(() => {
    const groups = new Map<
      string,
      Array<{
        player: PartyLudoPlayerState;
        tokenIndex: number;
        row: number;
        col: number;
        isMovable: boolean;
      }>
    >();
    for (const pl of currentGame.players) {
      const isPlayerTurn = currentPlayer?.partyId === pl.partyId && isMyTurn;
      pl.tokens.forEach((prog, tIdx) => {
        const [row, col] = getTokenBoardCoord(pl.color, prog, tIdx);
        const key = `${row.toFixed(1)},${col.toFixed(1)}`;
        const arr = groups.get(key) || [];
        arr.push({
          player: pl,
          tokenIndex: tIdx,
          row,
          col,
          isMovable: Boolean(isPlayerTurn && movableTokenIndices.includes(tIdx)),
        });
        groups.set(key, arr);
      });
    }
    return groups;
  }, [currentGame.players, currentPlayer?.partyId, isMyTurn, movableTokenIndices]);

  // Precompute colored path cells for clean crisp cross-board
  const getCellMeta = (row: number, col: number) => {
    // Yard areas (6x6) are rendered as large overlay corners
    if (
      (row <= 5 && col <= 5) ||
      (row <= 5 && col >= 9) ||
      (row >= 9 && col <= 5) ||
      (row >= 9 && col >= 9) ||
      (row >= 6 && row <= 8 && col >= 6 && col <= 8)
    ) {
      return { kind: "covered" as const };
    }

    // Check colored home columns
    for (const c of COLOR_ORDER) {
      if (LUDO_COLOR_META[c].homeLane.some(([r, cl]) => r === row && cl === col)) {
        return { kind: "homelane" as const, color: c };
      }
    }

    // Check outer track index
    const outerIdx = LUDO_OUTER_TRACK.findIndex(([r, cl]) => r === row && cl === col);
    if (outerIdx !== -1) {
      const startColor = COLOR_ORDER.find((c) => LUDO_COLOR_META[c].startOuterIdx === outerIdx);
      const isStar = LUDO_STAR_INDICES.has(outerIdx);
      return { kind: "track" as const, outerIdx, startColor, isStar };
    }

    return { kind: "track" as const, outerIdx: -1, startColor: undefined, isStar: false };
  };

  const winnerPlayer = currentGame.winnerPartyId
    ? currentGame.players.find((p) => p.partyId === currentGame.winnerPartyId) || null
    : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[185] flex items-center justify-center bg-black/80 p-2.5 backdrop-blur-md sm:p-4"
    >
      <motion.div
        initial={{ scale: 0.94, y: 14 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.94, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[95dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-2 border-[#E2B257]/60 bg-gradient-to-b from-[#230B15] via-[#17070F] to-[#11050A] text-white shadow-2xl"
      >
        {/* Top Modal Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E2B257]/25 bg-black/45 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FDE047] to-[#C8923E] text-[#1E0B0E] shadow-md">
              <Dices className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display flex items-center gap-2 text-sm font-extrabold sm:text-base">
                <span>TEAM PARTY Royal Ludo</span>
                <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-300 uppercase">
                  For Fun
                </span>
              </h3>
              <p className="text-[11px] text-amber-100/75">
                {mode === "room" && activeRoom
                  ? `Live Room Table · ${activeRoom.title}`
                  : "Solo Fun Mode vs Smart Bots"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSfxMuted((m) => !m)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-amber-200 hover:bg-white/15"
              title={sfxMuted ? "Unmute Game SFX" : "Mute Game SFX"}
            >
              {sfxMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-amber-200 hover:bg-white/15"
              aria-label="Close Ludo Game"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/25 px-4 py-2">
          <div className="inline-flex rounded-xl border border-white/12 bg-black/45 p-1">
            <button
              type="button"
              onClick={() => setMode("solo")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                mode === "solo"
                  ? "bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-[#1E0B0E]"
                  : "text-amber-100/80 hover:text-white"
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              <span>Solo vs Bots</span>
            </button>
            {canUseRoomTable && (
              <button
                type="button"
                onClick={() => setMode("room")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                  mode === "room"
                    ? "bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-[#1E0B0E]"
                    : "text-amber-100/80 hover:text-white"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Room Table</span>
              </button>
            )}
          </div>

          {mode === "solo" ? (
            <div className="flex items-center gap-1.5">
              {([2, 3, 4] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => handleRestartSolo(cnt)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-extrabold ${
                    soloPlayerCount === cnt
                      ? "border-[#FDE047] bg-[#FDE047]/20 text-[#FDE047]"
                      : "border-white/15 bg-white/5 text-amber-100/80 hover:bg-white/10"
                  }`}
                >
                  {cnt}P
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleRestartSolo(soloPlayerCount)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-bold text-amber-100 hover:bg-white/15"
              >
                <RotateCcw className="h-3 w-3" />
                <span>New</span>
              </button>
            </div>
          ) : (
            activeRoom &&
            sendWsMessage && (
              <div className="flex flex-wrap items-center gap-1.5">
                {currentGame.phase === "lobby" && !amISeatedInRoom && currentGame.players.length < 4 && (
                  <button
                    type="button"
                    onClick={() =>
                      sendWsMessage({ type: "ludo_join", roomId: activeRoom.roomId })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-500"
                  >
                    <Play className="h-3 w-3" />
                    <span>Join Table</span>
                  </button>
                )}
                {currentGame.phase === "lobby" && amISeatedInRoom && (
                  <button
                    type="button"
                    onClick={() =>
                      sendWsMessage({ type: "ludo_leave", roomId: activeRoom.roomId })
                    }
                    className="rounded-lg border border-rose-400/45 bg-rose-950/60 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-900"
                  >
                    Leave Seat
                  </button>
                )}
                {currentGame.phase === "lobby" &&
                  currentGame.players.length >= 2 &&
                  (amISeatedInRoom || isHost) && (
                    <button
                      type="button"
                      onClick={() =>
                        sendWsMessage({ type: "ludo_start", roomId: activeRoom.roomId })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#FDE047] px-3 py-1.5 text-[11px] font-black text-[#1E0B0E] hover:brightness-105"
                    >
                      <Play className="h-3 w-3" />
                      <span>Start Match</span>
                    </button>
                  )}
                {(isHost || amISeatedInRoom) && currentGame.phase !== "lobby" && (
                  <button
                    type="button"
                    onClick={() =>
                      sendWsMessage({ type: "ludo_reset", roomId: activeRoom.roomId })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-bold text-amber-100 hover:bg-white/15"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset Table</span>
                  </button>
                )}
              </div>
            )
          )}
        </div>

        {/* Scrollable Board & Controls Area */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-5">
          {/* Live Status Banner */}
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2B257]/30 bg-black/40 px-3 py-2 text-xs">
            <span className="font-bold text-amber-100">{currentGame.lastEvent}</span>
            {currentPlayer && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-[11px] font-extrabold text-white ${
                  COLOR_STYLES[currentPlayer.color].badgeBg
                }`}
              >
                <span>
                  {isMyTurn ? "YOUR TURN" : `${currentPlayer.name.split(" ")[0]}'s Turn`}
                </span>
              </span>
            )}
          </div>

          {/* Winner Banner */}
          {winnerPlayer && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border-2 border-[#FDE047] bg-gradient-to-r from-[#581C1C] via-[#92400E] to-[#4C1D95] px-4 py-3 shadow-lg">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-6 w-6 shrink-0 text-[#FDE047]" />
                <div>
                  <p className="text-sm font-black text-[#FEF08A]">
                    🏆 {winnerPlayer.name} Won the Ludo Match!
                  </p>
                  <p className="text-[11px] text-amber-100">
                    All 4 {COLOR_STYLES[winnerPlayer.color].name} tokens reached Home safely!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (mode === "room" && activeRoom && sendWsMessage) {
                    sendWsMessage({ type: "ludo_reset", roomId: activeRoom.roomId });
                  } else {
                    handleRestartSolo(soloPlayerCount);
                  }
                }}
                className="shrink-0 rounded-xl bg-[#FDE047] px-3 py-2 text-xs font-black text-[#1E0B0E] hover:brightness-105"
              >
                Play Again
              </button>
            </div>
          )}

          {/* Classic 15x15 Ludo Board */}
          <div className="relative mx-auto aspect-square w-full max-w-[390px] overflow-hidden rounded-2xl border-4 border-[#D4A85B] bg-[#FFFDF8] shadow-[0_12px_40px_rgba(0,0,0,0.6)] select-none">
            {/* 15x15 Grid Tracks */}
            <div className="grid h-full w-full grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-[repeat(15,minmax(0,1fr))]">
              {Array.from({ length: 15 * 15 }, (_, idx) => {
                const row = Math.floor(idx / 15);
                const col = idx % 15;
                const meta = getCellMeta(row, col);
                if (meta.kind === "covered") {
                  return <div key={idx} className="pointer-events-none" />;
                }
                let bgHex = "#FFFDF8";
                let starColor = "#9CA3AF";
                if (meta.kind === "homelane") {
                  bgHex = COLOR_STYLES[meta.color].fill;
                } else if (meta.startColor) {
                  bgHex = COLOR_STYLES[meta.startColor].fill;
                  starColor = "#FFFFFF";
                } else if (meta.isStar) {
                  bgHex = "#F5EBD6";
                  starColor = "#B45309";
                }
                return (
                  <div
                    key={idx}
                    style={{ backgroundColor: bgHex }}
                    className="relative flex items-center justify-center border-[0.5px] border-stone-300/85"
                  >
                    {meta.isStar && (
                      <Star
                        style={{ color: starColor }}
                        className="h-3 w-3 opacity-85 sm:h-3.5 sm:w-3.5"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* 4 Colored 6x6 Corner Yards */}
            {(
              [
                { color: "red" as const, pos: "top-0 left-0" },
                { color: "green" as const, pos: "top-0 right-0" },
                { color: "yellow" as const, pos: "bottom-0 right-0" },
                { color: "blue" as const, pos: "bottom-0 left-0" },
              ] as const
            ).map(({ color, pos }) => {
              const pl = currentGame.players.find((p) => p.color === color);
              const isActiveTurn = currentPlayer?.color === color;
              const style = COLOR_STYLES[color];
              return (
                <div
                  key={color}
                  style={{ backgroundColor: style.fill }}
                  className={`absolute ${pos} h-[40%] w-[40%] border border-stone-800/35 p-[7%] ${
                    isActiveTurn ? "ring-4 ring-inset ring-[#FDE047]" : ""
                  }`}
                >
                  <div className="relative flex h-full w-full flex-col items-center justify-center rounded-2xl border-2 border-black/15 bg-[#FFFDF8] p-2 shadow-inner">
                    <div className="grid h-full w-full grid-cols-2 grid-rows-2 place-items-center gap-2">
                      {[0, 1, 2, 3].map((slot) => (
                        <div
                          key={slot}
                          style={{
                            backgroundColor: style.light,
                            borderColor: style.fill,
                          }}
                          className="h-[72%] w-[72%] rounded-full border-2 shadow-inner"
                        />
                      ))}
                    </div>
                    {pl && (
                      <span
                        style={{ backgroundColor: style.fill }}
                        className="absolute -bottom-1.5 max-w-[92%] truncate rounded-md px-1.5 py-0.5 text-[8px] font-black text-white shadow"
                      >
                        {pl.name.split(" ")[0]}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Center 3x3 Home Crown Triangles */}
            <div className="pointer-events-none absolute top-[40%] left-[40%] h-[20%] w-[20%] border border-stone-700/50 bg-white">
              <svg viewBox="0 0 100 100" className="h-full w-full">
                <polygon points="0,0 50,50 0,100" fill={COLOR_STYLES.red.fill} />
                <polygon points="0,0 100,0 50,50" fill={COLOR_STYLES.green.fill} />
                <polygon points="100,0 100,100 50,50" fill={COLOR_STYLES.yellow.fill} />
                <polygon points="0,100 100,100 50,50" fill={COLOR_STYLES.blue.fill} />
                <circle cx="50" cy="50" r="18" fill="#1B0A12" stroke="#FDE047" strokeWidth="3" />
              </svg>
              <Crown className="absolute top-1/2 left-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 text-[#FDE047]" />
            </div>

            {/* Interactive Tokens Overlay */}
            {Array.from(boardTokensByCoord.values()).map((stack) =>
              stack.map((item, sIdx) => {
                const spreadRadius = stack.length > 1 ? 1.15 : 0;
                const angle = (sIdx / Math.max(1, stack.length)) * Math.PI * 2;
                const leftPct = ((item.col + 0.5) / 15) * 100 + Math.cos(angle) * spreadRadius;
                const topPct = ((item.row + 0.5) / 15) * 100 + Math.sin(angle) * spreadRadius;
                const scaleFactor = stack.length > 1 ? 0.82 : 1;
                const fillHex = COLOR_STYLES[item.player.color].fill;
                return (
                  <button
                    key={`${item.player.color}-${item.tokenIndex}`}
                    type="button"
                    disabled={!item.isMovable}
                    onClick={() => handleMoveToken(item.tokenIndex)}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      backgroundColor: fillHex,
                      transform: `translate(-50%, -50%) scale(${scaleFactor})`,
                    }}
                    aria-label={`${item.player.color} token ${item.tokenIndex + 1}`}
                    className={`absolute z-20 flex h-[5.3%] w-[5.3%] items-center justify-center rounded-full border-2 border-white shadow-[0_2px_6px_rgba(0,0,0,0.65)] transition-all duration-200 ${
                      item.isMovable
                        ? "z-30 cursor-pointer ring-4 ring-[#FDE047] animate-bounce hover:scale-125"
                        : "cursor-default"
                    }`}
                  >
                    <span className="h-[46%] w-[46%] rounded-full border border-white/80 bg-white/35" />
                  </button>
                );
              })
            )}
          </div>

          {/* Player Cards + Dice Action Bar */}
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
            <div className="grid grid-cols-2 gap-1.5 sm:col-span-8">
              {currentGame.players.length === 0 ? (
                <div className="col-span-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-center text-xs text-amber-100/80">
                  No players seated yet — tap &ldquo;Join Table&rdquo; above to take a color!
                </div>
              ) : (
                currentGame.players.map((pl) => {
                  const active = currentPlayer?.partyId === pl.partyId;
                  const style = COLOR_STYLES[pl.color];
                  return (
                    <div
                      key={pl.partyId}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 ${
                        active
                          ? "border-[#FDE047] bg-[#2D111C] shadow-[0_0_12px_rgba(253,224,71,0.3)]"
                          : "border-white/12 bg-black/35"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          style={{ backgroundColor: style.fill }}
                          className="h-3 w-3 shrink-0 rounded-full border border-white"
                        />
                        <PartyAvatar dp={pl.dp} name={pl.name} size="xs" />
                        <span className="truncate text-xs font-extrabold text-white">
                          {pl.name.split(" ")[0]}
                        </span>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-[10px] font-bold text-[#FDE047]">
                        🏠 {pl.finishedCount}/4
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E2B257]/40 bg-black/50 p-2.5 sm:col-span-4">
              <DiceFace value={currentGame.diceValue} rolling={rollingAnim} />
              <button
                type="button"
                disabled={!isMyTurn || currentGame.hasRolled || currentGame.phase !== "playing"}
                onClick={handleRollDice}
                className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FDE047] via-[#E5A933] to-[#C8841E] px-3 text-xs font-black text-[#1E0B0E] shadow-md transition-transform hover:brightness-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Dices className="h-4 w-4" />
                <span>
                  {currentGame.phase !== "playing"
                    ? "Wait"
                    : !isMyTurn
                      ? "Wait..."
                      : currentGame.hasRolled
                        ? "Tap Token"
                        : "Roll Dice"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
