import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-wider text-slate-900">
              <img src="/logo.png" alt="STEAV_AI" className="h-8 w-8 rounded-lg object-cover shadow-xs" />
              <span>
                STEAV<span className="text-blue-600">_AI</span>
              </span>
            </Link>
            <p className="mt-2 max-w-md text-sm text-slate-500">
              An original cinema & episodic storytelling platform built for creators and viewers across desktop, tablet, and mobile.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-7 gap-y-2 text-sm font-medium text-slate-600">
            <Link to="/" className="hover:text-blue-600 transition">Home</Link>
            <Link to="/movies" className="hover:text-blue-600 transition">Movies</Link>
            <Link to="/series" className="hover:text-blue-600 transition">Series</Link>
            <Link to="/categories" className="hover:text-blue-600 transition">Categories</Link>
            <Link to="/latest" className="hover:text-blue-600 transition">Latest</Link>
            <Link to="/popular" className="hover:text-blue-600 transition">Popular</Link>
            <Link to="/search" className="hover:text-blue-600 transition">Search</Link>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} STEAV_AI. All original stories and streams.</p>
          <p>Clean White & Blue Streaming Experience.</p>
        </div>
      </div>
    </footer>
  );
}
