import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { StoryCard } from './StoryCard';

export function HorizontalStoryRow({ title, subtitle, stories = [], actionSlot }) {
  const trackRef = useRef(null);

  if (!stories.length) return null;

  const scrollByAmount = (dir) => {
    if (!trackRef.current) return;
    const delta = Math.round(trackRef.current.clientWidth * 0.78) * dir;
    trackRef.current.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2">
          {actionSlot}
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollByAmount(-1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 transition"
              aria-label={`Scroll ${title} left`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount(1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 transition"
              aria-label={`Scroll ${title} right`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={trackRef}
        className="no-scrollbar flex gap-4 overflow-x-auto pb-2 snap-x scroll-smooth"
      >
        {stories.map((story) => (
          <StoryCard
            key={story.id}
            story={story}
            className="w-64 shrink-0 snap-start sm:w-72"
          />
        ))}
      </div>
    </section>
  );
}
