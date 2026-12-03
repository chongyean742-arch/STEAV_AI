import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Heart,
  Share2,
  SkipForward,
  Eye,
  ArrowLeft,
  Check,
  Clock,
  Layers,
  Play,
  Lock,
} from 'lucide-react';
import { api, getErrorMessage, resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getGuestWatchHistory, saveGuestWatchHistory } from '../utils/guestHistory';
import { formatDuration, formatViews } from '../utils/format';
import { VideoPlayer } from '../components/player/VideoPlayer';
import { StoryCard } from '../components/story/StoryCard';
import { EmptyState } from '../components/ui/EmptyState';

export function WatchPage() {
  const { episodeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [liking, setLiking] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    async function loadEpisode() {
      setLoading(true);
      try {
        const res = await api.get(`/episodes/${episodeId}`);
        if (!active) return;
        setData(res.data.data);
      } catch (err) {
        if (active) {
          toast.error(getErrorMessage(err, 'Unable to load video.'));
          setData(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadEpisode();
    return () => {
      active = false;
    };
  }, [episodeId, toast]);

  const handleFirstPlay = useCallback(async () => {
    if (!data?.episode?.id) return;
    try {
      const res = await api.post(`/episodes/${data.episode.id}/view`);
      const { episodeViews, storyViews } = res.data.data;
      setData((prev) =>
        prev
          ? {
              ...prev,
              episode: { ...prev.episode, views_count: episodeViews },
              story: { ...prev.story, views_count: storyViews },
            }
          : prev
      );
    } catch {
      // Non-blocking analytics error
    }
  }, [data?.episode?.id]);

  const handleProgressUpdate = useCallback(
    async (progressSeconds, durationSeconds, completed) => {
      if (!data?.episode || !data?.story) return;

      if (isAuthenticated) {
        api
          .post('/history', {
            episodeId: data.episode.id,
            progressSeconds,
            durationSeconds,
            completed,
          })
          .catch(() => {});
      } else {
        saveGuestWatchHistory({
          story_id: data.story.id,
          episode_id: data.episode.id,
          story_title: data.story.title,
          story_slug: data.story.slug,
          story_thumbnail: data.story.thumbnail_url,
          episode_number: data.episode.episode_number,
          episode_title: data.episode.title,
          episode_thumbnail: data.episode.thumbnail_url,
          progress_seconds: progressSeconds,
          duration_seconds: durationSeconds,
          completed,
        });
      }
    },
    [data, isAuthenticated]
  );

  const handleLike = async () => {
    if (!data?.story) return;
    if (!isAuthenticated) {
      toast.info('Please sign in to like this story.');
      navigate('/login');
      return;
    }
    if (liking) return;
    setLiking(true);
    try {
      const res = await api.post(`/stories/${data.story.id}/like`);
      const { liked, likesCount } = res.data.data;
      setData((prev) => ({
        ...prev,
        story: { ...prev.story, isLiked: liked, likes_count: likesCount },
      }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLiking(false);
    }
  };

  const handleShare = async () => {
    try {
      const shareUrl = window.location.href;
      if (navigator.share) {
        await navigator.share({ title: data?.episode?.title, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        toast.success('Video link copied to clipboard.');
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      toast.info('Copy the URL from your browser bar.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="aspect-video w-full animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!data?.episode) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState
          title="Video Not Found"
          description="This episode is unavailable or has been unpublished."
          action={
            <Link
              to="/"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Return Home
            </Link>
          }
        />
      </div>
    );
  }

  const { episode, story, episodes, nextEpisode, watchProgress, recommended } = data;
  const storyLink = `/story/${encodeURIComponent(story.slug || story.id)}`;
  const guestEntry = getGuestWatchHistory().find((h) => h.episode_id === episode.id);
  const initialResumeTime = watchProgress?.progressSeconds || guestEntry?.progress_seconds || 0;
  const GUEST_PREVIEW_LIMIT = 15; // 15 seconds

  return (
    <div className="animate-page-enter mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Breadcrumb */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={storyLink}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-blue-50 hover:text-blue-600 transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {story.title}
        </Link>

        <span className="text-xs font-medium text-slate-500">
          {story.category_name} · Episode {episode.episode_number}
        </span>
      </div>

      {/* Main Player + Episodes Sidebar Layout */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        {/* Video Player + Metadata Column */}
        <div className="lg:col-span-8">
          <VideoPlayer
            src={resolveMediaUrl(episode.video_url)}
            poster={resolveMediaUrl(episode.thumbnail_url || story.thumbnail_url)}
            title={`${story.title} — Episode ${episode.episode_number}: ${episode.title}`}
            initialTime={initialResumeTime}
            previewLimitSeconds={isAuthenticated ? null : GUEST_PREVIEW_LIMIT}
            nextEpisode={nextEpisode}
            onNextEpisode={() => nextEpisode && navigate(`/watch/${nextEpisode.id}`)}
            onRequireLogin={() => navigate('/login', { state: { from: location } })}
            onRequireRegister={() => navigate('/register', { state: { from: location } })}
            onFirstPlay={handleFirstPlay}
            onProgressUpdate={handleProgressUpdate}
          />

          {!isAuthenticated && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/90 px-4 py-3 text-xs sm:text-sm">
              <div className="flex items-center gap-2.5 text-slate-700">
                <Lock className="h-4 w-4 shrink-0 text-blue-600" />
                <span>
                  <strong>Free Preview (15 sec):</strong> Sign in to unlock the full video.
                  <span className="ml-1.5 text-blue-700">
                    (ចូលគណនីដើម្បីមើលវីដេអូពេញ)
                  </span>
                </span>
              </div>
              <Link
                to="/login"
                state={{ from: location }}
                className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition"
              >
                Login Now
              </Link>
            </div>
          )}

          {/* Metadata Below Player */}
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600">
                    Episode {episode.episode_number}
                  </span>
                  <Link
                    to={storyLink}
                    className="text-xs font-semibold text-slate-500 hover:text-blue-600 transition"
                  >
                    {story.title}
                  </Link>
                  <span className="text-xs text-slate-300">•</span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Eye className="h-3.5 w-3.5 text-blue-600" />
                    {formatViews(episode.views_count)} views
                  </span>
                </div>

                <h1 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
                  {episode.title}
                </h1>
              </div>

              {/* Action Buttons */}
              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleLike}
                  disabled={liking}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    story.isLiked
                      ? 'border-rose-200 bg-rose-50 text-rose-600'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${story.isLiked ? 'fill-current' : ''}`} />
                  <span>{formatViews(story.likes_count)}</span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Share2 className="h-4 w-4 text-blue-600" />
                  )}
                  <span>{copied ? 'Copied' : 'Share'}</span>
                </button>

                {nextEpisode && (
                  <button
                    type="button"
                    onClick={() => navigate(`/watch/${nextEpisode.id}`)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition"
                  >
                    <span>Next Episode</span>
                    <SkipForward className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {episode.description && (
              <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-600">
                {episode.description}
              </p>
            )}
          </div>
        </div>

        {/* Episodes Playlist Sidebar */}
        <aside className="lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-blue-600" />
                <h2 className="font-display text-base font-bold text-slate-900">Episodes</h2>
              </div>
              <span className="text-xs font-medium text-slate-500">{episodes.length} total</span>
            </div>

            <div className="max-h-[480px] space-y-2.5 overflow-y-auto pr-1">
              {episodes.map((ep) => {
                const isCurrent = ep.id === episode.id;
                return (
                  <Link
                    key={ep.id}
                    to={`/watch/${ep.id}`}
                    className={`group flex items-center gap-3 rounded-xl border p-2 transition ${
                      isCurrent
                        ? 'border-blue-300 bg-blue-50'
                        : 'border-slate-100 bg-slate-50/70 hover:border-blue-200 hover:bg-blue-50/40'
                    }`}
                  >
                    <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg bg-slate-200">
                      <img
                        src={resolveMediaUrl(ep.thumbnail_url || story.thumbnail_url)}
                        alt={ep.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <div
                        className={`absolute inset-0 flex items-center justify-center ${
                          isCurrent ? 'bg-blue-900/45' : 'bg-black/35 opacity-0 group-hover:opacity-100'
                        } transition`}
                      >
                        <Play className="h-4 w-4 fill-current text-white" />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[11px] font-semibold ${
                          isCurrent ? 'text-blue-600' : 'text-slate-500'
                        }`}
                      >
                        Episode {ep.episode_number}
                        {isCurrent && ' · Playing'}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-sm font-semibold text-slate-900">
                        {ep.title}
                      </p>
                      <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {ep.duration_seconds > 0 ? formatDuration(ep.duration_seconds) : 'HD'}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Recommended Stories */}
      {recommended?.length > 0 && (
        <section className="mt-14 border-t border-slate-200 pt-10">
          <h2 className="mb-5 font-display text-2xl font-bold text-slate-900">
            Recommended Stories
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
