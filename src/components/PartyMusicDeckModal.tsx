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
    <div className="fixed inset-0 z-[208] flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Music2 className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="font-display text-base font-black text-slate-900">
                Phone Music &amp; Audio Deck
              </h3>
              <p className="text-[11px] text-slate-500">
                Play downloaded songs from device storage in Party Room
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close music deck"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-white p-4 sm:p-5">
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
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-rose-700 active:scale-[0.99]"
          >
            <FolderUp className="h-4.5 w-4.5" />
            <span>Select Songs / Audio from Phone Storage</span>
          </button>

          {/* Broadcast to Room Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Radio
                className={`h-4.5 w-4.5 ${
                  broadcastToRoom ? "text-emerald-600" : "text-slate-400"
                }`}
              />
              <div>
                <p className="text-xs font-extrabold text-slate-900">
                  Broadcast Music Live to Room
                </p>
                <p className="text-[11px] text-slate-500">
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
                broadcastToRoom ? "bg-emerald-600" : "bg-slate-300"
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
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-extrabold tracking-wider text-rose-600 uppercase">
                  {playing ? "Now Playing" : currentTrack ? "Paused" : "Ready"}
                </p>
                <p className="mt-0.5 truncate font-display text-sm font-black text-slate-900">
                  {currentTrack ? currentTrack.name : "No song selected yet"}
                </p>
              </div>
              {playing && (
                <div className="flex h-5 items-end gap-0.5" aria-hidden="true">
                  <span className="eq-bar h-full w-1 rounded-full bg-amber-500" />
                  <span
                    className="eq-bar h-full w-1 rounded-full bg-rose-500"
                    style={{ animationDelay: "0.2s" }}
                  />
                  <span
                    className="eq-bar h-full w-1 rounded-full bg-emerald-500"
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
                className="h-1.5 w-full cursor-pointer accent-rose-600 disabled:opacity-40"
              />
              <div className="font-mono-tabular mt-1 flex justify-between text-[10px] text-slate-500">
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
                    ? "border-amber-300 bg-amber-50 text-amber-700"
                    : "border-slate-200 bg-white text-slate-500 hover:text-slate-900"
                }`}
              >
                <Repeat className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={playlist.length === 0}
                onClick={onPrev}
                aria-label="Previous track"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 disabled:opacity-40"
              >
                <SkipBack className="h-4.5 w-4.5" />
              </button>
              <button
                type="button"
                disabled={playlist.length === 0}
                onClick={onTogglePlay}
                aria-label={playing ? "Pause song" : "Play song"}
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-600 text-white shadow-sm hover:bg-rose-700 disabled:opacity-40"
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
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 disabled:opacity-40"
              >
                <SkipForward className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Volume Control */}
            <div className="mt-3.5 flex items-center gap-2.5">
              <Volume2 className="h-4 w-4 shrink-0 text-slate-600" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Music volume"
                className="h-1.5 flex-1 cursor-pointer accent-rose-600"
              />
              <span className="font-mono-tabular w-9 text-right text-[11px] font-bold text-slate-700">
                {Math.round(volume * 100)}%
              </span>
            </div>
          </div>

          {/* Playlist Queue */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-extrabold text-slate-900">
                Loaded Tracks ({playlist.length})
              </p>
              <span className="text-[10px] text-slate-500">
                Stays on device · Never uploaded
              </span>
            </div>
            {playlist.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                Tap &ldquo;Select Songs / Audio from Phone Storage&rdquo; above to load downloaded MP3, M4A, or WAV tracks.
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
                          ? "border-rose-200 bg-rose-50"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track.id)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <Music2
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? "text-rose-600" : "text-slate-400"
                          }`}
                        />
                        <span className="truncate text-xs font-bold text-slate-900">
                          {track.name}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveTrack(track.id)}
                        aria-label={`Remove ${track.name}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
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

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-[10px] font-bold tracking-[0.16em] text-slate-500 uppercase">
          <span>© 2026 TEAM PARTY</span>
          <span>Local Audio Deck</span>
        </div>
      </div>
    </div>
  );
}
