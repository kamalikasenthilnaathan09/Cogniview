import React from 'react';
import femalePortrait from '../../assets/interviewer-female.jpg';
import malePortrait from '../../assets/interviewer-male.jpg';

export const INTERVIEWER_PROFILES = {
  female: {
    id: 'female',
    name: 'Elena Vance',
    role: 'Virtual AI Technical Interviewer',
    portrait: femalePortrait,
  },
  male: {
    id: 'male',
    name: 'Marcus Vance',
    role: 'Virtual AI Technical Interviewer',
    portrait: malePortrait,
  },
};

const AVATAR_STATE_META = {
  awaiting_permissions: {
    label: 'Awaiting Camera & Mic',
    badgeClass: 'bg-slate-100 text-slate-600 ring-slate-200',
    ringClass: 'ring-violet-200/80',
  },
  ready: {
    label: 'Ready to Start',
    badgeClass: 'bg-violet-50 text-violet-700 ring-violet-200',
    ringClass: 'ring-violet-300',
  },
  idle: {
    label: 'Ready',
    badgeClass: 'bg-slate-100 text-slate-600 ring-slate-200',
    ringClass: 'ring-violet-200/80',
  },
  answer_ready: {
    label: 'Your Turn',
    badgeClass: 'bg-violet-50 text-violet-700 ring-violet-200',
    ringClass: 'ring-violet-300',
  },
  interviewer_speaking: {
    label: 'AI Speaking',
    badgeClass: 'bg-violet-100 text-violet-700 ring-violet-300',
    ringClass: 'ring-violet-500 shadow-[0_0_28px_-6px_rgba(124,58,237,0.42)]',
  },
  speaking: {
    label: 'AI Speaking',
    badgeClass: 'bg-violet-100 text-violet-700 ring-violet-300',
    ringClass: 'ring-violet-500 shadow-[0_0_28px_-6px_rgba(124,58,237,0.42)]',
  },
  candidate_listening: {
    label: 'Listening to You',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    ringClass: 'ring-emerald-400 shadow-[0_0_26px_-6px_rgba(16,185,129,0.38)]',
  },
  listening: {
    label: 'Listening',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    ringClass: 'ring-emerald-400 shadow-[0_0_26px_-6px_rgba(16,185,129,0.38)]',
  },
  processing_answer: {
    label: 'Processing Answer...',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-200',
    ringClass: 'ring-amber-300',
  },
  generating_response: {
    label: 'Thinking...',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-200',
    ringClass: 'ring-amber-300',
  },
  thinking: {
    label: 'Evaluating...',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-200',
    ringClass: 'ring-amber-300',
  },
  paused: {
    label: 'Paused',
    badgeClass: 'bg-slate-100 text-slate-600 ring-slate-200',
    ringClass: 'ring-slate-200 opacity-80',
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    ringClass: 'ring-emerald-300',
  },
  error: {
    label: 'Attention Needed',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200',
    ringClass: 'ring-rose-300',
  },
};

/**
 * Photorealistic virtual AI interviewer portrait card with gender profile switcher,
 * voice preview trigger, and subtle speaking waveform overlay.
 */
export function AIInterviewerAvatar({
  state = 'idle',
  profile = 'female',
  onChangeProfile,
  onPreviewVoice,
  voiceInfo,
  variant = 'card',
}) {
  const activeProfile = INTERVIEWER_PROFILES[profile] || INTERVIEWER_PROFILES.female;
  const meta = AVATAR_STATE_META[state] || AVATAR_STATE_META.idle;
  const isSpeaking = state === 'speaking' || state === 'interviewer_speaking';
  const isListening = state === 'listening' || state === 'candidate_listening';

  if (variant === 'meeting') {
    return (
      <div
        className={`relative flex h-full w-full flex-col overflow-hidden rounded-3xl border bg-gradient-to-br from-[#1d1834] via-[#171329] to-[#110e20] transition-all duration-300 ${
          isSpeaking
            ? 'border-violet-400/70 shadow-[0_0_40px_-8px_rgba(139,92,246,0.55)]'
            : isListening
              ? 'border-emerald-400/70 shadow-[0_0_36px_-8px_rgba(16,185,129,0.45)]'
              : 'border-white/10'
        }`}
      >
        {/* Subtle top-left controls inside the meeting tile */}
        <div className="pointer-events-auto absolute top-3.5 left-3.5 z-10 flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Interviewer profile"
            className="inline-flex rounded-full border border-white/15 bg-slate-950/60 p-0.5 text-[11px] font-semibold backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => onChangeProfile?.('female')}
              className={`rounded-full px-2.5 py-0.5 transition cursor-pointer ${
                profile === 'female'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Elena
            </button>
            <button
              type="button"
              onClick={() => onChangeProfile?.('male')}
              className={`rounded-full px-2.5 py-0.5 transition cursor-pointer ${
                profile === 'male'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Marcus
            </button>
          </div>

          <button
            type="button"
            onClick={onPreviewVoice}
            className="rounded-full border border-white/15 bg-slate-950/60 px-2.5 py-1 text-[11px] font-semibold text-violet-200 backdrop-blur-md transition hover:bg-white/15 cursor-pointer"
          >
            Preview Voice
          </button>

          <span
            data-testid="ai-avatar-status"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md ring-1 ${
              isSpeaking
                ? 'bg-violet-600/85 text-white ring-violet-300/60'
                : isListening
                  ? 'bg-emerald-600/85 text-white ring-emerald-300/60'
                  : 'bg-slate-950/65 text-slate-200 ring-white/15'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isSpeaking
                  ? 'bg-white animate-ping'
                  : isListening
                    ? 'bg-white animate-pulse'
                    : 'bg-slate-400'
              }`}
            />
            <span>{meta.label}</span>
          </span>
        </div>

        {/* Full head-and-shoulders AI interviewer portrait */}
        <div className="relative flex min-h-[280px] flex-1 items-center justify-center overflow-hidden sm:min-h-[340px]">
          <img
            src={activeProfile.portrait}
            alt={`${activeProfile.name} — ${activeProfile.role}`}
            className={`h-full w-full object-contain object-center transition-transform duration-500 ${
              isSpeaking ? 'scale-[1.015]' : 'scale-100'
            }`}
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0d0a18]/95 via-[#0d0a18]/50 to-transparent" />

          {/* Bottom nameplate + subtle voice activity bars */}
          <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-3">
            <div>
              <p className="font-display text-base font-bold text-white sm:text-lg">
                {activeProfile.name}
              </p>
              <p className="text-xs text-violet-200/90">
                {activeProfile.role}
                {voiceInfo?.matchQuality === 'matched' ? '' : voiceInfo?.reason ? ` • ${voiceInfo.reason}` : ''}
              </p>
            </div>

            {isSpeaking && (
              <div
                className="flex items-end gap-1 rounded-full bg-slate-950/70 px-3 py-1.5 ring-1 ring-violet-400/40 backdrop-blur-md"
                aria-hidden="true"
              >
                <span className="h-2.5 w-1 rounded-full bg-violet-400 animate-bounce" />
                <span className="h-4 w-1 rounded-full bg-fuchsia-400 animate-bounce [animation-delay:0.1s]" />
                <span className="h-3 w-1 rounded-full bg-violet-400 animate-bounce [animation-delay:0.2s]" />
                <span className="h-3.5 w-1 rounded-full bg-fuchsia-400 animate-bounce [animation-delay:0.15s]" />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-violet-200/80 bg-white p-3.5 shadow-xs ring-1 transition-all duration-300 ${meta.ringClass}`}
    >
      {/* Header row: profile switcher + voice preview + status */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Interviewer profile"
            className="inline-flex rounded-full border border-violet-200 bg-[#faf9fe] p-0.5 text-[11px] font-semibold"
          >
            <button
              type="button"
              onClick={() => onChangeProfile?.('female')}
              className={`rounded-full px-2.5 py-0.5 transition ${
                profile === 'female'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-violet-700'
              }`}
            >
              Female
            </button>
            <button
              type="button"
              onClick={() => onChangeProfile?.('male')}
              className={`rounded-full px-2.5 py-0.5 transition ${
                profile === 'male'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-violet-700'
              }`}
            >
              Male
            </button>
          </div>

          <button
            type="button"
            onClick={onPreviewVoice}
            className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 transition hover:bg-violet-100"
          >
            Preview Voice
          </button>
        </div>

        <span
          data-testid="ai-avatar-status"
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${meta.badgeClass}`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isSpeaking
                ? 'bg-violet-600 animate-ping'
                : isListening
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-slate-400'
            }`}
          />
          <span>{meta.label}</span>
        </span>
      </div>

      {/* Full head, shoulders & upper-torso portrait (object-contain, object-center) */}
      <div className="relative overflow-hidden rounded-xl border border-violet-100 bg-[#ebe7f5]">
        <div className="relative flex h-56 w-full items-center justify-center overflow-hidden sm:h-64">
          <img
            src={activeProfile.portrait}
            alt={`${activeProfile.name} — ${activeProfile.role}`}
            className={`h-full w-full object-contain object-center transition-transform duration-500 ${
              isSpeaking ? 'scale-[1.02]' : 'scale-100'
            }`}
          />

          {/* Subtle gradient overlay at bottom for legible nameplate */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent" />

          {/* Virtual AI badge */}
          <span className="absolute top-2.5 left-2.5 rounded-full bg-slate-950/70 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-violet-200 ring-1 ring-white/15 backdrop-blur-xs">
            Virtual AI Interviewer
          </span>

          {/* Nameplate + subtle speaking waveform */}
          <div className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
            <div>
              <p className="font-display text-sm font-bold text-white">{activeProfile.name}</p>
              <p className="text-[11px] text-slate-200">{activeProfile.role}</p>
            </div>

            {isSpeaking && (
              <div
                className="flex items-end gap-1 rounded-full bg-slate-950/70 px-2.5 py-1.5 backdrop-blur-xs"
                aria-hidden="true"
              >
                <span className="h-2 w-1 rounded-full bg-violet-400 animate-bounce" />
                <span className="h-3.5 w-1 rounded-full bg-fuchsia-400 animate-bounce [animation-delay:0.1s]" />
                <span className="h-2.5 w-1 rounded-full bg-violet-400 animate-bounce [animation-delay:0.2s]" />
                <span className="h-3 w-1 rounded-full bg-fuchsia-400 animate-bounce [animation-delay:0.15s]" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Transparent voice-matching status */}
      {voiceInfo && (
        <p
          data-testid="voice-status-note"
          className={`mt-2 text-[11px] ${
            voiceInfo.matchQuality === 'fallback' ? 'text-amber-700' : 'text-slate-500'
          }`}
        >
          {voiceInfo.reason}
        </p>
      )}
    </div>
  );
}
