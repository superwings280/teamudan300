import { useRef } from "react";
import {
  FolderUp,
  Music2,
  Pause,
  Play,
  Radio,
  Repeat,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import type { LocalAudioTrack } from "../hooks/usePartyVoice";

interface PartyMusicDeckModalProps {
  open: boolean;
  onClose: () => void;
  playlist: LocalAudioTrack[];
  currentTrack: LocalAudioTrack | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  loop: boolean;
  broadcastToRoom: boolean;
  onAddFiles: (files: FileList) => number;
  onRemoveTrack: (id: string) => void;
  onPlayTrack: (id?: string) => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleLoop: () => void;
  onToggleBroadcast: () => void;
}

function formatAudioTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function PartyMusicDeckModal({
  open,
  onClose,
  playlist,
  currentTrack,
  playing,
  currentTime,
  duration,
  volume,
  loop,
  broadcastToRoom,
  onAddFiles,
  onRemoveTrack,
  onPlayTrack,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleLoop,
  onToggleBroadcast,
}: PartyMusicDeckModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[208] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#E2B257]/35 bg-[#190B12] text-[#FFF9F0] shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#25101A] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F43F5E] to-[#D4AF37] text-white shadow-sm">
              <Music2 className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="font-display text-base font-black text-white">
                Phone Music & Audio Deck
              </h3>
              <p className="text-[11px] text-[#E6D4C2]/75">
                Play downloaded songs from device storage in Party Room
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close music deck"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Hidden File Picker */}
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg,.flac,.opus"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddFiles(e.target.files);
                e.target.value = "";
              }
            }}
          />

          {/* Primary Pick Files CTA */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F2D57E] to-[#C9962D] px-4 py-3 text-sm font-black text-[#1E0E14] shadow-lg transition hover:brightness-105 active:scale-[0.99]"
          >
            <FolderUp className="h-4.5 w-4.5" />
            <span>Select Songs / Audio from Phone Storage</span>
          </button>

          {/* Broadcast to Room Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/[0.04] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Radio
                className={`h-4.5 w-4.5 ${
                  broadcastToRoom ? "text-emerald-400" : "text-white/45"
                }`}
              />
              <div>
                <p className="text-xs font-extrabold text-white">
                  Broadcast Music Live to Room
                </p>
                <p className="text-[11px] text-[#E6D4C2]/70">
                  {broadcastToRoom
                    ? "Everyone in this room hears your song live"
                    : "Private mode — playing only on your device"}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={broadcastToRoom}
              onClick={onToggleBroadcast}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                broadcastToRoom ? "bg-emerald-500" : "bg-white/20"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  broadcastToRoom ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {/* Now Playing Console */}
          <div className="rounded-2xl border border-[#E2B257]/30 bg-gradient-to-br from-[#2C1320] to-[#170910] p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                  {playing ? "Now Playing" : currentTrack ? "Paused" : "Ready"}
                </p>
                <p className="mt-0.5 truncate font-display text-sm font-black text-white">
                  {currentTrack ? currentTrack.name : "No song selected yet"}
                </p>
              </div>
              {playing && (
                <div className="flex h-5 items-end gap-0.5" aria-hidden="true">
                  <span className="eq-bar h-full w-1 rounded-full bg-amber-300" />
                  <span
                    className="eq-bar h-full w-1 rounded-full bg-rose-400"
                    style={{ animationDelay: "0.2s" }}
                  />
                  <span
                    className="eq-bar h-full w-1 rounded-full bg-emerald-400"
                    style={{ animationDelay: "0.45s" }}
                  />
                </div>
              )}
            </div>

            {/* Seek Slider */}
            <div className="mt-3">
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 100}
                step={0.5}
                value={Math.min(currentTime, duration || 100)}
                disabled={!currentTrack}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Audio seek progress"
                className="h-1.5 w-full cursor-pointer accent-[#E2B257] disabled:opacity-40"
              />
              <div className="font-mono-tabular mt-1 flex justify-between text-[10px] text-[#E6D4C2]/70">
                <span>{formatAudioTime(currentTime)}</span>
                <span>{formatAudioTime(duration)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="mt-3 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onToggleLoop}
                aria-label="Toggle loop"
                className={`flex h-11 w-11 items-center justify-center rounded-xl border transition ${
                  loop
                    ? "border-amber-300/60 bg-amber-400/20 text-amber-200"
                    : "border-white/12 bg-white/5 text-white/65 hover:text-white"
                }`}
              >
                <Repeat className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={playlist.length === 0}
                onClick={onPrev}
                aria-label="Previous track"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
              >
                <SkipBack className="h-4.5 w-4.5" />
              </button>
              <button
                type="button"
                disabled={playlist.length === 0}
                onClick={onTogglePlay}
                aria-label={playing ? "Pause song" : "Play song"}
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F43F5E] to-[#E11D48] text-white shadow-lg hover:brightness-110 disabled:opacity-40"
              >
                {playing ? (
                  <Pause className="h-5 w-5" />
                ) : (
                  <Play className="ml-0.5 h-5 w-5" />
                )}
              </button>
              <button
                type="button"
                disabled={playlist.length === 0}
                onClick={onNext}
                aria-label="Next track"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
              >
                <SkipForward className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Volume Control */}
            <div className="mt-3.5 flex items-center gap-2.5">
              <Volume2 className="h-4 w-4 shrink-0 text-amber-300" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Music volume"
                className="h-1.5 flex-1 cursor-pointer accent-[#F43F5E]"
              />
              <span className="font-mono-tabular w-9 text-right text-[11px] font-bold text-white/80">
                {Math.round(volume * 100)}%
              </span>
            </div>
          </div>

          {/* Playlist Queue */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-extrabold text-amber-200">
                Loaded Tracks ({playlist.length})
              </p>
              <span className="text-[10px] text-white/55">
                Stays on device · Never uploaded
              </span>
            </div>
            {playlist.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-6 text-center text-xs text-[#E6D4C2]/65">
                Tap "Select Songs / Audio from Phone Storage" above to load downloaded MP3, M4A, or WAV tracks.
              </div>
            ) : (
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-0.5">
                {playlist.map((track) => {
                  const isActive = currentTrack?.id === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                        isActive
                          ? "border-amber-300/50 bg-amber-500/15"
                          : "border-white/10 bg-white/[0.03]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track.id)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <Music2
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? "text-amber-300" : "text-white/50"
                          }`}
                        />
                        <span className="truncate text-xs font-bold text-white">
                          {track.name}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveTrack(track.id)}
                        aria-label={`Remove ${track.name}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Copyright Watermark */}
        <div className="flex shrink-0 items-center justify-between border-t border-white/10 bg-[#12070C] px-5 py-2.5 text-[10px] font-bold tracking-[0.16em] text-[#E2B257]/60 uppercase">
          <span>© 2026 TEAM PARTY</span>
          <span>Local Audio Deck</span>
        </div>
      </div>
    </div>
  );
}
