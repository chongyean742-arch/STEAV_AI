import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Info, Layers, Clock, ChevronLeft, ChevronRight } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { formatDurationLabel } from '../../utils/format';

export function HeroSection({ stories = [] }) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (stories.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % stories.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [stories.length]);

  if (!stories.length) return null;

  const active = stories[activeIndex % stories.length];
  const watchTarget = active.first_episode_id
    ? `/watch/${active.first_episode_id}`
    : `/story/${encodeURIComponent(active.slug || active.id)}`;
  const detailTarget = `/story/${encodeURIComponent(active.slug || active.id)}`;

  return (
    <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-900 shadow-xl">
        {/* Background Backdrop Image */}
        <div className="relative min-h-[460px] w-full sm:min-h-[520px] lg:min-h-[560px]">
          <img
            key={active.id}
            src={resolveMediaUrl(active.backdrop_url || active.thumbnail_url)}
            alt={active.title}
            className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700"
          />

          {/* Rich Blue & Navy Readability Scrim */}
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-blue-950/75 to-slate-950/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/30" />

          {/* Content Container */}
          <div className="relative flex min-h-[460px] flex-col justify-end px-6 pb-10 pt-16 sm:min-h-[520px] sm:px-10 lg:min-h-[560px] lg:flex-row lg:items-end lg:justify-between lg:gap-12 lg:px-12 lg:pb-12">
            {/* Left Story Editorial Block */}
            <div className="max-w-2xl">
              <div className="mb-4 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white shadow-md shadow-blue-600/30">
                  Featured {active.story_type === 'series' ? 'Series' : 'Movie'}
                </span>
                <span className="rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                  {active.category_name}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-100">
                  <Layers className="h-3.5 w-3.5 text-blue-300" />
                  {active.story_type === 'series'
                    ? `${active.episode_count} Episodes`
                    : 'Full Feature'}
                </span>
                {active.total_duration_seconds > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-100">
                    <Clock className="h-3.5 w-3.5 text-blue-300" />
                    {formatDurationLabel(active.total_duration_seconds)}
                  </span>
                )}
              </div>

              <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
                {active.title}
              </h1>

              <p className="mt-4 line-clamp-3 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
                {active.description}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <Link
                  to={watchTarget}
                  className="inline-flex items-center gap-2.5 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-blue-600/30 hover:bg-blue-500 active:scale-[0.98] transition"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Watch Now
                </Link>

                <Link
                  to={detailTarget}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/95 px-5 py-3.5 text-sm font-semibold text-slate-900 shadow-lg hover:bg-white transition"
                >
                  <Info className="h-4 w-4 text-blue-600" />
                  More Info
                </Link>
              </div>
            </div>

            {/* Right Poster Card + Slide Controls */}
            <div className="mt-8 flex items-end justify-between gap-4 lg:mt-0 lg:flex-col lg:items-end">
              <Link
                to={detailTarget}
                className="hidden w-72 overflow-hidden rounded-2xl border border-white/25 bg-white p-2 shadow-2xl transition hover:-translate-y-0.5 lg:block"
              >
                <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-100">
                  <img
                    src={resolveMediaUrl(active.thumbnail_url)}
                    alt={active.title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between px-2 pt-2.5 pb-1">
                  <span className="truncate text-xs font-bold text-slate-900">{active.title}</span>
                  <span className="shrink-0 text-[11px] font-semibold text-blue-600">
                    {active.story_type === 'series'
                      ? `Ep 1–${Math.max(1, active.episode_count)}`
                      : 'Movie'}
                  </span>
                </div>
              </Link>

              {stories.length > 1 && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex((prev) => (prev - 1 + stories.length) % stories.length)
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white backdrop-blur-md hover:bg-white/25 transition"
                    aria-label="Previous featured story"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    {stories.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`Show featured story ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === activeIndex ? 'w-7 bg-blue-400' : 'w-2 bg-white/40 hover:bg-white/70'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveIndex((prev) => (prev + 1) % stories.length)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white backdrop-blur-md hover:bg-white/25 transition"
                    aria-label="Next featured story"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
