import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CogniviewLogo } from '../CogniviewLogo';
import { AIInterviewerAvatar, INTERVIEWER_PROFILES } from './AIInterviewerAvatar';
import { InterviewEvaluationPanel } from './InterviewEvaluationPanel';
import {
  endLiveInterview,
  evaluateInterviewSession,
  getInterviewEvaluation,
  startLiveInterview,
  submitLiveTurn,
} from '../../services/interviewApi';
import { selectInterviewerVoice, subscribeToVoices } from '../../services/voiceService';
import {
  composeAuthoritativeAnswer,
  extractRecognitionDelta,
  mergeTranscriptChunk,
} from '../../services/transcriptAccumulator';

const MIN_ANSWER_LENGTH = 2;
const STOP_FLUSH_TIMEOUT_MS = 350;
const MAX_AUTO_RESTARTS = 2;

function formatTimer(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function logVoiceDiag(event, detail) {
  if (typeof console !== 'undefined' && typeof console.info === 'function') {
    console.info('[LiveInterviewVoice]', event, detail);
  }
}

function mapMeetingMediaError(error, deviceLabel) {
  const name = error?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return `${deviceLabel} permission denied. Allow access in browser settings and try again.`;
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return `No ${deviceLabel.toLowerCase()} device detected on this system.`;
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return `Your ${deviceLabel.toLowerCase()} is in use by another application.`;
  }
  return `${deviceLabel} is unavailable in this browser context.`;
}

export function LiveInterviewRoom({
  session,
  onBackToSummary,
  onBackToDashboard,
}) {
  const [interviewerProfile, setInterviewerProfile] = useState('female');
  const [availableVoices, setAvailableVoices] = useState([]);

  // Single owner of camera & microphone streams directly powering the meeting control bar
  const selfVideoRef = useRef(null);
  const videoStreamRef = useRef(null);
  const audioStreamRef = useRef(null);
  const [cameraStream, setCameraStream] = useState(null);
  const [cameraStatus, setCameraStatus] = useState('idle');
  const [micStatus, setMicStatus] = useState('idle');
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [mediaNotice, setMediaNotice] = useState('');
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(true);
  const cameraActive = cameraStatus === 'active';
  const micActive = micStatus === 'ready';
  const bothDevicesReady = cameraActive && micActive;

  // Controlled interview state machine:
  // awaiting_permissions -> ready -> interviewer_speaking -> answer_ready -> candidate_listening -> processing_answer -> completed
  const [interviewState, setInterviewState] = useState(() =>
    session.status === 'completed' ? 'completed' : 'awaiting_permissions'
  );
  const [hasStarted, setHasStarted] = useState(false);

  // Honest SpeechRecognition lifecycle state ('idle' | 'starting' | 'listening' | 'error' | 'unsupported')
  const speechRecognitionSupported = useMemo(
    () => Boolean(getSpeechRecognitionConstructor()),
    []
  );
  const [recognitionState, setRecognitionState] = useState(
    speechRecognitionSupported ? 'idle' : 'unsupported'
  );
  const recognitionStateRef = useRef(recognitionState);
  useEffect(() => {
    recognitionStateRef.current = recognitionState;
  }, [recognitionState]);

  const [currentOrder, setCurrentOrder] = useState(session.current_question_order || 1);
  const [totalQuestions, setTotalQuestions] = useState(
    session.questions?.length || session.question_count || 1
  );
  const [turns, setTurns] = useState([]);
  const [currentPromptText, setCurrentPromptText] = useState(
    'Turn on your camera and microphone using the controls below, then click "Start Interview".'
  );

  const [draftAnswer, setDraftAnswer] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connected'
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [voiceWarning, setVoiceWarning] = useState('');
  const [evaluation, setEvaluation] = useState(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationError, setEvaluationError] = useState('');

  const runEvaluation = useCallback(
    async (turnsList) => {
      const hasCandidateAnswer = (turnsList || []).some(
        (t) => t.speaker === 'candidate' && (t.message_text || '').trim()
      );
      if (!hasCandidateAnswer) {
        return;
      }

      setIsEvaluating(true);
      setEvaluationError('');
      try {
        const res = await evaluateInterviewSession(session.id);
        setEvaluation(res.evaluation);
      } catch (err) {
        setEvaluationError(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to evaluate this interview right now.'
        );
      } finally {
        setIsEvaluating(false);
      }
    },
    [session.id]
  );

  useEffect(() => {
    if (session.status !== 'completed') return;
    let cancelled = false;
    getInterviewEvaluation(session.id)
      .then((res) => {
        if (!cancelled) setEvaluation(res.evaluation);
      })
      .catch(() => {
        // No persisted evaluation yet
      });
    return () => {
      cancelled = true;
    };
  }, [session.id, session.status]);

  // Refs for async callbacks, timers, and duplicate guards
  const stateRef = useRef(interviewState);
  const draftRef = useRef('');
  const interimRef = useRef('');
  const processedFinalIndicesRef = useRef(new Set());
  const isFlushingRef = useRef(false);
  const flushResolverRef = useRef(null);
  const autoRestartTimerRef = useRef(null);
  const autoRestartCountRef = useRef(0);
  const speechMonitorTimerRef = useRef(null);
  const speakDelayTimerRef = useRef(null);
  const recognitionRef = useRef(null);
  const intentionallyStoppedRef = useRef(false);
  const hadRecognitionErrorRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const transcriptEndRef = useRef(null);
  const isMountedRef = useRef(true);
  const startListeningRef = useRef(null);
  const speakAndMaybeListenRef = useRef(null);
  const activeUtteranceRef = useRef(null);
  const micActiveRef = useRef(micActive);

  useEffect(() => {
    stateRef.current = interviewState;
  }, [interviewState]);

  useEffect(() => {
    micActiveRef.current = micActive;
  }, [micActive]);

  const speechSynthesisSupported = useMemo(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
    []
  );

  const voiceSelection = useMemo(
    () => selectInterviewerVoice(availableVoices, interviewerProfile),
    [availableVoices, interviewerProfile]
  );

  const activeInterviewerName =
    INTERVIEWER_PROFILES[interviewerProfile]?.name || 'Elena Vance';

  const clearAutoRestartTimer = useCallback(() => {
    if (autoRestartTimerRef.current) {
      window.clearTimeout(autoRestartTimerRef.current);
      autoRestartTimerRef.current = null;
    }
  }, []);

  const flushInterimIntoDraft = useCallback(() => {
    const pendingInterim = (interimRef.current || '').trim();
    if (!pendingInterim) {
      return draftRef.current;
    }
    const merged = mergeTranscriptChunk(draftRef.current, pendingInterim);
    draftRef.current = merged;
    interimRef.current = '';
    if (isMountedRef.current) {
      setDraftAnswer(merged);
      setInterimTranscript('');
    }
    return merged;
  }, []);

  const clearSpeechTimers = useCallback(() => {
    if (speechMonitorTimerRef.current) {
      window.clearInterval(speechMonitorTimerRef.current);
      speechMonitorTimerRef.current = null;
    }
    if (speakDelayTimerRef.current) {
      window.clearTimeout(speakDelayTimerRef.current);
      speakDelayTimerRef.current = null;
    }
  }, []);

  const stopSpeechOutput = useCallback(() => {
    clearSpeechTimers();
    activeUtteranceRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [clearSpeechTimers]);

  const stopListening = useCallback(() => {
    clearAutoRestartTimer();
    intentionallyStoppedRef.current = true;
    isFlushingRef.current = false;
    flushResolverRef.current = null;
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onstart = null;
      rec.onspeechstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
        logVoiceDiag('recognition.stop', { reason: 'stopListening' });
      } catch {
        // Ignore stop errors
      }
    }
    flushInterimIntoDraft();
    if (isMountedRef.current && recognitionStateRef.current !== 'unsupported') {
      recognitionStateRef.current = 'idle';
      setRecognitionState('idle');
    }
  }, [clearAutoRestartTimer, flushInterimIntoDraft]);

  /**
   * Stop SpeechRecognition gracefully while keeping onresult/onend attached
   * so any buffered final transcript segments emitted during stop() are captured
   * before the answer is submitted to the backend.
   */
  const stopListeningAndFlush = useCallback(() => {
    clearAutoRestartTimer();
    intentionallyStoppedRef.current = true;

    const rec = recognitionRef.current;
    if (!rec) {
      const authoritative = flushInterimIntoDraft();
      if (isMountedRef.current && recognitionStateRef.current !== 'unsupported') {
        recognitionStateRef.current = 'idle';
        setRecognitionState('idle');
      }
      return Promise.resolve(authoritative);
    }

    return new Promise((resolve) => {
      let settled = false;
      const finalize = (reason) => {
        if (settled) return;
        settled = true;
        isFlushingRef.current = false;
        flushResolverRef.current = null;
        if (recognitionRef.current === rec) {
          recognitionRef.current = null;
        }
        rec.onstart = null;
        rec.onspeechstart = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        const authoritative = flushInterimIntoDraft();
        if (isMountedRef.current && recognitionStateRef.current !== 'unsupported') {
          recognitionStateRef.current = 'idle';
          setRecognitionState('idle');
        }
        logVoiceDiag('recognition.flushed', { reason, length: authoritative.length });
        resolve(authoritative);
      };

      const timeoutId = window.setTimeout(() => finalize('flush-timeout'), STOP_FLUSH_TIMEOUT_MS);
      isFlushingRef.current = true;
      flushResolverRef.current = () => {
        window.clearTimeout(timeoutId);
        finalize('onend-after-stop');
      };

      try {
        rec.stop();
        logVoiceDiag('recognition.stop_for_flush', {
          draftLength: draftRef.current.length,
          interimLength: interimRef.current.length,
        });
      } catch {
        window.clearTimeout(timeoutId);
        finalize('stop-threw');
      }
    });
  }, [clearAutoRestartTimer, flushInterimIntoDraft]);

  const submitAnswerInternal = useCallback(
    async (explicitText) => {
      if (isSubmittingRef.current || stateRef.current === 'completed' || stateRef.current === 'paused') {
        return;
      }

      isSubmittingRef.current = true;
      stopSpeechOutput();
      setInterviewState('processing_answer');
      setErrorMessage('');
      setConnectionStatus('syncing');

      try {
        // Always stop recognition gracefully and wait for pending final results before sending
        const flushedAnswer = await stopListeningAndFlush();
        const trimmed = (
          typeof explicitText === 'string' && explicitText.trim()
            ? composeAuthoritativeAnswer(explicitText, interimRef.current)
            : flushedAnswer
        ).trim();

        if (!trimmed || trimmed.length < MIN_ANSWER_LENGTH) {
          setConnectionStatus(navigator.onLine ? 'connected' : 'offline');
          stateRef.current = 'answer_ready';
          setInterviewState('answer_ready');
          setErrorMessage('Please speak or type your answer before submitting.');
          return;
        }

        // Sync authoritative answer into the textarea so UI matches what is persisted
        draftRef.current = trimmed;
        interimRef.current = '';
        setDraftAnswer(trimmed);
        setInterimTranscript('');

        setInterviewState('generating_response');
        const res = await submitLiveTurn(session.id, trimmed);

        draftRef.current = '';
        interimRef.current = '';
        autoRestartCountRef.current = 0;
        setDraftAnswer('');
        setInterimTranscript('');
        setTurns(res.turns || []);
        setCurrentOrder(res.current_question_order);
        setTotalQuestions(res.total_questions);
        setCurrentPromptText(res.next_question_text || res.ai_reply_text);
        setConnectionStatus('connected');

        if (res.is_completed) {
          setInterviewState('completed');
          speakAndMaybeListenRef.current?.(res.ai_reply_text, false);
          stopAllMediaRef.current?.();
          runEvaluation(res.turns || []);
        } else {
          speakAndMaybeListenRef.current?.(res.ai_reply_text, true);
        }
      } catch (error) {
        setConnectionStatus(navigator.onLine ? 'connected' : 'offline');
        setInterviewState('error');
        setErrorMessage(
          error instanceof Error && error.message
            ? error.message
            : 'Failed to submit your answer. Your transcript is preserved—you can retry.'
        );
      } finally {
        isSubmittingRef.current = false;
      }
    },
    [runEvaluation, session.id, stopListeningAndFlush, stopSpeechOutput]
  );

  const startListening = useCallback(() => {
    if (
      !isMountedRef.current ||
      recognitionRef.current ||
      recognitionStateRef.current === 'starting' ||
      recognitionStateRef.current === 'listening' ||
      stateRef.current === 'interviewer_speaking' ||
      stateRef.current === 'paused' ||
      stateRef.current === 'completed' ||
      isSubmittingRef.current
    ) {
      logVoiceDiag('recognition.skip_start', {
        hasRef: Boolean(recognitionRef.current),
        recognitionState: recognitionStateRef.current,
        interviewState: stateRef.current,
        isSubmitting: isSubmittingRef.current,
      });
      return;
    }

    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      recognitionStateRef.current = 'unsupported';
      setRecognitionState('unsupported');
      stateRef.current = 'answer_ready';
      setInterviewState('answer_ready');
      setVoiceWarning(
        'Speech recognition is not supported in this browser (use Microsoft Edge or Google Chrome). Please type your answer below and click Submit Answer.'
      );
      return;
    }

    intentionallyStoppedRef.current = false;
    hadRecognitionErrorRef.current = false;
    clearAutoRestartTimer();
    processedFinalIndicesRef.current = new Set();
    setVoiceWarning('');
    setErrorMessage('');
    recognitionStateRef.current = 'starting';
    setRecognitionState('starting');
    logVoiceDiag('recognition.starting', {
      interviewState: stateRef.current,
      micActive: micActiveRef.current,
      existingDraftLength: draftRef.current.length,
    });

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        if (!isMountedRef.current) return;
        logVoiceDiag('recognition.onstart', { micActive: micActiveRef.current });
        recognitionStateRef.current = 'listening';
        setRecognitionState('listening');
        stateRef.current = 'candidate_listening';
        setInterviewState('candidate_listening');
      };

      recognition.onresult = (event) => {
        if (!isMountedRef.current) return;
        // Accept results both while actively listening AND while flushing pending final results on stop
        if (stateRef.current !== 'candidate_listening' && !isFlushingRef.current) return;

        const { finalChunk, interimChunk } = extractRecognitionDelta(
          event,
          processedFinalIndicesRef.current
        );

        if (finalChunk) {
          const updated = mergeTranscriptChunk(draftRef.current, finalChunk);
          draftRef.current = updated;
          setDraftAnswer(updated);
          autoRestartCountRef.current = 0;
        }

        interimRef.current = interimChunk;
        setInterimTranscript(interimChunk);

        if (interimChunk) {
          autoRestartCountRef.current = 0;
        }

        logVoiceDiag('recognition.onresult', {
          resultIndex: event?.resultIndex,
          finalLength: finalChunk.length,
          interimLength: interimChunk.length,
          totalDraftLength: draftRef.current.length,
          flushing: isFlushingRef.current,
        });
      };

      recognition.onerror = (event) => {
        if (!isMountedRef.current) return;
        const code = event?.error || 'unknown';
        logVoiceDiag('recognition.onerror', {
          code,
          intentional: intentionallyStoppedRef.current,
          flushing: isFlushingRef.current,
        });

        if (isFlushingRef.current) {
          return;
        }

        if (code === 'aborted' && intentionallyStoppedRef.current) {
          return;
        }

        hadRecognitionErrorRef.current = true;
        recognitionRef.current = null;
        recognitionStateRef.current = 'error';
        setRecognitionState('error');
        flushInterimIntoDraft();
        if (stateRef.current === 'candidate_listening' || stateRef.current === 'interviewer_speaking') {
          stateRef.current = 'answer_ready';
          setInterviewState('answer_ready');
        }

        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setVoiceWarning(
            'Microphone permission was denied for speech recognition. Any words already captured are preserved above. Allow microphone access and click Retry Microphone, or edit and submit your answer.'
          );
        } else if (code === 'audio-capture') {
          setVoiceWarning(
            'Speech recognition could not capture audio from your microphone (audio-capture). Any words already captured are preserved above. Close other apps using the mic and click Retry Microphone, or edit and submit your answer.'
          );
        } else if (code === 'no-speech') {
          setVoiceWarning(
            draftRef.current.trim()
              ? 'Pause detected — all captured text above is preserved. Click Continue Listening to add more, or review and click Submit Answer.'
              : 'No speech detected yet. Click Retry Microphone to speak again, or type your response below.'
          );
        } else if (code === 'network') {
          setVoiceWarning(
            'Speech recognition network error. Any words already captured are preserved above. Click Retry Microphone or edit and submit your answer.'
          );
        } else {
          setVoiceWarning(
            `Speech recognition stopped (${code}). Any words already captured are preserved above. Click Retry Microphone or edit and submit your answer.`
          );
        }
      };

      recognition.onend = () => {
        logVoiceDiag('recognition.onend', {
          intentional: intentionallyStoppedRef.current,
          hadError: hadRecognitionErrorRef.current,
          flushing: isFlushingRef.current,
          interviewState: stateRef.current,
        });

        if (isFlushingRef.current && flushResolverRef.current) {
          const resolveFlush = flushResolverRef.current;
          flushResolverRef.current = null;
          resolveFlush();
          return;
        }

        recognitionRef.current = null;
        if (!isMountedRef.current) return;

        // Always flush pending interim text so no spoken words are ever discarded on stop/restart
        flushInterimIntoDraft();

        if (!hadRecognitionErrorRef.current && recognitionStateRef.current !== 'unsupported') {
          recognitionStateRef.current = 'idle';
          setRecognitionState('idle');
        }

        const shouldContinue =
          !intentionallyStoppedRef.current &&
          !hadRecognitionErrorRef.current &&
          !isSubmittingRef.current &&
          stateRef.current === 'candidate_listening' &&
          autoRestartCountRef.current < MAX_AUTO_RESTARTS;

        if (stateRef.current === 'candidate_listening') {
          stateRef.current = 'answer_ready';
          setInterviewState('answer_ready');
        }

        if (shouldContinue) {
          autoRestartCountRef.current += 1;
          clearAutoRestartTimer();
          autoRestartTimerRef.current = window.setTimeout(() => {
            if (
              isMountedRef.current &&
              !intentionallyStoppedRef.current &&
              !isSubmittingRef.current &&
              stateRef.current === 'answer_ready' &&
              !recognitionRef.current
            ) {
              logVoiceDiag('recognition.auto_restart', { attempt: autoRestartCountRef.current });
              startListeningRef.current?.();
            }
          }, 300);
        }
      };

      recognitionRef.current = recognition;
      logVoiceDiag('recognition.start_called', { lang: recognition.lang });
      recognition.start();
    } catch (error) {
      recognitionRef.current = null;
      recognitionStateRef.current = 'error';
      setRecognitionState('error');
      flushInterimIntoDraft();
      if (stateRef.current === 'interviewer_speaking' || stateRef.current === 'candidate_listening') {
        stateRef.current = 'answer_ready';
        setInterviewState('answer_ready');
      }
      const detail = error instanceof Error && error.message ? error.message : 'start failed';
      logVoiceDiag('recognition.start_threw', { detail });
      setVoiceWarning(
        `Unable to start speech recognition (${detail}). Click Retry Microphone or type your answer below.`
      );
    }
  }, [clearAutoRestartTimer, flushInterimIntoDraft]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  const speakAndMaybeListen = useCallback(
    (text, shouldListenAfter) => {
      if (!text) {
        if (shouldListenAfter) {
          stateRef.current = 'answer_ready';
          setInterviewState('answer_ready');
          startListening();
        }
        return;
      }

      stopListening();
      clearSpeechTimers();

      if (!speechSynthesisSupported) {
        logVoiceDiag('tts.unsupported', { shouldListenAfter });
        if (shouldListenAfter) {
          stateRef.current = 'answer_ready';
          setInterviewState('answer_ready');
          startListening();
        }
        return;
      }

      const nextState = shouldListenAfter ? 'interviewer_speaking' : 'completed';
      // Update stateRef synchronously to avoid race when onend fires immediately
      stateRef.current = nextState;
      setInterviewState(nextState);

      const beginSpeaking = () => {
        if (!isMountedRef.current) return;
        if (shouldListenAfter && stateRef.current !== 'interviewer_speaking') {
          return;
        }

        try {
          // Edge/Chromium fix: resume a potentially paused speechSynthesis queue
          window.speechSynthesis.resume?.();

          const utterance = new SpeechSynthesisUtterance(text);
          activeUtteranceRef.current = utterance;
          if (voiceSelection.voice) {
            utterance.voice = voiceSelection.voice;
            utterance.lang = voiceSelection.voice.lang;
          }
          utterance.rate = 0.98;
          utterance.pitch = 1.0;

          let settled = false;
          let synthStarted = false;
          const invokedAt = Date.now();

          const finishSpeaking = (reason) => {
            if (settled || !isMountedRef.current) return;
            settled = true;
            clearSpeechTimers();
            activeUtteranceRef.current = null;
            logVoiceDiag('tts.finished', {
              reason,
              shouldListenAfter,
              state: stateRef.current,
              speaking: window.speechSynthesis.speaking,
              pending: window.speechSynthesis.pending,
            });
            if (shouldListenAfter && stateRef.current === 'interviewer_speaking') {
              // Immediately leave interviewer_speaking so UI never gets stuck on "AI Speaking"
              stateRef.current = 'answer_ready';
              setInterviewState('answer_ready');
              startListeningRef.current?.();
            }
          };

          // Attach event handlers BEFORE calling speechSynthesis.speak()
          utterance.onstart = () => {
            synthStarted = true;
            logVoiceDiag('tts.onstart', {
              textLength: text.length,
              voice: voiceSelection.voice?.name || 'default',
            });
          };
          utterance.onend = () => finishSpeaking('onend');
          utterance.onerror = (event) => finishSpeaking(`onerror:${event?.error || 'unknown'}`);

          logVoiceDiag('tts.speak_called', {
            textLength: text.length,
            voice: voiceSelection.voice?.name || 'default',
            speaking: window.speechSynthesis.speaking,
            pending: window.speechSynthesis.pending,
          });
          window.speechSynthesis.speak(utterance);

          // Edge speech-end verification monitor:
          // Does NOT use an arbitrary duration timeout to pretend speech ended.
          // Only settles if browser confirms speechSynthesis.speaking === false && pending === false.
          speechMonitorTimerRef.current = window.setInterval(() => {
            if (settled || !isMountedRef.current) {
              clearSpeechTimers();
              return;
            }
            const elapsedMs = Date.now() - invokedAt;
            const isSpeaking = Boolean(window.speechSynthesis.speaking);
            const isPending = Boolean(window.speechSynthesis.pending);

            if (isSpeaking) {
              synthStarted = true;
            }

            if ((synthStarted && !isSpeaking && !isPending) || (elapsedMs >= 1500 && !isSpeaking && !isPending)) {
              finishSpeaking('synth-not-speaking');
            }
          }, 300);
        } catch (error) {
          clearSpeechTimers();
          activeUtteranceRef.current = null;
          logVoiceDiag('tts.threw', {
            detail: error instanceof Error && error.message ? error.message : 'speak failed',
          });
          if (shouldListenAfter) {
            stateRef.current = 'answer_ready';
            setInterviewState('answer_ready');
            startListeningRef.current?.();
          }
        }
      };

      // Edge/Chromium fix: if cancelling an active/queued utterance, wait one short tick
      // so cancel() does not immediately cancel the newly queued utterance.
      const hadActiveSpeech =
        window.speechSynthesis.speaking || window.speechSynthesis.pending;
      if (hadActiveSpeech) {
        window.speechSynthesis.cancel();
        speakDelayTimerRef.current = window.setTimeout(beginSpeaking, 60);
      } else {
        beginSpeaking();
      }
    },
    [clearSpeechTimers, speechSynthesisSupported, startListening, stopListening, voiceSelection.voice]
  );

  useEffect(() => {
    speakAndMaybeListenRef.current = speakAndMaybeListen;
  }, [speakAndMaybeListen]);

  const stopAllMediaRef = useRef(null);

  const stopCameraTracks = useCallback(() => {
    if (videoStreamRef.current) {
      videoStreamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        try {
          track.stop();
        } catch {
          // Ignore stop errors
        }
      });
      videoStreamRef.current = null;
    }
    if (selfVideoRef.current) {
      selfVideoRef.current.srcObject = null;
    }
    if (isMountedRef.current) {
      setCameraStream(null);
    }
  }, []);

  const stopAudioTracks = useCallback(() => {
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        try {
          track.stop();
        } catch {
          // Ignore stop errors
        }
      });
      audioStreamRef.current = null;
    }
  }, []);

  const stopAllMedia = useCallback(() => {
    stopCameraTracks();
    stopAudioTracks();
    if (isMountedRef.current) {
      setCameraStatus('idle');
      setMicStatus('idle');
      setIsMicMuted(false);
    }
  }, [stopAudioTracks, stopCameraTracks]);

  useEffect(() => {
    stopAllMediaRef.current = stopAllMedia;
  }, [stopAllMedia]);

  // Bind live camera stream to the floating self-view tile
  useEffect(() => {
    if (!selfVideoRef.current) return;
    if (selfVideoRef.current.srcObject !== cameraStream) {
      selfVideoRef.current.srcObject = cameraStream || null;
    }
  }, [cameraStream, cameraActive]);

  const handleToggleCamera = async () => {
    if (cameraStatus === 'requesting') return;

    if (cameraActive) {
      stopCameraTracks();
      setCameraStatus('idle');
      setMediaNotice('');
      if (!hasStarted && stateRef.current !== 'completed' && stateRef.current !== 'generating_response') {
        setInterviewState('awaiting_permissions');
      }
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setCameraStatus('unavailable');
      setMediaNotice('Camera access is not supported in this browser context.');
      return;
    }

    setMediaNotice('');
    setCameraStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      if (!isMountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      stopCameraTracks();
      videoStreamRef.current = stream;
      stream.getVideoTracks().forEach((track) => {
        track.onended = () => {
          if (!isMountedRef.current) return;
          stopCameraTracks();
          setCameraStatus('unavailable');
          setMediaNotice('Camera disconnected.');
          if (hasStarted && stateRef.current !== 'completed' && stateRef.current !== 'paused') {
            stopSpeechOutput();
            stopListening();
            setInterviewState('paused');
            setErrorMessage('Camera disconnected. Turn your camera back on to resume.');
          }
        };
      });
      setCameraStream(stream);
      setCameraStatus('active');
      if (!hasStarted && micActive && stateRef.current !== 'completed') {
        setInterviewState('ready');
      }
    } catch (error) {
      if (!isMountedRef.current) return;
      stopCameraTracks();
      const mapped = error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError'
        ? 'denied'
        : error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError'
          ? 'not_found'
          : 'unavailable';
      setCameraStatus(mapped);
      setMediaNotice(mapMeetingMediaError(error, 'Camera'));
    }
  };

  const handleToggleMic = async () => {
    if (micStatus === 'requesting') return;

    // If microphone is already active, toggle real hardware mute/unmute
    if (micActive && audioStreamRef.current) {
      const nextMuted = !isMicMuted;
      audioStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
      setIsMicMuted(nextMuted);
      if (nextMuted) {
        stopListening();
      }
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setMicStatus('unavailable');
      setMediaNotice('Microphone access is not supported in this browser context.');
      return;
    }

    setMediaNotice('');
    setMicStatus('requesting');
    let audioStream = null;
    try {
      audioStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      if (!isMountedRef.current) {
        audioStream.getTracks().forEach((t) => t.stop());
        return;
      }
      stopAudioTracks();
      audioStreamRef.current = audioStream;
      audioStream.getAudioTracks().forEach((track) => {
        track.onended = () => {
          if (!isMountedRef.current) return;
          stopAudioTracks();
          setMicStatus('unavailable');
          setIsMicMuted(false);
          setMediaNotice('Microphone disconnected.');
          if (hasStarted && stateRef.current !== 'completed' && stateRef.current !== 'paused') {
            stopSpeechOutput();
            stopListening();
            setInterviewState('paused');
            setErrorMessage('Microphone disconnected. Re-enable your microphone to resume.');
          }
        };
      });
      setMicStatus('ready');
      setIsMicMuted(false);
      if (!hasStarted && cameraActive && stateRef.current !== 'completed') {
        setInterviewState('ready');
      }
    } catch (error) {
      if (!isMountedRef.current) return;
      if (audioStream) {
        audioStream.getTracks().forEach((t) => t.stop());
      }
      const mapped = error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError'
        ? 'denied'
        : error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError'
          ? 'not_found'
          : 'unavailable';
      setMicStatus(mapped);
      setMediaNotice(mapMeetingMediaError(error, 'Microphone'));
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    const unsubscribeVoices = subscribeToVoices((voices) => {
      if (isMountedRef.current) setAvailableVoices(voices);
    });

    const handleOnline = () => setConnectionStatus('connected');
    const handleOffline = () => setConnectionStatus('offline');

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      isMountedRef.current = false;
      unsubscribeVoices();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      stopSpeechOutput();
      stopListening();
      stopCameraTracks();
      stopAudioTracks();
    };
  }, [stopAudioTracks, stopCameraTracks, stopListening, stopSpeechOutput]);

  useEffect(() => {
    if (!hasStarted || interviewState === 'paused' || interviewState === 'completed') {
      return undefined;
    }
    const intervalId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [hasStarted, interviewState]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns]);

  const handleChangeProfile = (nextProfile) => {
    if (nextProfile === interviewerProfile) return;
    stopSpeechOutput();
    setInterviewerProfile(nextProfile);
  };

  const handlePreviewVoice = () => {
    const profileMeta = INTERVIEWER_PROFILES[interviewerProfile] || INTERVIEWER_PROFILES.female;
    if (!speechSynthesisSupported) {
      setVoiceWarning('Speech synthesis is not supported in this browser.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume?.();
      const utterance = new SpeechSynthesisUtterance(
        `Hello, I am ${profileMeta.name}, your Cogniview virtual AI interviewer.`
      );
      if (voiceSelection.voice) {
        utterance.voice = voiceSelection.voice;
        utterance.lang = voiceSelection.voice.lang;
      }
      utterance.rate = 0.98;
      window.speechSynthesis.speak(utterance);
    } catch {
      setVoiceWarning('Unable to play voice preview in this browser.');
    }
  };

  const handleStartInterview = async () => {
    if (!cameraActive || !micActive || hasStarted) {
      return;
    }

    setErrorMessage('');
    setConnectionStatus('syncing');
    setInterviewState('generating_response');

    try {
      const res = await startLiveInterview(session.id);
      setHasStarted(true);
      setCurrentOrder(res.current_question_order);
      setTotalQuestions(res.total_questions);
      setTurns(res.turns || []);
      setCurrentPromptText(res.current_question_text);
      setConnectionStatus('connected');
      speakAndMaybeListen(`${res.greeting_text} ${res.current_question_text}`, true);
    } catch (error) {
      setConnectionStatus(navigator.onLine ? 'connected' : 'offline');
      setInterviewState('ready');
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Unable to start the live AI interview.'
      );
    }
  };

  const handleManualDraftChange = (value) => {
    clearAutoRestartTimer();
    // Candidate's edited text is authoritative; clear stale interim buffer so edits are not overwritten
    draftRef.current = value;
    interimRef.current = '';
    setDraftAnswer(value);
    setInterimTranscript('');
  };

  const handleRetryAnswer = () => {
    clearAutoRestartTimer();
    draftRef.current = '';
    interimRef.current = '';
    autoRestartCountRef.current = 0;
    setDraftAnswer('');
    setInterimTranscript('');
    setErrorMessage('');
    if (hasStarted && interviewState !== 'paused' && interviewState !== 'completed') {
      if (!recognitionRef.current) {
        startListening();
      }
    }
  };

  const handleTogglePause = () => {
    if (!hasStarted || interviewState === 'completed') return;

    if (interviewState !== 'paused') {
      stopSpeechOutput();
      stopListening();
      setInterviewState('paused');
    } else {
      if (!cameraActive || !micActive) {
        setErrorMessage('Please enable both camera and microphone before resuming.');
        return;
      }
      setErrorMessage('');
      startListening();
    }
  };

  const handleRepeatQuestion = () => {
    if (!hasStarted || interviewState === 'paused' || interviewState === 'completed') return;
    speakAndMaybeListen(currentPromptText, true);
  };

  const handleEndInterview = async () => {
    stopSpeechOutput();
    stopListening();
    isSubmittingRef.current = true;
    setErrorMessage('');

    try {
      const res = await endLiveInterview(session.id);
      setInterviewState('completed');
      setTurns(res.turns || []);
      setCurrentPromptText(res.closing_message);
      speakAndMaybeListen(res.closing_message, false);
      runEvaluation(res.turns || []);
    } catch (error) {
      setInterviewState('error');
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Unable to end session cleanly on the server.'
      );
    } finally {
      isSubmittingRef.current = false;
      stopAllMedia();
    }
  };

  const isBusy =
    interviewState === 'processing_answer' || interviewState === 'generating_response';
  const canEditOrSubmit =
    hasStarted &&
    interviewState !== 'paused' &&
    interviewState !== 'completed' &&
    interviewState !== 'interviewer_speaking' &&
    !isBusy;

  const hasCandidateAnswers = turns.some(
    (t) => t.speaker === 'candidate' && (t.message_text || '').trim()
  );

  if (interviewState === 'completed') {
    return (
      <div className="min-h-screen bg-[#f4f3fb] px-4 py-8 text-slate-900 sm:px-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CogniviewLogo size={26} textClassName="text-slate-900" />
              <span className="rounded-full bg-violet-100 px-3 py-0.5 text-xs font-semibold text-violet-700">
                Interview Complete
              </span>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {session.target_role || 'Mock Interview'} &bull; Session #{session.id}
            </span>
          </div>

          <InterviewEvaluationPanel
            evaluation={evaluation}
            isEvaluating={isEvaluating}
            evaluationError={evaluationError}
            hasCandidateAnswers={hasCandidateAnswers}
            onRetryEvaluation={() => runEvaluation(turns)}
            onBackToDashboard={onBackToDashboard}
            onBackToSummary={onBackToSummary}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0f0c1d] text-white lg:h-screen lg:overflow-hidden">
      {/* A. Top Meeting Header */}
      <header className="shrink-0 border-b border-white/10 bg-[#161326]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <CogniviewLogo size={24} textClassName="text-white" />
            <span className="h-5 w-px bg-white/15 hidden sm:inline-block" aria-hidden="true" />
            <div className="min-w-0">
              <h1 className="truncate font-display text-sm font-bold text-white sm:text-base">
                AI Technical Interview
              </h1>
              <p className="truncate text-[11px] text-violet-200/80">
                {session.target_role || 'Live Session'} &bull; Session #{session.id}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-100">
              Question {currentOrder} of {totalQuestions}
            </span>

            <span
              data-testid="live-session-timer"
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-xs font-semibold text-slate-200"
            >
              {formatTimer(elapsedSeconds)}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                connectionStatus === 'offline'
                  ? 'bg-rose-500/15 text-rose-200 ring-rose-400/30'
                  : connectionStatus === 'syncing'
                    ? 'bg-amber-500/15 text-amber-200 ring-amber-400/30'
                    : 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/30'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connectionStatus === 'offline'
                    ? 'bg-rose-400'
                    : connectionStatus === 'syncing'
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-emerald-400'
                }`}
              />
              <span>
                {connectionStatus === 'offline'
                  ? 'Offline'
                  : connectionStatus === 'syncing'
                    ? 'Syncing'
                    : 'Connected'}
              </span>
            </span>

            <button
              type="button"
              onClick={() => {
                stopSpeechOutput();
                stopListening();
                stopAllMedia();
                onBackToSummary();
              }}
              className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 transition hover:bg-white/10 cursor-pointer"
            >
              Summary
            </button>
          </div>
        </div>
      </header>

      {/* Main Video Meeting Body */}
      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-3 px-3 py-3 sm:px-5 lg:min-h-0 lg:flex-row lg:overflow-hidden">
        {/* Left/Center: Main Video Stage + Compact Current Question Bar */}
        <div className="flex flex-1 flex-col gap-3 lg:min-h-0 lg:min-w-0">
          {/* B. Primary AI Interviewer Stage + C. Floating Candidate Self-View */}
          <div className="relative flex flex-1 flex-col gap-3 lg:min-h-0">
            <AIInterviewerAvatar
              variant="meeting"
              state={interviewState}
              profile={interviewerProfile}
              onChangeProfile={handleChangeProfile}
              onPreviewVoice={handlePreviewVoice}
              voiceInfo={voiceSelection}
            />

            {/* Floating "You" candidate self-view tile (upper-right on desktop, stacked neatly on mobile) */}
            <div
              aria-label="Candidate self-view"
              className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/15 bg-[#1b1730] shadow-2xl sm:w-52 lg:absolute lg:top-3.5 lg:right-3.5 lg:z-10 lg:w-52"
            >
              {cameraActive ? (
                <video
                  ref={selfVideoRef}
                  autoPlay
                  muted
                  playsInline
                  aria-label="Candidate webcam preview"
                  className="h-full w-full -scale-x-100 object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#231d3d] to-[#141024] px-3 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-500/20 text-violet-200 ring-1 ring-violet-400/30">
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                    </svg>
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium text-slate-300">
                    {cameraStatus === 'requesting'
                      ? 'Starting camera...'
                      : cameraStatus === 'denied'
                        ? 'Camera denied'
                        : cameraStatus === 'not_found'
                          ? 'No camera found'
                          : 'Camera off'}
                  </p>
                </div>
              )}

              <div className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                <span>You</span>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    !micActive || isMicMuted ? 'bg-rose-400' : 'bg-emerald-400'
                  }`}
                  title={!micActive ? 'Microphone off' : isMicMuted ? 'Microphone muted' : 'Microphone on'}
                />
              </div>
            </div>
          </div>

          {/* E. Compact Current Question Display (never covers video stage) */}
          <section
            aria-label="Current interview question"
            className="shrink-0 rounded-2xl border border-violet-400/25 bg-[#18142b] px-4 py-3 shadow-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                {interviewState === 'completed'
                  ? 'Interview Completed'
                  : hasStarted
                    ? `Current Prompt • Question ${currentOrder} of ${totalQuestions}`
                    : bothDevicesReady
                      ? 'Ready to Join — Click Start Interview'
                      : 'Turn on camera & microphone below to start'}
              </span>
              {hasStarted && interviewState !== 'completed' && (
                <button
                  type="button"
                  onClick={handleRepeatQuestion}
                  disabled={interviewState === 'paused' || !speechSynthesisSupported}
                  className="rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-0.5 text-[11px] font-semibold text-violet-200 transition hover:bg-violet-500/25 disabled:opacity-50 cursor-pointer"
                >
                  Repeat Question
                </button>
              )}
            </div>
            <p
              data-testid="live-current-question"
              className="mt-1 text-sm font-semibold leading-snug text-white sm:text-[15px]"
            >
              {currentPromptText}
            </p>
          </section>

          {mediaNotice && (
            <div
              role="alert"
              className="shrink-0 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3.5 py-2 text-xs text-amber-100"
            >
              {mediaNotice}
            </div>
          )}
        </div>

        {/* Collapsible Right Drawer: Live Answer Transcript + Conversation History */}
        {isTranscriptOpen && (
          <aside
            aria-label="Transcript and response panel"
            className="flex w-full shrink-0 flex-col gap-3 rounded-3xl border border-white/10 bg-[#161326] p-4 shadow-xl lg:w-[370px] lg:min-h-0"
          >
            {/* Editable Answer / Live Speech Transcript */}
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-white">Your Answer</h2>
                <span
                  data-testid="live-recognition-status"
                  className="text-[11px] font-medium text-violet-200/80"
                >
                  {!speechRecognitionSupported
                    ? 'Speech unsupported — type below'
                    : isMicMuted
                      ? 'Microphone muted'
                      : recognitionState === 'listening'
                        ? 'Listening (mic active)'
                        : recognitionState === 'starting'
                          ? 'Starting microphone...'
                          : recognitionState === 'error'
                            ? 'Mic stopped — click Retry'
                            : interviewState === 'interviewer_speaking'
                              ? 'AI is speaking...'
                              : isBusy
                                ? 'Processing...'
                                : interviewState === 'answer_ready'
                                  ? 'Your turn — speak or type'
                                  : 'Mic ready'}
                </span>
              </div>

              <textarea
                value={composeAuthoritativeAnswer(draftAnswer, interimTranscript)}
                disabled={!canEditOrSubmit}
                onChange={(e) => handleManualDraftChange(e.target.value)}
                placeholder={
                  !hasStarted
                    ? 'Enable camera & mic below, then click Start Interview.'
                    : interviewState === 'interviewer_speaking'
                      ? 'Listening begins automatically after the AI finishes speaking...'
                      : 'Speak naturally — edit any words here before clicking Submit Answer.'
                }
                aria-label="Candidate response transcript"
                rows={4}
                className="mt-2 w-full resize-none rounded-2xl border border-white/10 bg-[#0f0c1d] p-3 text-sm leading-relaxed text-white placeholder:text-slate-400 focus:border-violet-400 focus:outline-none disabled:opacity-60"
              />

              {voiceWarning && (
                <div
                  role="status"
                  className="mt-2 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3 py-2 text-xs text-amber-100"
                >
                  {voiceWarning}
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  data-testid="live-error-banner"
                  className="mt-2 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-100"
                >
                  {errorMessage}
                </div>
              )}

              {hasStarted && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={startListening}
                    disabled={
                      !canEditOrSubmit ||
                      isMicMuted ||
                      recognitionState === 'listening' ||
                      recognitionState === 'starting'
                    }
                    className="rounded-full border border-violet-400/35 bg-violet-500/20 px-3.5 py-1.5 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/30 disabled:opacity-45 cursor-pointer"
                  >
                    {recognitionState === 'listening'
                      ? 'Listening...'
                      : recognitionState === 'starting'
                        ? 'Starting Mic...'
                        : recognitionState === 'error'
                          ? 'Retry Mic'
                          : draftAnswer.trim()
                            ? 'Continue Listening'
                            : 'Start Listening'}
                  </button>

                  <button
                    type="button"
                    onClick={handleRetryAnswer}
                    disabled={!canEditOrSubmit}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-45 cursor-pointer"
                  >
                    Clear
                  </button>

                  <button
                    type="button"
                    onClick={() => submitAnswerInternal(draftRef.current)}
                    disabled={!canEditOrSubmit || !composeAuthoritativeAnswer(draftAnswer, interimTranscript).trim()}
                    className="ml-auto rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                  >
                    {isBusy ? 'Sending...' : 'Submit Answer'}
                  </button>
                </div>
              )}
            </div>

            <div className="h-px bg-white/10" aria-hidden="true" />

            {/* Conversation History */}
            <div className="flex min-h-[140px] flex-1 flex-col lg:min-h-0">
              <div className="mb-2 flex shrink-0 items-center justify-between">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Conversation ({turns.length})
                </h2>
                <span className="text-[10px] text-slate-500">Audio stays in browser</span>
              </div>

              <div className="max-h-56 flex-1 space-y-2 overflow-y-auto pr-1 lg:max-h-none">
                {turns.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Your live conversation transcript will appear here once the interview starts.
                  </p>
                ) : (
                  turns.map((turn) => (
                    <div
                      key={turn.id}
                      className={`rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                        turn.speaker === 'ai'
                          ? 'border border-white/10 bg-white/5 text-slate-100'
                          : 'ml-4 border border-violet-400/25 bg-violet-600/25 text-white'
                      }`}
                    >
                      <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold">
                        <span className={turn.speaker === 'ai' ? 'text-violet-300' : 'text-fuchsia-200'}>
                          {turn.speaker === 'ai' ? activeInterviewerName : 'You'}
                        </span>
                        <span className="uppercase text-slate-400">{turn.turn_type}</span>
                      </div>
                      <p>{turn.message_text}</p>
                    </div>
                  ))
                )}
                <div ref={transcriptEndRef} />
              </div>
            </div>
          </aside>
        )}
      </main>

      {/* D. Centered Google Meet-Style Bottom Control Bar */}
      <footer className="sticky bottom-0 z-20 shrink-0 border-t border-white/10 bg-[#161326]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-center gap-3 px-4 py-3 sm:px-6">
          {/* Real Microphone Mute / Unmute (or Enable) */}
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={micStatus === 'requesting'}
            aria-label={
              !micActive ? 'Turn on microphone' : isMicMuted ? 'Unmute microphone' : 'Mute microphone'
            }
            title={
              !micActive ? 'Turn on microphone' : isMicMuted ? 'Unmute microphone' : 'Mute microphone'
            }
            className={`flex h-11 w-11 items-center justify-center rounded-full border transition cursor-pointer disabled:opacity-50 ${
              !micActive || isMicMuted
                ? 'border-rose-500/50 bg-rose-600 text-white hover:bg-rose-500'
                : 'border-white/15 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {!micActive || isMicMuted ? (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M3 3l18 18M9.75 9.75V5.25a2.25 2.25 0 014.5 0v2.25" />
              </svg>
            ) : (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
              </svg>
            )}
          </button>

          {/* Real Camera On / Off */}
          <button
            type="button"
            onClick={handleToggleCamera}
            disabled={cameraStatus === 'requesting'}
            aria-label={cameraActive ? 'Turn off camera' : 'Turn on camera'}
            title={cameraActive ? 'Turn off camera' : 'Turn on camera'}
            className={`flex h-11 w-11 items-center justify-center rounded-full border transition cursor-pointer disabled:opacity-50 ${
              !cameraActive
                ? 'border-rose-500/50 bg-rose-600 text-white hover:bg-rose-500'
                : 'border-white/15 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {cameraActive ? (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
              </svg>
            ) : (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M12 18.75H4.5a2.25 2.25 0 01-2.25-2.25V9m12.841 9.091L16.5 19.5m-1.409-1.409c.407-.407.659-.97.659-1.591v-9a2.25 2.25 0 00-2.25-2.25h-9c-.621 0-1.184.252-1.591.659m12.182 12.182L2.909 5.909M1.5 4.5l1.409 1.409" />
              </svg>
            )}
          </button>

          {/* Start Interview (before starting) or Pause/Resume (during meeting) */}
          {!hasStarted ? (
            <button
              type="button"
              onClick={handleStartInterview}
              disabled={!bothDevicesReady || isBusy}
              className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgba(124,58,237,0.6)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              {isBusy ? 'Starting Interview...' : 'Start Interview'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label={interviewState === 'paused' ? 'Resume interview' : 'Pause interview'}
              className="rounded-full border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20 cursor-pointer sm:text-sm"
            >
              {interviewState === 'paused' ? 'Resume' : 'Pause'}
            </button>
          )}

          {/* Transcript Drawer Toggle */}
          <button
            type="button"
            onClick={() => setIsTranscriptOpen((prev) => !prev)}
            aria-expanded={isTranscriptOpen}
            aria-label={isTranscriptOpen ? 'Hide transcript panel' : 'Show transcript panel'}
            className={`rounded-full border px-4 py-2.5 text-xs font-semibold transition cursor-pointer sm:text-sm ${
              isTranscriptOpen
                ? 'border-violet-400/40 bg-violet-500/20 text-violet-100 hover:bg-violet-500/30'
                : 'border-white/15 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Transcript
          </button>

          {/* Red End Interview (Meet-style hang up) */}
          {hasStarted && interviewState !== 'completed' && (
            <button
              type="button"
              onClick={handleEndInterview}
              disabled={isBusy}
              aria-label="End interview"
              className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_8px_22px_-6px_rgba(225,29,72,0.6)] transition hover:bg-rose-500 disabled:opacity-50 cursor-pointer sm:text-sm"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3 16.5h18" />
              </svg>
              <span>End Interview</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
