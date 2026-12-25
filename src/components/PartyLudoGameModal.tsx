import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  Bot,
  Box,
  Check,
  Coins,
  Copy,
  Crown,
  Dices,
  KeyRound,
  Lock,
  Maximize2,
  Play,
  RotateCcw,
  Share2,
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

export interface PartyLudoGameModalProps {
  profile: PartyUserProfile;
  activeRoom?: PartyRoomSnapshot | null;
  privateLudoGame?: PartyLudoGameState | null;
  ludoCodeError?: string;
  onClearLudoCodeError?: () => void;
  defaultMode?: "solo" | "room";
  variant?: "fullpage" | "split";
  walletCredits?: number;
  canPlayCoinGames?: boolean;
  onOpenWallet?: () => void;
  onWalletCreditsChange?: (credits: number) => void;
  sendWsMessage?: (payload: Record<string, unknown>) => void;
  onExpandFull?: () => void;
  onClose: () => void;
}

type SetupTab = "quick" | "create" | "join";
type MatchSource = "solo" | "code" | "room";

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
    border: string;
    glow: string;
    text: string;
    yardGrad: string;
  }
> = {
  red: {
    name: "Ruby Red",
    fill: "#E11D48",
    dark: "#881337",
    highlight: "#FDA4AF",
    light: "#FFE4E6",
    border: "#FB7185",
    glow: "rgba(244,63,94,0.6)",
    text: "text-rose-200",
    yardGrad: "linear-gradient(145deg, #FB7185 0%, #E11D48 48%, #9F1239 100%)",
  },
  green: {
    name: "Emerald",
    fill: "#10B981",
    dark: "#064E3B",
    highlight: "#6EE7B7",
    light: "#D1FAE5",
    border: "#34D399",
    glow: "rgba(16,185,129,0.6)",
    text: "text-emerald-200",
    yardGrad: "linear-gradient(145deg, #34D399 0%, #059669 48%, #064E3B 100%)",
  },
  yellow: {
    name: "Royal Gold",
    fill: "#F59E0B",
    dark: "#78350F",
    highlight: "#FDE68A",
    light: "#FEF3C7",
    border: "#FBBF24",
    glow: "rgba(245,158,11,0.65)",
    text: "text-amber-200",
    yardGrad: "linear-gradient(145deg, #FCD34D 0%, #D97706 50%, #78350F 100%)",
  },
  blue: {
    name: "Sapphire",
    fill: "#2563EB",
    dark: "#1E3A8A",
    highlight: "#93C5FD",
    light: "#DBEAFE",
    border: "#60A5FA",
    glow: "rgba(59,130,246,0.6)",
    text: "text-blue-200",
    yardGrad: "linear-gradient(145deg, #60A5FA 0%, #2563EB 48%, #1E3A8A 100%)",
  },
};

const DICE_PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function createSoloLudoMatch(
  profile: PartyUserProfile,
  playerCount: 2 | 4,
  betCredits = 0
): PartyLudoGameState {
  const chosenColors: PartyLudoColor[] =
    playerCount === 2 ? ["red", "yellow"] : ["red", "green", "yellow", "blue"];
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
  return {
    phase: "playing",
    players,
    turnIndex: 0,
    diceValue: null,
    hasRolled: false,
    consecutiveSixes: 0,
    winnerPartyId: null,
    winnerName: null,
    betCredits,
    potCredits: betCredits * players.length,
    payoutSettled: false,
    maxPlayers: playerCount,
    lastEvent: `${profile.name || "You"}'s turn`,
    updatedAtMs: Date.now(),
  };
}

function formatCoinsShort(amount: number): string {
  if (amount <= 0) return "Free";
  if (amount >= 1000) {
    const k = amount / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return amount.toLocaleString("en-IN");
}

function getStepCoords(
  color: PartyLudoColor,
  fromProg: number,
  toProg: number,
  tokenIndex: number
): [number, number][] {
  if (fromProg === toProg) return [];
  if (toProg === -1) {
    // Captured back to home yard
    return [getTokenBoardCoord(color, -1, tokenIndex)];
  }
  if (fromProg === -1 && toProg === 0) {
    // Hop out of yard onto starting tile
    return [getTokenBoardCoord(color, 0, tokenIndex)];
  }
  const coords: [number, number][] = [];
  if (toProg > fromProg) {
    for (let p = fromProg + 1; p <= toProg; p++) {
      coords.push(getTokenBoardCoord(color, p, tokenIndex));
    }
  } else {
    coords.push(getTokenBoardCoord(color, toProg, tokenIndex));
  }
  return coords;
}

/** Realistic sculpted 3D teardrop pawn ("goti") with glossy radial shading & dynamic shadow */
function SculptedGotiSvg({
  color,
  movable,
  hopPhase,
}: {
  color: PartyLudoColor;
  movable: boolean;
  hopPhase: boolean;
}) {
  const s = COLOR_STYLES[color];
  const gradId = `goti3d-${color}`;
  const rimId = `gotiRim-${color}`;
  return (
    <svg
      viewBox="0 0 44 54"
      className={`h-full w-full overflow-visible ${
        movable ? "drop-shadow-[0_0_9px_rgba(253,224,71,0.98)]" : ""
      }`}
    >
      <defs>
        <radialGradient id={gradId} cx="34%" cy="26%" r="74%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="20%" stopColor={s.highlight} />
          <stop offset="60%" stopColor={s.fill} />
          <stop offset="100%" stopColor={s.dark} />
        </radialGradient>
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFF7ED" />
          <stop offset="50%" stopColor="#D6D3D1" />
          <stop offset="100%" stopColor="#FFF7ED" />
        </linearGradient>
      </defs>
      {/* Dynamic ground shadow scales down & fades when pawn leaps upward */}
      <ellipse
        cx="22"
        cy="47.5"
        rx={hopPhase ? 10.5 : 13.5}
        ry={hopPhase ? 2.6 : 4.2}
        fill={hopPhase ? "rgba(0,0,0,0.28)" : "rgba(0,0,0,0.5)"}
        style={{ transition: "all 90ms ease-out" }}
      />
      {/* 3D stepped pedestal base */}
      <ellipse
        cx="22"
        cy="42"
        rx="13.2"
        ry="5.8"
        fill={s.dark}
        stroke={`url(#${rimId})`}
        strokeWidth="1.5"
      />
      <ellipse
        cx="22"
        cy="39.5"
        rx="10.4"
        ry="4.2"
        fill={s.fill}
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="0.9"
      />
      {/* Sculpted glossy teardrop cone */}
      <path
        d="M22 8.5 C14.5 17, 10.5 28, 12.2 37 C13.5 41.2, 30.5 41.2, 31.8 37 C33.5 28, 29.5 17, 22 8.5 Z"
        fill={`url(#${gradId})`}
        stroke="#FFFFFF"
        strokeWidth="1.4"
      />
      {/* Metallic ivory neck collar */}
      <ellipse
        cx="22"
        cy="19"
        rx="5.4"
        ry="1.8"
        fill="rgba(255,255,255,0.65)"
        stroke={s.dark}
        strokeWidth="0.6"
      />
      {/* Glossy crown head sphere */}
      <circle
        cx="22"
        cy="12.5"
        r="7.8"
        fill={`url(#${gradId})`}
        stroke="#FFFFFF"
        strokeWidth="1.5"
      />
      {/* Sharp specular reflection */}
      <ellipse cx="19.2" cy="9.6" rx="2.7" ry="1.8" fill="#FFFFFF" opacity="0.92" />
      <circle cx="25.2" cy="14.2" r="1.1" fill="#FFFFFF" opacity="0.45" />
    </svg>
  );
}

/** Tactile 3D ivory dice cube with crimson 1/6 pips and realistic tumble */
function TactileDiceCube({
  value,
  rolling,
  canRoll,
  accentColor,
  onRoll,
  compact = false,
}: {
  value: number | null;
  rolling: boolean;
  canRoll: boolean;
  accentColor: PartyLudoColor;
  onRoll: () => void;
  compact?: boolean;
}) {
  const shown = value && value >= 1 && value <= 6 ? value : 6;
  const pips = DICE_PIPS[shown] || DICE_PIPS[6];
  const isCrimsonPip = shown === 1 || shown === 6;
  const accent = COLOR_STYLES[accentColor];

  return (
    <motion.button
      type="button"
      onClick={onRoll}
      disabled={!canRoll || rolling}
      whileTap={canRoll && !rolling ? { scale: 0.9 } : undefined}
      animate={
        rolling
          ? {
              rotate: [0, 140, 290, 460, 620, 720],
              scale: [1, 1.18, 0.94, 1.14, 0.98, 1],
              y: [0, -10, -2, -8, -1, 0],
            }
          : canRoll
            ? { y: [0, -2.5, 0] }
            : { y: 0, rotate: 0, scale: 1 }
      }
      transition={
        rolling
          ? { duration: 0.56, ease: "easeInOut" }
          : canRoll
            ? { duration: 1.5, repeat: Infinity, ease: "easeInOut" }
            : { duration: 0.18 }
      }
      aria-label={canRoll ? "Roll Ludo dice" : `Dice shows ${shown}`}
      className={`relative grid shrink-0 place-items-center rounded-[14px] border-2 bg-gradient-to-br from-[#FFFFFF] via-[#F5F2EA] to-[#D6CEC0] transition-shadow ${
        compact ? "h-12 w-12" : "h-14 w-14"
      } ${
        canRoll
          ? "cursor-pointer border-[#FDE047] shadow-[0_6px_0_#A8A29E,0_10px_24px_rgba(250,204,21,0.45)]"
          : "cursor-default border-[#E7E5E4]/80 opacity-90 shadow-[0_4px_0_#78716C,0_6px_14px_rgba(0,0,0,0.4)]"
      }`}
      style={{
        boxShadow: canRoll
          ? `0 6px 0 #9CA3AF, 0 0 22px ${accent.glow}`
          : undefined,
      }}
    >
      {/* Subtle concave inner bevel */}
      <div className="pointer-events-none absolute inset-[3px] rounded-[10px] border border-white/80 bg-gradient-to-br from-white/70 via-transparent to-black/10" />
      <div className={`relative z-10 grid grid-cols-3 grid-rows-3 ${compact ? "h-8 w-8 gap-0.5" : "h-9.5 w-9.5 gap-0.5"}`}>
        {Array.from({ length: 9 }).map((_, idx) => {
          const active = pips.includes(idx);
          return (
            <span key={idx} className="grid place-items-center">
              {active && (
                <span
                  className={`rounded-full shadow-[inset_0_1.5px_2px_rgba(0,0,0,0.55)] ${
                    compact ? "h-2 w-2" : "h-2.5 w-2.5"
                  } ${
                    isCrimsonPip
                      ? "bg-gradient-to-br from-[#FB7185] via-[#DC2626] to-[#7F1D1D]"
                      : "bg-gradient-to-br from-[#334155] via-[#0F172A] to-[#020617]"
                  }`}
                />
              )}
            </span>
          );
        })}
      </div>
    </motion.button>
  );
}

/** Compact player DP + Name + 4 home progress pips hugging each board corner */
function CornerPlayerPod({
  player,
  color,
  isTurn,
  isMe,
  hasRolled,
  alignRight = false,
  compact = false,
}: {
  player: PartyLudoPlayerState | undefined;
  color: PartyLudoColor;
  isTurn: boolean;
  isMe: boolean;
  hasRolled: boolean;
  alignRight?: boolean;
  compact?: boolean;
}) {
  const s = COLOR_STYLES[color];
  if (!player) {
    return (
      <div
        className={`flex items-center gap-1.5 rounded-xl border border-white/8 bg-black/25 px-2 py-1 opacity-45 ${
          alignRight ? "flex-row-reverse text-right" : ""
        }`}
      >
        <div className="h-7 w-7 rounded-full border border-dashed border-white/25 bg-white/5" />
        <span className="text-[10px] font-semibold text-white/45">Empty</span>
      </div>
    );
  }

  const label = isMe ? `${player.name.split(" ")[0]} (You)` : player.name.split(" ")[0];
  const cue = isTurn ? (hasRolled ? "MOVE" : "ROLL") : null;

  return (
    <div
      className={`relative flex max-w-[48%] items-center gap-2 rounded-2xl border px-2 py-1 transition-all duration-200 ${
        alignRight ? "flex-row-reverse text-right" : ""
      } ${
        isTurn
          ? "border-[#FDE047] bg-[#24130D]/95 shadow-[0_0_18px_rgba(253,224,71,0.38)]"
          : "border-white/12 bg-[#160B09]/80"
      }`}
    >
      <div
        className={`relative shrink-0 rounded-full p-[2px] ${
          isTurn ? "animate-pulse" : ""
        }`}
        style={{ background: s.yardGrad }}
      >
        <PartyAvatar
          dp={player.dp}
          name={player.name}
          size={compact ? "xs" : "sm"}
        />
        {player.isBot && (
          <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-black bg-[#0F172A] text-[#FDE047]">
            <Bot className="h-2 w-2" />
          </span>
        )}
      </div>

      <div className={`min-w-0 flex-1 ${alignRight ? "items-end" : "items-start"} flex flex-col`}>
        <div className={`flex w-full items-center gap-1 ${alignRight ? "flex-row-reverse" : ""}`}>
          <span className="truncate text-[11px] font-extrabold leading-tight text-[#FFF7ED]">
            {label}
          </span>
        </div>
        <div className={`mt-1 flex items-center gap-1 ${alignRight ? "flex-row-reverse" : ""}`}>
          {[0, 1, 2, 3].map((pip) => {
            const done = pip < player.finishedCount;
            return (
              <span
                key={pip}
                className="h-1.5 w-1.5 rounded-full border transition-all"
                style={{
                  backgroundColor: done ? s.fill : "rgba(255,255,255,0.12)",
                  borderColor: done ? "#FFFFFF" : "rgba(255,255,255,0.22)",
                }}
              />
            );
          })}
          {cue && (
            <span
              className="ml-1 text-[9px] font-black tracking-wider text-[#FDE047]"
            >
              {cue}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function PartyLudoGameModal({
  profile,
  activeRoom,
  privateLudoGame = null,
  ludoCodeError = "",
  onClearLudoCodeError,
  defaultMode = "solo",
  variant = "fullpage",
  walletCredits,
  canPlayCoinGames = true,
  onOpenWallet,
  onWalletCreditsChange,
  sendWsMessage,
  onExpandFull,
  onClose,
}: PartyLudoGameModalProps) {
  const isSplit = variant === "split";
  const hasRoomContext = Boolean(activeRoom && sendWsMessage);

  // Setup lobby preferences (shown BEFORE any board opens)
  const [setupTab, setSetupTab] = useState<SetupTab>(
    defaultMode === "room" && hasRoomContext ? "create" : "quick"
  );
  const [playerCount, setPlayerCount] = useState<2 | 4>(4);
  const [selectedBet, setSelectedBet] = useState<number>(0);
  const [joinCodeInput, setJoinCodeInput] = useState<string>("");
  const [localError, setLocalError] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState(false);

  // Active match state source
  const [matchSource, setMatchSource] = useState<MatchSource | null>(() => {
    if (privateLudoGame && privateLudoGame.players.some((p) => p.partyId === profile.partyId)) {
      return "code";
    }
    if (
      defaultMode === "room" &&
      activeRoom?.ludoGame &&
      activeRoom.ludoGame.players.some((p) => p.partyId === profile.partyId)
    ) {
      return "room";
    }
    return null;
  });

  // Solo match state (client-side vs smart bots + real server wallet stake/settlement)
  const [soloGame, setSoloGame] = useState<PartyLudoGameState | null>(null);
  const [soloMatchToken, setSoloMatchToken] = useState<string | null>(null);
  const [soloStarting, setSoloStarting] = useState(false);
  const soloSettledRef = useRef<string | null>(null);

  // Shared UI toggles
  const [is3dView, setIs3dView] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [diceRolling, setDiceRolling] = useState(false);
  const [localWalletCredits, setLocalWalletCredits] = useState<number>(
    Math.max(0, Math.round(walletCredits ?? profile.walletCoins ?? 0))
  );
  const [serverCanPlayCoins, setServerCanPlayCoins] = useState<boolean>(canPlayCoinGames);
  const [showInviteSheet, setShowInviteSheet] = useState(false);

  // Animated token positions (keyed by `${partyId}:${tokenIndex}`)
  const [tokenOverrides, setTokenOverrides] = useState<Record<string, [number, number]>>({});
  const [hoppingKeys, setHoppingKeys] = useState<Record<string, boolean>>({});
  const [captureFlashCoord, setCaptureFlashCoord] = useState<[number, number] | null>(null);
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const prevPositionsRef = useRef<Record<string, { progress: number; color: PartyLudoColor; tokenIndex: number }>>({});
  const animTimersRef = useRef<number[]>([]);
  const diceTimerRef = useRef<number | null>(null);
  const botTimerRef = useRef<number | null>(null);
  const reducedMotionRef = useRef(false);
  const boardSlotRef = useRef<HTMLDivElement | null>(null);
  const [boardPx, setBoardPx] = useState<number>(isSplit ? 220 : 320);

  useEffect(() => {
    reducedMotionRef.current =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // Automatically enter "code" match view when server sends an active private/code table
  useEffect(() => {
    if (privateLudoGame && privateLudoGame.players.some((p) => p.partyId === profile.partyId)) {
      setMatchSource("code");
      setLocalError("");
    } else if (!privateLudoGame && matchSource === "code") {
      setMatchSource(null);
    }
  }, [privateLudoGame, profile.partyId, matchSource]);

  // Wallet sync
  useEffect(() => {
    if (typeof walletCredits === "number" && Number.isFinite(walletCredits)) {
      setLocalWalletCredits(Math.max(0, Math.round(walletCredits)));
    }
  }, [walletCredits]);

  useEffect(() => {
    setServerCanPlayCoins(canPlayCoinGames);
  }, [canPlayCoinGames]);

  useEffect(() => {
    let active = true;
    fetchPartyLudoWallet()
      .then((res) => {
        if (!active || !res.success) return;
        const c = Math.max(0, Math.round(res.credits || 0));
        setLocalWalletCredits(c);
        onWalletCreditsChange?.(c);
        if (typeof res.canPlayCoinGames === "boolean") {
          setServerCanPlayCoins(res.canPlayCoinGames);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [onWalletCreditsChange]);

  const effectiveCanPlayCoinGames = canPlayCoinGames && serverCanPlayCoins;
  const activeError = ludoCodeError || localError;

  // Determine the live game object currently on screen
  const game: PartyLudoGameState | null = useMemo(() => {
    if (matchSource === "solo") return soloGame;
    if (matchSource === "code") return privateLudoGame ?? null;
    if (matchSource === "room") return activeRoom?.ludoGame ?? null;
    return null;
  }, [matchSource, soloGame, privateLudoGame, activeRoom?.ludoGame]);

  useEffect(() => {
    const el = boardSlotRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const maxCap = isSplit ? 380 : 520;
      const side = Math.floor(Math.min(rect.width - 10, rect.height - 16, maxCap));
      if (side >= 120) {
        setBoardPx(side);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [isSplit, game?.phase]);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      animTimersRef.current.forEach((id) => window.clearTimeout(id));
      animTimersRef.current = [];
      if (diceTimerRef.current) window.clearTimeout(diceTimerRef.current);
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, []);

  // Reset tracked positions when returning to setup screen
  useEffect(() => {
    if (!game) {
      prevPositionsRef.current = {};
      setTokenOverrides({});
      setHoppingKeys({});
      setIsAnimatingMove(false);
    }
  }, [game]);

  // Crisp synthesized wooden board SFX
  const playSfx = useCallback(
    (kind: "dice" | "hop" | "capture" | "home" | "win" | "click") => {
      if (!soundEnabled || typeof window === "undefined") return;
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtor();
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") void ctx.resume();
        const now = ctx.currentTime;

        const playTone = (
          freq: number,
          endFreq: number,
          dur: number,
          gainVal: number,
          type: OscillatorType = "triangle",
          offset = 0
        ) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now + offset);
          if (endFreq !== freq) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + offset + dur);
          }
          gain.gain.setValueAtTime(0.001, now + offset);
          gain.gain.linearRampToValueAtTime(gainVal, now + offset + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + dur + 0.02);
        };

        if (kind === "hop") {
          playTone(340, 560, 0.065, 0.09, "triangle");
        } else if (kind === "dice") {
          for (let i = 0; i < 4; i++) {
            playTone(210 + i * 75, 140 + i * 35, 0.045, 0.08, "square", i * 0.06);
          }
        } else if (kind === "capture") {
          playTone(620, 120, 0.22, 0.14, "sawtooth");
          playTone(260, 90, 0.16, 0.12, "triangle", 0.05);
        } else if (kind === "home") {
          playTone(523, 523, 0.14, 0.12, "sine", 0);
          playTone(659, 659, 0.14, 0.12, "sine", 0.09);
          playTone(784, 784, 0.22, 0.12, "sine", 0.18);
        } else if (kind === "win") {
          [523, 659, 784, 1046].forEach((f, idx) =>
            playTone(f, f, 0.28, 0.13, "triangle", idx * 0.11)
          );
        } else {
          playTone(460, 380, 0.04, 0.05, "sine");
        }
      } catch {
        // Ignore audio context autoplay errors
      }
    },
    [soundEnabled]
  );

  // Detect any token movement & run silky step-by-step parabolic hop animation!
  useEffect(() => {
    if (!game || game.phase === "lobby") return;

    const nextMap: Record<string, { progress: number; color: PartyLudoColor; tokenIndex: number }> = {};
    const movedItems: Array<{
      key: string;
      color: PartyLudoColor;
      tokenIndex: number;
      from: number;
      to: number;
      steps: [number, number][];
      captured: boolean;
    }> = [];

    for (const p of game.players) {
      p.tokens.forEach((prog, tokenIndex) => {
        const key = `${p.partyId}:${tokenIndex}`;
        nextMap[key] = { progress: prog, color: p.color, tokenIndex };
        const prev = prevPositionsRef.current[key];
        if (prev && prev.progress !== prog) {
          const captured = prev.progress >= 0 && prog === -1;
          const steps = getStepCoords(p.color, prev.progress, prog, tokenIndex);
          if (steps.length > 0) {
            movedItems.push({
              key,
              color: p.color,
              tokenIndex,
              from: prev.progress,
              to: prog,
              steps,
              captured,
            });
          }
        }
      });
    }

    const hadSnapshot = Object.keys(prevPositionsRef.current).length > 0;
    prevPositionsRef.current = nextMap;

    if (!hadSnapshot || movedItems.length === 0 || reducedMotionRef.current) {
      return;
    }

    // Separate forward hops vs captured returns
    const forwardMoves = movedItems.filter((m) => !m.captured);
    const captureMoves = movedItems.filter((m) => m.captured);

    // Clear previous pending hop timers if state moved fast
    animTimersRef.current.forEach((id) => window.clearTimeout(id));
    animTimersRef.current = [];

    let maxDuration = 0;
    setIsAnimatingMove(true);

    forwardMoves.forEach((mv) => {
      const stepMs = 135;
      mv.steps.forEach((coord, i) => {
        const delay = i * stepMs;
        const startId = window.setTimeout(() => {
          setTokenOverrides((prev) => ({ ...prev, [mv.key]: coord }));
          setHoppingKeys((prev) => ({ ...prev, [mv.key]: true }));
          playSfx("hop");
        }, delay);
        const landId = window.setTimeout(() => {
          setHoppingKeys((prev) => ({ ...prev, [mv.key]: false }));
        }, delay + Math.round(stepMs * 0.68));
        animTimersRef.current.push(startId, landId);
      });

      const endDelay = mv.steps.length * stepMs;
      if (mv.to === 56) {
        const homeId = window.setTimeout(() => playSfx("home"), endDelay - 30);
        animTimersRef.current.push(homeId);
      }
      maxDuration = Math.max(maxDuration, endDelay);
    });

    if (captureMoves.length > 0) {
      const hitDelay = Math.max(0, maxDuration - 80);
      captureMoves.forEach((cap) => {
        const hitCoord = getTokenBoardCoord(cap.color, cap.from, cap.tokenIndex);
        // Keep captured piece visibly at hit spot until attacker arrives
        setTokenOverrides((prev) => ({ ...prev, [cap.key]: hitCoord }));
        const capId = window.setTimeout(() => {
          setCaptureFlashCoord(hitCoord);
          playSfx("capture");
          setTokenOverrides((prev) => ({ ...prev, [cap.key]: cap.steps[0] }));
          setHoppingKeys((prev) => ({ ...prev, [cap.key]: true }));
        }, hitDelay);
        const capEndId = window.setTimeout(() => {
          setCaptureFlashCoord(null);
          setHoppingKeys((prev) => ({ ...prev, [cap.key]: false }));
        }, hitDelay + 340);
        animTimersRef.current.push(capId, capEndId);
      });
      maxDuration = Math.max(maxDuration, hitDelay + 360);
    }

    const cleanupId = window.setTimeout(() => {
      setTokenOverrides({});
      setHoppingKeys({});
      setIsAnimatingMove(false);
    }, maxDuration + 40);
    animTimersRef.current.push(cleanupId);
  }, [game, playSfx]);

  // Play win fanfare once when a match finishes + settle solo coin match
  const lastWinKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!game || game.phase !== "finished" || !game.winnerPartyId) {
      lastWinKeyRef.current = null;
      return;
    }
    const winKey = `${matchSource}:${game.winnerPartyId}:${game.updatedAtMs}`;
    if (lastWinKeyRef.current !== winKey) {
      lastWinKeyRef.current = winKey;
      playSfx("win");
    }
  }, [game, matchSource, playSfx]);

  useEffect(() => {
    if (
      matchSource !== "solo" ||
      !soloGame ||
      soloGame.phase !== "finished" ||
      !soloMatchToken ||
      soloSettledRef.current === soloMatchToken
    ) {
      return;
    }
    soloSettledRef.current = soloMatchToken;
    const humanWon = soloGame.winnerPartyId === profile.partyId;
    settleSoloLudoBet({ matchToken: soloMatchToken, humanWon })
      .then((res) => {
        if (res.success) {
          const nextCredits = Math.max(0, Math.round(res.credits || 0));
          setLocalWalletCredits(nextCredits);
          onWalletCreditsChange?.(nextCredits);
          setSoloGame((prev) =>
            prev
              ? {
                  ...prev,
                  payoutSettled: true,
                  payoutWinnerCredits: res.wonCredits,
                }
              : prev
          );
        }
      })
      .catch(() => {});
  }, [matchSource, soloGame, soloMatchToken, profile.partyId, onWalletCreditsChange]);

  // Turn metadata
  const currentTurnPlayer =
    game && game.players.length > 0 ? game.players[game.turnIndex] : undefined;
  const isMyTurn = Boolean(
    game &&
      game.phase === "playing" &&
      currentTurnPlayer &&
      currentTurnPlayer.partyId === profile.partyId
  );
  const movableTokens = useMemo(() => {
    if (!game || game.phase !== "playing" || !game.hasRolled || !currentTurnPlayer) return [];
    return getMovableLudoTokenIndices(currentTurnPlayer, game.diceValue);
  }, [game, currentTurnPlayer]);

  // Solo AI Bot controller (waits for active hop animations before taking next action)
  useEffect(() => {
    if (matchSource !== "solo" || !soloGame || soloGame.phase !== "playing") return;
    if (isAnimatingMove || diceRolling) return;
    const bot = soloGame.players[soloGame.turnIndex];
    if (!bot?.isBot) return;

    const delay = !soloGame.hasRolled ? 700 : 520;
    botTimerRef.current = window.setTimeout(() => {
      if (!soloGame.hasRolled) {
        setDiceRolling(true);
        playSfx("dice");
        const rolled = Math.floor(Math.random() * 6) + 1;
        diceTimerRef.current = window.setTimeout(() => {
          setDiceRolling(false);
          setSoloGame((prev) => (prev ? applyLudoDiceRoll(prev, rolled).nextState : prev));
        }, 420);
      } else {
        const chosen = chooseSmartBotTokenIndex(soloGame);
        setSoloGame((prev) => (prev ? applyLudoTokenMove(prev, chosen).nextState : prev));
      }
    }, delay);

    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, [matchSource, soloGame, isAnimatingMove, diceRolling, playSfx]);

  // Actions
  const handleStartQuickMatch = useCallback(async () => {
    setLocalError("");
    onClearLudoCodeError?.();
    if (selectedBet > 0 && !effectiveCanPlayCoinGames) {
      setLocalError("Coin games are paused right now. Pick Free Play!");
      return;
    }
    if (selectedBet > 0 && localWalletCredits < selectedBet) {
      setLocalError(`Need ${selectedBet.toLocaleString("en-IN")} Coins for this table.`);
      return;
    }
    playSfx("click");

    if (selectedBet > 0) {
      setSoloStarting(true);
      try {
        const res = await startSoloLudoBet({
          betCredits: selectedBet,
          playerCount,
        });
        if (!res.success) {
          setLocalError(res.message || "Unable to start coin match.");
          setSoloStarting(false);
          return;
        }
        const nextCredits = Math.max(0, Math.round(res.credits || 0));
        setLocalWalletCredits(nextCredits);
        onWalletCreditsChange?.(nextCredits);
        soloSettledRef.current = null;
        setSoloMatchToken(res.matchToken);
        setSoloGame(createSoloLudoMatch(profile, playerCount, selectedBet));
        setMatchSource("solo");
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : "Unable to start coin match.");
      } finally {
        setSoloStarting(false);
      }
      return;
    }

    soloSettledRef.current = null;
    setSoloMatchToken(null);
    setSoloGame(createSoloLudoMatch(profile, playerCount, 0));
    setMatchSource("solo");
  }, [
    selectedBet,
    effectiveCanPlayCoinGames,
    localWalletCredits,
    playerCount,
    profile,
    onWalletCreditsChange,
    onClearLudoCodeError,
    playSfx,
  ]);

  const handleCreateCodeTable = useCallback(() => {
    if (!sendWsMessage) {
      setLocalError("Connect online to create a Room Code.");
      return;
    }
    setLocalError("");
    onClearLudoCodeError?.();
    if (selectedBet > 0 && !effectiveCanPlayCoinGames) {
      setLocalError("Coin games are paused right now. Pick Free Play!");
      return;
    }
    if (selectedBet > 0 && localWalletCredits < selectedBet) {
      setLocalError(`Need ${selectedBet.toLocaleString("en-IN")} Coins for this table.`);
      return;
    }
    playSfx("click");
    sendWsMessage({
      type: "ludo_code_create",
      maxPlayers: playerCount,
      betCredits: selectedBet,
    });
  }, [
    sendWsMessage,
    selectedBet,
    effectiveCanPlayCoinGames,
    localWalletCredits,
    playerCount,
    onClearLudoCodeError,
    playSfx,
  ]);

  const handleJoinCodeTable = useCallback(() => {
    const clean = joinCodeInput.replace(/\D/g, "").slice(0, 6);
    if (clean.length !== 6) {
      setLocalError("Enter a valid 6-digit Room Code.");
      return;
    }
    if (!sendWsMessage) {
      setLocalError("Connect online to join a Room Code.");
      return;
    }
    setLocalError("");
    onClearLudoCodeError?.();
    playSfx("click");
    sendWsMessage({
      type: "ludo_code_join",
      code: clean,
    });
  }, [joinCodeInput, sendWsMessage, onClearLudoCodeError, playSfx]);

  const handleOpenRoomTable = useCallback(() => {
    if (!activeRoom || !sendWsMessage) return;
    setLocalError("");
    onClearLudoCodeError?.();
    playSfx("click");
    if (!activeRoom.ludoGame) {
      sendWsMessage({ type: "ludo_open" });
    } else if (
      activeRoom.ludoGame.phase === "lobby" &&
      !activeRoom.ludoGame.players.some((p) => p.partyId === profile.partyId)
    ) {
      sendWsMessage({ type: "ludo_join" });
    }
    setMatchSource("room");
  }, [activeRoom, sendWsMessage, profile.partyId, onClearLudoCodeError, playSfx]);

  const handleCopyCode = useCallback((code: string) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    playSfx("click");
    window.setTimeout(() => setCopiedCode(false), 1800);
  }, [playSfx]);

  const handleRollDice = useCallback(() => {
    if (!game || game.phase !== "playing" || game.hasRolled || !isMyTurn || diceRolling || isAnimatingMove) {
      return;
    }
    setDiceRolling(true);
    playSfx("dice");
    if (diceTimerRef.current) window.clearTimeout(diceTimerRef.current);

    if (matchSource === "solo") {
      const rolled = Math.floor(Math.random() * 6) + 1;
      diceTimerRef.current = window.setTimeout(() => {
        setDiceRolling(false);
        setSoloGame((prev) => (prev ? applyLudoDiceRoll(prev, rolled).nextState : prev));
      }, 460);
      return;
    }

    if (matchSource === "code" && sendWsMessage) {
      diceTimerRef.current = window.setTimeout(() => {
        setDiceRolling(false);
        sendWsMessage({ type: "ludo_code_roll", code: game.roomCode });
      }, 420);
      return;
    }

    if (matchSource === "room" && sendWsMessage) {
      diceTimerRef.current = window.setTimeout(() => {
        setDiceRolling(false);
        sendWsMessage({ type: "ludo_roll" });
      }, 420);
    }
  }, [game, isMyTurn, diceRolling, isAnimatingMove, matchSource, sendWsMessage, playSfx]);

  const handleMoveToken = useCallback(
    (tokenIndex: number) => {
      if (!game || game.phase !== "playing" || !game.hasRolled || !isMyTurn || isAnimatingMove || diceRolling) {
        return;
      }
      if (!movableTokens.includes(tokenIndex)) return;

      if (matchSource === "solo") {
        setSoloGame((prev) => (prev ? applyLudoTokenMove(prev, tokenIndex).nextState : prev));
        return;
      }
      if (matchSource === "code" && sendWsMessage) {
        sendWsMessage({ type: "ludo_code_move", code: game.roomCode, tokenIndex });
        return;
      }
      if (matchSource === "room" && sendWsMessage) {
        sendWsMessage({ type: "ludo_move", tokenIndex });
      }
    },
    [game, isMyTurn, isAnimatingMove, diceRolling, movableTokens, matchSource, sendWsMessage]
  );

  const handleLeaveToLobby = useCallback(() => {
    playSfx("click");
    if (matchSource === "solo") {
      setSoloGame(null);
      setSoloMatchToken(null);
      setMatchSource(null);
      return;
    }
    if (matchSource === "code" && sendWsMessage && game?.roomCode) {
      sendWsMessage({ type: "ludo_code_leave", code: game.roomCode });
      setMatchSource(null);
      return;
    }
    if (matchSource === "room" && sendWsMessage) {
      if (game?.players.some((p) => p.partyId === profile.partyId)) {
        sendWsMessage({ type: "ludo_leave" });
      }
      setMatchSource(null);
      return;
    }
    setMatchSource(null);
  }, [matchSource, sendWsMessage, game, profile.partyId, playSfx]);

  const handleRematch = useCallback(() => {
    playSfx("click");
    if (matchSource === "solo") {
      void handleStartQuickMatch();
      return;
    }
    if (matchSource === "code" && sendWsMessage && game?.roomCode) {
      sendWsMessage({ type: "ludo_code_reset", code: game.roomCode });
      return;
    }
    if (matchSource === "room" && sendWsMessage) {
      sendWsMessage({ type: "ludo_reset" });
    }
  }, [matchSource, sendWsMessage, game?.roomCode, handleStartQuickMatch, playSfx]);

  const handleAddBot = useCallback(() => {
    if (!sendWsMessage || !game) return;
    playSfx("click");
    if (matchSource === "code") {
      sendWsMessage({ type: "ludo_code_add_bot", code: game.roomCode });
    } else if (matchSource === "room") {
      sendWsMessage({ type: "ludo_add_bot" });
    }
  }, [sendWsMessage, game, matchSource, playSfx]);

  const handleRemoveBot = useCallback(
    (botPartyId: string) => {
      if (!sendWsMessage || !game) return;
      playSfx("click");
      if (matchSource === "code") {
        sendWsMessage({ type: "ludo_code_remove_bot", code: game.roomCode, botPartyId });
      } else if (matchSource === "room") {
        sendWsMessage({ type: "ludo_remove_bot", botPartyId });
      }
    },
    [sendWsMessage, game, matchSource, playSfx]
  );

  const handleWaitingBetChange = useCallback(
    (betCredits: number) => {
      if (!sendWsMessage || !game) return;
      playSfx("click");
      if (matchSource === "code") {
        sendWsMessage({ type: "ludo_code_set_bet", code: game.roomCode, betCredits });
      } else if (matchSource === "room") {
        sendWsMessage({ type: "ludo_set_bet", betCredits });
      }
    },
    [sendWsMessage, game, matchSource, playSfx]
  );

  const handleStartWaitingMatch = useCallback(() => {
    if (!sendWsMessage || !game) return;
    playSfx("click");
    if (matchSource === "code") {
      sendWsMessage({ type: "ludo_code_start", code: game.roomCode });
    } else if (matchSource === "room") {
      sendWsMessage({ type: "ludo_start" });
    }
  }, [sendWsMessage, game, matchSource, playSfx]);

  // Helper to lookup player by color for corner pods
  const getPlayerByColor = useCallback(
    (color: PartyLudoColor) => game?.players.find((p) => p.color === color),
    [game]
  );

  // Compute rendered tokens grouped by visual coordinate for neat stacking offsets
  const renderedTokens = useMemo(() => {
    if (!game) return [];
    const list: Array<{
      key: string;
      player: PartyLudoPlayerState;
      tokenIndex: number;
      prog: number;
      row: number;
      col: number;
      movable: boolean;
      hopping: boolean;
    }> = [];

    for (const p of game.players) {
      const isActiveActor =
        game.phase === "playing" && currentTurnPlayer?.partyId === p.partyId;
      p.tokens.forEach((prog, tokenIndex) => {
        const key = `${p.partyId}:${tokenIndex}`;
        const override = tokenOverrides[key];
        const [row, col] = override || getTokenBoardCoord(p.color, prog, tokenIndex);
        const movable =
          isActiveActor &&
          isMyTurn &&
          game.hasRolled &&
          !isAnimatingMove &&
          !diceRolling &&
          movableTokens.includes(tokenIndex);
        list.push({
          key,
          player: p,
          tokenIndex,
          prog,
          row,
          col,
          movable,
          hopping: Boolean(hoppingKeys[key]),
        });
      });
    }

    // Group identical cells so stacked tokens fan out clearly
    const buckets = new Map<string, typeof list>();
    for (const item of list) {
      const bKey = `${item.row.toFixed(1)},${item.col.toFixed(1)}`;
      const arr = buckets.get(bKey) || [];
      arr.push(item);
      buckets.set(bKey, arr);
    }

    return list.map((item) => {
      const bKey = `${item.row.toFixed(1)},${item.col.toFixed(1)}`;
      const arr = buckets.get(bKey) || [];
      const stackIdx = arr.findIndex((x) => x.key === item.key);
      const count = arr.length;
      const offsetX = count <= 1 ? 0 : (stackIdx - (count - 1) / 2) * 18;
      const offsetY = count <= 1 ? 0 : stackIdx % 2 === 0 ? -4 : 6;
      return { ...item, count, offsetX, offsetY };
    });
  }, [game, currentTurnPlayer, isMyTurn, isAnimatingMove, diceRolling, movableTokens, tokenOverrides, hoppingKeys]);

  // Compute safe tiles lookup
  const starCoords = useMemo(() => {
    const s = new Set<string>();
    LUDO_STAR_INDICES.forEach((idx) => {
      const [r, c] = LUDO_OUTER_TRACK[idx];
      s.add(`${r},${c}`);
    });
    return s;
  }, []);

  const roomInvitableViewers = useMemo(() => {
    if (!activeRoom) return [];
    const onTable = new Set((game?.players || []).map((p) => p.partyId));
    return activeRoom.viewers.filter(
      (v) => v.partyId !== profile.partyId && !onTable.has(v.partyId)
    );
  }, [activeRoom, game?.players, profile.partyId]);

  const wrapperClass = isSplit
    ? "relative flex h-full w-full flex-col overflow-hidden bg-[radial-gradient(circle_at_50%_0%,#3B1418_0%,#1A080C_58%,#0D0406_100%)] text-[#FFF7ED]"
    : "fixed inset-0 z-[95] flex flex-col overflow-hidden bg-[radial-gradient(circle_at_50%_0%,#42161B_0%,#1D080C_55%,#0C0305_100%)] text-[#FFF7ED]";

  // ---------------------------------------------------------------------------
  // VIEW 1: CLEAN PRE-GAME SETUP LOBBY (NO BOARD SHOWN!)
  // ---------------------------------------------------------------------------
  if (!game) {
    const potPreview = selectedBet * playerCount;
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className={wrapperClass}
      >
        {/* Minimal top bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-black/30 px-3 py-2.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-[#FFF7ED] transition hover:bg-white/15"
              aria-label="Close Ludo"
            >
              {isSplit ? <X className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
            </button>
            <div className="flex items-center gap-2">
              <div className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-[#FDE047] via-[#F59E0B] to-[#92400E] text-[#1C0A00] shadow-md">
                <Crown className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-black tracking-wide text-[#FEF3C7] sm:text-base">
                  Royal Ludo 3D
                </h2>
                <p className="text-[10px] font-medium text-[#FED7AA]/70">
                  Pick table &amp; bet to enter
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => (onOpenWallet ? onOpenWallet() : undefined)}
              className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#FDE047]/35 bg-[#FDE047]/10 px-2.5 text-xs font-extrabold tabular-nums text-[#FDE047]"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>{localWalletCredits.toLocaleString("en-IN")}</span>
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-[#FFF7ED]/90"
              aria-label={soundEnabled ? "Mute sound" : "Enable sound"}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Setup body */}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto px-4 py-4 sm:justify-center sm:py-6">
          <div className="w-full max-w-md space-y-4">
            {/* Active Party Room live table shortcut if available */}
            {hasRoomContext && activeRoom?.ludoGame && (
              <button
                type="button"
                onClick={handleOpenRoomTable}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#34D399]/40 bg-emerald-950/55 px-4 py-3 text-left transition hover:bg-emerald-900/55"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    <span className="text-xs font-extrabold text-emerald-200">
                      Room Table Open
                    </span>
                    {activeRoom.ludoGame.roomCode && (
                      <span className="text-[11px] font-bold tabular-nums text-emerald-300/90">
                        #{activeRoom.ludoGame.roomCode}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-emerald-100/75">
                    {activeRoom.ludoGame.players.length}/{activeRoom.ludoGame.maxPlayers || 4} players ·{" "}
                    {formatCoinsShort(activeRoom.ludoGame.betCredits || 0)} stake
                  </p>
                </div>
                <span className="shrink-0 whitespace-nowrap rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-black text-emerald-950">
                  Join
                </span>
              </button>
            )}

            {/* Matching mode tabs */}
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-black/35 p-1">
              {[
                { id: "quick" as SetupTab, label: "Quick Play", icon: Play },
                { id: "create" as SetupTab, label: "Create Code", icon: KeyRound },
                { id: "join" as SetupTab, label: "Join Code", icon: Users },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = setupTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setSetupTab(tab.id);
                      setLocalError("");
                      onClearLudoCodeError?.();
                      playSfx("click");
                    }}
                    className={`flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 text-[11px] font-extrabold transition ${
                      active
                        ? "bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#1C0A00] shadow-md"
                        : "text-[#FFF7ED]/75 hover:bg-white/6 hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Player preview card with user DP + Name */}
            <div className="rounded-3xl border border-[#FDE047]/20 bg-[#1B090D]/90 p-4 shadow-[0_18px_42px_rgba(0,0,0,0.45)]">
              <div className="flex items-center justify-between gap-3 border-b border-white/8 pb-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="rounded-full p-[2px]" style={{ background: COLOR_STYLES.red.yardGrad }}>
                    <PartyAvatar dp={profile.dp} name={profile.name} size="md" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-black text-[#FFF7ED]">
                      {profile.name || "Player"}
                    </div>
                    <div className="text-[11px] font-medium text-[#FED7AA]/70">
                      {setupTab === "quick"
                        ? "Instant match vs smart AI"
                        : setupTab === "create"
                          ? "Get a 6-digit code to share"
                          : "Enter friend's 6-digit code"}
                    </div>
                  </div>
                </div>
                {setupTab !== "join" && (
                  <div className="flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-black/35 p-1">
                    {([2, 4] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          setPlayerCount(cnt);
                          playSfx("click");
                        }}
                        className={`min-w-[38px] rounded-lg px-2 py-1.5 text-[11px] font-black transition ${
                          playerCount === cnt
                            ? "bg-[#FDE047] text-[#1C0A00]"
                            : "text-white/65 hover:text-white"
                        }`}
                      >
                        {cnt}P
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {setupTab === "join" ? (
                <div className="pt-4">
                  <label className="mb-2 block text-center text-[11px] font-bold uppercase tracking-widest text-[#FED7AA]/80">
                    Enter 6-Digit Room Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={joinCodeInput}
                    onChange={(e) => {
                      setJoinCodeInput(e.target.value.replace(/\D/g, "").slice(0, 6));
                      setLocalError("");
                      onClearLudoCodeError?.();
                    }}
                    placeholder="• • • • • •"
                    className="h-14 w-full rounded-2xl border-2 border-[#FDE047]/40 bg-black/50 text-center text-2xl font-black tracking-[0.45em] tabular-nums text-[#FDE047] placeholder:text-white/20 focus:border-[#FDE047] focus:outline-none"
                  />
                  <p className="mt-2 text-center text-[11px] text-white/55">
                    Works with friends in any live audio room
                  </p>
                </div>
              ) : (
                <div className="space-y-3 pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FED7AA]/85">
                      Entry Bet
                    </span>
                    <span className="flex items-center gap-1 text-xs font-black tabular-nums text-[#FDE047]">
                      <Coins className="h-3.5 w-3.5" />
                      {potPreview > 0
                        ? `Winner Pot ${potPreview.toLocaleString("en-IN")}`
                        : "Free Friendly Match"}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {LUDO_BET_OPTIONS.map((opt) => {
                      const active = selectedBet === opt.amount;
                      const locked = opt.amount > 0 && !effectiveCanPlayCoinGames;
                      const lowBal = opt.amount > 0 && localWalletCredits < opt.amount;
                      return (
                        <button
                          key={opt.amount}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              setLocalError("Coin stakes paused right now. Select Free!");
                              return;
                            }
                            setSelectedBet(opt.amount);
                            setLocalError("");
                            playSfx("click");
                          }}
                          className={`flex min-h-[42px] items-center justify-center gap-1 rounded-xl border text-xs font-extrabold tabular-nums transition ${
                            active
                              ? "border-[#FDE047] bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#1C0A00] shadow-md"
                              : locked
                                ? "border-white/8 bg-white/4 text-white/35"
                                : lowBal
                                  ? "border-rose-400/25 bg-rose-950/25 text-rose-200/75"
                                  : "border-white/12 bg-black/35 text-[#FFF7ED]/90 hover:border-[#FDE047]/45"
                          }`}
                        >
                          {locked && <Lock className="h-3 w-3 shrink-0" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeError && (
                <div className="mt-3 rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-center text-xs font-semibold text-rose-200">
                  {activeError}
                </div>
              )}

              {/* Primary CTA */}
              <button
                type="button"
                disabled={soloStarting}
                onClick={
                  setupTab === "quick"
                    ? () => void handleStartQuickMatch()
                    : setupTab === "create"
                      ? handleCreateCodeTable
                      : handleJoinCodeTable
                }
                className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#B45309] px-4 text-sm font-black tracking-wide text-[#1C0A00] shadow-[0_6px_0_#78350F,0_12px_28px_rgba(245,158,11,0.35)] transition active:translate-y-0.5 disabled:opacity-60"
              >
                {setupTab === "quick" ? (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    <span>{soloStarting ? "Starting..." : `Play ${playerCount}P Match`}</span>
                  </>
                ) : setupTab === "create" ? (
                  <>
                    <KeyRound className="h-4 w-4" />
                    <span>Create Room Code</span>
                  </>
                ) : (
                  <>
                    <Users className="h-4 w-4" />
                    <span>Join Match</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 2: WAITING ROOM LOBBY (FOR ROOM CODE / PARTY ROOM TABLES)
  // ---------------------------------------------------------------------------
  if (game.phase === "lobby") {
    const cap = game.maxPlayers === 2 ? 2 : 4;
    const isCreator = game.players[0]?.partyId === profile.partyId;
    const slotColors: PartyLudoColor[] =
      cap === 2 ? ["red", "yellow"] : ["red", "green", "yellow", "blue"];
    const canStart = game.players.length >= 2 && (isCreator || matchSource === "room");

    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className={wrapperClass}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-black/30 px-3 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={handleLeaveToLobby}
            className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-white/8 px-3 text-xs font-bold text-[#FFF7ED] hover:bg-white/15"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Leave</span>
          </button>

          <div className="flex items-center gap-1.5 text-xs font-black tabular-nums text-[#FDE047]">
            <Coins className="h-3.5 w-3.5" />
            <span>
              {(game.betCredits || 0) > 0
                ? `${(game.potCredits || 0).toLocaleString("en-IN")} Pot`
                : "Free Match"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-[#FFF7ED]/90"
            aria-label={soundEnabled ? "Mute sound" : "Enable sound"}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto px-4 py-4 sm:justify-center">
          <div className="w-full max-w-md space-y-4">
            {/* Tactile 6-Digit Shareable Code Card */}
            {game.roomCode && (
              <div className="flex items-center justify-between gap-3 rounded-3xl border border-[#FDE047]/35 bg-gradient-to-br from-[#2B120C] to-[#170709] px-5 py-4 shadow-[0_14px_32px_rgba(0,0,0,0.45)]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#FED7AA]/75">
                    Room Code
                  </span>
                  <div className="mt-0.5 text-3xl font-black tracking-[0.22em] tabular-nums text-[#FDE047]">
                    {game.roomCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCode(game.roomCode!)}
                  className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-2xl border border-[#FDE047]/50 bg-[#FDE047]/15 px-3.5 text-xs font-extrabold text-[#FDE047] transition hover:bg-[#FDE047]/25"
                >
                  {copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copiedCode ? "Copied" : "Copy"}</span>
                </button>
              </div>
            )}

            {/* Player Seat Slots with real DP + Name */}
            <div className={`grid gap-2.5 ${cap === 2 ? "grid-cols-2" : "grid-cols-2"}`}>
              {slotColors.map((slotColor, idx) => {
                const seated = game.players.find((p) => p.color === slotColor) || game.players[idx];
                const s = COLOR_STYLES[slotColor];
                if (seated) {
                  return (
                    <div
                      key={seated.partyId}
                      className="relative flex flex-col items-center gap-2 rounded-2xl border border-white/12 bg-[#1D0A0E]/90 px-3 py-4 text-center"
                    >
                      {seated.isBot && isCreator && (
                        <button
                          type="button"
                          onClick={() => handleRemoveBot(seated.partyId)}
                          className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-white/10 text-white/70 hover:bg-rose-500/30 hover:text-rose-200"
                          aria-label={`Remove ${seated.name}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                      <div className="rounded-full p-[2.5px]" style={{ background: s.yardGrad }}>
                        <PartyAvatar dp={seated.dp} name={seated.name} size="md" />
                      </div>
                      <div className="w-full min-w-0">
                        <div className="truncate text-xs font-black text-[#FFF7ED]">
                          {seated.partyId === profile.partyId ? `${seated.name} (You)` : seated.name}
                        </div>
                        <div className={`mt-0.5 text-[10px] font-bold ${s.text}`}>
                          {seated.isBot ? "AI Bot" : idx === 0 ? "Host" : s.name}
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <button
                    key={slotColor}
                    type="button"
                    disabled={game.players.length >= cap}
                    onClick={handleAddBot}
                    className="flex min-h-[112px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-white/15 bg-black/25 px-3 py-4 text-white/55 transition hover:border-[#FDE047]/45 hover:text-[#FDE047]"
                  >
                    <UserPlus className="h-5 w-5" />
                    <span className="text-[11px] font-bold">Waiting...</span>
                    <span className="text-[10px] font-semibold text-[#FDE047]/80">+ Add Bot</span>
                  </button>
                );
              })}
            </div>

            {/* Creator quick bet switcher inside waiting room */}
            {isCreator && (
              <div className="flex gap-1 overflow-x-auto pb-1">
                {LUDO_BET_OPTIONS.slice(0, 6).map((opt) => {
                  const active = (game.betCredits || 0) === opt.amount;
                  return (
                    <button
                      key={opt.amount}
                      type="button"
                      onClick={() => handleWaitingBetChange(opt.amount)}
                      className={`shrink-0 whitespace-nowrap rounded-xl border px-3 py-1.5 text-[11px] font-extrabold tabular-nums ${
                        active
                          ? "border-[#FDE047] bg-[#FDE047] text-[#1C0A00]"
                          : "border-white/12 bg-black/35 text-white/75"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Room viewer invite toggle ONLY inside a Party Room */}
            {matchSource === "room" && roomInvitableViewers.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
                <button
                  type="button"
                  onClick={() => setShowInviteSheet((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-bold text-[#FED7AA]"
                >
                  <span className="flex items-center gap-1.5">
                    <Share2 className="h-3.5 w-3.5" />
                    Invite Room Friends ({roomInvitableViewers.length})
                  </span>
                  <span className="text-[10px] text-white/60">
                    {showInviteSheet ? "Hide" : "Show"}
                  </span>
                </button>
                {showInviteSheet && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {roomInvitableViewers.slice(0, 8).map((v) => (
                      <button
                        key={v.partyId}
                        type="button"
                        onClick={() => {
                          sendWsMessage?.({ type: "ludo_invite", targetPartyId: v.partyId });
                          playSfx("click");
                        }}
                        className="flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/8 px-2 py-1 text-[11px] font-semibold text-white hover:border-[#FDE047]/45"
                      >
                        <PartyAvatar dp={v.dp} name={v.name} size="xs" />
                        <span className="max-w-[84px] truncate">{v.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeError && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-center text-xs font-semibold text-rose-200">
                {activeError}
              </div>
            )}

            {/* Start Match CTA */}
            <button
              type="button"
              disabled={!canStart}
              onClick={handleStartWaitingMatch}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#B45309] px-4 text-sm font-black tracking-wide text-[#1C0A00] shadow-[0_6px_0_#78350F,0_12px_28px_rgba(245,158,11,0.35)] transition active:translate-y-0.5 disabled:opacity-45"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>
                {game.players.length < 2
                  ? "Need 2+ Players or Bot"
                  : isCreator || matchSource === "room"
                    ? `Start Match (${game.players.length}/${cap})`
                    : "Waiting for Host to Start..."}
              </span>
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 3: FOCUSED 3D LIVE BOARD (ZERO CLUTTER!)
  // ---------------------------------------------------------------------------
  const topLeftPlayer = getPlayerByColor("red");
  const topRightPlayer = getPlayerByColor("green");
  const bottomLeftPlayer = getPlayerByColor("blue");
  const bottomRightPlayer = getPlayerByColor("yellow");
  const activeColor: PartyLudoColor = currentTurnPlayer?.color || "red";
  const winnerPlayer = game.winnerPartyId
    ? game.players.find((p) => p.partyId === game.winnerPartyId)
    : undefined;
  const turnCue = isAnimatingMove
    ? "Moving..."
    : diceRolling
      ? "Rolling..."
      : isMyTurn
        ? game.hasRolled
          ? `Move (${game.diceValue})`
          : "Tap Dice"
        : `${currentTurnPlayer?.name.split(" ")[0] || "Opponent"}'s turn`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={wrapperClass}
    >
      {/* Ultra-slim top bar ONLY */}
      <div className="flex shrink-0 items-center justify-between gap-2 bg-black/30 px-2.5 py-2 backdrop-blur-sm sm:px-4">
        <button
          type="button"
          onClick={handleLeaveToLobby}
          className="flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-white/15 bg-white/8 px-2.5 text-[11px] font-bold text-[#FFF7ED] hover:bg-white/15"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Exit</span>
        </button>

        <div className="flex min-w-0 items-center gap-2">
          {(game.potCredits || 0) > 0 && (
            <div className="flex items-center gap-1 whitespace-nowrap text-xs font-black tabular-nums text-[#FDE047]">
              <Coins className="h-3.5 w-3.5" />
              <span>{(game.potCredits || 0).toLocaleString("en-IN")}</span>
            </div>
          )}
          {game.roomCode && (
            <button
              type="button"
              onClick={() => handleCopyCode(game.roomCode!)}
              className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-white/12 bg-white/8 px-2 py-1 text-[10px] font-extrabold tabular-nums text-[#FED7AA]"
            >
              <span>#{game.roomCode}</span>
              {copiedCode ? <Check className="h-2.5 w-2.5 text-emerald-300" /> : <Copy className="h-2.5 w-2.5" />}
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isSplit && onExpandFull && (
            <button
              type="button"
              onClick={onExpandFull}
              className="flex h-8 items-center gap-1 rounded-xl border border-[#FDE047]/35 bg-[#FDE047]/12 px-2 text-[10px] font-black text-[#FDE047] transition hover:bg-[#FDE047]/22"
              aria-label="Open full screen Ludo"
            >
              <Maximize2 className="h-3 w-3" />
              <span>Full</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIs3dView((v) => !v)}
            className={`flex h-8 items-center gap-1 rounded-xl border px-2 text-[10px] font-black transition ${
              is3dView
                ? "border-[#FDE047]/50 bg-[#FDE047]/15 text-[#FDE047]"
                : "border-white/15 bg-white/8 text-white/75"
            }`}
            aria-label="Toggle 3D perspective"
          >
            <Box className="h-3.5 w-3.5" />
            <span>{is3dView ? "3D" : "2D"}</span>
          </button>
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-[#FFF7ED]/90"
            aria-label={soundEnabled ? "Mute sound" : "Enable sound"}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Focused Tabletop Stage (guaranteed 1:1 square board!) */}
      <div
        className={`relative flex min-h-0 flex-1 overflow-hidden ${
          isSplit
            ? "flex-row items-center justify-center gap-1.5 px-1.5 py-1.5"
            : "flex-col items-center justify-center gap-2 px-2.5 py-2 sm:px-4"
        }`}
      >
        {/* SPLIT LEFT FLANK OR FULLPAGE TOP PODS */}
        {isSplit ? (
          <div className="flex h-full w-[62px] shrink-0 flex-col items-stretch justify-between py-1">
            {[
              { player: topLeftPlayer, color: "red" as PartyLudoColor },
              { player: bottomLeftPlayer, color: "blue" as PartyLudoColor },
            ].map(({ player, color }) => {
              const s = COLOR_STYLES[color];
              const isTurn = Boolean(player && currentTurnPlayer?.partyId === player.partyId);
              return (
                <div
                  key={color}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-1.5 text-center transition ${
                    isTurn
                      ? "border-[#FDE047] bg-[#24130D]/95 shadow-[0_0_14px_rgba(253,224,71,0.38)]"
                      : "border-white/10 bg-[#160B09]/75"
                  } ${!player ? "opacity-40" : ""}`}
                >
                  {player ? (
                    <>
                      <div className="rounded-full p-[1.5px]" style={{ background: s.yardGrad }}>
                        <PartyAvatar dp={player.dp} name={player.name} size="xs" />
                      </div>
                      <span className="w-full truncate text-[9px] font-extrabold leading-tight text-[#FFF7ED]">
                        {player.name.split(" ")[0]}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[0, 1, 2, 3].map((pip) => (
                          <span
                            key={pip}
                            className="h-1 w-1 rounded-full"
                            style={{
                              backgroundColor:
                                pip < player.finishedCount ? s.fill : "rgba(255,255,255,0.18)",
                            }}
                          />
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="h-6 w-6 rounded-full border border-dashed border-white/25" />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex w-full max-w-[520px] shrink-0 items-center justify-between gap-2">
            <CornerPlayerPod
              player={topLeftPlayer}
              color="red"
              isTurn={currentTurnPlayer?.partyId === topLeftPlayer?.partyId}
              isMe={topLeftPlayer?.partyId === profile.partyId}
              hasRolled={game.hasRolled}
            />
            <CornerPlayerPod
              player={topRightPlayer}
              color="green"
              isTurn={currentTurnPlayer?.partyId === topRightPlayer?.partyId}
              isMe={topRightPlayer?.partyId === profile.partyId}
              hasRolled={game.hasRolled}
              alignRight
            />
          </div>
        )}

        {/* Measured 1:1 Square Container */}
        <div
          ref={boardSlotRef}
          className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center self-stretch"
          style={{ perspective: "1100px" }}
        >
          <div
            className="relative shrink-0 rounded-[18px] border-[5px] border-[#6E3B1F] bg-[#4D2612] p-[5px] transition-transform duration-500 ease-out"
            style={{
              width: `${boardPx}px`,
              height: `${boardPx}px`,
              transform: is3dView
                ? `rotateX(${isSplit ? 6 : 8}deg)`
                : "rotateX(0deg)",
              transformStyle: "preserve-3d",
              boxShadow: is3dView
                ? "0 10px 0 #2F1508, 0 20px 38px rgba(0,0,0,0.72), inset 0 0 0 1.5px rgba(253,224,71,0.55)"
                : "0 8px 24px rgba(0,0,0,0.55), inset 0 0 0 1.5px rgba(253,224,71,0.45)",
            }}
          >
            {/* 15x15 recessed ivory board grid */}
            <div
              className="relative grid h-full w-full overflow-hidden rounded-[11px] bg-[#FAF4E8] shadow-inner"
              style={{
                gridTemplateColumns: "repeat(15, minmax(0, 1fr))",
                gridTemplateRows: "repeat(15, minmax(0, 1fr))",
              }}
            >
              {Array.from({ length: 15 * 15 }).map((_, idx) => {
                const r = Math.floor(idx / 15);
                const c = idx % 15;
                const isRedHomeLane = r === 7 && c >= 1 && c <= 5;
                const isGreenHomeLane = c === 7 && r >= 1 && r <= 5;
                const isYellowHomeLane = r === 7 && c >= 9 && c <= 13;
                const isBlueHomeLane = c === 7 && r >= 9 && r <= 13;
                const isRedStart = r === 6 && c === 1;
                const isGreenStart = r === 1 && c === 8;
                const isYellowStart = r === 8 && c === 13;
                const isBlueStart = r === 13 && c === 6;
                const isStar = starCoords.has(`${r},${c}`);

                let bg = "#FFFBF2";
                if (isRedHomeLane || isRedStart) bg = "#F43F5E";
                else if (isGreenHomeLane || isGreenStart) bg = "#10B981";
                else if (isYellowHomeLane || isYellowStart) bg = "#F59E0B";
                else if (isBlueHomeLane || isBlueStart) bg = "#3B82F6";

                const inYard =
                  (r < 6 && c < 6) ||
                  (r < 6 && c > 8) ||
                  (r > 8 && c > 8) ||
                  (r > 8 && c < 6);
                const inCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;

                if (inYard || inCenter) {
                  return <div key={idx} className="pointer-events-none" />;
                }

                return (
                  <div
                    key={idx}
                    className="relative flex items-center justify-center border-[0.5px] border-[#C9BBA3]"
                    style={{
                      backgroundColor: bg,
                      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.65)",
                    }}
                  >
                    {isStar && (
                      <Star
                        className="h-[64%] w-[64%] text-[#B45309] opacity-85"
                        fill="#FDE047"
                        strokeWidth={1.6}
                      />
                    )}
                    {(isRedStart || isGreenStart || isYellowStart || isBlueStart) && (
                      <div className="h-[34%] w-[34%] rounded-full border border-white/80 bg-white/30" />
                    )}
                  </div>
                );
              })}

              {/* 4 Glossy 3D Corner Yards */}
              {(
                [
                  { color: "red" as PartyLudoColor, pos: "left-0 top-0" },
                  { color: "green" as PartyLudoColor, pos: "right-0 top-0" },
                  { color: "yellow" as PartyLudoColor, pos: "right-0 bottom-0" },
                  { color: "blue" as PartyLudoColor, pos: "left-0 bottom-0" },
                ] as const
              ).map(({ color, pos }) => {
                const s = COLOR_STYLES[color];
                const yp = getPlayerByColor(color);
                const activeYard = currentTurnPlayer?.partyId === yp?.partyId && Boolean(yp);
                return (
                  <div
                    key={color}
                    className={`pointer-events-none absolute ${pos} h-[40%] w-[40%] p-[3.2%]`}
                    style={{ background: s.yardGrad }}
                  >
                    <div
                      className={`relative h-full w-full rounded-[14%] bg-[#FFFDF7] shadow-[inset_0_3px_10px_rgba(0,0,0,0.2)] transition-shadow ${
                        activeYard ? "ring-2 ring-[#FDE047]" : ""
                      }`}
                    />
                  </div>
                );
              })}

              {/* Mathematically centered Yard Socket Pads aligned 1:1 with engine yardSlots */}
              {(["red", "green", "yellow", "blue"] as const).map((color) => {
                const s = COLOR_STYLES[color];
                const cellPct = 100 / 15;
                return LUDO_COLOR_META[color].yardSlots.map(([r, c], pIdx) => (
                  <span
                    key={`${color}-pad-${pIdx}`}
                    className="pointer-events-none absolute z-10 rounded-full border-2 shadow-[inset_0_2px_4px_rgba(0,0,0,0.18)]"
                    style={{
                      width: `${cellPct * 1.45}%`,
                      height: `${cellPct * 1.45}%`,
                      left: `${(c + 0.5) * cellPct}%`,
                      top: `${(r + 0.5) * cellPct}%`,
                      transform: "translate(-50%, -50%)",
                      borderColor: s.fill,
                      backgroundColor: s.light,
                    }}
                  />
                ));
              })}

              {/* Central Faceted 3D Crown Home Goal */}
              <div className="pointer-events-none absolute left-[40%] top-[40%] z-10 h-[20%] w-[20%] overflow-hidden border border-[#B45309]/50 shadow-inner">
                <svg viewBox="0 0 100 100" className="h-full w-full">
                  <polygon points="0,0 50,50 0,100" fill="#E11D48" />
                  <polygon points="0,0 100,0 50,50" fill="#10B981" />
                  <polygon points="100,0 100,100 50,50" fill="#F59E0B" />
                  <polygon points="0,100 100,100 50,50" fill="#2563EB" />
                  <polygon points="0,0 50,50 0,100" fill="rgba(255,255,255,0.08)" />
                  <circle cx="50" cy="50" r="16" fill="#FEF08A" stroke="#92400E" strokeWidth="3" />
                </svg>
                <Crown className="absolute left-1/2 top-1/2 h-[24%] w-[24%] -translate-x-1/2 -translate-y-1/2 text-[#92400E]" />
              </div>

              {/* Capture burst shockwave flash */}
              <AnimatePresence>
                {captureFlashCoord && (
                  <motion.div
                    initial={{ scale: 0.35, opacity: 1 }}
                    animate={{ scale: 2.3, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.36, ease: "easeOut" }}
                    className="pointer-events-none absolute z-30 h-[6.66%] w-[6.66%] rounded-full border-4 border-[#FDE047] bg-[#FDE047]/35"
                    style={{
                      left: `${captureFlashCoord[1] * (100 / 15)}%`,
                      top: `${captureFlashCoord[0] * (100 / 15)}%`,
                    }}
                  />
                )}
              </AnimatePresence>

              {/* Sculpted 3D Gotis with Step-by-Step Parabolic Hop! */}
              {renderedTokens.map((tk) => {
                const cellPct = 100 / 15;
                const leftPct = (tk.col + 0.5) * cellPct;
                const topPct = (tk.row + 0.5) * cellPct;
                const scaleFactor = tk.count > 1 ? 0.78 : 1.02;
                return (
                  <button
                    key={tk.key}
                    type="button"
                    disabled={!tk.movable}
                    onClick={() => handleMoveToken(tk.tokenIndex)}
                    aria-label={`${tk.player.name} token ${tk.tokenIndex + 1}`}
                    className={`absolute flex items-end justify-center focus:outline-none ${
                      tk.movable ? "z-30 cursor-pointer" : tk.hopping ? "z-40" : "z-20"
                    }`}
                    style={{
                      width: `${cellPct * 1.02}%`,
                      height: `${cellPct * 1.28}%`,
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      transform: `translate(calc(-50% + ${tk.offsetX}%), calc(-78% + ${tk.offsetY}%)) scale(${scaleFactor})`,
                      transition: tk.hopping
                        ? "left 125ms cubic-bezier(0.22,0.8,0.3,1), top 125ms cubic-bezier(0.22,0.8,0.3,1)"
                        : "left 140ms ease-out, top 140ms ease-out, transform 140ms ease-out",
                    }}
                  >
                    {/* Golden ground halo beneath movable goti */}
                    {tk.movable && (
                      <span className="pointer-events-none absolute bottom-[6%] left-1/2 h-[42%] w-[82%] -translate-x-1/2 animate-ping rounded-full border-2 border-[#FDE047] bg-[#FDE047]/25" />
                    )}
                    <motion.div
                      animate={
                        tk.hopping
                          ? { y: [0, -16, 0], scale: [1, 1.18, 1] }
                          : tk.movable
                            ? { y: [0, -4, 0] }
                            : { y: 0, scale: 1 }
                      }
                      transition={
                        tk.hopping
                          ? { duration: 0.13, ease: "easeOut" }
                          : tk.movable
                            ? { duration: 0.72, repeat: Infinity, ease: "easeInOut" }
                            : { duration: 0.15 }
                      }
                      className="h-full w-full"
                    >
                      <SculptedGotiSvg
                        color={tk.player.color}
                        movable={tk.movable}
                        hopPhase={tk.hopping}
                      />
                    </motion.div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* SPLIT RIGHT FLANK OR FULLPAGE BOTTOM PODS */}
        {isSplit ? (
          <div className="flex h-full w-[62px] shrink-0 flex-col items-stretch justify-between py-1">
            {[
              { player: topRightPlayer, color: "green" as PartyLudoColor },
              { player: bottomRightPlayer, color: "yellow" as PartyLudoColor },
            ].map(({ player, color }) => {
              const s = COLOR_STYLES[color];
              const isTurn = Boolean(player && currentTurnPlayer?.partyId === player.partyId);
              return (
                <div
                  key={color}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-1.5 text-center transition ${
                    isTurn
                      ? "border-[#FDE047] bg-[#24130D]/95 shadow-[0_0_14px_rgba(253,224,71,0.38)]"
                      : "border-white/10 bg-[#160B09]/75"
                  } ${!player ? "opacity-40" : ""}`}
                >
                  {player ? (
                    <>
                      <div className="rounded-full p-[1.5px]" style={{ background: s.yardGrad }}>
                        <PartyAvatar dp={player.dp} name={player.name} size="xs" />
                      </div>
                      <span className="w-full truncate text-[9px] font-extrabold leading-tight text-[#FFF7ED]">
                        {player.name.split(" ")[0]}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[0, 1, 2, 3].map((pip) => (
                          <span
                            key={pip}
                            className="h-1 w-1 rounded-full"
                            style={{
                              backgroundColor:
                                pip < player.finishedCount ? s.fill : "rgba(255,255,255,0.18)",
                            }}
                          />
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="h-6 w-6 rounded-full border border-dashed border-white/25" />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex w-full max-w-[520px] shrink-0 items-center justify-between gap-2">
            <CornerPlayerPod
              player={bottomLeftPlayer}
              color="blue"
              isTurn={currentTurnPlayer?.partyId === bottomLeftPlayer?.partyId}
              isMe={bottomLeftPlayer?.partyId === profile.partyId}
              hasRolled={game.hasRolled}
            />
            <CornerPlayerPod
              player={bottomRightPlayer}
              color="yellow"
              isTurn={currentTurnPlayer?.partyId === bottomRightPlayer?.partyId}
              isMe={bottomRightPlayer?.partyId === profile.partyId}
              hasRolled={game.hasRolled}
              alignRight
            />
          </div>
        )}
      </div>

      {/* Ultra-compact Bottom 3D Dice Dock */}
      <div className="flex shrink-0 items-center justify-center border-t border-white/10 bg-black/40 px-4 py-2 backdrop-blur-md">
        <div className="flex w-full max-w-[460px] items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {currentTurnPlayer && (
              <div
                className="shrink-0 rounded-full p-[2px]"
                style={{ background: COLOR_STYLES[activeColor].yardGrad }}
              >
                <PartyAvatar
                  dp={currentTurnPlayer.dp}
                  name={currentTurnPlayer.name}
                  size={isSplit ? "xs" : "sm"}
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-xs font-black text-[#FFF7ED]">
                {currentTurnPlayer?.partyId === profile.partyId
                  ? "Your Turn"
                  : currentTurnPlayer?.name || "Turn"}
              </div>
              <div
                className={`flex items-center gap-1 text-[11px] font-bold ${
                  isMyTurn ? "text-[#FDE047]" : "text-[#FED7AA]/70"
                }`}
              >
                <Dices className="h-3 w-3 shrink-0" />
                <span>{turnCue}</span>
              </div>
            </div>
          </div>

          <TactileDiceCube
            value={game.diceValue}
            rolling={diceRolling}
            canRoll={isMyTurn && !game.hasRolled && !isAnimatingMove}
            accentColor={activeColor}
            onRoll={handleRollDice}
            compact={isSplit}
          />
        </div>
      </div>

      {/* ------------------------------------------------------------------- */}
      {/* VIEW 4: CLEAN VICTORY PODIUM OVERLAY                                */}
      {/* ------------------------------------------------------------------- */}
      <AnimatePresence>
        {game.phase === "finished" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.88, y: 18 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-sm rounded-3xl border border-[#FDE047]/45 bg-gradient-to-b from-[#33140E] to-[#160608] p-5 text-center shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
            >
              <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-[#FDE047] to-[#D97706] text-[#1C0A00] shadow-lg">
                <Trophy className="h-6 w-6" />
              </div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#FDE047]">
                Winner
              </p>

              {winnerPlayer && (
                <div className="mt-3 flex flex-col items-center gap-2">
                  <div
                    className="rounded-full p-[3px] shadow-[0_0_24px_rgba(253,224,71,0.45)]"
                    style={{ background: COLOR_STYLES[winnerPlayer.color].yardGrad }}
                  >
                    <PartyAvatar dp={winnerPlayer.dp} name={winnerPlayer.name} size="lg" />
                  </div>
                  <h3 className="text-lg font-black text-[#FFF7ED]">
                    {winnerPlayer.partyId === profile.partyId
                      ? "You Won!"
                      : winnerPlayer.name}
                  </h3>
                </div>
              )}

              {(game.potCredits || 0) > 0 && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-black tabular-nums text-[#FDE047]">
                  <Coins className="h-4 w-4" />
                  <span>
                    +{(game.payoutWinnerCredits || game.potCredits || 0).toLocaleString("en-IN")} Coins
                  </span>
                </div>
              )}

              {/* Standings */}
              <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-left">
                {[...game.players]
                  .sort((a, b) => b.finishedCount - a.finishedCount)
                  .map((p, idx) => (
                    <div
                      key={p.partyId}
                      className="flex items-center justify-between rounded-xl bg-black/30 px-3 py-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-4 text-[11px] font-black text-[#FDE047]">
                          #{idx + 1}
                        </span>
                        <PartyAvatar dp={p.dp} name={p.name} size="xs" />
                        <span className="truncate text-xs font-bold text-[#FFF7ED]">
                          {p.name}
                        </span>
                      </div>
                      <span className="text-[11px] font-extrabold tabular-nums text-[#FED7AA]">
                        {p.finishedCount}/4
                      </span>
                    </div>
                  ))}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleLeaveToLobby}
                  className="flex min-h-[44px] items-center justify-center rounded-2xl border border-white/15 bg-white/8 text-xs font-extrabold text-[#FFF7ED] hover:bg-white/15"
                >
                  New Match
                </button>
                <button
                  type="button"
                  onClick={handleRematch}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-[#FDE047] to-[#D97706] text-xs font-black text-[#1C0A00] shadow-md"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Rematch</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
