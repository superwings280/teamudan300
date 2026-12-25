import type {
  PartyLudoColor,
  PartyLudoGameState,
  PartyLudoPlayerState,
} from "../types/party";

export const LUDO_COLORS: PartyLudoColor[] = ["red", "green", "yellow", "blue"];

export function createEmptyLudoGame(): PartyLudoGameState {
  return {
    phase: "lobby",
    players: [],
    turnIndex: 0,
    diceValue: null,
    hasRolled: false,
    consecutiveSixes: 0,
    winnerPartyId: null,
    winnerName: null,
    lastEvent: "Tap Join Table (2–4 players) to start a live Ludo match!",
    updatedAtMs: Date.now(),
  };
}

export const LUDO_COLOR_META: Record<
  PartyLudoColor,
  {
    label: string;
    hex: string;
    lightHex: string;
    darkHex: string;
    startOuterIdx: number;
    yardSlots: [number, number][];
    homeLane: [number, number][];
    homeGoal: [number, number];
  }
> = {
  red: {
    label: "Ruby Red",
    hex: "#E11D48",
    lightHex: "#FFE4E6",
    darkHex: "#9F1239",
    startOuterIdx: 0,
    yardSlots: [
      [1.4, 1.4],
      [1.4, 3.6],
      [3.6, 1.4],
      [3.6, 3.6],
    ],
    homeLane: [
      [7, 1],
      [7, 2],
      [7, 3],
      [7, 4],
      [7, 5],
    ],
    homeGoal: [7, 6.2],
  },
  green: {
    label: "Emerald",
    hex: "#10B981",
    lightHex: "#D1FAE5",
    darkHex: "#047857",
    startOuterIdx: 13,
    yardSlots: [
      [1.4, 10.4],
      [1.4, 12.6],
      [3.6, 10.4],
      [3.6, 12.6],
    ],
    homeLane: [
      [1, 7],
      [2, 7],
      [3, 7],
      [4, 7],
      [5, 7],
    ],
    homeGoal: [6.2, 7],
  },
  yellow: {
    label: "Royal Gold",
    hex: "#EAB308",
    lightHex: "#FEF9C3",
    darkHex: "#A16207",
    startOuterIdx: 26,
    yardSlots: [
      [10.4, 10.4],
      [10.4, 12.6],
      [12.6, 10.4],
      [12.6, 12.6],
    ],
    homeLane: [
      [7, 13],
      [7, 12],
      [7, 11],
      [7, 10],
      [7, 9],
    ],
    homeGoal: [7, 7.8],
  },
  blue: {
    label: "Sapphire",
    hex: "#2563EB",
    lightHex: "#DBEAFE",
    darkHex: "#1D4ED8",
    startOuterIdx: 39,
    yardSlots: [
      [10.4, 1.4],
      [10.4, 3.6],
      [12.6, 1.4],
      [12.6, 3.6],
    ],
    homeLane: [
      [13, 7],
      [12, 7],
      [11, 7],
      [10, 7],
      [9, 7],
    ],
    homeGoal: [7.8, 7],
  },
};

export const LUDO_OUTER_TRACK: [number, number][] = [
  // 0..4: Red arm top row
  [6, 1],
  [6, 2],
  [6, 3],
  [6, 4],
  [6, 5],
  // 5..10: Top arm left col
  [5, 6],
  [4, 6],
  [3, 6],
  [2, 6],
  [1, 6],
  [0, 6],
  // 11: Top center
  [0, 7],
  // 12..17: Top arm right col
  [0, 8],
  [1, 8],
  [2, 8],
  [3, 8],
  [4, 8],
  [5, 8],
  // 18..23: Right arm top row
  [6, 9],
  [6, 10],
  [6, 11],
  [6, 12],
  [6, 13],
  [6, 14],
  // 24: Right center
  [7, 14],
  // 25..30: Right arm bottom row
  [8, 14],
  [8, 13],
  [8, 12],
  [8, 11],
  [8, 10],
  [8, 9],
  // 31..36: Bottom arm right col
  [9, 8],
  [10, 8],
  [11, 8],
  [12, 8],
  [13, 8],
  [14, 8],
  // 37: Bottom center
  [14, 7],
  // 38..43: Bottom arm left col
  [14, 6],
  [13, 6],
  [12, 6],
  [11, 6],
  [10, 6],
  [9, 6],
  // 44..49: Left arm bottom row
  [8, 5],
  [8, 4],
  [8, 3],
  [8, 2],
  [8, 1],
  [8, 0],
  // 50..51: Left center + corner
  [7, 0],
  [6, 0],
];

export const LUDO_SAFE_OUTER_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const LUDO_STAR_INDICES = new Set<number>([8, 21, 34, 47]);

export function getOuterIndexForProgress(color: PartyLudoColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  const start = LUDO_COLOR_META[color].startOuterIdx;
  return (start + progress) % 52;
}

export function getTokenBoardCoord(
  color: PartyLudoColor,
  progress: number,
  tokenIndex: number
): [number, number] {
  const meta = LUDO_COLOR_META[color];
  if (progress < 0) {
    return meta.yardSlots[tokenIndex] || meta.yardSlots[0];
  }
  if (progress <= 50) {
    const outerIdx = getOuterIndexForProgress(color, progress)!;
    return LUDO_OUTER_TRACK[outerIdx];
  }
  if (progress <= 55) {
    return meta.homeLane[progress - 51] || meta.homeGoal;
  }
  return meta.homeGoal;
}

export function getMovableLudoTokenIndices(
  player: PartyLudoPlayerState,
  diceValue: number | null
): number[] {
  if (!diceValue || diceValue < 1 || diceValue > 6) return [];
  const movable: number[] = [];
  for (let i = 0; i < player.tokens.length; i++) {
    const p = player.tokens[i];
    if (p === 56) continue;
    if (p === -1) {
      if (diceValue === 6) movable.push(i);
      continue;
    }
    if (p + diceValue <= 56) {
      movable.push(i);
    }
  }
  return movable;
}

export function applyLudoDiceRoll(
  state: PartyLudoGameState,
  rolledValue: number
): {
  nextState: PartyLudoGameState;
  autoSkipped: boolean;
  forfeitedThreeSixes: boolean;
  movableTokens: number[];
} {
  const currentPlayer = state.players[state.turnIndex];
  if (!currentPlayer || state.phase !== "playing" || state.hasRolled) {
    return { nextState: state, autoSkipped: false, forfeitedThreeSixes: false, movableTokens: [] };
  }

  const nextSixes = rolledValue === 6 ? state.consecutiveSixes + 1 : 0;
  if (nextSixes >= 3) {
    const nextTurn = (state.turnIndex + 1) % state.players.length;
    return {
      nextState: {
        ...state,
        diceValue: rolledValue,
        hasRolled: false,
        consecutiveSixes: 0,
        turnIndex: nextTurn,
        lastEvent: `${currentPlayer.name} rolled three 6s in a row — turn skipped!`,
        updatedAtMs: Date.now(),
      },
      autoSkipped: true,
      forfeitedThreeSixes: true,
      movableTokens: [],
    };
  }

  const movableTokens = getMovableLudoTokenIndices(currentPlayer, rolledValue);
  if (movableTokens.length === 0) {
    const nextTurn = (state.turnIndex + 1) % state.players.length;
    return {
      nextState: {
        ...state,
        diceValue: rolledValue,
        hasRolled: false,
        consecutiveSixes: 0,
        turnIndex: nextTurn,
        lastEvent: `${currentPlayer.name} rolled ${rolledValue} — no valid moves.`,
        updatedAtMs: Date.now(),
      },
      autoSkipped: true,
      forfeitedThreeSixes: false,
      movableTokens: [],
    };
  }

  return {
    nextState: {
      ...state,
      diceValue: rolledValue,
      hasRolled: true,
      consecutiveSixes: nextSixes,
      lastEvent: `${currentPlayer.name} rolled ${rolledValue}!`,
      updatedAtMs: Date.now(),
    },
    autoSkipped: false,
    forfeitedThreeSixes: false,
    movableTokens,
  };
}

export function applyLudoTokenMove(
  state: PartyLudoGameState,
  tokenIndex: number
): {
  ok: boolean;
  nextState: PartyLudoGameState;
  capturedOpponent: boolean;
  reachedHome: boolean;
  bonusTurn: boolean;
} {
  if (state.phase !== "playing" || !state.hasRolled || !state.diceValue) {
    return { ok: false, nextState: state, capturedOpponent: false, reachedHome: false, bonusTurn: false };
  }
  const dice = state.diceValue;
  const players = state.players.map((p) => ({ ...p, tokens: [...p.tokens] }));
  const actor = players[state.turnIndex];
  if (!actor || tokenIndex < 0 || tokenIndex >= actor.tokens.length) {
    return { ok: false, nextState: state, capturedOpponent: false, reachedHome: false, bonusTurn: false };
  }

  const cur = actor.tokens[tokenIndex];
  let nextProg = cur;
  if (cur === -1) {
    if (dice !== 6) {
      return { ok: false, nextState: state, capturedOpponent: false, reachedHome: false, bonusTurn: false };
    }
    nextProg = 0;
  } else if (cur + dice <= 56) {
    nextProg = cur + dice;
  } else {
    return { ok: false, nextState: state, capturedOpponent: false, reachedHome: false, bonusTurn: false };
  }

  actor.tokens[tokenIndex] = nextProg;
  actor.finishedCount = actor.tokens.filter((t) => t === 56).length;

  let capturedOpponent = false;
  let capturedNames: string[] = [];
  if (nextProg >= 0 && nextProg <= 50) {
    const destOuter = getOuterIndexForProgress(actor.color, nextProg);
    if (destOuter !== null && !LUDO_SAFE_OUTER_INDICES.has(destOuter)) {
      for (const opp of players) {
        if (opp.partyId === actor.partyId) continue;
        for (let i = 0; i < opp.tokens.length; i++) {
          const oppOuter = getOuterIndexForProgress(opp.color, opp.tokens[i]);
          if (oppOuter === destOuter) {
            opp.tokens[i] = -1;
            capturedOpponent = true;
            capturedNames.push(opp.name.split(" ")[0] || opp.name);
          }
        }
      }
    }
  }

  const reachedHome = nextProg === 56;
  const wonMatch = actor.finishedCount >= 4;
  const bonusTurn = !wonMatch && (dice === 6 || capturedOpponent || reachedHome);
  const nextTurnIndex = bonusTurn ? state.turnIndex : (state.turnIndex + 1) % players.length;

  let eventText = `${actor.name} moved token #${tokenIndex + 1}`;
  if (cur === -1) {
    eventText = `${actor.name} entered a token onto the board!`;
  } else if (wonMatch) {
    eventText = `👑 ${actor.name} won the Ludo Match!`;
  } else if (reachedHome) {
    eventText = `🏠 ${actor.name} brought a token Home! Bonus roll!`;
  } else if (capturedOpponent) {
    eventText = `⚔️ ${actor.name} captured ${Array.from(new Set(capturedNames)).join(", ")}! Bonus roll!`;
  } else if (dice === 6) {
    eventText = `🎲 ${actor.name} rolled a 6 and gets a bonus roll!`;
  }

  return {
    ok: true,
    capturedOpponent,
    reachedHome,
    bonusTurn,
    nextState: {
      ...state,
      phase: wonMatch ? "finished" : "playing",
      players,
      turnIndex: nextTurnIndex,
      diceValue: null,
      hasRolled: false,
      consecutiveSixes: bonusTurn && dice === 6 ? state.consecutiveSixes : 0,
      winnerPartyId: wonMatch ? actor.partyId : null,
      winnerName: wonMatch ? actor.name : null,
      lastEvent: eventText,
      updatedAtMs: Date.now(),
    },
  };
}

export function chooseSmartBotTokenIndex(state: PartyLudoGameState): number {
  const player = state.players[state.turnIndex];
  const dice = state.diceValue;
  if (!player || !dice) return 0;
  const movable = getMovableLudoTokenIndices(player, dice);
  if (movable.length <= 1) return movable[0] ?? 0;

  let bestIdx = movable[0];
  let bestScore = -9999;

  for (const idx of movable) {
    const cur = player.tokens[idx];
    const next = cur === -1 ? 0 : cur + dice;
    let score = next;

    // Prioritize reaching Home exactly
    if (next === 56) score += 500;
    // Prioritize capturing an opponent
    if (next >= 0 && next <= 50) {
      const destOuter = getOuterIndexForProgress(player.color, next);
      if (destOuter !== null && !LUDO_SAFE_OUTER_INDICES.has(destOuter)) {
        for (const opp of state.players) {
          if (opp.partyId === player.partyId) continue;
          if (opp.tokens.some((tp) => getOuterIndexForProgress(opp.color, tp) === destOuter)) {
            score += 420;
            break;
          }
        }
      }
      if (destOuter !== null && LUDO_SAFE_OUTER_INDICES.has(destOuter)) {
        score += 120;
      }
    }
    // Entering home lane safely
    if (cur <= 50 && next > 50) score += 220;
    // Deploying new token from yard on 6
    if (cur === -1 && next === 0) score += 180;
    // Slight caution against leaving a safe square unless capturing
    if (cur >= 0 && cur <= 50) {
      const curOuter = getOuterIndexForProgress(player.color, cur);
      if (curOuter !== null && LUDO_SAFE_OUTER_INDICES.has(curOuter)) {
        score -= 30;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }

  return bestIdx;
}
