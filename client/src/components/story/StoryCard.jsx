import { Link } from 'react-router-dom';
import { Play, Clock, Layers } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { formatDurationLabel, formatViews } from '../../utils/format';

export function StoryCard({ story, className = '' }) {
  const detailPath = `/story/${encodeURIComponent(story.slug || story.id)}`;
  const episodeLabel =
    story.story_type === 'movie'
      ? 'Movie'
      : story.episode_count > 0
      ? `Ep ${story.latest_episode_number || story.episode_count}`
      : 'Series';

  const durationSeconds =
    story.story_type === 'movie'
      ? story.first_episode_duration || story.total_duration_seconds
      : story.first_episode_duration || story.total_duration_seconds;

  return (
    <Link
      to={detailPath}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl hover:shadow-blue-900/10 ${className}`}
    >
      {/* Thumbnail */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <img
          src={resolveMediaUrl(story.thumbnail_url)}
          alt={story.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />

        {/* Subtle resting gradient for bottom badge legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-black/20" />

        {/* Hover Dark Overlay + Blue Play Button */}
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40 opacity-0 backdrop-blur-[1px] transition-opacity duration-300 group-hover:opacity-100">
          <span className="flex h-12 w-12 scale-90 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/35 transition-transform duration-300 group-hover:scale-100">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </span>
        </div>

        {/* Top Badges */}
        <div className="absolute left-2.5 right-2.5 top-2.5 flex items-center justify-between gap-2">
          <span className="rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-slate-900 shadow-sm backdrop-blur-md">
            {story.category_name}
          </span>
          {durationSeconds > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-2 py-1 text-[11px] font-medium text-white backdrop-blur-md">
              <Clock className="h-3 w-3 text-blue-300" />
              {formatDurationLabel(durationSeconds)}
            </span>
          )}
        </div>

        {/* Bottom Play Indicator + Episode Badge */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 rounded-md bg-blue-600/90 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
            <Layers className="h-3 w-3" />
            {episodeLabel}
          </span>
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-blue-600 shadow-sm">
            <Play className="ml-0.5 h-3 w-3 fill-current" />
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3.5">
        <h3 className="line-clamp-1 text-[15px] font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
          {story.title}
        </h3>
        <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
          <span>
            {story.story_type === 'series'
              ? `${story.episode_count} ${story.episode_count === 1 ? 'Episode' : 'Episodes'}`
              : 'Feature Film'}
          </span>
          <span>{formatViews(story.views_count)} views</span>
        </div>
      </div>
    </Link>
  );
}
