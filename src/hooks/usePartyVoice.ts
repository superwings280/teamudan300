import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PartyRoomSnapshot } from "../types/party";

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ],
};

export type MicPermissionStatus = "prompt" | "granted" | "denied" | "unsupported";

export type MicRequestReason =
  | "ok"
  | "dismissed"
  | "denied"
  | "iframe_blocked"
  | "system_denied"
  | "no_device"
  | "hardware_busy"
  | "insecure"
  | "unsupported";

export interface MicRequestResult {
  ok: boolean;
  denied?: boolean;
  reason: MicRequestReason;
  error?: string;
}

export interface LocalAudioTrack {
  id: string;
  name: string;
  url: string;
  size: number;
}

export const STORAGE_PARTY_MIC_GRANTED_KEY = "UDAN_PARTY_MIC_GRANTED";

function readSavedMicGranted(): boolean {
  try {
    return localStorage.getItem(STORAGE_PARTY_MIC_GRANTED_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSavedMicGranted(granted: boolean): void {
  try {
    if (granted) {
      localStorage.setItem(STORAGE_PARTY_MIC_GRANTED_KEY, "1");
    } else {
      localStorage.removeItem(STORAGE_PARTY_MIC_GRANTED_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

export function clearSavedMicPermission(): void {
  writeSavedMicGranted(false);
}

interface UsePartyVoiceOptions {
  myPartyId: string | null;
  activeRoom: PartyRoomSnapshot | null;
  sendSignal: (payload: Record<string, unknown>) => void;
  onVoiceError?: (msg: string) => void;
}

/**
 * Free Peer-to-Peer WebRTC Voice + Phone Storage Music Deck Engine for Live Party Rooms:
 * - Supports direct user-gesture `requestMicPermission()` so browsers ALWAYS display the real mic prompt.
 * - Unlocks remote audio playback (`unlockRoomAudio()`) on user taps so speakers never stay muted by autoplay policy.
 * - Broadcasts live voice activity (`seat_speaking`) via Web Audio AnalyserNode without UI lag.
 * - Plays downloaded audio/songs directly from phone storage & mixes live into WebRTC peer audio when Broadcast is ON.
 */
function createSilentWavDataUrl(): string {
  // 1-second silent 8kHz 16-bit mono PCM WAV so Chrome Android treats Party Audio as an active MediaSession
  const sampleRate = 8000;
  const numSamples = sampleRate;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

let cachedSilentWavUrl: string | null = null;
function getSilentWavDataUrl(): string {
  if (!cachedSilentWavUrl) {
    cachedSilentWavUrl = createSilentWavDataUrl();
  }
  return cachedSilentWavUrl;
}

export function usePartyVoice({
  myPartyId,
  activeRoom,
  sendSignal,
  onVoiceError,
}: UsePartyVoiceOptions) {
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const peerRecoveryTimersRef = useRef<Map<string, number>>(new Map());
  const remoteAudioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const keepaliveElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const micRecoveryTimerRef = useRef<number | null>(null);
  const lastSpeakingRef = useRef<boolean>(false);
  const speakerMutedRef = useRef<boolean>(false);
  const activeRoomRef = useRef<PartyRoomSnapshot | null>(activeRoom);
  activeRoomRef.current = activeRoom;
  const sendSignalRef = useRef(sendSignal);
  sendSignalRef.current = sendSignal;
  const onVoiceErrorRef = useRef(onVoiceError);
  onVoiceErrorRef.current = onVoiceError;

  // Phone storage local audio deck + Web Audio outgoing mixer refs
  const musicElRef = useRef<HTMLAudioElement | null>(null);
  const mixCtxRef = useRef<AudioContext | null>(null);
  const mixDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const musicSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const musicLocalGainRef = useRef<GainNode | null>(null);
  const musicBroadcastGainRef = useRef<GainNode | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const micGainRef = useRef<GainNode | null>(null);
  const attachedMicStreamRef = useRef<MediaStream | null>(null);

  const [micActive, setMicActive] = useState(false);
  const [isMicSpeakingLocal, setIsMicSpeakingLocal] = useState(false);
  const [localVoiceBands, setLocalVoiceBands] = useState<number[]>([0.2, 0.2, 0.2, 0.2, 0.2]);
  const [localMicGain, setLocalMicGain] = useState<number>(0);
  const [micError, setMicError] = useState("");
  const [micPermission, setMicPermission] = useState<MicPermissionStatus>(() =>
    readSavedMicGranted() ? "granted" : "prompt"
  );
  const micPermissionRef = useRef<MicPermissionStatus>(micPermission);
  micPermissionRef.current = micPermission;
  const micRequestInFlightRef = useRef<Promise<MicRequestResult> | null>(null);
  const [speakerMutedAll, setSpeakerMutedAll] = useState(false);
  speakerMutedRef.current = speakerMutedAll;
  const [locallyMutedPartyIds, setLocallyMutedPartyIds] = useState<string[]>([]);
  const locallyMutedIdsRef = useRef<Set<string>>(new Set());
  locallyMutedIdsRef.current = new Set(locallyMutedPartyIds.map((id) => id.toLowerCase()));

  const toggleLocalSpeakerMute = useCallback((partyId: string) => {
    const clean = String(partyId || "").trim();
    if (!clean) return;
    const lower = clean.toLowerCase();
    setLocallyMutedPartyIds((prev) =>
      prev.some((id) => id.toLowerCase() === lower)
        ? prev.filter((id) => id.toLowerCase() !== lower)
        : [...prev, clean]
    );
  }, []);

  useEffect(() => {
    setLocallyMutedPartyIds([]);
  }, [activeRoom?.roomId]);

  // Phone storage music state
  const [musicPlaylist, setMusicPlaylist] = useState<LocalAudioTrack[]>([]);
  const musicPlaylistRef = useRef<LocalAudioTrack[]>([]);
  musicPlaylistRef.current = musicPlaylist;
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const currentTrackIdRef = useRef<string | null>(null);
  currentTrackIdRef.current = currentTrackId;
  const [musicPlaying, setMusicPlaying] = useState(false);
  const musicPlayingRef = useRef(false);
  musicPlayingRef.current = musicPlaying;
  const [musicCurrentTime, setMusicCurrentTime] = useState(0);
  const [musicDuration, setMusicDuration] = useState(0);
  const [musicVolume, setMusicVolume] = useState(0.75);
  const musicVolumeRef = useRef(0.75);
  musicVolumeRef.current = musicVolume;
  const [musicLoop, setMusicLoop] = useState(false);
  const musicLoopRef = useRef(false);
  musicLoopRef.current = musicLoop;
  const [broadcastMusicToRoom, setBroadcastMusicToRoom] = useState(true);
  const broadcastMusicRef = useRef(true);
  broadcastMusicRef.current = broadcastMusicToRoom;

  const currentTrack = useMemo(
    () => musicPlaylist.find((t) => t.id === currentTrackId) || null,
    [musicPlaylist, currentTrackId]
  );

  const mySeat = activeRoom?.seats.find((s) => s.occupantPartyId === myPartyId) || null;
  const shouldTransmitMic = Boolean(
    mySeat && !mySeat.isSelfMuted && !mySeat.isMutedByHost
  );
  const shouldTransmitMicRef = useRef(shouldTransmitMic);
  shouldTransmitMicRef.current = shouldTransmitMic;

  // Stable string key of remote peer IDs so snapshot chat/reaction updates never re-trigger WebRTC negotiation
  const remotePeerIdsKey = useMemo(() => {
    if (!activeRoom || !myPartyId) return "";
    const peerIds = new Set<string>();
    if (activeRoom.hostPartyId && activeRoom.hostPartyId !== myPartyId) {
      peerIds.add(activeRoom.hostPartyId);
    }
    for (const v of activeRoom.viewers) {
      if (v.partyId && v.partyId !== myPartyId) peerIds.add(v.partyId);
    }
    for (const s of activeRoom.seats) {
      if (s.occupantPartyId && s.occupantPartyId !== myPartyId) {
        peerIds.add(s.occupantPartyId);
      }
    }
    return Array.from(peerIds).sort().join(",");
  }, [activeRoom, myPartyId]);

  // Monitor browser microphone permission status where supported and persist once granted
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicPermission("unsupported");
      return;
    }
    let permObj: PermissionStatus | null = null;
    let mounted = true;
    const syncPerm = (state: PermissionState) => {
      if (!mounted) return;
      if (state === "granted") {
        writeSavedMicGranted(true);
        setMicPermission("granted");
        setMicError("");
      } else if (state === "denied") {
        writeSavedMicGranted(false);
        setMicPermission("denied");
      } else {
        // Real browser state is "prompt": clear any stale saved flag so direct native Allow prompt fires cleanly
        writeSavedMicGranted(false);
        setMicPermission("prompt");
      }
    };
    const handlePermChange = () => {
      if (!permObj) return;
      syncPerm(permObj.state);
    };
    const queryAndSync = () => {
      if (!navigator.permissions?.query) return;
      navigator.permissions
        .query({ name: "microphone" as PermissionName })
        .then((status) => {
          if (!mounted) return;
          if (permObj && permObj !== status) {
            permObj.removeEventListener("change", handlePermChange);
          }
          permObj = status;
          syncPerm(status.state);
          status.removeEventListener("change", handlePermChange);
          status.addEventListener("change", handlePermChange);
        })
        .catch(() => {
          // Safari/Firefox may not support querying microphone permission directly
        });
    };
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        queryAndSync();
      }
    };
    queryAndSync();
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    return () => {
      mounted = false;
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      permObj?.removeEventListener("change", handlePermChange);
    };
  }, []);

  /**
   * Ensure Web Audio mixer graph exists to blend local phone music + mic into one clean outgoing WebRTC audio track.
   */
  const ensureAudioMixer = useCallback((): MediaStream | null => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return localStreamRef.current;

      if (!mixCtxRef.current || mixCtxRef.current.state === "closed") {
        const ctx = new AudioCtx();
        const dest = ctx.createMediaStreamDestination();
        ctx.onstatechange = () => {
          if (
            activeRoomRef.current &&
            (ctx.state === "suspended" || (ctx.state as string) === "interrupted")
          ) {
            void ctx.resume().catch(() => {});
          }
        };
        mixCtxRef.current = ctx;
        mixDestRef.current = dest;
        musicSourceRef.current = null;
        musicLocalGainRef.current = null;
        musicBroadcastGainRef.current = null;
        micSourceRef.current = null;
        micGainRef.current = null;
        attachedMicStreamRef.current = null;
      }

      const ctx = mixCtxRef.current;
      const dest = mixDestRef.current!;
      if (ctx.state === "suspended" || (ctx.state as string) === "interrupted") {
        void ctx.resume().catch(() => {});
      }

      // Connect local phone audio element into mixer (once per element)
      if (musicElRef.current && !musicSourceRef.current) {
        const src = ctx.createMediaElementSource(musicElRef.current);
        const localGain = ctx.createGain();
        const broadcastGain = ctx.createGain();
        localGain.gain.value = speakerMutedRef.current ? 0 : musicVolumeRef.current;
        broadcastGain.gain.value = broadcastMusicRef.current ? musicVolumeRef.current : 0;

        src.connect(localGain);
        localGain.connect(ctx.destination);

        src.connect(broadcastGain);
        broadcastGain.connect(dest);

        musicSourceRef.current = src;
        musicLocalGainRef.current = localGain;
        musicBroadcastGainRef.current = broadcastGain;
      }

      // Connect live microphone into mixer (ONLY to dest, never to ctx.destination to avoid self-echo!)
      if (
        localStreamRef.current &&
        localStreamRef.current !== attachedMicStreamRef.current &&
        localStreamRef.current.getAudioTracks().some((t) => t.readyState === "live")
      ) {
        try {
          micSourceRef.current?.disconnect();
          micGainRef.current?.disconnect();
        } catch {
          // ignore
        }
        const micSrc = ctx.createMediaStreamSource(localStreamRef.current);
        const micGain = ctx.createGain();
        micGain.gain.value = shouldTransmitMicRef.current ? 1 : 0;
        micSrc.connect(micGain);
        micGain.connect(dest);

        micSourceRef.current = micSrc;
        micGainRef.current = micGain;
        attachedMicStreamRef.current = localStreamRef.current;
      }

      return dest.stream;
    } catch {
      return localStreamRef.current;
    }
  }, []);

  const getOutgoingStream = useCallback((): MediaStream | null => {
    const musicMixingActive = Boolean(
      musicPlayingRef.current && broadcastMusicRef.current && musicSourceRef.current
    );
    if (musicMixingActive && mixDestRef.current) {
      return mixDestRef.current.stream;
    }
    // Fast-path: stream the raw hardware mic MediaStreamTrack directly into WebRTC so Android
    // screen lock never freezes outgoing voice via a suspended Web Audio AudioContext.
    if (
      localStreamRef.current &&
      localStreamRef.current.getAudioTracks().some((t) => t.readyState === "live")
    ) {
      return localStreamRef.current;
    }
    if (mixDestRef.current && (musicSourceRef.current || attachedMicStreamRef.current)) {
      return mixDestRef.current.stream;
    }
    return null;
  }, []);

  const closePeer = useCallback((remotePartyId: string) => {
    const recTimer = peerRecoveryTimersRef.current.get(remotePartyId);
    if (recTimer !== undefined) {
      window.clearTimeout(recTimer);
      peerRecoveryTimersRef.current.delete(remotePartyId);
    }
    const pc = peersRef.current.get(remotePartyId);
    if (pc) {
      try {
        pc.close();
      } catch {
        // ignore
      }
      peersRef.current.delete(remotePartyId);
    }
    const audioEl = remoteAudioElsRef.current.get(remotePartyId);
    if (audioEl) {
      audioEl.srcObject = null;
      audioEl.remove();
      remoteAudioElsRef.current.delete(remotePartyId);
    }
  }, []);

  // Soft-mute mic tracks while staying in room so browser NEVER re-prompts on unmute/seat switch
  const muteLocalMic = useCallback(() => {
    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        track.enabled = false;
      }
    }
    if (micGainRef.current) {
      micGainRef.current.gain.value = 0;
    }
    if (lastSpeakingRef.current) {
      lastSpeakingRef.current = false;
      sendSignalRef.current({ type: "seat_speaking", speaking: false });
    }
    setIsMicSpeakingLocal(false);
    setLocalMicGain(0);
    setMicActive(false);
  }, []);

  // Full hardware mic release (only on room exit, logout, or unmount)
  const releaseLocalMic = useCallback(() => {
    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    try {
      micSourceRef.current?.disconnect();
      micGainRef.current?.disconnect();
    } catch {
      // ignore
    }
    micSourceRef.current = null;
    micGainRef.current = null;
    attachedMicStreamRef.current = null;

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    if (lastSpeakingRef.current) {
      lastSpeakingRef.current = false;
      sendSignalRef.current({ type: "seat_speaking", speaking: false });
    }
    setIsMicSpeakingLocal(false);
    setLocalMicGain(0);
    setMicActive(false);
  }, []);

  const stopAndClearLocalMusic = useCallback(() => {
    if (musicElRef.current) {
      try {
        musicElRef.current.pause();
        musicElRef.current.removeAttribute("src");
        musicElRef.current.load();
      } catch {
        // ignore
      }
    }
    if (musicPlaylistRef.current.length > 0) {
      for (const track of musicPlaylistRef.current) {
        try {
          URL.revokeObjectURL(track.url);
        } catch {
          // ignore
        }
      }
      musicPlaylistRef.current = [];
    }
    setMusicPlaylist((prev) => (prev.length === 0 ? prev : []));
    setCurrentTrackId((prev) => (prev === null ? prev : null));
    setMusicPlaying((prev) => (prev ? false : prev));
    setMusicCurrentTime((prev) => (prev === 0 ? prev : 0));
    setMusicDuration((prev) => (prev === 0 ? prev : 0));
  }, []);

  const cleanupAllPeers = useCallback(() => {
    for (const id of Array.from(peersRef.current.keys())) {
      closePeer(id);
    }
  }, [closePeer]);

  const startVadMonitor = useCallback(
    (stream: MediaStream) => {
      if (vadTimerRef.current !== null) {
        window.clearInterval(vadTimerRef.current);
        vadTimerRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        ctx.onstatechange = () => {
          if (
            activeRoomRef.current &&
            shouldTransmitMicRef.current &&
            (ctx.state === "suspended" || (ctx.state as string) === "interrupted")
          ) {
            void ctx.resume().catch(() => {});
          }
        };
        audioCtxRef.current = ctx;
        if (ctx.state === "suspended" || (ctx.state as string) === "interrupted") {
          void ctx.resume().catch(() => {});
        }
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.5;
        src.connect(analyser);
        const dataArr = new Uint8Array(analyser.frequencyBinCount);
        let noiseFloor = 10;
        let hangoverUntilMs = 0;

        vadTimerRef.current = window.setInterval(() => {
          const hasEnabledTrack = stream
            .getAudioTracks()
            .some((t) => t.enabled && t.readyState === "live");
          if (!hasEnabledTrack) {
            if (lastSpeakingRef.current) {
              lastSpeakingRef.current = false;
              setIsMicSpeakingLocal(false);
              setLocalVoiceBands([0.2, 0.2, 0.2, 0.2, 0.2]);
              sendSignalRef.current({ type: "seat_speaking", speaking: false });
            }
            return;
          }

          analyser.getByteFrequencyData(dataArr);
          // Focus on human speech frequencies (~180Hz-3600Hz -> bins 2..28) to reject low hum
          let voiceSum = 0;
          let peakBin = 0;
          const startBin = 2;
          const endBin = Math.min(dataArr.length - 1, 28);
          for (let i = startBin; i <= endBin; i++) {
            const v = dataArr[i];
            voiceSum += v;
            if (v > peakBin) peakBin = v;
          }
          const voiceAvg = voiceSum / Math.max(1, endBin - startBin + 1);

          // Adapt noise floor slowly when energy is low
          if (voiceAvg < noiseFloor + 6) {
            noiseFloor = noiseFloor * 0.9 + voiceAvg * 0.1;
          }

          const now = Date.now();
          const speechDetected = voiceAvg > Math.max(18, noiseFloor + 11) || peakBin > 52;
          if (speechDetected) {
            hangoverUntilMs = now + 420;
          }
          const speakingNow = speechDetected || now < hangoverUntilMs;
          const computedGain = Math.max(
            0,
            Math.min(100, Math.round(((voiceAvg * 0.65 + peakBin * 0.35) / 145) * 100))
          );
          setLocalMicGain((prev) => (Math.abs(prev - computedGain) >= 4 || (computedGain === 0 && prev !== 0) ? computedGain : prev));

          if (speakingNow) {
            const bandRanges: Array<[number, number]> = [
              [2, 5],
              [6, 10],
              [11, 15],
              [16, 21],
              [22, 28],
            ];
            const nextBands = bandRanges.map(([fromBin, toBin]) => {
              let bandPeak = 0;
              let bandSum = 0;
              let count = 0;
              const hi = Math.min(dataArr.length - 1, toBin);
              for (let b = fromBin; b <= hi; b++) {
                const val = dataArr[b] || 0;
                bandSum += val;
                if (val > bandPeak) bandPeak = val;
                count++;
              }
              const avg = count > 0 ? bandSum / count : 0;
              const energy = avg * 0.65 + bandPeak * 0.35;
              const normalized = Math.max(0.22, Math.min(1, (energy - noiseFloor * 0.5) / 135));
              return Number(normalized.toFixed(2));
            });
            setLocalVoiceBands(nextBands);
          }

          if (speakingNow !== lastSpeakingRef.current) {
            lastSpeakingRef.current = speakingNow;
            setIsMicSpeakingLocal(speakingNow);
            if (!speakingNow) {
              setLocalVoiceBands([0.2, 0.2, 0.2, 0.2, 0.2]);
            }
            sendSignalRef.current({ type: "seat_speaking", speaking: speakingNow });
          }
        }, 160);
      } catch {
        // Ignore VAD failure on restricted audio contexts
      }
    },
    []
  );

  const getOrCreatePeer = useCallback(
    (remotePartyId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(remotePartyId);
      if (existing && existing.connectionState !== "closed") {
        return existing;
      }
      const pc = new RTCPeerConnection(RTC_CONFIG);

      const outgoing = getOutgoingStream();
      if (outgoing) {
        for (const track of outgoing.getTracks()) {
          pc.addTrack(track, outgoing);
        }
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignalRef.current({
            type: "webrtc_ice",
            toPartyId: remotePartyId,
            candidate: ev.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (ev) => {
        const stream = ev.streams[0];
        if (!stream) return;
        let audioEl = remoteAudioElsRef.current.get(remotePartyId);
        if (!audioEl) {
          audioEl = document.createElement("audio");
          audioEl.autoplay = true;
          audioEl.setAttribute("playsinline", "true");
          audioEl.style.display = "none";
          document.body.appendChild(audioEl);
          remoteAudioElsRef.current.set(remotePartyId, audioEl);
        }
        audioEl.muted =
          speakerMutedRef.current ||
          locallyMutedIdsRef.current.has(remotePartyId.toLowerCase());
        audioEl.srcObject = stream;
        void audioEl.play().catch(() => {
          // Will play cleanly on next user tap via unlockRoomAudio()
        });
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          const prevT = peerRecoveryTimersRef.current.get(remotePartyId);
          if (prevT !== undefined) {
            window.clearTimeout(prevT);
            peerRecoveryTimersRef.current.delete(remotePartyId);
          }
          return;
        }
        if (pc.connectionState === "disconnected") {
          if (!peerRecoveryTimersRef.current.has(remotePartyId)) {
            const t = window.setTimeout(() => {
              peerRecoveryTimersRef.current.delete(remotePartyId);
              const cur = peersRef.current.get(remotePartyId);
              if (
                !cur ||
                (cur.connectionState !== "disconnected" && cur.connectionState !== "failed")
              ) {
                return;
              }
              if (getOutgoingStream()?.getAudioTracks()[0]) {
                void (async () => {
                  try {
                    const offer = await cur.createOffer({
                      iceRestart: true,
                      offerToReceiveAudio: true,
                    });
                    await cur.setLocalDescription(offer);
                    sendSignalRef.current({
                      type: "webrtc_offer",
                      toPartyId: remotePartyId,
                      sdp: offer,
                    });
                  } catch {
                    closePeer(remotePartyId);
                  }
                })();
              } else {
                sendSignalRef.current({ type: "webrtc_resync" });
              }
            }, 2200);
            peerRecoveryTimersRef.current.set(remotePartyId, t);
          }
          return;
        }
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          closePeer(remotePartyId);
          if (activeRoomRef.current) {
            sendSignalRef.current({ type: "webrtc_resync" });
          }
        }
      };

      peersRef.current.set(remotePartyId, pc);
      return pc;
    },
    [closePeer, getOutgoingStream]
  );

  const pushOffersToCurrentPeers = useCallback(
    async (onlyTargetPartyId?: string) => {
      const stream = getOutgoingStream();
      const room = activeRoomRef.current;
      if (!stream || !room || !myPartyId) return;

      const outgoingTrack = stream.getAudioTracks()[0] || null;
      if (!outgoingTrack) return;

      const peerSet = new Set<string>();
      if (room.hostPartyId) peerSet.add(room.hostPartyId);
      for (const v of room.viewers) {
        if (v.partyId) peerSet.add(v.partyId);
      }
      for (const s of room.seats) {
        if (s.occupantPartyId) peerSet.add(s.occupantPartyId);
      }
      const targets = Array.from(peerSet).filter(
        (pid) => pid !== myPartyId && (!onlyTargetPartyId || pid === onlyTargetPartyId)
      );

      for (const targetId of targets) {
        try {
          const existing = peersRef.current.get(targetId);
          if (
            existing &&
            existing.signalingState === "stable" &&
            existing.connectionState !== "failed" &&
            existing.connectionState !== "closed"
          ) {
            const audioSender = existing.getSenders().find((s) => s.track?.kind === "audio" || s.track === null);
            if (audioSender) {
              if (audioSender.track !== outgoingTrack) {
                await audioSender.replaceTrack(outgoingTrack);
              }
              if (existing.connectionState === "disconnected") {
                const offer = await existing.createOffer({
                  iceRestart: true,
                  offerToReceiveAudio: true,
                });
                await existing.setLocalDescription(offer);
                sendSignalRef.current({
                  type: "webrtc_offer",
                  toPartyId: targetId,
                  sdp: offer,
                });
              }
              continue;
            }
          }
          const pc = getOrCreatePeer(targetId);
          const audioSender = pc.getSenders().find((s) => s.track?.kind === "audio");
          if (audioSender) {
            if (audioSender.track !== outgoingTrack) {
              await audioSender.replaceTrack(outgoingTrack);
            }
          } else {
            pc.addTrack(outgoingTrack, stream);
          }
          const offer = await pc.createOffer({ offerToReceiveAudio: true });
          await pc.setLocalDescription(offer);
          sendSignalRef.current({
            type: "webrtc_offer",
            toPartyId: targetId,
            sdp: offer,
          });
        } catch {
          // Ignore single peer failure
        }
      }
    },
    [getOrCreatePeer, getOutgoingStream, myPartyId]
  );

  /**
   * Call DIRECTLY inside user click handlers (Unmute / Take Seat / Accept Seat Invite)
   * with ZERO prior awaits so browsers ALWAYS trigger the native Microphone Allow popup!
   */
  const requestMicPermission = useCallback(
    async (options?: { silentToast?: boolean }): Promise<MicRequestResult> => {
      // 1. Check secure context & MediaDevices API synchronously
      if (typeof window !== "undefined" && window.isSecureContext === false) {
        const msg = "Microphone requires a secure HTTPS connection.";
        setMicPermission("unsupported");
        setMicError(msg);
        if (!options?.silentToast) onVoiceErrorRef.current?.(msg);
        return { ok: false, denied: false, reason: "insecure", error: msg };
      }

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        const msg = "Microphone is not supported in this browser.";
        setMicPermission("unsupported");
        setMicError(msg);
        if (!options?.silentToast) onVoiceErrorRef.current?.(msg);
        return { ok: false, denied: false, reason: "unsupported", error: msg };
      }

      // 2. Reuse existing live mic stream without re-calling getUserMedia (zero re-prompt!)
      if (
        localStreamRef.current &&
        localStreamRef.current.getAudioTracks().some((t) => t.readyState === "live")
      ) {
        for (const t of localStreamRef.current.getAudioTracks()) {
          t.enabled = true;
        }
        if (micGainRef.current) micGainRef.current.gain.value = 1;
        writeSavedMicGranted(true);
        setMicPermission("granted");
        setMicError("");
        setMicActive(true);
        ensureAudioMixer();
        startVadMonitor(localStreamRef.current);
        void pushOffersToCurrentPeers();
        return { ok: true, reason: "ok" };
      }

      // 3. Deduplicate concurrent getUserMedia requests so Android Chrome never aborts colliding prompts
      if (micRequestInFlightRef.current) {
        return micRequestInFlightRef.current;
      }

      const run = (async (): Promise<MicRequestResult> => {
        const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
        try {
          // Invoke getUserMedia({ audio: true }) as the VERY FIRST async call to preserve
          // transient user gesture activation and avoid Android/OEM constraint rejections.
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const primaryTrack = stream.getAudioTracks()[0];
          if (primaryTrack) {
            primaryTrack.onended = () => {
              if (localStreamRef.current !== stream) return;
              localStreamRef.current = null;
              setMicActive(false);
              if (
                activeRoomRef.current &&
                shouldTransmitMicRef.current &&
                micPermissionRef.current === "granted"
              ) {
                if (micRecoveryTimerRef.current !== null) {
                  window.clearTimeout(micRecoveryTimerRef.current);
                }
                micRecoveryTimerRef.current = window.setTimeout(() => {
                  micRecoveryTimerRef.current = null;
                  if (
                    activeRoomRef.current &&
                    shouldTransmitMicRef.current &&
                    micPermissionRef.current === "granted"
                  ) {
                    void requestMicPermission({ silentToast: true });
                  }
                }, 400);
              }
            };
            primaryTrack.onunmute = () => {
              if (activeRoomRef.current && shouldTransmitMicRef.current) {
                void pushOffersToCurrentPeers();
              }
            };
            if (primaryTrack.applyConstraints) {
              void primaryTrack
                .applyConstraints({
                  echoCancellation: true,
                  noiseSuppression: true,
                  autoGainControl: true,
                })
                .catch(() => {
                  // Keep plain audio stream if device does not support optional DSP constraints
                });
            }
          }

          localStreamRef.current = stream;
          writeSavedMicGranted(true);
          setMicPermission("granted");
          setMicError("");
          setMicActive(true);
          ensureAudioMixer();
          startVadMonitor(stream);
          void pushOffersToCurrentPeers();
          return { ok: true, reason: "ok" };
        } catch (err) {
          const elapsedMs =
            (typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt;
          const errName = err instanceof DOMException ? err.name : "";
          const errMsg = err instanceof Error ? err.message : String(err || "");
          const isPermDenied =
            errName === "NotAllowedError" ||
            errName === "PermissionDeniedError" ||
            errName === "SecurityError";

          // Diagnose exact browser state AFTER failure (never before getUserMedia!)
          let queriedState: PermissionState | "unknown" = "unknown";
          try {
            if (navigator.permissions?.query) {
              const st = await navigator.permissions.query({
                name: "microphone" as PermissionName,
              });
              queriedState = st.state;
            }
          } catch {
            // Ignore browsers without permissions.query('microphone')
          }

          let isInIframe = false;
          try {
            isInIframe = window.self !== window.top;
          } catch {
            isInIframe = true;
          }

          let policyAllowsMic: boolean | null = null;
          try {
            const docWithPolicy = document as Document & {
              permissionsPolicy?: { allowsFeature?: (f: string) => boolean };
              featurePolicy?: { allowsFeature?: (f: string) => boolean };
            };
            const policy = docWithPolicy.permissionsPolicy || docWithPolicy.featurePolicy;
            if (policy?.allowsFeature) {
              policyAllowsMic = policy.allowsFeature("microphone");
            }
          } catch {
            // Ignore unsupported permissionsPolicy
          }

          let reason: MicRequestReason = "denied";
          let message = "Microphone permission is required to speak on Crown Seats.";

          if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
            reason = "no_device";
            message = "No microphone detected on this device.";
          } else if (errName === "NotReadableError" || errName === "TrackStartError") {
            reason = "hardware_busy";
            message =
              "Microphone is currently in use by another app or call. Close the other audio app and tap Mic again.";
          } else if (isPermDenied) {
            if (/permission denied by system/i.test(errMsg)) {
              reason = "system_denied";
              writeSavedMicGranted(false);
              setMicPermission("denied");
              message =
                "Microphone is turned OFF for your browser in Phone App Permissions. Enable Microphone for Chrome in phone settings and tap Retry.";
            } else if (
              policyAllowsMic === false ||
              /permissions?\s*policy|feature\s*policy/i.test(errMsg) ||
              (isInIframe && queriedState !== "denied" && elapsedMs < 350)
            ) {
              reason = "iframe_blocked";
              writeSavedMicGranted(false);
              setMicPermission("prompt");
              message =
                "Embedded preview frame blocked the native Microphone popup. Open the app directly in Chrome to tap Allow Microphone.";
            } else if (/dismiss/i.test(errMsg) || queriedState === "prompt") {
              reason = "dismissed";
              writeSavedMicGranted(false);
              setMicPermission("prompt");
              message =
                "Microphone prompt was dismissed. Tap the Mic button again and choose Allow.";
            } else {
              reason = "denied";
              writeSavedMicGranted(false);
              setMicPermission("denied");
              message =
                "Microphone is currently blocked for this site in Chrome. Set Microphone to Allow in the address bar icon and it will activate immediately.";
            }
          } else if (errMsg) {
            reason = "hardware_busy";
            message = errMsg;
          }

          setMicError(reason === "dismissed" ? "" : message);
          setMicActive(false);
          if (!options?.silentToast) onVoiceErrorRef.current?.(message);
          return {
            ok: false,
            denied: reason === "denied" || reason === "system_denied",
            reason,
            error: message,
          };
        } finally {
          micRequestInFlightRef.current = null;
        }
      })();

      micRequestInFlightRef.current = run;
      return run;
    },
    [ensureAudioMixer, pushOffersToCurrentPeers, startVadMonitor]
  );

  /* ==================== PHONE STORAGE AUDIO / SONG PLAYER ==================== */

  const ensureMusicElement = useCallback((): HTMLAudioElement => {
    if (musicElRef.current) return musicElRef.current;
    const el = document.createElement("audio");
    el.preload = "metadata";
    el.setAttribute("playsinline", "true");
    el.style.display = "none";

    el.addEventListener("timeupdate", () => {
      setMusicCurrentTime(el.currentTime || 0);
    });
    el.addEventListener("loadedmetadata", () => {
      setMusicDuration(Number.isFinite(el.duration) ? el.duration : 0);
    });
    el.addEventListener("play", () => setMusicPlaying(true));
    el.addEventListener("pause", () => setMusicPlaying(false));
    el.addEventListener("ended", () => {
      if (musicLoopRef.current) {
        el.currentTime = 0;
        void el.play().catch(() => {});
        return;
      }
      const list = musicPlaylistRef.current;
      const curIdx = list.findIndex((t) => t.id === currentTrackIdRef.current);
      if (list.length > 1 && curIdx >= 0) {
        const nextItem = list[(curIdx + 1) % list.length];
        setCurrentTrackId(nextItem.id);
        el.src = nextItem.url;
        void el.play().catch(() => {});
      } else {
        setMusicPlaying(false);
      }
    });

    document.body.appendChild(el);
    musicElRef.current = el;
    return el;
  }, []);

  const playLocalTrack = useCallback(
    async (trackId?: string) => {
      const list = musicPlaylistRef.current;
      if (list.length === 0) return;
      const target =
        (trackId ? list.find((t) => t.id === trackId) : null) ||
        list.find((t) => t.id === currentTrackIdRef.current) ||
        list[0];
      if (!target) return;

      const el = ensureMusicElement();
      ensureAudioMixer();
      if (mixCtxRef.current && mixCtxRef.current.state === "suspended") {
        await mixCtxRef.current.resume().catch(() => {});
      }
      if (el.src !== target.url) {
        el.src = target.url;
        setMusicCurrentTime(0);
        setMusicDuration(0);
      }
      setCurrentTrackId(target.id);
      try {
        await el.play();
        setMusicPlaying(true);
        if (broadcastMusicRef.current && activeRoomRef.current) {
          void pushOffersToCurrentPeers();
        }
      } catch {
        onVoiceErrorRef.current?.("Tap Play again to start audio playback.");
      }
    },
    [ensureAudioMixer, ensureMusicElement, pushOffersToCurrentPeers]
  );

  const toggleMusicPlay = useCallback(async () => {
    const el = musicElRef.current;
    if (el && !el.paused && currentTrackIdRef.current) {
      el.pause();
      setMusicPlaying(false);
      return;
    }
    await playLocalTrack(currentTrackIdRef.current || undefined);
  }, [playLocalTrack]);

  const nextLocalTrack = useCallback(() => {
    const list = musicPlaylistRef.current;
    if (list.length === 0) return;
    const idx = list.findIndex((t) => t.id === currentTrackIdRef.current);
    const next = list[(idx + 1) % list.length];
    if (next) void playLocalTrack(next.id);
  }, [playLocalTrack]);

  const prevLocalTrack = useCallback(() => {
    const list = musicPlaylistRef.current;
    if (list.length === 0) return;
    const idx = list.findIndex((t) => t.id === currentTrackIdRef.current);
    const prev = list[(idx - 1 + list.length) % list.length];
    if (prev) void playLocalTrack(prev.id);
  }, [playLocalTrack]);

  const seekLocalMusic = useCallback((seconds: number) => {
    const el = musicElRef.current;
    if (!el || !Number.isFinite(seconds)) return;
    el.currentTime = Math.max(0, Math.min(seconds, el.duration || seconds));
    setMusicCurrentTime(el.currentTime);
  }, []);

  const addLocalAudioFiles = useCallback(
    (files: FileList | File[]) => {
      const arr = Array.from(files || []);
      const valid = arr.filter(
        (f) =>
          f.type.startsWith("audio/") ||
          /\.(mp3|m4a|wav|ogg|aac|flac|opus|webm)$/i.test(f.name)
      );
      if (valid.length === 0) {
        onVoiceErrorRef.current?.("Please pick downloaded audio files (.mp3, .m4a, .wav, .aac, .ogg).");
        return 0;
      }
      const created: LocalAudioTrack[] = valid.map((file, idx) => ({
        id: `AUD-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name.replace(/\.[^/.]+$/, "").slice(0, 64),
        url: URL.createObjectURL(file),
        size: file.size,
      }));
      const nextList = [...musicPlaylistRef.current, ...created];
      musicPlaylistRef.current = nextList;
      setMusicPlaylist(nextList);

      // Auto-play the first picked song immediately if nothing is playing
      if (!currentTrackIdRef.current || !musicPlaying) {
        void playLocalTrack(created[0].id);
      }
      return created.length;
    },
    [musicPlaying, playLocalTrack]
  );

  const removeLocalAudioTrack = useCallback((id: string) => {
    const list = musicPlaylistRef.current;
    const target = list.find((t) => t.id === id);
    if (target) {
      try {
        URL.revokeObjectURL(target.url);
      } catch {
        // ignore
      }
    }
    const nextList = list.filter((t) => t.id !== id);
    musicPlaylistRef.current = nextList;
    setMusicPlaylist(nextList);

    if (currentTrackIdRef.current === id) {
      if (musicElRef.current) {
        musicElRef.current.pause();
        musicElRef.current.removeAttribute("src");
      }
      setMusicPlaying(false);
      setMusicCurrentTime(0);
      setMusicDuration(0);
      setCurrentTrackId(nextList[0]?.id || null);
    }
  }, []);

  // Sync music volume / speaker mute / broadcast toggle into Web Audio gain nodes
  useEffect(() => {
    if (musicLocalGainRef.current) {
      musicLocalGainRef.current.gain.value = speakerMutedAll ? 0 : musicVolume;
    }
    if (musicBroadcastGainRef.current) {
      musicBroadcastGainRef.current.gain.value = broadcastMusicToRoom ? musicVolume : 0;
    }
    if (activeRoom?.roomId) {
      if (musicPlaying && broadcastMusicToRoom) {
        ensureAudioMixer();
      }
      void pushOffersToCurrentPeers();
    }
  }, [
    musicVolume,
    speakerMutedAll,
    broadcastMusicToRoom,
    musicPlaying,
    activeRoom?.roomId,
    ensureAudioMixer,
    pushOffersToCurrentPeers,
  ]);

  const ensureKeepaliveAudio = useCallback((shouldRun: boolean) => {
    if (typeof document === "undefined") return;
    if (!shouldRun) {
      if (keepaliveElRef.current && !keepaliveElRef.current.paused) {
        try {
          keepaliveElRef.current.pause();
        } catch {
          // ignore
        }
      }
      return;
    }
    let el = keepaliveElRef.current;
    if (!el) {
      el = document.createElement("audio");
      el.loop = true;
      el.volume = 0.01;
      el.setAttribute("playsinline", "true");
      el.style.display = "none";
      el.src = getSilentWavDataUrl();
      document.body.appendChild(el);
      keepaliveElRef.current = el;
    }
    if (el.paused) {
      void el.play().catch(() => {
        // Requires user tap first; unlockRoomAudio() will start it
      });
    }
  }, []);

  /**
   * Call on any user click inside the room to guarantee remote speakers & lock-screen keepalive are unlocked
   * from browser autoplay restrictions.
   */
  const unlockRoomAudio = useCallback(() => {
    if (audioCtxRef.current && audioCtxRef.current.state !== "running") {
      void audioCtxRef.current.resume().catch(() => {});
    }
    if (mixCtxRef.current && mixCtxRef.current.state !== "running") {
      void mixCtxRef.current.resume().catch(() => {});
    }
    if (
      activeRoomRef.current &&
      (shouldTransmitMicRef.current || !speakerMutedRef.current || musicPlayingRef.current)
    ) {
      ensureKeepaliveAudio(true);
    }
    for (const [remoteId, audioEl] of remoteAudioElsRef.current.entries()) {
      audioEl.muted =
        speakerMutedRef.current || locallyMutedIdsRef.current.has(remoteId.toLowerCase());
      if (!audioEl.muted && audioEl.paused) {
        void audioEl.play().catch(() => {});
      }
    }
  }, [ensureKeepaliveAudio]);

  /**
   * Recover audio contexts, live microphone track, and any stalled WebRTC peers after screen lock/unlock or OS focus changes.
   */
  const recoverAudioAndPeers = useCallback(() => {
    if (!activeRoomRef.current) return;
    unlockRoomAudio();

    if (
      shouldTransmitMicRef.current &&
      micPermissionRef.current === "granted" &&
      (!localStreamRef.current ||
        !localStreamRef.current.getAudioTracks().some((t) => t.readyState === "live"))
    ) {
      void requestMicPermission({ silentToast: true });
    } else if (shouldTransmitMicRef.current && localStreamRef.current) {
      for (const t of localStreamRef.current.getAudioTracks()) {
        t.enabled = true;
      }
    }

    let needsResync = false;
    for (const [peerId, pc] of peersRef.current.entries()) {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        closePeer(peerId);
        needsResync = true;
      } else if (
        pc.connectionState === "disconnected" ||
        pc.iceConnectionState === "disconnected"
      ) {
        needsResync = true;
      }
    }
    if (getOutgoingStream()?.getAudioTracks()[0]) {
      void pushOffersToCurrentPeers();
    } else if (needsResync || peersRef.current.size === 0) {
      sendSignalRef.current({ type: "webrtc_resync" });
    }
  }, [
    closePeer,
    getOutgoingStream,
    pushOffersToCurrentPeers,
    requestMicPermission,
    unlockRoomAudio,
  ]);

  const recoverAudioAndPeersRef = useRef(recoverAudioAndPeers);
  recoverAudioAndPeersRef.current = recoverAudioAndPeers;

  // Bind Android Lock-Screen MediaSession & Silent Keepalive Audio so Chrome keeps voice & mic alive on screen off
  useEffect(() => {
    const keepRunning = Boolean(
      activeRoom?.roomId && (shouldTransmitMic || !speakerMutedAll || musicPlaying)
    );
    ensureKeepaliveAudio(keepRunning);

    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    const ms = navigator.mediaSession;

    if (!activeRoom?.roomId) {
      try {
        ms.playbackState = "none";
        ms.metadata = null;
      } catch {
        // ignore
      }
      return;
    }

    try {
      const hostLabel = activeRoom.hostName ? `Host: ${activeRoom.hostName}` : "TEAM PARTY Live";
      const statusArtist = musicPlaying && currentTrack
        ? `${currentTrack.name} · ${activeRoom.title}`
        : shouldTransmitMic
          ? `Mic Live · ${hostLabel}`
          : speakerMutedAll
            ? `Muted · ${hostLabel}`
            : `Listening Live · ${hostLabel}`;

      ms.metadata = new MediaMetadata({
        title: musicPlaying && currentTrack ? currentTrack.name : activeRoom.title,
        artist: statusArtist,
        album: "TEAM PARTY Live Audio Room",
      });
      ms.playbackState = keepRunning ? "playing" : "paused";

      ms.setActionHandler("play", () => {
        unlockRoomAudio();
        setSpeakerMutedAll(false);
        if (currentTrackIdRef.current && musicElRef.current?.paused) {
          void playLocalTrack(currentTrackIdRef.current);
        }
        try {
          ms.playbackState = "playing";
        } catch {
          // ignore
        }
      });

      ms.setActionHandler("pause", () => {
        if (musicPlayingRef.current && musicElRef.current && !musicElRef.current.paused) {
          musicElRef.current.pause();
          setMusicPlaying(false);
        } else {
          setSpeakerMutedAll(true);
        }
        try {
          ms.playbackState = "paused";
        } catch {
          // ignore
        }
      });

      ms.setActionHandler("stop", () => {
        if (musicElRef.current && !musicElRef.current.paused) {
          musicElRef.current.pause();
          setMusicPlaying(false);
        }
        setSpeakerMutedAll(true);
        try {
          ms.playbackState = "paused";
        } catch {
          // ignore
        }
      });

      ms.setActionHandler(
        "nexttrack",
        musicPlaylist.length > 1 ? () => nextLocalTrack() : null
      );
      ms.setActionHandler(
        "previoustrack",
        musicPlaylist.length > 1 ? () => prevLocalTrack() : null
      );
    } catch {
      // Ignore partial MediaSession support on older browsers
    }
  }, [
    activeRoom?.roomId,
    activeRoom?.title,
    activeRoom?.hostName,
    shouldTransmitMic,
    speakerMutedAll,
    musicPlaying,
    currentTrack,
    musicPlaylist.length,
    ensureKeepaliveAudio,
    unlockRoomAudio,
    playLocalTrack,
    nextLocalTrack,
    prevLocalTrack,
  ]);

  // Monitor visibility, focus, pageshow & audio device changes to auto-heal voice/mic after lock/unlock
  useEffect(() => {
    if (!activeRoom?.roomId) return;
    const onResume = () => {
      recoverAudioAndPeersRef.current();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        recoverAudioAndPeersRef.current();
      } else {
        // Keep AudioContexts & keepalive alive right as screen locks/backgrounds
        if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
          void audioCtxRef.current.resume().catch(() => {});
        }
        if (mixCtxRef.current && mixCtxRef.current.state === "suspended") {
          void mixCtxRef.current.resume().catch(() => {});
        }
        if (
          shouldTransmitMicRef.current ||
          !speakerMutedRef.current ||
          musicPlayingRef.current
        ) {
          ensureKeepaliveAudio(true);
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onResume);
    window.addEventListener("pageshow", onResume);
    navigator.mediaDevices?.addEventListener?.("devicechange", onResume);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onResume);
      window.removeEventListener("pageshow", onResume);
      navigator.mediaDevices?.removeEventListener?.("devicechange", onResume);
    };
  }, [activeRoom?.roomId, ensureKeepaliveAudio]);

  // Sync speaker mute & per-speaker local mute toggles across all remote audio elements
  useEffect(() => {
    const mutedSet = new Set(locallyMutedPartyIds.map((id) => id.toLowerCase()));
    for (const [remoteId, audioEl] of remoteAudioElsRef.current.entries()) {
      const shouldMute = speakerMutedAll || mutedSet.has(remoteId.toLowerCase());
      audioEl.muted = shouldMute;
      if (!shouldMute && audioEl.paused) {
        void audioEl.play().catch(() => {});
      }
    }
  }, [speakerMutedAll, locallyMutedPartyIds]);

  // Synchronize mic capture & peer offers cleanly when seat state or peer list changes
  useEffect(() => {
    if (!activeRoom?.roomId || !myPartyId) {
      releaseLocalMic();
      stopAndClearLocalMusic();
      cleanupAllPeers();
      ensureKeepaliveAudio(false);
      return;
    }

    if (!shouldTransmitMic) {
      muteLocalMic();
      if (musicPlaying && broadcastMusicToRoom) {
        ensureAudioMixer();
        void pushOffersToCurrentPeers();
      }
      return;
    }

    if (
      localStreamRef.current &&
      localStreamRef.current.getAudioTracks().some((t) => t.readyState === "live")
    ) {
      for (const t of localStreamRef.current.getAudioTracks()) {
        t.enabled = true;
      }
      if (micGainRef.current) micGainRef.current.gain.value = 1;
      setMicActive(true);
      ensureAudioMixer();
      startVadMonitor(localStreamRef.current);
      void pushOffersToCurrentPeers();
    } else if (micPermissionRef.current === "granted") {
      // Silently resume mic capture ONLY when permission is already granted (never fire non-gesture prompts!)
      void requestMicPermission({ silentToast: true });
    }
  }, [
    activeRoom?.roomId,
    remotePeerIdsKey,
    myPartyId,
    shouldTransmitMic,
    musicPlaying,
    broadcastMusicToRoom,
    ensureAudioMixer,
    ensureKeepaliveAudio,
    pushOffersToCurrentPeers,
    requestMicPermission,
    startVadMonitor,
    muteLocalMic,
    releaseLocalMic,
    stopAndClearLocalMusic,
    cleanupAllPeers,
  ]);

  // Handle incoming WebRTC signaling messages from WebSocket
  const handleIncomingSignal = useCallback(
    async (msg: Record<string, unknown>) => {
      const type = String(msg.type || "");
      const fromPartyId = String(msg.fromPartyId || msg.partyId || "");
      if (!fromPartyId || fromPartyId === myPartyId) return;

      if (type === "webrtc_peer_left") {
        closePeer(fromPartyId);
        return;
      }

      if (type === "webrtc_peer_ready") {
        if (getOutgoingStream()?.getAudioTracks()[0]) {
          void pushOffersToCurrentPeers(fromPartyId);
        }
        return;
      }

      if (type === "webrtc_offer" && msg.sdp) {
        try {
          const pc = getOrCreatePeer(fromPartyId);
          if (pc.signalingState !== "stable") {
            const polite = (myPartyId || "") < fromPartyId;
            if (!polite) {
              return;
            }
            await pc.setLocalDescription({ type: "rollback" });
          }
          await pc.setRemoteDescription(
            new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit)
          );
          const outgoing = getOutgoingStream();
          if (outgoing) {
            const outgoingTrack = outgoing.getAudioTracks()[0];
            const audioSender = pc.getSenders().find((s) => s.track?.kind === "audio");
            if (audioSender && outgoingTrack) {
              if (audioSender.track !== outgoingTrack) {
                await audioSender.replaceTrack(outgoingTrack);
              }
            } else if (!audioSender) {
              for (const track of outgoing.getTracks()) {
                pc.addTrack(track, outgoing);
              }
            }
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignalRef.current({
            type: "webrtc_answer",
            toPartyId: fromPartyId,
            sdp: answer,
          });
        } catch {
          // Ignore glare or stale offer
        }
        return;
      }

      if (type === "webrtc_answer" && msg.sdp) {
        try {
          const pc = peersRef.current.get(fromPartyId);
          if (pc && pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(
              new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit)
            );
          }
        } catch {
          // Ignore stale answer
        }
        return;
      }

      if (type === "webrtc_ice" && msg.candidate) {
        try {
          const pc = peersRef.current.get(fromPartyId);
          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(
              new RTCIceCandidate(msg.candidate as RTCIceCandidateInit)
            );
          }
        } catch {
          // Ignore stale ICE
        }
      }
    },
    [myPartyId, closePeer, getOrCreatePeer, getOutgoingStream, pushOffersToCurrentPeers]
  );

  const stopVoice = useCallback(() => {
    if (micRecoveryTimerRef.current !== null) {
      window.clearTimeout(micRecoveryTimerRef.current);
      micRecoveryTimerRef.current = null;
    }
    releaseLocalMic();
    stopAndClearLocalMusic();
    cleanupAllPeers();
    setLocallyMutedPartyIds([]);
    ensureKeepaliveAudio(false);
    if (keepaliveElRef.current) {
      keepaliveElRef.current.removeAttribute("src");
      keepaliveElRef.current.remove();
      keepaliveElRef.current = null;
    }
    if (mixCtxRef.current && mixCtxRef.current.state !== "closed") {
      void mixCtxRef.current.close().catch(() => {});
      mixCtxRef.current = null;
      mixDestRef.current = null;
      musicSourceRef.current = null;
      musicLocalGainRef.current = null;
      musicBroadcastGainRef.current = null;
    }
    if (musicElRef.current) {
      musicElRef.current.remove();
      musicElRef.current = null;
    }
  }, [releaseLocalMic, stopAndClearLocalMusic, cleanupAllPeers, ensureKeepaliveAudio]);

  const stopVoiceRef = useRef(stopVoice);
  stopVoiceRef.current = stopVoice;

  // Full cleanup only on true unmount
  useEffect(() => {
    return () => {
      stopVoiceRef.current();
    };
  }, []);

  return {
    micActive,
    isMicSpeakingLocal,
    localVoiceBands,
    localMicGain,
    micError,
    micPermission,
    speakerMutedAll,
    setSpeakerMutedAll,
    locallyMutedPartyIds,
    toggleLocalSpeakerMute,
    requestMicPermission,
    unlockRoomAudio,
    recoverAudioAndPeers,
    handleIncomingSignal,
    stopVoice,
    // Phone storage music player deck
    musicPlaylist,
    currentTrack,
    currentTrackId,
    musicPlaying,
    musicCurrentTime,
    musicDuration,
    musicVolume,
    setMusicVolume,
    musicLoop,
    setMusicLoop,
    broadcastMusicToRoom,
    setBroadcastMusicToRoom,
    addLocalAudioFiles,
    removeLocalAudioTrack,
    playLocalTrack,
    toggleMusicPlay,
    nextLocalTrack,
    prevLocalTrack,
    seekLocalMusic,
  };
}
