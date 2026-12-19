import React, { useRef, useState } from 'react';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTENSIONS = ['.pdf', '.docx'];
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function validateResumeFile(file) {
  if (!file) {
    return 'No file selected. Please choose a PDF or DOCX resume.';
  }

  const fileName = file.name.toLowerCase();
  const hasValidExtension = ALLOWED_EXTENSIONS.some((ext) => fileName.endsWith(ext));

  // If the browser provides a MIME type, verify it matches PDF or DOCX
  const hasValidMime =
    !file.type || ALLOWED_MIME_TYPES.includes(file.type.toLowerCase());

  if (!hasValidExtension || !hasValidMime) {
    return `Unsupported file format ("${file.name}"). Please upload a PDF (.pdf) or Word (.docx) file only.`;
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File is too large (${formatFileSize(file.size)}). Maximum allowed size is 10 MB.`;
  }

  if (file.size === 0) {
    return 'The selected file appears to be empty. Please choose a valid PDF or DOCX resume.';
  }

  return null;
}

export function ResumeUpload({ selectedFile, onFileSelect, disabled = false }) {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleIncomingFile = (file) => {
    const validationError = validateResumeFile(file);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage('');
    onFileSelect(file);
  };

  const handleInputChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      handleIncomingFile(file);
    }
    // Reset input so selecting the same file again still triggers onChange
    event.target.value = '';
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!disabled) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (disabled) return;

    const file = event.dataTransfer.files?.[0];
    if (file) {
      handleIncomingFile(file);
    }
  };

  const handleBrowseClick = () => {
    if (disabled) return;
    fileInputRef.current?.click();
  };

  const handleRemoveFile = () => {
    if (disabled) return;
    setErrorMessage('');
    onFileSelect(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const fileExtension = selectedFile
    ? selectedFile.name.split('.').pop()?.toUpperCase()
    : '';

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        onChange={handleInputChange}
        className="hidden"
        aria-label="Upload resume file"
      />

      {/* Drag-and-drop upload area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        role="region"
        aria-label="Resume drag and drop zone"
        className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all sm:px-10 sm:py-12 ${
          isDragging
            ? 'border-violet-500 bg-violet-50/90 shadow-[0_0_30px_-8px_rgba(124,58,237,0.28)]'
            : selectedFile
              ? 'border-violet-300 bg-violet-50/40'
              : 'border-violet-200 bg-[#faf9fe] hover:border-violet-400 hover:bg-violet-50/50'
        }`}
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-100 to-fuchsia-100 text-violet-600 ring-1 ring-violet-200/80">
          <svg
            className="h-7 w-7"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
            />
          </svg>
        </div>

        <h3 className="font-display mt-4 text-base font-bold text-slate-900 sm:text-lg">
          {isDragging ? 'Drop your resume here' : 'Drag and drop your resume here'}
        </h3>
        <p className="mt-1.5 text-sm text-slate-500">
          or select a file from your computer
        </p>

        <button
          type="button"
          onClick={handleBrowseClick}
          disabled={disabled}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.55)] transition hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
            />
          </svg>
          <span>{selectedFile ? 'Replace File' : 'Browse Files'}</span>
        </button>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
          <span className="rounded-full bg-white px-3 py-1 font-medium text-slate-600 ring-1 ring-violet-100">
            Accepted formats: PDF, DOCX
          </span>
          <span className="rounded-full bg-white px-3 py-1 font-medium text-slate-600 ring-1 ring-violet-100">
            Maximum file size: 10 MB
          </span>
        </div>
      </div>

      {/* Validation error message */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <svg
            className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Selected & ready file card */}
      {selectedFile && (
        <div
          data-testid="selected-resume-card"
          className="flex flex-col justify-between gap-4 rounded-2xl border border-violet-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:p-5"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-xs font-bold text-violet-700">
              {fileExtension}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {selectedFile.name}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Selected &amp; Ready
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                File size: {formatFileSize(selectedFile.size)} &bull; Validated locally in browser
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleBrowseClick}
              disabled={disabled}
              className="rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1.5 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={handleRemoveFile}
              disabled={disabled}
              className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Remove
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
