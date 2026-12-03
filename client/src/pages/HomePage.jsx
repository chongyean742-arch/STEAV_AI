import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Flame, Sparkles } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getGuestWatchHistory, removeGuestWatchHistory } from '../utils/guestHistory';
import { HeroSection } from '../components/story/HeroSection';
import { StoryCard } from '../components/story/StoryCard';
import { ContinueWatchingRow } from '../components/story/ContinueWatchingRow';
import { HorizontalStoryRow } from '../components/story/HorizontalStoryRow';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { HeroSkeleton, StoryGridSkeleton } from '../components/ui/Skeletons';
import { EmptyState } from '../components/ui/EmptyState';

export function HomePage() {
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [featured, setFeatured] = useState([]);
  const [latest, setLatest] = useState([]);
  const [popular, setPopular] = useState([]);
  const [categories, setCategories] = useState([]);
  const [continueWatching, setContinueWatching] = useState([]);
  const [activeCategory, setActiveCategory] = useState('all');

  useEffect(() => {
    let active = true;
    async function loadHome() {
      setLoading(true);
      try {
        const res = await api.get('/stories/home');
        if (!active) return;
        const data = res.data.data;
        setFeatured(data.featured || []);
        setLatest(data.latest || []);
        setPopular(data.popular || []);
        setCategories(data.categories || []);
        setContinueWatching(
          isAuthenticated ? data.continueWatching || [] : getGuestWatchHistory()
        );
      } catch (err) {
        if (active) toast.error(getErrorMessage(err, 'Unable to load homepage stories.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHome();
    return () => {
      active = false;
    };
  }, [isAuthenticated, toast]);

  const handleRemoveContinueItem = async (episodeId) => {
    if (isAuthenticated) {
      try {
        await api.delete(`/history/${episodeId}`);
        setContinueWatching((prev) => prev.filter((i) => i.episode_id !== episodeId));
      } catch (err) {
        toast.error(getErrorMessage(err));
      }
    } else {
      const next = removeGuestWatchHistory(episodeId);
      setContinueWatching(next);
    }
  };

  const filteredLatest =
    activeCategory === 'all'
      ? latest
      : latest.filter((story) => story.category_slug === activeCategory);

  return (
    <div className="animate-page-enter pb-10">
      {/* Hero Section */}
      {loading ? (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-3xl">
            <HeroSkeleton />
          </div>
        </div>
      ) : (
        <HeroSection stories={featured} />
      )}

      {/* Continue Watching */}
      {!loading && (
        <ContinueWatchingRow items={continueWatching} onRemove={handleRemoveContinueItem} />
      )}

      {/* Latest Stories */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600">
              <Sparkles className="h-3.5 w-3.5" /> Fresh Releases
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              Latest Stories
            </h2>
          </div>

          <Link
            to="/latest"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition"
          >
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Category Filter Chips */}
        {!loading && categories.length > 0 && (
          <div className="no-scrollbar mb-6 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeCategory === 'all'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
              }`}
            >
              All Stories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.slug)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activeCategory === cat.slug
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <StoryGridSkeleton count={8} />
        ) : filteredLatest.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredLatest.slice(0, 8).map((story) => (
              <StoryCard key={story.id} story={story} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No stories in this category yet"
            description="Try selecting another category or browse all available stories."
            action={
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Show All Stories
              </button>
            }
          />
        )}
      </section>

      {/* Popular Stories (Horizontal Scrollable) */}
      {!loading && (
        <HorizontalStoryRow
          title="Popular Stories"
          subtitle="Most watched series & feature films on STEAV_AI"
          stories={popular}
          actionSlot={
            <Link
              to="/popular"
              className="mr-2 inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700 transition"
            >
              <Flame className="h-4 w-4" />
              See all
            </Link>
          }
        />
      )}

      {/* Categories Grid */}
      {!loading && categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <div className="mb-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600">
                <Compass className="h-3.5 w-3.5" /> Explore Genres
              </div>
              <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                Categories
              </h2>
            </div>
            <Link
              to="/categories"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition"
            >
              Browse Genres <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/categories/${encodeURIComponent(cat.slug)}`}
                className="group flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition duration-300 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600 transition group-hover:scale-105 group-hover:bg-blue-600 group-hover:text-white">
                  <CategoryIcon name={cat.icon} className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {cat.story_count} {cat.story_count === 1 ? 'Story' : 'Stories'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
