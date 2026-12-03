import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Play,
  Heart,
  Share2,
  Calendar,
  Eye,
  Layers,
  Clock,
  ArrowLeft,
  Check,
} from 'lucide-react';
import { api, getErrorMessage, resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatDuration, formatViews } from '../utils/format';
import { StoryCard } from '../components/story/StoryCard';
import { EmptyState } from '../components/ui/EmptyState';

export function StoryDetailPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [story, setStory] = useState(null);
  const [episodes, setEpisodes] = useState([]);
  const [resumeEpisodeId, setResumeEpisodeId] = useState(null);
  const [recommended, setRecommended] = useState([]);
  const [liking, setLiking] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    async function loadDetail() {
      setLoading(true);
      try {
        const res = await api.get(`/stories/${encodeURIComponent(idOrSlug)}`);
        if (!active) return;
        const data = res.data.data;
        setStory(data.story);
        setEpisodes(data.episodes || []);
        setResumeEpisodeId(data.resumeEpisodeId);
        setRecommended(data.recommended || []);
      } catch (err) {
        if (active) {
          toast.error(getErrorMessage(err, 'Story not found.'));
          setStory(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDetail();
    return () => {
      active = false;
    };
  }, [idOrSlug, toast]);

  const handleToggleLike = async () => {
    if (!story) return;
    if (!isAuthenticated) {
      toast.info('Please sign in to like stories.');
      navigate('/login');
      return;
    }
    if (liking) return;
    setLiking(true);
    try {
      const res = await api.post(`/stories/${story.id}/like`);
      const { liked, likesCount } = res.data.data;
      setStory((prev) => ({ ...prev, isLiked: liked, likes_count: likesCount }));
      toast.success(liked ? 'Added to your liked stories.' : 'Removed like.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLiking(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: story?.title, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        toast.success('Story link copied to clipboard.');
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      toast.info('Copy link from your browser address bar.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-[420px] w-full animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  if (!story) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState
          title="Story Not Found"
          description="This story may have been unpublished or removed."
          action={
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Home
            </Link>
          }
        />
      </div>
    );
  }

  const firstPlayableId = resumeEpisodeId || episodes[0]?.id;

  return (
    <div className="animate-page-enter pb-16">
      {/* Banner Header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="mb-6 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Browse
          </Link>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            {/* Large Story Thumbnail */}
            <div className="lg:col-span-5">
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-lg">
                <img
                  src={resolveMediaUrl(story.thumbnail_url)}
                  alt={story.title}
                  className="h-full w-full object-cover"
                />
                {firstPlayableId && (
                  <Link
                    to={`/watch/${firstPlayableId}`}
                    className="group absolute inset-0 flex items-center justify-center bg-slate-950/35 opacity-0 transition hover:opacity-100"
                    aria-label="Watch story"
                  >
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-white shadow-2xl transition group-hover:scale-105">
                      <Play className="ml-1 h-7 w-7 fill-current" />
                    </span>
                  </Link>
                )}
              </div>
            </div>

            {/* Metadata & Actions */}
            <div className="lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center gap-2.5">
                <Link
                  to={`/categories/${encodeURIComponent(story.category_slug)}`}
                  className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-100 transition"
                >
                  {story.category_name}
                </Link>
                <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-700">
                  {story.story_type === 'series' ? 'Series' : 'Movie'}
                </span>
              </div>

              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
                {story.title}
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
                {story.description}
              </p>

              {/* Stats Strip */}
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-blue-600" />
                  {formatDate(story.release_date || story.created_at)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-blue-600" />
                  {episodes.length} {episodes.length === 1 ? 'Episode' : 'Episodes'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Eye className="h-4 w-4 text-blue-600" />
                  {formatViews(story.views_count)} views
                </span>
              </div>

              {/* Action Buttons */}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                {firstPlayableId ? (
                  <Link
                    to={`/watch/${firstPlayableId}`}
                    className="inline-flex items-center gap-2.5 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700 transition"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {resumeEpisodeId && resumeEpisodeId !== episodes[0]?.id
                      ? 'Continue Watching'
                      : 'Watch Now'}
                  </Link>
                ) : (
                  <span className="rounded-xl border border-slate-200 bg-slate-100 px-5 py-3 text-sm text-slate-500">
                    No published episodes yet
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleToggleLike}
                  disabled={liking}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3.5 text-sm font-semibold transition ${
                    story.isLiked
                      ? 'border-rose-200 bg-rose-50 text-rose-600'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${story.isLiked ? 'fill-current' : ''}`} />
                  <span>{formatViews(story.likes_count)}</span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Share2 className="h-4 w-4 text-blue-600" />
                  )}
                  <span>{copied ? 'Copied' : 'Share'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Episodes Section */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              {story.story_type === 'series' ? 'Episodes' : 'Feature Video'}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {episodes.length} {episodes.length === 1 ? 'part available' : 'episodes available to stream'}
            </p>
          </div>
        </div>

        {episodes.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {episodes.map((ep) => {
              const prog = ep.watch_progress;
              const pct =
                prog && prog.durationSeconds > 0
                  ? Math.min(100, Math.round((prog.progressSeconds / prog.durationSeconds) * 100))
                  : 0;

              return (
                <div
                  key={ep.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-blue-300 hover:shadow-md sm:flex-row"
                >
                  <Link
                    to={`/watch/${ep.id}`}
                    className="relative aspect-video shrink-0 overflow-hidden bg-slate-100 sm:w-52"
                  >
                    <img
                      src={resolveMediaUrl(ep.thumbnail_url || story.thumbnail_url)}
                      alt={ep.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35 opacity-0 transition group-hover:opacity-100">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white">
                        <Play className="ml-0.5 h-4 w-4 fill-current" />
                      </span>
                    </div>
                    <span className="absolute left-2 top-2 rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                      Episode {ep.episode_number}
                    </span>
                    {pct > 0 && (
                      <div className="absolute bottom-0 inset-x-0 h-1.5 bg-white/30">
                        <div className="h-full bg-blue-500" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <Link
                        to={`/watch/${ep.id}`}
                        className="text-base font-semibold text-slate-900 group-hover:text-blue-600 transition line-clamp-1"
                      >
                        {ep.title}
                      </Link>
                      {ep.description && (
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {ep.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-blue-600" />
                        {ep.duration_seconds > 0 ? formatDuration(ep.duration_seconds) : 'HD Video'}
                      </span>

                      <Link
                        to={`/watch/${ep.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-600 hover:text-white transition"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Watch
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No episodes uploaded yet"
            description="Check back soon or upload episodes from the Admin Dashboard."
          />
        )}
      </section>

      {/* Recommended Stories */}
      {recommended.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
          <h2 className="mb-5 font-display text-2xl font-bold text-slate-900">
            More Stories You Might Like
          </h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {recommended.slice(0, 4).map((item) => (
              <StoryCard key={item.id} story={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
