import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Film, Layers, Sparkles, Flame, Compass } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { StoryCard } from '../components/story/StoryCard';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { StoryGridSkeleton } from '../components/ui/Skeletons';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';

const MODE_CONFIG = {
  movies: {
    title: 'Movies',
    subtitle: 'Standalone feature films & cinematic shorts.',
    icon: Film,
    defaultType: 'movie',
    defaultSort: 'latest',
  },
  series: {
    title: 'Series',
    subtitle: 'Multi-episode stories crafted chapter by chapter.',
    icon: Layers,
    defaultType: 'series',
    defaultSort: 'latest',
  },
  latest: {
    title: 'Latest Releases',
    subtitle: 'Recently published stories and episodes.',
    icon: Sparkles,
    defaultType: 'all',
    defaultSort: 'latest',
  },
  popular: {
    title: 'Popular Stories',
    subtitle: 'Top-viewed and community-loved stories.',
    icon: Flame,
    defaultType: 'all',
    defaultSort: 'popular',
  },
  categories: {
    title: 'Categories',
    subtitle: 'Discover stories across every genre.',
    icon: Compass,
    defaultType: 'all',
    defaultSort: 'latest',
  },
};

export function BrowsePage({ mode = 'latest' }) {
  const { slug: routeCategorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const config = MODE_CONFIG[mode] || MODE_CONFIG.latest;
  const HeaderIcon = config.icon;

  const [categories, setCategories] = useState([]);
  const [stories, setStories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const selectedCategory = routeCategorySlug || searchParams.get('category') || 'all';
  const sort = searchParams.get('sort') || config.defaultSort;
  const page = Number.parseInt(searchParams.get('page'), 10) || 1;
  const typeFilter =
    config.defaultType !== 'all' ? config.defaultType : searchParams.get('type') || 'all';

  useEffect(() => {
    api
      .get('/categories')
      .then((res) => setCategories(res.data.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function loadStories() {
      setLoading(true);
      try {
        const params = { page, limit: 12, sort };
        if (selectedCategory !== 'all') params.category = selectedCategory;
        if (typeFilter !== 'all') params.type = typeFilter;

        const res = await api.get('/stories', { params });
        if (!active) return;
        setStories(res.data.data.items || []);
        setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
      } catch (err) {
        if (active) toast.error(getErrorMessage(err, 'Failed to load stories.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadStories();
    return () => {
      active = false;
    };
  }, [page, sort, selectedCategory, typeFilter, toast]);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  return (
    <div className="animate-page-enter mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600">
            <HeaderIcon className="h-3.5 w-3.5" />
            {activeCategoryObj ? activeCategoryObj.name : config.title}
          </div>
          <h1 className="font-display text-3xl font-bold text-slate-900 sm:text-4xl">
            {activeCategoryObj ? `${activeCategoryObj.name} Stories` : config.title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {activeCategoryObj?.description || config.subtitle}
          </p>
        </div>

        {/* Sort & Type Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {config.defaultType === 'all' && (
            <select
              value={typeFilter}
              onChange={(e) => updateParam('type', e.target.value)}
              aria-label="Filter by format"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">All Formats</option>
              <option value="series">Series</option>
              <option value="movie">Movies</option>
            </select>
          )}

          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            aria-label="Sort stories"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="latest">Newest First</option>
            <option value="popular">Most Popular</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Category Cards when on /categories */}
      {mode === 'categories' && !routeCategorySlug && categories.length > 0 && (
        <div className="mb-10 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.slug;
            return (
              <Link
                key={cat.id}
                to={`/categories/${encodeURIComponent(cat.slug)}`}
                className={`flex items-center gap-3 rounded-2xl border p-3.5 shadow-xs transition ${
                  isSelected
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-200 bg-white hover:border-blue-300'
                }`}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <CategoryIcon name={cat.icon} className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{cat.name}</p>
                  <p className="text-xs text-slate-500">{cat.story_count} stories</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Category Filter Pills */}
      {categories.length > 0 && (
        <div className="no-scrollbar mb-7 flex items-center gap-2 overflow-x-auto pb-1">
          <Link
            to={mode === 'categories' ? '/categories' : `/${mode}`}
            onClick={(e) => {
              if (!routeCategorySlug) {
                e.preventDefault();
                updateParam('category', 'all');
              }
            }}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              selectedCategory === 'all'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-blue-600'
            }`}
          >
            All Categories
          </Link>
          {categories.map((cat) => {
            const active = selectedCategory === cat.slug;
            if (routeCategorySlug) {
              return (
                <Link
                  key={cat.id}
                  to={`/categories/${encodeURIComponent(cat.slug)}`}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-blue-600'
                  }`}
                >
                  {cat.name}
                </Link>
              );
            }
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateParam('category', cat.slug)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-blue-600'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <StoryGridSkeleton count={8} />
      ) : stories.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {stories.map((story) => (
              <StoryCard key={story.id} story={story} />
            ))}
          </div>
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={(nextPage) => updateParam('page', String(nextPage))}
          />
        </>
      ) : (
        <EmptyState
          title="No stories found"
          description="There are no published stories matching this filter yet."
          action={
            <Link
              to="/"
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Back to Home
            </Link>
          }
        />
      )}
    </div>
  );
}
