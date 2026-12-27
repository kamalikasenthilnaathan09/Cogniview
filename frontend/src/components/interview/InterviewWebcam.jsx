import React, { useCallback, useEffect, useRef, useState } from 'react';

const CAMERA_STATUS_META = {
  idle: {
    label: 'Camera not started',
    badgeClass: 'bg-slate-100 text-slate-600 ring-slate-200',
    dotClass: 'bg-slate-400',
  },
  requesting: {
    label: 'Requesting permission',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-200',
    dotClass: 'bg-amber-500 animate-pulse',
  },
  active: {
    label: 'Camera active',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dotClass: 'bg-emerald-500 animate-pulse',
  },
  denied: {
    label: 'Permission denied',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200',
    dotClass: 'bg-rose-500',
  },
  not_found: {
    label: 'No camera detected',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200',
    dotClass: 'bg-rose-500',
  },
  unavailable: {
    label: 'Camera unavailable',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200',
    dotClass: 'bg-rose-500',
  },
};

const MIC_STATUS_META = {
  idle: {
    label: 'Microphone off',
    badgeClass: 'bg-slate-100 text-slate-600 ring-slate-200',
  },
  requesting: {
    label: 'Requesting mic...',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  ready: {
    label: 'Microphone active',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  denied: {
    label: 'Mic permission denied',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
  not_found: {
    label: 'No microphone detected',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
  unavailable: {
    label: 'Microphone unavailable',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
};

function mapMediaError(error, deviceLabel) {
  const name = error?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      status: 'denied',
      message: `${deviceLabel} permission was denied. Please allow access in your browser site settings and try again.`,
    };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      status: 'not_found',
      message: `No ${deviceLabel.toLowerCase()} device was detected on this system.`,
    };
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      status: 'unavailable',
      message: `Your ${deviceLabel.toLowerCase()} is currently in use by another application or could not be started.`,
    };
  }
  return {
    status: 'unavailable',
    message: `${deviceLabel} is unavailable in this browser context.`,
  };
}

export function InterviewWebcam({
  compact = false,
  keepAudioStream = false,
  externalStopSignal = 0,
  onMediaStatusChange,
  // Optional controlled mode (single owner in parent component)
  controlled = false,
  cameraStream: controlledCameraStream = null,
  cameraStatus: controlledCameraStatus,
  cameraError: controlledCameraError = '',
  micStatus: controlledMicStatus,
  micError: controlledMicError = '',
  onStartCamera,
  onStopCamera,
  onToggleMicrophone,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const audioStreamRef = useRef(null);
  const isMountedRef = useRef(true);

  const [internalCameraStatus, setInternalCameraStatus] = useState('idle');
  const [internalCameraError, setInternalCameraError] = useState('');

  const [internalMicStatus, setInternalMicStatus] = useState('idle');
  const [internalMicError, setInternalMicError] = useState('');

  const cameraStatus = controlled
    ? (controlledCameraStatus ?? 'idle')
    : internalCameraStatus;
  const cameraError = controlled ? controlledCameraError : internalCameraError;
  const micStatus = controlled ? (controlledMicStatus ?? 'idle') : internalMicStatus;
  const micError = controlled ? controlledMicError : internalMicError;

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopAudioTracks = useCallback(() => {
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      audioStreamRef.current = null;
    }
  }, []);

  // In controlled mode, always bind the parent-owned MediaStream to this <video>
  useEffect(() => {
    if (!controlled || !videoRef.current) return;
    if (videoRef.current.srcObject !== controlledCameraStream) {
      videoRef.current.srcObject = controlledCameraStream || null;
    }
  }, [controlled, controlledCameraStream]);

  useEffect(() => {
    if (controlled) return;
    onMediaStatusChange?.({
      cameraActive: cameraStatus === 'active',
      micActive: micStatus === 'ready',
      cameraStatus,
      micStatus,
    });
  }, [cameraStatus, controlled, micStatus, onMediaStatusChange]);

  useEffect(() => {
    if (controlled) return;
    if (externalStopSignal > 0) {
      stopCameraTracks();
      stopAudioTracks();
      setInternalCameraStatus('idle');
      setInternalMicStatus('idle');
      setInternalCameraError('');
      setInternalMicError('');
    }
  }, [controlled, externalStopSignal, stopAudioTracks, stopCameraTracks]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (!controlled) {
        stopCameraTracks();
        stopAudioTracks();
      }
    };
  }, [controlled, stopAudioTracks, stopCameraTracks]);

  const handleStartCamera = async () => {
    if (controlled) {
      onStartCamera?.();
      return;
    }
    if (cameraStatus === 'requesting' || cameraStatus === 'active' || streamRef.current) {
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setInternalCameraStatus('unavailable');
      setInternalCameraError('Camera access is not supported in this browser or insecure context.');
      return;
    }

    setInternalCameraError('');
    setInternalCameraStatus('requesting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });

      if (!isMountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      stopCameraTracks();
      streamRef.current = stream;

      stream.getVideoTracks().forEach((track) => {
        track.onended = () => {
          if (!isMountedRef.current) return;
          stopCameraTracks();
          setInternalCameraStatus('unavailable');
          setInternalCameraError('Camera disconnected during session.');
        };
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setInternalCameraStatus('active');
    } catch (error) {
      if (!isMountedRef.current) return;
      stopCameraTracks();
      const mapped = mapMediaError(error, 'Camera');
      setInternalCameraStatus(mapped.status);
      setInternalCameraError(mapped.message);
    }
  };

  const handleStopCamera = () => {
    if (controlled) {
      onStopCamera?.();
      return;
    }
    stopCameraTracks();
    setInternalCameraError('');
    setInternalCameraStatus('idle');
  };

  const handleToggleMicrophone = async () => {
    if (controlled) {
      onToggleMicrophone?.();
      return;
    }
    if (micStatus === 'requesting') return;

    if (keepAudioStream && micStatus === 'ready') {
      stopAudioTracks();
      setInternalMicError('');
      setInternalMicStatus('idle');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setInternalMicStatus('unavailable');
      setInternalMicError('Microphone access is not supported in this browser or insecure context.');
      return;
    }

    setInternalMicError('');
    setInternalMicStatus('requesting');

    let audioStream = null;
    try {
      audioStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });

      if (!isMountedRef.current) {
        audioStream.getTracks().forEach((track) => track.stop());
        return;
      }

      if (keepAudioStream) {
        stopAudioTracks();
        audioStreamRef.current = audioStream;
        audioStream.getAudioTracks().forEach((track) => {
          track.onended = () => {
            if (!isMountedRef.current) return;
            stopAudioTracks();
            setInternalMicStatus('unavailable');
            setInternalMicError('Microphone disconnected during session.');
          };
        });
      } else {
        audioStream.getTracks().forEach((track) => track.stop());
      }

      setInternalMicStatus('ready');
    } catch (error) {
      if (!isMountedRef.current) return;
      if (audioStream) {
        audioStream.getTracks().forEach((track) => track.stop());
      }
      const mapped = mapMediaError(error, 'Microphone');
      setInternalMicStatus(mapped.status);
      setInternalMicError(mapped.message);
    }
  };

  const camMeta = CAMERA_STATUS_META[cameraStatus];
  const micMeta = MIC_STATUS_META[micStatus];
  const isCameraActive = cameraStatus === 'active';
  const isMicActive = micStatus === 'ready';
  const isRequestingCamera = cameraStatus === 'requesting';

  return (
    <section
      aria-label="Camera and microphone readiness check"
      className={
        compact
          ? 'rounded-2xl border border-violet-200/80 bg-white p-3.5 shadow-xs'
          : 'mt-7 rounded-2xl border border-violet-200/80 bg-[#faf9fe] p-5 sm:p-6'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-bold text-slate-900 sm:text-base">
            {compact ? 'Candidate Camera & Mic' : 'Camera & Microphone Readiness'}
          </h2>
          {!compact && (
            <p className="mt-0.5 text-xs text-slate-500">
              Test your webcam and microphone before entering the interview room.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-testid="camera-status-badge"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${camMeta.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${camMeta.dotClass}`} />
            <span>{camMeta.label}</span>
          </span>

          <span
            data-testid="mic-status-badge"
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${micMeta.badgeClass}`}
          >
            {micMeta.label}
          </span>
        </div>
      </div>

      {/* Rounded video preview panel */}
      <div className="relative mt-2.5 overflow-hidden rounded-xl border border-violet-200/90 bg-slate-950/95 shadow-inner">
        <div className={compact ? 'aspect-video w-full max-h-40' : 'aspect-video w-full max-h-80'}>
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            aria-label="Candidate webcam preview"
            className={`h-full w-full object-cover ${isCameraActive ? 'block' : 'hidden'}`}
          />

          {!isCameraActive && (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-violet-950/90 via-slate-900 to-purple-950/85 px-4 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-violet-200 ring-1 ring-white/15">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <p className="mt-2 text-xs font-semibold text-white">{camMeta.label}</p>
              <p className="mt-0.5 max-w-xs text-[11px] text-slate-300">
                Click &ldquo;Start Camera&rdquo; below to enable your webcam.
              </p>
            </div>
          )}
        </div>

        {isCameraActive && (
          <div
            data-testid="camera-active-indicator"
            className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-400/40 backdrop-blur-xs"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Live Camera</span>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleStartCamera}
          disabled={isRequestingCamera || isCameraActive}
          className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
        >
          <span>{isRequestingCamera ? 'Requesting...' : 'Start Camera'}</span>
        </button>

        <button
          type="button"
          onClick={handleStopCamera}
          disabled={!isCameraActive}
          className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Stop Camera
        </button>

        <button
          type="button"
          onClick={handleToggleMicrophone}
          disabled={micStatus === 'requesting'}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-55 ${
            keepAudioStream && isMicActive
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-rose-50 hover:text-rose-700'
              : 'border-violet-200 bg-white text-violet-700 hover:bg-violet-50'
          }`}
        >
          {micStatus === 'requesting'
            ? 'Checking...'
            : keepAudioStream
              ? isMicActive
                ? 'Stop Microphone'
                : 'Start Microphone'
              : 'Check Microphone'}
        </button>
      </div>

      {cameraError && (
        <div
          role="alert"
          data-testid="camera-error-alert"
          className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {cameraError}
        </div>
      )}

      {micError && (
        <div
          role="alert"
          data-testid="mic-error-alert"
          className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {micError}
        </div>
      )}

      <p className="mt-2.5 border-t border-violet-200/70 pt-2 text-[11px] text-slate-500">
        Your camera and microphone are accessed only when you grant permission. This step does not
        record or upload audio or video.
      </p>
    </section>
  );
}
