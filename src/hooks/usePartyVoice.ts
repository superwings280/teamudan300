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
 * Free Peer-to-Peer WebRTC Voice Engine for Live Party Crown Seats:
 * - Supports direct user-gesture `requestMicPermission()` so browsers ALWAYS display the real mic prompt.
 * - Unlocks remote audio playback (`unlockRoomAudio()`) on user taps so speakers never stay muted by autoplay policy.
 * - Broadcasts live voice activity (`seat_speaking`) via Web Audio AnalyserNode without UI lag.
 */
export function usePartyVoice({
  myPartyId,
  activeRoom,
  sendSignal,
  onVoiceError,
}: UsePartyVoiceOptions) {
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const lastSpeakingRef = useRef<boolean>(false);
  const speakerMutedRef = useRef<boolean>(false);
  const activeRoomRef = useRef<PartyRoomSnapshot | null>(activeRoom);
  activeRoomRef.current = activeRoom;

  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState("");
  const [micPermission, setMicPermission] = useState<MicPermissionStatus>(() =>
    readSavedMicGranted() ? "granted" : "prompt"
  );
  const [speakerMutedAll, setSpeakerMutedAll] = useState(false);
  speakerMutedRef.current = speakerMutedAll;

  const mySeat = activeRoom?.seats.find((s) => s.occupantPartyId === myPartyId) || null;
  const shouldTransmitMic = Boolean(
    mySeat && !mySeat.isSelfMuted && !mySeat.isMutedByHost
  );

  // Stable string key of remote peer IDs so snapshot chat/reaction updates never re-trigger WebRTC negotiation
  const remotePeerIdsKey = useMemo(() => {
    if (!activeRoom || !myPartyId) return "";
    return activeRoom.viewers
      .map((v) => v.partyId)
      .filter((pid) => pid !== myPartyId)
      .sort()
      .join(",");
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
      } else if (state === "denied") {
        writeSavedMicGranted(false);
        setMicPermission("denied");
      } else {
        setMicPermission(readSavedMicGranted() ? "granted" : "prompt");
      }
    };
    const handlePermChange = () => {
      if (!permObj) return;
      syncPerm(permObj.state);
    };
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "microphone" as PermissionName })
        .then((status) => {
          if (!mounted) return;
          permObj = status;
          syncPerm(status.state);
          status.addEventListener("change", handlePermChange);
        })
        .catch(() => {
          // Safari/Firefox may not support querying microphone permission directly
        });
    }
    return () => {
      mounted = false;
      permObj?.removeEventListener("change", handlePermChange);
    };
  }, []);

  const closePeer = useCallback((remotePartyId: string) => {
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
    if (lastSpeakingRef.current) {
      lastSpeakingRef.current = false;
      sendSignal({ type: "seat_speaking", speaking: false });
    }
    setMicActive(false);
  }, [sendSignal]);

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
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    if (lastSpeakingRef.current) {
      lastSpeakingRef.current = false;
      sendSignal({ type: "seat_speaking", speaking: false });
    }
    setMicActive(false);
  }, [sendSignal]);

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
        audioCtxRef.current = ctx;
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const dataArr = new Uint8Array(analyser.frequencyBinCount);
        vadTimerRef.current = window.setInterval(() => {
          analyser.getByteFrequencyData(dataArr);
          let sum = 0;
          for (let i = 0; i < dataArr.length; i++) sum += dataArr[i];
          const avg = sum / dataArr.length;
          const speakingNow = avg > 16;
          if (speakingNow !== lastSpeakingRef.current) {
            lastSpeakingRef.current = speakingNow;
            sendSignal({ type: "seat_speaking", speaking: speakingNow });
          }
        }, 250);
      } catch {
        // Ignore VAD failure on restricted audio contexts
      }
    },
    [sendSignal]
  );

  const getOrCreatePeer = useCallback(
    (remotePartyId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(remotePartyId);
      if (existing && existing.connectionState !== "closed") {
        return existing;
      }
      const pc = new RTCPeerConnection(RTC_CONFIG);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal({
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
        audioEl.muted = speakerMutedRef.current;
        audioEl.srcObject = stream;
        void audioEl.play().catch(() => {
          // Will play cleanly on next user tap via unlockRoomAudio()
        });
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          closePeer(remotePartyId);
        }
      };

      peersRef.current.set(remotePartyId, pc);
      return pc;
    },
    [closePeer, sendSignal]
  );

  const pushOffersToCurrentPeers = useCallback(async () => {
    const stream = localStreamRef.current;
    const room = activeRoomRef.current;
    if (!stream || !room || !myPartyId) return;

    const targets = room.viewers
      .map((v) => v.partyId)
      .filter((pid) => pid !== myPartyId);

    for (const targetId of targets) {
      try {
        const existing = peersRef.current.get(targetId);
        if (existing && existing.signalingState === "stable" && existing.getSenders().length > 0) {
          continue;
        }
        const pc = getOrCreatePeer(targetId);
        const alreadyHasTrack = pc.getSenders().some((s) => s.track?.kind === "audio");
        if (!alreadyHasTrack) {
          for (const track of stream.getTracks()) {
            pc.addTrack(track, stream);
          }
        }
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
        sendSignal({
          type: "webrtc_offer",
          toPartyId: targetId,
          sdp: offer,
        });
      } catch {
        // Ignore single peer failure
      }
    }
  }, [getOrCreatePeer, myPartyId, sendSignal]);

  /**
   * Call DIRECTLY inside user click handlers (Unmute / Take Seat / Accept Seat Invite)
   * so browsers always trigger the native Microphone Permission popup!
   */
  const requestMicPermission = useCallback(
    async (options?: { silentToast?: boolean }): Promise<{
      ok: boolean;
      denied?: boolean;
      error?: string;
    }> => {
      try {
        if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
          const msg = "Microphone is not supported in this browser.";
          setMicPermission("unsupported");
          setMicError(msg);
          if (!options?.silentToast) onVoiceError?.(msg);
          return { ok: false, denied: false, error: msg };
        }

        // Reuse existing live mic stream without re-calling getUserMedia (zero re-prompt!)
        if (
          localStreamRef.current &&
          localStreamRef.current.getAudioTracks().some((t) => t.readyState === "live")
        ) {
          for (const t of localStreamRef.current.getAudioTracks()) {
            t.enabled = true;
          }
          writeSavedMicGranted(true);
          setMicPermission("granted");
          setMicError("");
          setMicActive(true);
          startVadMonitor(localStreamRef.current);
          void pushOffersToCurrentPeers();
          return { ok: true };
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });

        localStreamRef.current = stream;
        writeSavedMicGranted(true);
        setMicPermission("granted");
        setMicError("");
        setMicActive(true);
        startVadMonitor(stream);
        void pushOffersToCurrentPeers();
        return { ok: true };
      } catch (err) {
        const errName = err instanceof DOMException ? err.name : "";
        const isDenied =
          errName === "NotAllowedError" || errName === "PermissionDeniedError";
        let message =
          "Microphone permission is required to speak on Crown Seats.";
        if (isDenied) {
          writeSavedMicGranted(false);
          setMicPermission("denied");
          message =
            "Browser blocked Microphone access. Tap Allow Microphone below or enable Mic from the browser address bar lock icon.";
        } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
          message = "No microphone detected on this device.";
        } else if (err instanceof Error && err.message) {
          message = err.message;
        }
        setMicError(message);
        setMicActive(false);
        if (!options?.silentToast) onVoiceError?.(message);
        return { ok: false, denied: isDenied, error: message };
      }
    },
    [onVoiceError, pushOffersToCurrentPeers, startVadMonitor]
  );

  /**
   * Call on any user click inside the room to guarantee remote speakers are unlocked
   * from browser autoplay restrictions.
   */
  const unlockRoomAudio = useCallback(() => {
    if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      void audioCtxRef.current.resume().catch(() => {});
    }
    for (const audioEl of remoteAudioElsRef.current.values()) {
      audioEl.muted = speakerMutedRef.current;
      if (audioEl.paused) {
        void audioEl.play().catch(() => {});
      }
    }
  }, []);

  // Sync speaker mute toggle across all remote audio elements
  useEffect(() => {
    for (const audioEl of remoteAudioElsRef.current.values()) {
      audioEl.muted = speakerMutedAll;
      if (!speakerMutedAll && audioEl.paused) {
        void audioEl.play().catch(() => {});
      }
    }
  }, [speakerMutedAll]);

  // Synchronize mic capture & peer offers cleanly when seat state or peer list changes
  useEffect(() => {
    if (!activeRoom?.roomId || !myPartyId) {
      releaseLocalMic();
      cleanupAllPeers();
      return;
    }

    if (!shouldTransmitMic) {
      muteLocalMic();
      return;
    }

    if (
      localStreamRef.current &&
      localStreamRef.current.getAudioTracks().some((t) => t.readyState === "live")
    ) {
      for (const t of localStreamRef.current.getAudioTracks()) {
        t.enabled = true;
      }
      setMicActive(true);
      startVadMonitor(localStreamRef.current);
      void pushOffersToCurrentPeers();
    } else {
      // Capture automatically once seated & unmuted (already granted in browser -> silent reuse)
      void requestMicPermission();
    }
  }, [
    activeRoom?.roomId,
    remotePeerIdsKey,
    myPartyId,
    shouldTransmitMic,
    pushOffersToCurrentPeers,
    requestMicPermission,
    startVadMonitor,
    muteLocalMic,
    releaseLocalMic,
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

      if (type === "webrtc_offer" && msg.sdp) {
        try {
          const pc = getOrCreatePeer(fromPartyId);
          await pc.setRemoteDescription(
            new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit)
          );
          if (localStreamRef.current) {
            const hasAudio = pc.getSenders().some((s) => s.track?.kind === "audio");
            if (!hasAudio) {
              for (const track of localStreamRef.current.getTracks()) {
                pc.addTrack(track, localStreamRef.current);
              }
            }
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal({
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
    [myPartyId, closePeer, getOrCreatePeer, sendSignal]
  );

  const stopVoice = useCallback(() => {
    releaseLocalMic();
    cleanupAllPeers();
  }, [releaseLocalMic, cleanupAllPeers]);

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      stopVoice();
    };
  }, [stopVoice]);

  return {
    micActive,
    micError,
    micPermission,
    speakerMutedAll,
    setSpeakerMutedAll,
    requestMicPermission,
    unlockRoomAudio,
    handleIncomingSignal,
    stopVoice,
  };
}
