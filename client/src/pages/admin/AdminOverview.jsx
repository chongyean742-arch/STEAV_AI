import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Film,
  Clapperboard,
  Users,
  Eye,
  Plus,
  Upload,
  TrendingUp,
  Clock,
} from 'lucide-react';
import { api, getErrorMessage, resolveMediaUrl } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDuration, formatViews } from '../../utils/format';

export function AdminOverview() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    api
      .get('/admin/overview')
      .then((res) => setOverview(res.data.data))
      .catch((err) => toast.error(getErrorMessage(err, 'Failed to load dashboard overview.')))
      .finally(() => setLoading(false));
  }, [toast]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  const stats = overview?.stats || {};
  const cards = [
    {
      label: 'Total Stories',
      value: stats.totalStories || 0,
      hint: `${stats.publishedStories || 0} published · ${stats.draftStories || 0} draft`,
      icon: Film,
    },
    {
      label: 'Total Episodes',
      value: stats.totalEpisodes || 0,
      hint: `Across ${stats.totalCategories || 0} categories`,
      icon: Clapperboard,
    },
    {
      label: 'Total Users',
      value: stats.totalUsers || 0,
      hint: 'Registered platform members',
      icon: Users,
    },
    {
      label: 'Total Views',
      value: formatViews(stats.totalViews || 0),
      hint: `${formatViews(stats.totalLikes || 0)} total story likes`,
      icon: Eye,
    },
  ];

  return (
    <div className="animate-page-enter space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor content performance and jump straight into publishing.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/admin/stories?new=1"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition"
          >
            <Plus className="h-4 w-4" />
            New Story
          </Link>
          <Link
            to="/admin/episodes?new=1"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs hover:bg-blue-50 hover:text-blue-600 transition"
          >
            <Upload className="h-4 w-4 text-blue-600" />
            Upload Episode
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.label}
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-display text-3xl font-bold text-slate-900">{card.value}</p>
              <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
            </div>
          );
        })}
      </div>

      {/* Top Stories & Recent Episodes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Top Stories */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-blue-600" />
              <h2 className="font-display text-lg font-bold text-slate-900">Top Stories</h2>
            </div>
            <Link to="/admin/stories" className="text-xs font-semibold text-blue-600 hover:underline">
              Manage all
            </Link>
          </div>

          <div className="space-y-3">
            {(overview?.topStories || []).map((story) => (
              <div
                key={story.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={resolveMediaUrl(story.thumbnail_url)}
                    alt={story.title}
                    className="h-12 w-20 shrink-0 rounded-lg object-cover bg-slate-200"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{story.title}</p>
                    <p className="text-xs text-slate-500">
                      {story.category_name} · {story.episode_count} eps
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold text-blue-600">
                    {formatViews(story.views_count)} views
                  </p>
                  <p className="text-[11px] text-slate-500">{formatViews(story.likes_count)} likes</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Episodes */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-blue-600" />
              <h2 className="font-display text-lg font-bold text-slate-900">Recent Episodes</h2>
            </div>
            <Link
              to="/admin/episodes"
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Manage all
            </Link>
          </div>

          <div className="space-y-3">
            {(overview?.recentEpisodes || []).map((ep) => (
              <div
                key={ep.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    Ep {ep.episode_number}: {ep.title}
                  </p>
                  <p className="truncate text-xs text-slate-500">{ep.story_title}</p>
                </div>
                <div className="shrink-0 text-right">
                  <span
                    className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      ep.status === 'published'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {ep.status}
                  </span>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {formatDuration(ep.duration_seconds)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
