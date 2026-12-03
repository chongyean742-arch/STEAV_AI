import { Link } from 'react-router-dom';
import { Play, X } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { formatDuration } from '../../utils/format';

export function ContinueWatchingRow({ items = [], onRemove }) {
  if (!items.length) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
            Continue Watching
          </h2>
          <p className="text-xs text-slate-500 sm:text-sm">Pick up right where you paused</p>
        </div>
      </div>

      <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2 snap-x">
        {items.map((item) => {
          const thumb = item.episode_thumbnail || item.story_thumbnail;
          const percent = Math.max(4, Math.min(100, item.progress_percent || 0));

          return (
            <div
              key={item.episode_id}
              className="group relative w-68 shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-300 hover:shadow-md sm:w-72"
            >
              <Link to={`/watch/${item.episode_id}`} className="block">
                <div className="relative aspect-video overflow-hidden bg-slate-100">
                  <img
                    src={resolveMediaUrl(thumb)}
                    alt={item.story_title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-black/15" />

                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35 opacity-0 transition-opacity group-hover:opacity-100">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg">
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </span>
                  </div>

                  <span className="absolute bottom-3 left-3 rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                    Ep {item.episode_number}
                  </span>

                  {item.duration_seconds > 0 && (
                    <span className="absolute bottom-3 right-3 rounded-md bg-slate-900/80 px-2 py-0.5 text-[11px] text-white backdrop-blur-sm">
                      {formatDuration(item.progress_seconds)} / {formatDuration(item.duration_seconds)}
                    </span>
                  )}

                  {/* Progress bar */}
                  <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/30">
                    <div
                      className="h-full bg-blue-500 transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>

                <div className="p-3">
                  <h3 className="line-clamp-1 text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition">
                    {item.story_title}
                  </h3>
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                    {item.episode_title}
                  </p>
                </div>
              </Link>

              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(item.episode_id)}
                  title="Remove from Continue Watching"
                  aria-label="Remove from Continue Watching"
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/70 text-white opacity-0 backdrop-blur-md transition hover:bg-rose-600 group-hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
