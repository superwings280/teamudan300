import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Bot,
  Box,
  Coins,
  Crown,
  Dices,
  Lock,
  Play,
  RotateCcw,
  Star,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from "lucide-react";
import {
  fetchPartyLudoWallet,
  settleSoloLudoBet,
  startSoloLudoBet,
} from "../lib/partyApi";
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
  variant?: "fullpage" | "split";
  walletCredits?: number;
  canPlayCoinGames?: boolean;
  onOpenWallet?: () => void;
  onWalletCreditsChange?: (credits: number) => void;
  sendWsMessage?: (payload: Record<string, unknown>) => void;
  onClose: () => void;
}

const COLOR_ORDER: PartyLudoColor[] = ["red", "green", "yellow", "blue"];
const LUDO_BET_OPTIONS = [
  { amount: 0, label: "Free" },
  { amount: 100, label: "100" },
  { amount: 500, label: "500" },
  { amount: 1000, label: "1K" },
  { amount: 5000, label: "5K" },
  { amount: 10000, label: "10K" },
  { amount: 25000, label: "25K" },
  { amount: 50000, label: "50K" },
] as const;

const COLOR_STYLES: Record<
  PartyLudoColor,
  {
    name: string;
    fill: string;
    dark: string;
    highlight: string;
    light: string;
    ring: string;
    text: string;
    badgeBg: string;
  }
> = {
  red: {
    name: "Ruby Red",
    fill: "#E11D48",
    dark: "#881337",
    highlight: "#FDA4AF",
    light: "#FFE4E6",
    ring: "ring-rose-400",
    text: "text-rose-200",
    badgeBg: "bg-rose-600",
  },
  green: {
    name: "Emerald",
    fill: "#10B981",
    dark: "#064E3B",
    highlight: "#6EE7B7",
    light: "#D1FAE5",
    ring: "ring-emerald-400",
    text: "text-emerald-200",
    badgeBg: "bg-emerald-600",
  },
  yellow: {
    name: "Royal Gold",
    fill: "#F59E0B",
    dark: "#78350F",
    highlight: "#FDE68A",
    light: "#FEF3C7",
    ring: "ring-amber-300",
    text: "text-amber-200",
    badgeBg: "bg-amber-600",
  },
  blue: {
    name: "Sapphire",
    fill: "#2563EB",
    dark: "#1E3A8A",
    highlight: "#93C5FD",
    light: "#DBEAFE",
    ring: "ring-blue-400",
    text: "text-blue-200",
    badgeBg: "bg-blue-600",
  },
};

function createSoloLudoMatch(
  profile: PartyUserProfile,
  playerCount: 2 | 3 | 4,
  betCredits = 0,
  started = false
): PartyLudoGameState {
  const chosenColors: PartyLudoColor[] =
    playerCount === 2
      ? ["red", "yellow"]
      : playerCount === 3
        ? ["red", "green", "yellow"]
        : ["red", "green", "yellow", "blue"];

  const botNames = ["Raja Bot", "Rani Bot", "Shera Bot"];
  const botDps = ["avatar:gold-emperor", "avatar:royal-queen", "avatar:diamond-diva"];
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
          dp: botDps[idx - 1] || "avatar:champagne-crown",
          color,
          tokens: [-1, -1, -1, -1],
          finishedCount: 0,
          isBot: true,
        }
  );

  const potCredits = betCredits * players.length;

  return {
    phase: started ? "playing" : "lobby",
    players,
    turnIndex: 0,
    diceValue: null,
    hasRolled: false,
    consecutiveSixes: 0,
    winnerPartyId: null,
    winnerName: null,
    betCredits,
    potCredits,
    payoutSettled: false,
    lastEvent: started
      ? potCredits > 0
        ? `🪙 ${potCredits.toLocaleString()} Coins Pot! Touch Dice or TAP to roll.`
        : `${profile.name || "You"} starts! Touch Dice or TAP (6 opens a goti).`
      : "Pick Players & Coin Stake, then tap Start Ludo!",
    updatedAtMs: Date.now(),
  };
}

function SculptedGotiSvg({
  color,
  movable,
}: {
  color: PartyLudoColor;
  movable: boolean;
}) {
  const s = COLOR_STYLES[color];
  const gradId = `goti3d-${color}`;
  return (
    <svg
      viewBox="0 0 40 48"
      className={`h-full w-full drop-shadow-[0_4px_4px_rgba(0,0,0,0.65)] ${
        movable ? "drop-shadow-[0_0_8px_rgba(253,224,71,0.95)]" : ""
      }`}
    >
      <defs>
        <radialGradient id={gradId} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="22%" stopColor={s.highlight} />
          <stop offset="62%" stopColor={s.fill} />
          <stop offset="100%" stopColor={s.dark} />
        </radialGradient>
      </defs>
      {/* Ground pedestal shadow */}
      <ellipse cx="20" cy="43.5" rx="13" ry="3.5" fill="rgba(0,0,0,0.42)" />
      {/* 3D Pedestal base */}
      <ellipse
        cx="20"
        cy="38.5"
        rx="12.5"
        ry="5.5"
        fill={s.dark}
        stroke="#FFFFFF"
        strokeWidth="1.6"
      />
      {/* Sculpted teardrop body */}
      <path
        d="M20 7 C13 15, 9 25, 10.5 34.5 C12 39.5, 28 39.5, 29.5 34.5 C31 25, 27 15, 20 7 Z"
        fill={`url(#${gradId})`}
        stroke="#FFFFFF"
        strokeWidth="1.8"
      />
      {/* Crown head orb */}
      <circle
        cx="20"
        cy="12"
        r="7.4"
        fill={`url(#${gradId})`}
        stroke="#FFFFFF"
        strokeWidth="1.8"
      />
      {/* Specular shine dot */}
      <ellipse cx="17.5" cy="9.5" rx="2.4" ry="1.6" fill="#FFFFFF" opacity="0.9" />
    </svg>
  );
}

function TactileDiceButton({
  value,
  rolling,
  canRoll,
  onRoll,
  compact = false,
}: {
  value: number | null;
  rolling: boolean;
  canRoll: boolean;
  onRoll: () => void;
  compact?: boolean;
}) {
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
    <button
      type="button"
      onClick={onRoll}
      disabled={!canRoll}
      aria-label="Tap dice directly to roll"
      title={canRoll ? "Touch Dice directly to roll" : "Wait for your turn"}
      className={`group relative shrink-0 items-center justify-center rounded-2xl border-2 border-[#FDE047]/80 border-b-[6px] border-r-[4px] border-b-[#B58225] border-r-[#C89635] shadow-[0_10px_22px_rgba(0,0,0,0.65),inset_0_2px_3px_rgba(255,255,255,0.95)] transition-transform ${
        compact ? "flex h-12 w-12 p-1.5" : "flex h-14 w-14 p-2"
      } ${
        rolling
          ? "tp-dice-tumble"
          : canRoll
            ? "cursor-pointer ring-2 ring-[#FDE047]/85 hover:scale-105 active:translate-y-0.5 active:scale-95"
            : "cursor-not-allowed opacity-70"
      }`}
      style={{
        background: "linear-gradient(145deg, #FFFFFF 0%, #FFF7E2 58%, #EED59F 100%)",
      }}
    >
      {canRoll && !rolling && (
        <span className="pointer-events-none absolute -inset-1 rounded-2xl border border-[#FDE047]/80 opacity-80 animate-pulse" />
      )}
      <div className="grid h-full w-full grid-cols-3 grid-rows-3 place-items-center gap-[3px]">
        {Array.from({ length: 9 }, (_, i) => (
          <span
            key={i}
            className={`rounded-full transition-transform ${
              compact ? "h-1.5 w-1.5" : "h-2 w-2"
            } ${
              activePips.includes(i)
                ? value === 6 || value === 1
                  ? "bg-gradient-to-b from-rose-500 to-rose-700 shadow-[inset_0_1px_1px_rgba(0,0,0,0.5)]"
                  : "bg-gradient-to-b from-[#3A1626] to-[#12060B] shadow-[inset_0_1px_1px_rgba(0,0,0,0.5)]"
                : value === null && i === 4
                  ? "bg-amber-500/80 ring-2 ring-amber-300/70"
                  : "bg-transparent"
            }`}
          />
        ))}
      </div>
    </button>
  );
}

export function PartyLudoGameModal({
  profile,
  activeRoom,
  defaultMode = "solo",
  variant = "fullpage",
  walletCredits,
  canPlayCoinGames,
  onOpenWallet,
  onWalletCreditsChange,
  sendWsMessage,
  onClose,
}: PartyLudoGameModalProps) {
  const canUseRoomTable = Boolean(activeRoom && sendWsMessage);
  const [mode, setMode] = useState<"solo" | "room">(
    defaultMode === "room" && canUseRoomTable ? "room" : "solo"
  );
  const [soloPlayerCount, setSoloPlayerCount] = useState<2 | 3 | 4>(4);
  const [soloBetCredits, setSoloBetCredits] = useState<number>(0);
  const [soloGame, setSoloGame] = useState<PartyLudoGameState>(() =>
    createSoloLudoMatch(profile, 4, 0, false)
  );
  const [localCredits, setLocalCredits] = useState<number>(
    walletCredits ?? Math.max(0, Math.round(profile.walletCoins || 0))
  );
  const [serverCanPlayCoins, setServerCanPlayCoins] = useState<boolean>(
    Boolean(canPlayCoinGames ?? (profile.isOfficialAdmin || profile.isPlatformAdmin))
  );
  const [soloMatchToken, setSoloMatchToken] = useState<string | null>(null);
  const [betError, setBetError] = useState("");
  const [startingSolo, setStartingSolo] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [is3DView, setIs3DView] = useState(true);
  const [rollingAnim, setRollingAnim] = useState(false);
  const [showInviteDrawer, setShowInviteDrawer] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const settledSoloTokensRef = useRef<Set<string>>(new Set());

  const effectiveCredits = walletCredits !== undefined ? walletCredits : localCredits;
  const effectiveCanPlayCoinGames =
    canPlayCoinGames !== undefined ? canPlayCoinGames : serverCanPlayCoins;

  const onWalletCreditsChangeRef = useRef(onWalletCreditsChange);
  onWalletCreditsChangeRef.current = onWalletCreditsChange;

  const updateCredits = useCallback(
    (nextVal: number, notifyParent = true) => {
      const clean = Math.max(0, Math.floor(nextVal));
      setLocalCredits(clean);
      if (notifyParent) {
        onWalletCreditsChangeRef.current?.(clean);
      }
    },
    []
  );

  // Sync live Udan Coins wallet & service flag on mount
  useEffect(() => {
    let cancelled = false;
    void fetchPartyLudoWallet()
      .then((res) => {
        if (!cancelled && res.success) {
          updateCredits(res.walletCoins ?? res.credits, false);
          if (typeof res.canPlayCoinGames === "boolean") {
            setServerCanPlayCoins(res.canPlayCoinGames);
          }
        }
      })
      .catch(() => {
        // Ignore if not signed in
      });
    return () => {
      cancelled = true;
    };
  }, [updateCredits]);

  useEffect(() => {
    if (!effectiveCanPlayCoinGames && soloBetCredits > 0) {
      setSoloBetCredits(0);
    }
  }, [effectiveCanPlayCoinGames, soloBetCredits]);

  const playSfx = useCallback(
    (kind: "roll" | "hop" | "capture" | "win") => {
      if (sfxMuted) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }
        const now = ctx.currentTime;
        const playTone = (
          freq: number,
          start: number,
          dur: number,
          type: OscillatorType = "sine",
          gainVal = 0.08
        ) => {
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
        // Ignore audio block
      }
    },
    [sfxMuted]
  );

  // Open room Ludo table cleanly when in Room Table mode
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
  const isTableCreator = Boolean(
    currentGame.players[0]?.partyId.toLowerCase() === profile.partyId.toLowerCase()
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
    if (!activePlayer || (!activePlayer.isBot && !activePlayer.partyId.startsWith("BOT-"))) return;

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
    }, 620);

    return () => window.clearTimeout(timer);
  }, [mode, playSfx, soloGame]);

  // Settle Solo coin pot once when soloGame finishes
  useEffect(() => {
    if (mode !== "solo") return;
    if (soloGame.phase !== "finished" || !soloGame.winnerPartyId || !soloMatchToken) return;
    if (settledSoloTokensRef.current.has(soloMatchToken)) return;
    settledSoloTokensRef.current.add(soloMatchToken);

    const humanWon = soloGame.winnerPartyId.toLowerCase() === profile.partyId.toLowerCase();
    void settleSoloLudoBet({ matchToken: soloMatchToken, humanWon })
      .then((res) => {
        if (res.success) {
          updateCredits(res.credits);
          setSoloGame((prev) => ({
            ...prev,
            payoutSettled: true,
            payoutWinnerCredits: res.wonCredits,
          }));
        }
      })
      .catch(() => {
        // Ignore transient settlement error
      });
  }, [mode, profile.partyId, soloGame.phase, soloGame.winnerPartyId, soloMatchToken, updateCredits]);

  // Sound feedback when winner triggers
  useEffect(() => {
    if (currentGame.phase === "finished" && currentGame.winnerPartyId) {
      playSfx("win");
    }
  }, [currentGame.phase, currentGame.winnerPartyId, playSfx]);

  const canRollNow =
    isMyTurn && currentGame.hasRolled === false && currentGame.phase === "playing" && !rollingAnim;

  const handleRollDice = () => {
    if (!canRollNow) return;
    playSfx("roll");
    setRollingAnim(true);
    window.setTimeout(() => setRollingAnim(false), 380);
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

  const handleStartSoloMatch = async (
    count: 2 | 3 | 4 = soloPlayerCount,
    bet: number = soloBetCredits
  ) => {
    setBetError("");
    setSoloPlayerCount(count);
    setSoloBetCredits(bet);
    if (bet > 0 && effectiveCredits < bet) {
      setBetError(`Need ${bet.toLocaleString()} Coins (you have ${effectiveCredits.toLocaleString()}).`);
      return;
    }
    setStartingSolo(true);
    try {
      const startedRes = await startSoloLudoBet({ betCredits: bet, playerCount: count });
      updateCredits(startedRes.credits);
      setSoloMatchToken(startedRes.matchToken);
      setSoloGame(createSoloLudoMatch(profile, count, bet, true));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not start match.";
      setBetError(msg);
    } finally {
      setStartingSolo(false);
    }
  };

  const handleResetSoloToLobby = (count: 2 | 3 | 4 = soloPlayerCount, bet: number = soloBetCredits) => {
    setBetError("");
    setSoloPlayerCount(count);
    setSoloBetCredits(bet);
    setSoloMatchToken(null);
    setSoloGame(createSoloLudoMatch(profile, count, bet, false));
  };

  const roomInvitableViewers = useMemo(() => {
    if (!activeRoom) return [];
    const tableIds = new Set(currentGame.players.map((p) => p.partyId.toLowerCase()));
    return activeRoom.viewers.filter(
      (v) => v.partyId.toLowerCase() !== profile.partyId.toLowerCase() && !tableIds.has(v.partyId.toLowerCase())
    );
  }, [activeRoom, currentGame.players, profile.partyId]);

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

  const getCellMeta = (row: number, col: number) => {
    if (
      (row <= 5 && col <= 5) ||
      (row <= 5 && col >= 9) ||
      (row >= 9 && col <= 5) ||
      (row >= 9 && col >= 9) ||
      (row >= 6 && row <= 8 && col >= 6 && col <= 8)
    ) {
      return { kind: "covered" as const };
    }

    for (const c of COLOR_ORDER) {
      if (LUDO_COLOR_META[c].homeLane.some(([r, cl]) => r === row && cl === col)) {
        return { kind: "homelane" as const, color: c };
      }
    }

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

  const isSplit = variant === "split";
  const currentBet = currentGame.betCredits || 0;
  const currentPot = currentGame.potCredits || currentBet * currentGame.players.length;

  const ludoContent = (
    <div
      className={
        isSplit
          ? "flex h-full min-h-0 w-full flex-col overflow-hidden bg-gradient-to-b from-[#1E0812] via-[#13050C] to-[#0B0207] text-white"
          : "flex h-[100dvh] w-screen flex-col overflow-hidden bg-gradient-to-b from-[#1E0812] via-[#13050C] to-[#0B0207] text-white"
      }
    >
      {/* Top Bar */}
      <div
        className={`flex shrink-0 items-center justify-between gap-2 border-b border-[#E2B257]/25 bg-black/55 ${
          isSplit ? "px-3 py-2" : "px-3 py-2.5 sm:px-5"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-amber-100 hover:bg-white/20"
            aria-label={isSplit ? "Close Split Ludo" : "Back"}
          >
            {isSplit ? <X className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display truncate text-sm font-black text-white sm:text-base">
                Royal Ludo 3D
              </span>
              {currentPot > 0 && (
                <span className="rounded-md border border-amber-300/45 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-[#FDE047]">
                  Pot {currentPot.toLocaleString()}
                </span>
              )}
            </div>
            <p className="truncate text-[10px] text-amber-100/70">
              {mode === "room" && activeRoom
                ? `Room Split Table · ${activeRoom.title}`
                : "Solo Mode · Wallet Udan Coins"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Unified Wallet Udan Coins Balance Chip */}
          <button
            type="button"
            onClick={() => onOpenWallet?.()}
            className="inline-flex items-center gap-1 rounded-xl border border-[#FDE047]/45 bg-[#2A111B] px-2.5 py-1.5 text-[11px] font-black text-[#FDE047] hover:bg-[#3A1725]"
            title="Wallet · Udan Coins"
          >
            <Coins className="h-3.5 w-3.5" />
            <span className="font-mono-tabular">{effectiveCredits.toLocaleString()}</span>
            {onOpenWallet && <Wallet className="ml-0.5 h-3 w-3 opacity-80" />}
          </button>
          <button
            type="button"
            onClick={() => setIs3DView((v) => !v)}
            className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2 text-[10px] font-black transition-colors ${
              is3DView
                ? "border-[#FDE047]/65 bg-[#FDE047]/20 text-[#FDE047]"
                : "border-white/15 bg-white/8 text-amber-100/80"
            }`}
          >
            <Box className="h-3 w-3" />
            <span>{is3DView ? "3D" : "2D"}</span>
          </button>
          <button
            type="button"
            onClick={() => setSfxMuted((m) => !m)}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-amber-200 hover:bg-white/15"
            aria-label="Toggle Sound"
          >
            {sfxMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Scrollable Center Arena */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5 sm:px-5">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-2.5">
          {/* Mode Switch + Setup Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 px-2.5 py-2">
            {canUseRoomTable ? (
              <div className="inline-flex rounded-xl border border-white/12 bg-black/50 p-0.5">
                <button
                  type="button"
                  onClick={() => setMode("room")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                    mode === "room"
                      ? "bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-[#1E0B0E]"
                      : "text-amber-100/80"
                  }`}
                >
                  <Users className="h-3 w-3" />
                  <span>Room</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode("solo")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                    mode === "solo"
                      ? "bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-[#1E0B0E]"
                      : "text-amber-100/80"
                  }`}
                >
                  <Bot className="h-3 w-3" />
                  <span>Solo Bots</span>
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#FDE047]">
                <Bot className="h-3.5 w-3.5" />
                <span>Play vs Smart Bots</span>
              </div>
            )}

            {mode === "solo" ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {([2, 3, 4] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => handleResetSoloToLobby(cnt, soloBetCredits)}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-extrabold ${
                      soloPlayerCount === cnt
                        ? "border-[#FDE047] bg-[#FDE047]/20 text-[#FDE047]"
                        : "border-white/15 bg-white/5 text-amber-100/80"
                    }`}
                  >
                    {cnt}P
                  </button>
                ))}
                {soloGame.phase === "lobby" ? (
                  <button
                    type="button"
                    disabled={startingSolo}
                    onClick={() => void handleStartSoloMatch(soloPlayerCount, soloBetCredits)}
                    className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#FDE047] to-[#D99B26] px-3 py-1 text-[11px] font-black text-[#1E0B0E] disabled:opacity-50"
                  >
                    <Play className="h-3 w-3" />
                    <span>{startingSolo ? "Starting..." : "Start Ludo"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleResetSoloToLobby(soloPlayerCount, soloBetCredits)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-bold text-amber-100"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>New Setup</span>
                  </button>
                )}
              </div>
            ) : (
              activeRoom &&
              sendWsMessage && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {currentGame.phase === "lobby" && !amISeatedInRoom && currentGame.players.length < 4 && (
                    <button
                      type="button"
                      onClick={() => sendWsMessage({ type: "ludo_join", roomId: activeRoom.roomId })}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-extrabold text-white"
                    >
                      <Play className="h-3 w-3" />
                      <span>Join</span>
                    </button>
                  )}
                  {currentGame.phase === "lobby" && currentGame.players.length < 4 && (
                    <button
                      type="button"
                      onClick={() => sendWsMessage({ type: "ludo_add_bot", roomId: activeRoom.roomId })}
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-900/40 px-2.5 py-1 text-[11px] font-extrabold text-sky-200 hover:bg-sky-800/60"
                    >
                      <Bot className="h-3 w-3" />
                      <span>+ Bot</span>
                    </button>
                  )}
                  {currentGame.phase === "lobby" && currentGame.players.length < 4 && (
                    <button
                      type="button"
                      onClick={() => setShowInviteDrawer((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold ${
                        showInviteDrawer
                          ? "border-[#FDE047] bg-[#FDE047]/20 text-[#FDE047]"
                          : "border-amber-300/35 bg-amber-900/35 text-amber-100"
                      }`}
                    >
                      <UserPlus className="h-3 w-3" />
                      <span>Invite ({roomInvitableViewers.length})</span>
                    </button>
                  )}
                  {currentGame.phase === "lobby" && amISeatedInRoom && (
                    <button
                      type="button"
                      onClick={() => sendWsMessage({ type: "ludo_leave", roomId: activeRoom.roomId })}
                      className="rounded-lg border border-rose-400/45 bg-rose-950/60 px-2 py-1 text-[11px] font-bold text-rose-200"
                    >
                      Leave
                    </button>
                  )}
                  {currentGame.phase === "lobby" &&
                    currentGame.players.length >= 2 &&
                    (amISeatedInRoom || isHost) && (
                      <button
                        type="button"
                        onClick={() => sendWsMessage({ type: "ludo_start", roomId: activeRoom.roomId })}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#FDE047] px-3 py-1 text-[11px] font-black text-[#1E0B0E]"
                      >
                        <Play className="h-3 w-3" />
                        <span>Start</span>
                      </button>
                    )}
                  {(isHost || amISeatedInRoom) && currentGame.phase !== "lobby" && (
                    <button
                      type="button"
                      onClick={() => sendWsMessage({ type: "ludo_reset", roomId: activeRoom.roomId })}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-bold text-amber-100"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              )
            )}
          </div>

          {/* Coin Bet Selector Strip in Lobby (Wallet · Udan Coins) */}
          {currentGame.phase === "lobby" && (
            <div className="rounded-2xl border border-[#E2B257]/30 bg-black/40 p-2.5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#FDE047]">
                  <Coins className="h-3.5 w-3.5" />
                  <span>Bet Per Player (Wallet · Udan Coins)</span>
                </span>
                <span className="text-[10px] font-bold text-emerald-300">
                  Winner Pot:{" "}
                  {(
                    (mode === "solo" ? soloBetCredits : currentBet) *
                    Math.max(2, currentGame.players.length)
                  ).toLocaleString()}{" "}
                  Coins
                </span>
              </div>
              {!effectiveCanPlayCoinGames && (
                <div className="mb-2 flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-950/50 px-2.5 py-1.5 text-[10px] font-bold text-amber-200">
                  <Lock className="h-3 w-3 shrink-0 text-amber-300" />
                  <span>Paid Coin stakes are paused for public users (Admin Trial Only). Free practice is open.</span>
                </div>
              )}
              <div className="flex flex-wrap gap-1.5">
                {LUDO_BET_OPTIONS.map((opt) => {
                  const selected =
                    mode === "solo" ? soloBetCredits === opt.amount : currentBet === opt.amount;
                  const canEditRoomBet = mode === "room" && (isHost || isTableCreator);
                  const blockedByService = opt.amount > 0 && !effectiveCanPlayCoinGames;
                  return (
                    <button
                      key={opt.amount}
                      type="button"
                      disabled={blockedByService || (mode === "room" && !canEditRoomBet)}
                      onClick={() => {
                        setBetError("");
                        if (blockedByService) return;
                        if (mode === "solo") {
                          handleResetSoloToLobby(soloPlayerCount, opt.amount);
                        } else if (activeRoom && sendWsMessage && canEditRoomBet) {
                          sendWsMessage({
                            type: "ludo_set_bet",
                            roomId: activeRoom.roomId,
                            betCredits: opt.amount,
                          });
                        }
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-black transition-all ${
                        selected
                          ? "border-[#FDE047] bg-[#FDE047] text-[#1E0B0E]"
                          : "border-white/15 bg-white/8 text-amber-100 hover:bg-white/15 disabled:opacity-40"
                      }`}
                    >
                      {opt.amount === 0 ? "Free" : `🪙 ${opt.label}`}
                    </button>
                  );
                })}
              </div>
              {betError && (
                <p className="mt-1.5 text-[11px] font-bold text-rose-300">{betError}</p>
              )}
            </div>
          )}

          {/* Room Player Invite Picker Drawer */}
          {mode === "room" && currentGame.phase === "lobby" && showInviteDrawer && activeRoom && sendWsMessage && (
            <div className="rounded-2xl border border-amber-300/35 bg-[#240B16]/90 p-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-[#FDE047]">
                  Invite Room Players to Ludo Table
                </span>
                <button
                  type="button"
                  onClick={() => setShowInviteDrawer(false)}
                  className="text-[10px] font-bold text-amber-200/75 hover:text-white"
                >
                  Hide
                </button>
              </div>
              {roomInvitableViewers.length === 0 ? (
                <p className="text-[11px] text-amber-100/75">
                  No unseated room viewers right now — tap &ldquo;+ Bot&rdquo; above to play instantly with Bots!
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {roomInvitableViewers.map((viewer) => (
                    <button
                      key={viewer.partyId}
                      type="button"
                      onClick={() =>
                        sendWsMessage({
                          type: "ludo_invite",
                          roomId: activeRoom.roomId,
                          targetPartyId: viewer.partyId,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-600/40"
                    >
                      <PartyAvatar dp={viewer.dp} name={viewer.name} size="xs" />
                      <span className="max-w-[92px] truncate">{viewer.name}</span>
                      <span className="rounded bg-[#FDE047] px-1.5 py-0.5 text-[9px] font-black text-[#1E0B0E]">
                        Invite
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Live Status Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2B257]/30 bg-black/45 px-3 py-1.5 text-xs">
            <span className="font-bold text-amber-100">{currentGame.lastEvent}</span>
            {currentPlayer && (
              <span
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-extrabold text-white ${
                  COLOR_STYLES[currentPlayer.color].badgeBg
                }`}
              >
                {isMyTurn ? "YOUR TURN" : `${currentPlayer.name.split(" ")[0]}'s Turn`}
              </span>
            )}
          </div>

          {/* Winner Banner */}
          {winnerPlayer && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#FDE047] bg-gradient-to-r from-[#581C1C] via-[#92400E] to-[#4C1D95] px-3.5 py-2.5 shadow-lg">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-5 w-5 shrink-0 text-[#FDE047]" />
                <div>
                  <p className="text-xs font-black text-[#FEF08A] sm:text-sm">
                    🏆 {winnerPlayer.name} Won{" "}
                    {currentPot > 0 ? `${currentPot.toLocaleString()} Coins!` : "the Match!"}
                  </p>
                  <p className="text-[10px] text-amber-100">
                    All 4 {COLOR_STYLES[winnerPlayer.color].name} gotis reached Home!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (mode === "room" && activeRoom && sendWsMessage) {
                    sendWsMessage({ type: "ludo_reset", roomId: activeRoom.roomId });
                  } else {
                    handleResetSoloToLobby(soloPlayerCount, soloBetCredits);
                  }
                }}
                className="shrink-0 rounded-xl bg-[#FDE047] px-3 py-1.5 text-[11px] font-black text-[#1E0B0E]"
              >
                Play Again
              </button>
            </div>
          )}

          {/* Royal 3D Tabletop 15x15 Ludo Board */}
          <div
            className={`mx-auto w-full ${isSplit ? "max-w-[335px]" : "max-w-[408px]"} py-0.5`}
            style={{ perspective: "940px" }}
          >
            <div
              style={{
                transform: is3DView
                  ? "rotateX(13deg) scale(0.98)"
                  : "rotateX(0deg) scale(1)",
                transformStyle: "preserve-3d",
              }}
              className="relative aspect-square w-full overflow-hidden rounded-[22px] border-t-[5px] border-x-[6px] border-b-[13px] border-[#4A220E] bg-[#FFFDF8] p-[3px] ring-2 ring-[#E2B257]/85 shadow-[0_24px_45px_rgba(0,0,0,0.82),0_0_24px_rgba(226,178,87,0.2)] transition-transform duration-300 select-none"
            >
              <div className="relative h-full w-full overflow-hidden rounded-[15px] border border-[#D4A85B] bg-[#FFFDF8] shadow-inner">
                {/* 15x15 Grid Tracks */}
                <div className="grid h-full w-full grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-[repeat(15,minmax(0,1fr))]">
                  {Array.from({ length: 15 * 15 }, (_, idx) => {
                    const row = Math.floor(idx / 15);
                    const col = idx % 15;
                    const meta = getCellMeta(row, col);
                    if (meta.kind === "covered") {
                      return <div key={idx} className="pointer-events-none" />;
                    }
                    let bgStyle = "#FFFDF8";
                    let starColor = "#9CA3AF";
                    if (meta.kind === "homelane") {
                      const s = COLOR_STYLES[meta.color];
                      bgStyle = `linear-gradient(155deg, ${s.highlight}55 0%, ${s.fill} 55%, ${s.dark} 100%)`;
                    } else if (meta.startColor) {
                      const s = COLOR_STYLES[meta.startColor];
                      bgStyle = `linear-gradient(155deg, ${s.highlight}44 0%, ${s.fill} 60%, ${s.dark} 100%)`;
                      starColor = "#FFFFFF";
                    } else if (meta.isStar) {
                      bgStyle = "linear-gradient(155deg, #FEF3C7 0%, #F5E1B0 100%)";
                      starColor = "#92400E";
                    } else {
                      bgStyle = "linear-gradient(180deg, #FFFFFF 0%, #F6EFE2 100%)";
                    }
                    return (
                      <div
                        key={idx}
                        style={{ background: bgStyle }}
                        className="relative flex items-center justify-center border-[0.5px] border-stone-400/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.65),inset_0_-1px_1px_rgba(0,0,0,0.12)]"
                      >
                        {meta.isStar && (
                          <Star
                            style={{ color: starColor }}
                            className="h-3 w-3 opacity-90 drop-shadow-sm sm:h-3.5 sm:w-3.5"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* 4 Sculpted 3D Corner Yards */}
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
                      style={{
                        background: `linear-gradient(145deg, ${style.highlight}35 0%, ${style.fill} 55%, ${style.dark} 100%)`,
                      }}
                      className={`absolute ${pos} h-[40%] w-[40%] border border-stone-900/45 p-[7%] shadow-[inset_0_2px_4px_rgba(255,255,255,0.28),inset_0_-3px_6px_rgba(0,0,0,0.35)] ${
                        isActiveTurn ? "ring-4 ring-inset ring-[#FDE047]" : ""
                      }`}
                    >
                      <div className="relative flex h-full w-full flex-col items-center justify-center rounded-2xl border-2 border-amber-200/75 bg-gradient-to-b from-[#FFFDF9] to-[#F4E9D2] p-2 shadow-[inset_0_4px_10px_rgba(0,0,0,0.22),0_4px_10px_rgba(0,0,0,0.28)]">
                        <div className="grid h-full w-full grid-cols-2 grid-rows-2 place-items-center gap-2">
                          {[0, 1, 2, 3].map((slot) => (
                            <div
                              key={slot}
                              style={{
                                background: `radial-gradient(circle at 35% 30%, #FFFFFF 0%, ${style.light} 48%, ${style.fill}44 100%)`,
                                borderColor: style.fill,
                              }}
                              className="h-[74%] w-[74%] rounded-full border-2 shadow-[inset_0_3px_5px_rgba(0,0,0,0.28),0_1px_2px_rgba(255,255,255,0.85)]"
                            />
                          ))}
                        </div>
                        {pl && (
                          <span
                            style={{ backgroundColor: style.fill }}
                            className="absolute -bottom-2 max-w-[94%] truncate rounded-md border border-white/60 px-2 py-0.5 text-[8.5px] font-black text-white shadow-md"
                          >
                            {pl.isBot ? `🤖 ${pl.name.split(" ")[0]}` : pl.name.split(" ")[0]}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Center 3x3 Faceted 3D Crown Goal */}
                <div className="pointer-events-none absolute top-[40%] left-[40%] h-[20%] w-[20%] border border-stone-800/60 bg-white shadow-[inset_0_0_8px_rgba(0,0,0,0.35)]">
                  <svg viewBox="0 0 100 100" className="h-full w-full">
                    <defs>
                      <linearGradient id="ludo3dRed" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={COLOR_STYLES.red.highlight} />
                        <stop offset="55%" stopColor={COLOR_STYLES.red.fill} />
                        <stop offset="100%" stopColor={COLOR_STYLES.red.dark} />
                      </linearGradient>
                      <linearGradient id="ludo3dGreen" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={COLOR_STYLES.green.highlight} />
                        <stop offset="55%" stopColor={COLOR_STYLES.green.fill} />
                        <stop offset="100%" stopColor={COLOR_STYLES.green.dark} />
                      </linearGradient>
                      <linearGradient id="ludo3dYellow" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={COLOR_STYLES.yellow.highlight} />
                        <stop offset="55%" stopColor={COLOR_STYLES.yellow.fill} />
                        <stop offset="100%" stopColor={COLOR_STYLES.yellow.dark} />
                      </linearGradient>
                      <linearGradient id="ludo3dBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={COLOR_STYLES.blue.highlight} />
                        <stop offset="55%" stopColor={COLOR_STYLES.blue.fill} />
                        <stop offset="100%" stopColor={COLOR_STYLES.blue.dark} />
                      </linearGradient>
                    </defs>
                    <polygon points="0,0 50,50 0,100" fill="url(#ludo3dRed)" />
                    <polygon points="0,0 100,0 50,50" fill="url(#ludo3dGreen)" />
                    <polygon points="100,0 100,100 50,50" fill="url(#ludo3dYellow)" />
                    <polygon points="0,100 100,100 50,50" fill="url(#ludo3dBlue)" />
                    <line x1="0" y1="0" x2="100" y2="100" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
                    <line x1="100" y1="0" x2="0" y2="100" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
                    <circle cx="50" cy="50" r="20" fill="#180810" stroke="#FDE047" strokeWidth="3.5" />
                  </svg>
                  <Crown className="absolute top-1/2 left-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 text-[#FDE047] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                </div>

                {/* Sculpted 3D Teardrop Goti Pawns */}
                {Array.from(boardTokensByCoord.values()).map((stack) =>
                  stack.map((item, sIdx) => {
                    const spreadRadius = stack.length > 1 ? 1.25 : 0;
                    const angle = (sIdx / Math.max(1, stack.length)) * Math.PI * 2;
                    const leftPct = ((item.col + 0.5) / 15) * 100 + Math.cos(angle) * spreadRadius;
                    const topPct = ((item.row + 0.5) / 15) * 100 + Math.sin(angle) * spreadRadius;
                    const scaleFactor = stack.length > 1 ? 0.85 : 1.04;
                    return (
                      <button
                        key={`${item.player.color}-${item.tokenIndex}`}
                        type="button"
                        disabled={!item.isMovable}
                        onClick={() => handleMoveToken(item.tokenIndex)}
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          transform: `translate(-50%, -62%) scale(${scaleFactor})`,
                        }}
                        aria-label={`${item.player.color} token ${item.tokenIndex + 1}`}
                        className={`absolute z-20 flex h-[6.8%] w-[5.8%] items-center justify-center transition-all duration-200 ${
                          item.isMovable
                            ? "z-30 cursor-pointer animate-bounce hover:scale-125"
                            : "cursor-default"
                        }`}
                      >
                        <SculptedGotiSvg color={item.player.color} movable={item.isMovable} />
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Seated Players Strip */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {currentGame.players.length === 0 ? (
              <div className="col-span-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center text-xs text-amber-100/80">
                No players yet — tap &ldquo;Join&rdquo; or &ldquo;+ Bot&rdquo; above!
              </div>
            ) : (
              currentGame.players.map((pl) => {
                const active = currentPlayer?.partyId === pl.partyId;
                const style = COLOR_STYLES[pl.color];
                return (
                  <div
                    key={pl.partyId}
                    className={`flex items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5 ${
                      active
                        ? "border-[#FDE047] bg-[#2D111C] shadow-[0_0_12px_rgba(253,224,71,0.3)]"
                        : "border-white/12 bg-black/40"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        style={{ backgroundColor: style.fill }}
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white"
                      />
                      <PartyAvatar dp={pl.dp} name={pl.name} size="xs" />
                      <span className="truncate text-[11px] font-extrabold text-white">
                        {pl.name.split(" ")[0]}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="font-mono-tabular text-[10px] font-bold text-[#FDE047]">
                        🏠{pl.finishedCount}/4
                      </span>
                      {mode === "room" &&
                        currentGame.phase === "lobby" &&
                        pl.isBot &&
                        activeRoom &&
                        sendWsMessage && (
                          <button
                            type="button"
                            onClick={() =>
                              sendWsMessage({
                                type: "ludo_remove_bot",
                                roomId: activeRoom.roomId,
                                botPartyId: pl.partyId,
                              })
                            }
                            className="flex h-4 w-4 items-center justify-center rounded bg-rose-500/30 text-[10px] font-black text-rose-200 hover:bg-rose-500"
                            title="Remove Bot"
                          >
                            ×
                          </button>
                        )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Sticky Bottom 3D Dice + TAP Dock */}
      <div className="shrink-0 border-t border-[#E2B257]/35 bg-gradient-to-r from-[#240B16] via-[#17060E] to-[#240B16] px-3 py-2 sm:px-5">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <TactileDiceButton
            value={currentGame.diceValue}
            rolling={rollingAnim}
            canRoll={canRollNow}
            onRoll={handleRollDice}
            compact={isSplit}
          />
          <button
            type="button"
            disabled={!canRollNow}
            onClick={handleRollDice}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl border border-amber-200/70 border-b-[4px] border-b-[#925E12] bg-gradient-to-b from-[#FEF08A] via-[#F5B942] to-[#C8841E] px-4 text-sm font-black tracking-wide text-[#1E0B0E] shadow-lg transition-all hover:brightness-105 active:translate-y-0.5 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
              isSplit ? "min-h-[44px]" : "min-h-[52px]"
            }`}
          >
            <Dices className="h-4 w-4 shrink-0" />
            <span>
              {currentGame.phase === "lobby"
                ? mode === "solo"
                  ? "Tap Start Ludo Above"
                  : "Waiting to Start"
                : currentGame.phase === "finished"
                  ? "Match Finished"
                  : !isMyTurn
                    ? `${currentPlayer?.name.split(" ")[0] || "Opponent"}'s Turn...`
                    : currentGame.hasRolled
                      ? `Tap Glowing Goti (${currentGame.diceValue})`
                      : "TAP OR TOUCH DICE"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  if (isSplit) {
    return ludoContent;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[185] overflow-hidden"
    >
      {ludoContent}
    </motion.div>
  );
}
