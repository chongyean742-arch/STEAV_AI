import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Star, Eye, EyeOff } from 'lucide-react';
import { api, getErrorMessage, resolveMediaUrl } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatViews } from '../../utils/format';
import { extractYouTubeId, getYouTubeThumbnailUrl } from '../../utils/youtube';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DropzoneUpload } from '../../components/upload/DropzoneUpload';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState } from '../../components/ui/EmptyState';

const EMPTY_FORM = {
  title: '',
  description: '',
  categoryId: '',
  storyType: 'series',
  status: 'published',
  isFeatured: false,
  releaseDate: new Date().toISOString().slice(0, 10),
};

export function AdminStories() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [stories, setStories] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStory, setEditingStory] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbUrlInput, setThumbUrlInput] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [videoDuration, setVideoDuration] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [videoUploadProgress, setVideoUploadProgress] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadStories = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (q.trim()) params.q = q.trim();
      if (statusFilter !== 'all') params.status = statusFilter;
      const res = await api.get('/admin/stories', { params });
      setStories(res.data.data.items || []);
      setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load stories.'));
    } finally {
      setLoading(false);
    }
  }, [page, q, statusFilter, toast]);

  useEffect(() => {
    api
      .get('/admin/categories')
      .then((res) => setCategories(res.data.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

  const openCreateModal = useCallback(() => {
    setEditingStory(null);
    setForm({
      ...EMPTY_FORM,
      categoryId: categories[0]?.id ? String(categories[0].id) : '',
    });
    setThumbFile(null);
    setThumbUrlInput('');
    setVideoFile(null);
    setVideoUrlInput('');
    setVideoDuration(0);
    setUploadProgress(null);
    setVideoUploadProgress(null);
    setModalOpen(true);
  }, [categories]);

  useEffect(() => {
    if (searchParams.get('new') === '1' && categories.length > 0) {
      openCreateModal();
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, categories.length, openCreateModal, setSearchParams]);

  const openEditModal = (story) => {
    setEditingStory(story);
    setForm({
      title: story.title || '',
      description: story.description || '',
      categoryId: String(story.category_id || ''),
      storyType: story.story_type || 'series',
      status: story.status || 'published',
      isFeatured: Boolean(story.is_featured),
      releaseDate: story.release_date ? String(story.release_date).slice(0, 10) : '',
    });
    setThumbFile(null);
    setThumbUrlInput('');
    setVideoFile(null);
    setVideoUrlInput('');
    setVideoDuration(0);
    setUploadProgress(null);
    setVideoUploadProgress(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Story title is required.');
    if (form.description.trim().length < 5)
      return toast.error('Please enter a description (at least 5 characters).');
    if (!form.categoryId) return toast.error('Please select a category.');
    if (!editingStory && !thumbFile && !thumbUrlInput.trim())
      return toast.error('Please upload a thumbnail image or paste an image URL.');

    const fd = new FormData();
    fd.append('title', form.title.trim());
    fd.append('description', form.description.trim());
    fd.append('categoryId', form.categoryId);
    fd.append('storyType', form.storyType);
    fd.append('status', form.status);
    fd.append('isFeatured', String(form.isFeatured));
    if (form.releaseDate) fd.append('releaseDate', form.releaseDate);
    if (thumbFile) fd.append('thumbnail', thumbFile);
    else if (thumbUrlInput.trim()) fd.append('thumbnailUrl', thumbUrlInput.trim());

    setSaving(true);
    setUploadProgress(thumbFile ? 0 : null);
    setVideoUploadProgress(null);
    try {
      const config = {
        timeout: 0,
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total && thumbFile) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      };

      if (editingStory) {
        await api.put(`/admin/stories/${editingStory.id}`, fd, config);
        toast.success('Story updated successfully.');
      } else {
        const storyRes = await api.post('/admin/stories', fd, config);
        const createdStory = storyRes.data?.data;

        if ((videoFile || videoUrlInput.trim()) && createdStory?.id) {
          const epFd = new FormData();
          epFd.append('storyId', String(createdStory.id));
          epFd.append('episodeNumber', '1');
          epFd.append(
            'title',
            form.storyType === 'movie'
              ? form.title.trim()
              : `${form.title.trim()} — Episode 1`
          );
          epFd.append('description', form.description.trim());
          epFd.append('durationSeconds', String(Math.max(0, Number(videoDuration) || 0)));
          epFd.append('status', form.status);
          if (videoFile) epFd.append('video', videoFile);
          else if (videoUrlInput.trim()) epFd.append('videoUrl', videoUrlInput.trim());

          setVideoUploadProgress(videoFile ? 0 : null);
          await api.post('/admin/episodes', epFd, {
            timeout: 0,
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (evt) => {
              if (evt.total && videoFile) {
                setVideoUploadProgress(Math.round((evt.loaded / evt.total) * 100));
              }
            },
          });
          toast.success('Story and video saved successfully!');
        } else {
          toast.success('Story created successfully.');
        }
      }
      setModalOpen(false);
      loadStories();
    } catch (err) {
      toast.error(getErrorMessage(err));
      loadStories();
    } finally {
      setSaving(false);
      setUploadProgress(null);
      setVideoUploadProgress(null);
    }
  };

  const handleToggleStatus = async (story) => {
    const nextStatus = story.status === 'published' ? 'draft' : 'published';
    try {
      await api.patch(`/admin/stories/${story.id}/status`, { status: nextStatus });
      setStories((prev) =>
        prev.map((s) => (s.id === story.id ? { ...s, status: nextStatus } : s))
      );
      toast.success(`Story ${nextStatus === 'published' ? 'published' : 'moved to draft'}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleToggleFeatured = async (story) => {
    const nextFeatured = !story.is_featured;
    try {
      await api.patch(`/admin/stories/${story.id}/status`, { isFeatured: nextFeatured });
      setStories((prev) =>
        prev.map((s) => (s.id === story.id ? { ...s, is_featured: nextFeatured } : s))
      );
      toast.success(nextFeatured ? 'Marked as featured story.' : 'Removed from featured.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/stories/${deleteTarget.id}`);
      toast.success('Story deleted.');
      setDeleteTarget(null);
      loadStories();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">Stories</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create series or movies, upload thumbnails, and manage featured placement.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition"
        >
          <Plus className="h-4 w-4" />
          Add Story
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            placeholder="Filter stories by title..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
      </div>

      {/* Stories Table */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : stories.length === 0 ? (
        <EmptyState
          title="No stories found"
          description="Create your first story to begin uploading episodes."
          action={
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Create Story
            </button>
          }
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Story</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Episodes</th>
                    <th className="px-4 py-3.5">Views</th>
                    <th className="px-4 py-3.5">Featured</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stories.map((story) => (
                    <tr key={story.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveMediaUrl(story.thumbnail_url)}
                            alt={story.title}
                            className="h-12 w-20 shrink-0 rounded-lg object-cover bg-slate-100"
                          />
                          <div className="min-w-0">
                            <p className="max-w-[220px] truncate font-semibold text-slate-900">
                              {story.title}
                            </p>
                            <p className="text-xs text-slate-500 capitalize">
                              {story.story_type} · {formatDate(story.created_at)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{story.category_name}</td>
                      <td className="px-4 py-3 text-slate-600">{story.episode_count}</td>
                      <td className="px-4 py-3 text-slate-600">{formatViews(story.views_count)}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(story)}
                          title="Toggle featured"
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                            story.is_featured
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200 hover:text-slate-900'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${story.is_featured ? 'fill-current' : ''}`} />
                          {story.is_featured ? 'Featured' : 'Standard'}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(story)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                            story.status === 'published'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {story.status === 'published' ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                          {story.status === 'published' ? 'Published' : 'Draft'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(story)}
                            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition"
                            aria-label={`Edit ${story.title}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(story)}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 transition"
                            aria-label={`Delete ${story.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
          />
        </>
      )}

      {/* Create / Edit Story Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingStory ? 'Edit Story' : 'Create New Story'}
        subtitle="Add story title, cover thumbnail, and optionally upload your video."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800">
              Story Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. ស្នេហ៍ក្នុងទីក្រុង"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800">
              Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Write a compelling synopsis for viewers..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">Category</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">Format</label>
              <select
                value={form.storyType}
                onChange={(e) => setForm((f) => ({ ...f, storyType: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option value="series">Series (Multi-Episode)</option>
                <option value="movie">Movie (Single Feature)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Release Date
              </label>
              <input
                type="date"
                value={form.releaseDate}
                onChange={(e) => setForm((f) => ({ ...f, releaseDate: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) => setForm((f) => ({ ...f, isFeatured: e.target.checked }))}
              className="h-4 w-4 rounded accent-blue-600"
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">Featured Story</p>
              <p className="text-xs text-slate-500">
                Showcase this story in the homepage Hero section.
              </p>
            </div>
          </label>

          <DropzoneUpload
            type="image"
            label="Story Thumbnail (Cover Image)"
            file={thumbFile}
            existingUrl={editingStory?.thumbnail_url || thumbUrlInput}
            uploadProgress={uploadProgress}
            onFileSelect={setThumbFile}
            onClear={() => setThumbFile(null)}
          />
          {!thumbFile && (
            <input
              type="url"
              value={thumbUrlInput}
              onChange={(e) => setThumbUrlInput(e.target.value)}
              placeholder="Or paste external image URL (https://...)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          )}

          {!editingStory && (
            <>
              <DropzoneUpload
                type="video"
                label={
                  form.storyType === 'movie'
                    ? 'Movie Video (Optional — uploads directly)'
                    : 'Episode 1 Video (Optional — or upload later in Episodes)'
                }
                file={videoFile}
                existingUrl={videoUrlInput}
                uploadProgress={videoUploadProgress}
                onFileSelect={setVideoFile}
                onClear={() => {
                  setVideoFile(null);
                  setVideoDuration(0);
                }}
                onDurationDetected={setVideoDuration}
              />
              {!videoFile && (
                <div className="space-y-1.5">
                  <input
                    type="url"
                    value={videoUrlInput}
                    onChange={(e) => setVideoUrlInput(e.target.value)}
                    placeholder="Or paste YouTube link or direct MP4 URL (https://...)"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                  {extractYouTubeId(videoUrlInput) && !thumbFile && (
                    <button
                      type="button"
                      onClick={() =>
                        setThumbUrlInput(
                          getYouTubeThumbnailUrl(extractYouTubeId(videoUrlInput))
                        )
                      }
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      + Use YouTube thumbnail automatically
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={saving}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-60 transition"
            >
              {saving ? 'Uploading...' : editingStory ? 'Update Story' : 'Create Story'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Story"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? All episodes and media files belonging to this story will be permanently removed.`}
      />
    </div>
  );
}
