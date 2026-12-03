import { useEffect, useRef, useState } from 'react';
import { UploadCloud, Image as ImageIcon, Film, Trash2, RefreshCw, AlertCircle } from 'lucide-react';
import { formatFileSize } from '../../utils/format';
import { resolveMediaUrl } from '../../services/api';
import { extractYouTubeId } from '../../utils/youtube';

export function DropzoneUpload({
  type = 'image', // 'image' | 'video'
  label,
  file,
  existingUrl = '',
  maxSizeMb = type === 'image' ? 20 : 2048,
  uploadProgress = null, // null or 0..100
  onFileSelect,
  onClear,
  onDurationDetected,
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');

  const accept =
    type === 'image'
      ? 'image/jpeg,image/png,image/webp,image/avif'
      : 'video/mp4,video/webm,video/quicktime,video/x-m4v';

  useEffect(() => {
    if (!file) {
      setPreviewUrl(existingUrl ? resolveMediaUrl(existingUrl) : '');
      return;
    }
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);

    if (type === 'video' && onDurationDetected) {
      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      tempVideo.src = objUrl;
      tempVideo.onloadedmetadata = () => {
        if (Number.isFinite(tempVideo.duration) && tempVideo.duration > 0) {
          onDurationDetected(Math.round(tempVideo.duration));
        }
      };
    }

    return () => URL.revokeObjectURL(objUrl);
  }, [file, existingUrl, type, onDurationDetected]);

  const validateAndAccept = (candidate) => {
    setError('');
    if (!candidate) return;

    const ext = candidate.name.split('.').pop()?.toLowerCase() || '';
    if (type === 'image') {
      const okMime = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif'].includes(
        candidate.type
      );
      const okExt = ['jpg', 'jpeg', 'png', 'webp', 'avif'].includes(ext);
      if (!okMime && !okExt) {
        if (candidate.type.startsWith('video/') || ['mp4', 'webm', 'mov', 'm4v'].includes(ext)) {
          setError(
            'This is a video file. Please upload a cover image (JPG, PNG, WebP) here, and drop your video in the Video box.'
          );
        } else {
          setError('Unsupported image format. Please choose JPG, PNG, WebP, or AVIF.');
        }
        return;
      }
    } else {
      const okMime = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'].includes(
        candidate.type
      );
      const okExt = ['mp4', 'webm', 'mov', 'm4v'].includes(ext);
      if (!okMime && !okExt) {
        setError('Unsupported video format. Please choose MP4, WebM, or MOV.');
        return;
      }
    }

    const maxBytes = maxSizeMb * 1024 * 1024;
    if (candidate.size > maxBytes) {
      setError(`File is too large (${formatFileSize(candidate.size)}). Max allowed is ${maxSizeMb} MB.`);
      return;
    }

    onFileSelect(candidate);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer?.files?.[0];
    validateAndAccept(dropped);
  };

  const dropText = type === 'image' ? 'Drop your thumbnail here' : 'Drop your video here';
  const Icon = type === 'image' ? ImageIcon : Film;

  return (
    <div className="space-y-2">
      {label && <label className="block text-sm font-medium text-slate-700">{label}</label>}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={(e) => validateAndAccept(e.target.files?.[0])}
        className="hidden"
      />

      {!previewUrl ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-7 text-center transition ${
            isDragging
              ? 'border-blue-500 bg-blue-50'
              : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/40'
          }`}
        >
          <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-600">
            <UploadCloud className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-slate-900">{dropText}</p>
          <p className="mt-1 text-xs text-slate-500">
            or <span className="font-medium text-blue-600 underline">browse files</span> · Max {maxSizeMb} MB
            {type === 'image' ? ' (JPG, PNG, WebP)' : ' (MP4, WebM, MOV)'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="relative aspect-video max-h-56 w-full overflow-hidden bg-slate-950">
            {type === 'image' ? (
              <img src={previewUrl} alt="Thumbnail preview" className="h-full w-full object-cover" />
            ) : extractYouTubeId(previewUrl) ? (
              <iframe
                src={`https://www.youtube.com/embed/${extractYouTubeId(previewUrl)}`}
                title="YouTube video preview"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            ) : (
              <video src={previewUrl} controls preload="metadata" className="h-full w-full" />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {file
                    ? file.name
                    : extractYouTubeId(previewUrl)
                    ? 'YouTube Video Link'
                    : 'Current media'}
                </p>
                <p className="text-xs text-slate-500">
                  {file
                    ? formatFileSize(file.size)
                    : extractYouTubeId(previewUrl)
                    ? previewUrl
                    : 'External or server URL'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Replace
              </button>
              {onClear && file && (
                <button
                  type="button"
                  onClick={() => {
                    if (inputRef.current) inputRef.current.value = '';
                    onClear();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </div>
          </div>

          {typeof uploadProgress === 'number' && uploadProgress > 0 && uploadProgress <= 100 && (
            <div className="border-t border-slate-100 px-4 py-2.5">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold text-blue-600">
                  {uploadProgress < 100 ? 'Uploading...' : 'Processing media...'}
                </span>
                <span className="tabular-nums font-medium text-slate-600">{uploadProgress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
