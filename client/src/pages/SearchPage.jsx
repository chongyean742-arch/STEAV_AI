import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { StoryCard } from '../components/story/StoryCard';
import { StoryGridSkeleton } from '../components/ui/Skeletons';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const queryParam = searchParams.get('q') || '';
  const categoryParam = searchParams.get('category') || 'all';
  const typeParam = searchParams.get('type') || 'all';
  const pageParam = Number.parseInt(searchParams.get('page'), 10) || 1;

  const [inputValue, setInputValue] = useState(queryParam);
  const [categories, setCategories] = useState([]);
  const [results, setResults] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setInputValue(queryParam);
  }, [queryParam]);

  useEffect(() => {
    api
      .get('/categories')
      .then((res) => setCategories(res.data.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function runSearch() {
      setLoading(true);
      try {
        const params = { page: pageParam, limit: 12 };
        if (queryParam.trim()) params.q = queryParam.trim();
        if (categoryParam !== 'all') params.category = categoryParam;
        if (typeParam !== 'all') params.type = typeParam;

        const res = await api.get('/stories', { params });
        if (!active) return;
        setResults(res.data.data.items || []);
        setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
      } catch (err) {
        if (active) toast.error(getErrorMessage(err, 'Search failed.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    runSearch();
    return () => {
      active = false;
    };
  }, [queryParam, categoryParam, typeParam, pageParam, toast]);

  const updateParams = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (!v || v === 'all') next.delete(k);
      else next.set(k, v);
    });
    if (!('page' in updates)) next.delete('page');
    setSearchParams(next);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    updateParams({ q: inputValue.trim() });
  };

  return (
    <div className="animate-page-enter mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Search Bar Card */}
      <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search by story title, category, episode, or keyword..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-10 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none sm:text-base"
            />
            {inputValue && (
              <button
                type="button"
                onClick={() => {
                  setInputValue('');
                  updateParams({ q: '' });
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition"
          >
            Search
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <select
            value={categoryParam}
            onChange={(e) => updateParams({ category: e.target.value })}
            aria-label="Filter by category"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none sm:text-sm"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={typeParam}
            onChange={(e) => updateParams({ type: e.target.value })}
            aria-label="Filter by format"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none sm:text-sm"
          >
            <option value="all">Movies & Series</option>
            <option value="series">Series Only</option>
            <option value="movie">Movies Only</option>
          </select>
        </div>
      </div>

      {/* Results Header */}
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
          {queryParam.trim() ? `Search Results for "${queryParam.trim()}"` : 'Browse All Stories'}
        </h1>
        {!loading && (
          <span className="text-sm font-medium text-slate-500">
            {pagination.total} {pagination.total === 1 ? 'result' : 'results'}
          </span>
        )}
      </div>

      {loading ? (
        <StoryGridSkeleton count={8} />
      ) : results.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {results.map((story) => (
              <StoryCard key={story.id} story={story} />
            ))}
          </div>
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={(nextPage) => updateParams({ page: String(nextPage) })}
          />
        </>
      ) : (
        <EmptyState
          icon={Search}
          title={
            queryParam.trim()
              ? `No matches for "${queryParam.trim()}"`
              : 'No stories found'
          }
          description="Try a different title, category name, or keyword."
          action={
            queryParam.trim() && (
              <button
                type="button"
                onClick={() => {
                  setInputValue('');
                  updateParams({ q: '', category: 'all', type: 'all' });
                }}
                className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Reset Search
              </button>
            )
          }
        />
      )}
    </div>
  );
}
