import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Eye, EyeOff, Clock, Play } from 'lucide-react';
import { api, getErrorMessage, resolveMediaUrl } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDuration, formatViews } from '../../utils/format';
import { extractYouTubeId, getYouTubeThumbnailUrl } from '../../utils/youtube';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DropzoneUpload } from '../../components/upload/DropzoneUpload';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState } from '../../components/ui/EmptyState';

export function AdminEpisodes() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [episodes, setEpisodes] = useState([]);
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [q, setQ] = useState('');
  const [storyFilter, setStoryFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEpisode, setEditingEpisode] = useState(null);
  const [form, setForm] = useState({
    storyId: '',
    episodeNumber: 1,
    title: '',
    description: '',
    durationSeconds: 0,
    status: 'published',
  });
  const [videoFile, setVideoFile] = useState(null);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbUrlInput, setThumbUrlInput] = useState('');
  const [uploadProgress, setUploadProgress] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadEpisodes = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (q.trim()) params.q = q.trim();
      if (storyFilter !== 'all') params.storyId = storyFilter;
      const res = await api.get('/admin/episodes', { params });
      setEpisodes(res.data.data.items || []);
      setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load episodes.'));
    } finally {
      setLoading(false);
    }
  }, [page, q, storyFilter, toast]);

  const loadStories = useCallback(() => {
    api
      .get('/admin/stories', { params: { limit: 50 } })
      .then((res) => setStories(res.data.data.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

  useEffect(() => {
    loadEpisodes();
  }, [loadEpisodes]);

  const computeNextEpisodeNumber = useCallback(
    (targetStoryId) => {
      const match = stories.find((s) => String(s.id) === String(targetStoryId));
      return match ? Number(match.episode_count || 0) + 1 : 1;
    },
    [stories]
  );

  const openCreateModal = useCallback(() => {
    const defaultStoryId =
      storyFilter !== 'all' ? storyFilter : stories[0]?.id ? String(stories[0].id) : '';
    setEditingEpisode(null);
    setForm({
      storyId: defaultStoryId,
      episodeNumber: computeNextEpisodeNumber(defaultStoryId),
      title: '',
      description: '',
      durationSeconds: 0,
      status: 'published',
    });
    setVideoFile(null);
    setVideoUrlInput('');
    setThumbFile(null);
    setThumbUrlInput('');
    setUploadProgress(null);
    setModalOpen(true);
  }, [storyFilter, stories, computeNextEpisodeNumber]);

  useEffect(() => {
    if (searchParams.get('new') === '1' && stories.length > 0) {
      openCreateModal();
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, stories.length, openCreateModal, setSearchParams]);

  const openEditModal = (ep) => {
    setEditingEpisode(ep);
    setForm({
      storyId: String(ep.story_id),
      episodeNumber: Number(ep.episode_number || 1),
      title: ep.title || '',
      description: ep.description || '',
      durationSeconds: Number(ep.duration_seconds || 0),
      status: ep.status || 'published',
    });
    setVideoFile(null);
    setVideoUrlInput('');
    setThumbFile(null);
    setThumbUrlInput('');
    setUploadProgress(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.storyId) return toast.error('Please select a story.');
    if (!form.title.trim()) return toast.error('Episode title is required.');
    if (!form.episodeNumber || Number(form.episodeNumber) < 1)
      return toast.error('Episode number must be at least 1.');
    if (!editingEpisode && !videoFile && !videoUrlInput.trim())
      return toast.error('Please upload a video file or paste a video URL.');

    const fd = new FormData();
    fd.append('storyId', form.storyId);
    fd.append('episodeNumber', String(form.episodeNumber));
    fd.append('title', form.title.trim());
    fd.append('description', form.description.trim());
    fd.append('durationSeconds', String(Math.max(0, Number(form.durationSeconds) || 0)));
    fd.append('status', form.status);
    if (videoFile) fd.append('video', videoFile);
    else if (videoUrlInput.trim()) fd.append('videoUrl', videoUrlInput.trim());
    if (thumbFile) fd.append('thumbnail', thumbFile);
    else if (thumbUrlInput.trim()) fd.append('thumbnailUrl', thumbUrlInput.trim());

    setSaving(true);
    setUploadProgress(videoFile || thumbFile ? 0 : null);
    try {
      const config = {
        timeout: 0,
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total && (videoFile || thumbFile)) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      };

      if (editingEpisode) {
        await api.put(`/admin/episodes/${editingEpisode.id}`, fd, config);
        toast.success('Episode updated successfully.');
      } else {
        await api.post('/admin/episodes', fd, config);
        toast.success('Episode uploaded and created successfully.');
      }
      setModalOpen(false);
      loadEpisodes();
      loadStories();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
      setUploadProgress(null);
    }
  };

  const handleToggleStatus = async (ep) => {
    const nextStatus = ep.status === 'published' ? 'draft' : 'published';
    try {
      await api.patch(`/admin/episodes/${ep.id}/status`, { status: nextStatus });
      setEpisodes((prev) =>
        prev.map((item) => (item.id === ep.id ? { ...item, status: nextStatus } : item))
      );
      toast.success(`Episode ${nextStatus === 'published' ? 'published' : 'moved to draft'}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/episodes/${deleteTarget.id}`);
      toast.success('Episode deleted.');
      setDeleteTarget(null);
      loadEpisodes();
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
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">Episodes</h1>
          <p className="mt-1 text-sm text-slate-500">
            Upload episode videos, organize episode numbering, and publish chapters.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition"
        >
          <Plus className="h-4 w-4" />
          Upload Episode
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
            placeholder="Search episodes or story titles..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <select
          value={storyFilter}
          onChange={(e) => {
            setPage(1);
            setStoryFilter(e.target.value);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none sm:max-w-xs"
        >
          <option value="all">All Stories</option>
          {stories.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : episodes.length === 0 ? (
        <EmptyState
          title="No episodes found"
          description="Upload a video episode and attach it to any story."
          action={
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Upload Episode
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
                    <th className="px-4 py-3.5">Episode</th>
                    <th className="px-4 py-3.5">Story</th>
                    <th className="px-4 py-3.5">Duration</th>
                    <th className="px-4 py-3.5">Views</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {episodes.map((ep) => (
                    <tr key={ep.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                            <img
                              src={resolveMediaUrl(ep.thumbnail_url)}
                              alt={ep.title}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute bottom-1 left-1 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              Ep {ep.episode_number}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-[230px] truncate font-semibold text-slate-900">
                              {ep.title}
                            </p>
                            <a
                              href={`/watch/${ep.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                            >
                              <Play className="h-3 w-3" /> Preview player
                            </a>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{ep.story_title}</td>
                      <td className="px-4 py-3 text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-blue-600" />
                          {formatDuration(ep.duration_seconds)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatViews(ep.views_count)}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(ep)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                            ep.status === 'published'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {ep.status === 'published' ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                          {ep.status === 'published' ? 'Published' : 'Draft'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(ep)}
                            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition"
                            aria-label={`Edit ${ep.title}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ep)}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 transition"
                            aria-label={`Delete ${ep.title}`}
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

      {/* Create / Edit Episode Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingEpisode ? 'Edit Episode' : 'Upload New Episode'}
        subtitle="Attach a video file and metadata to a story."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">Story</label>
              <select
                value={form.storyId}
                onChange={(e) => {
                  const sid = e.target.value;
                  setForm((f) => ({
                    ...f,
                    storyId: sid,
                    episodeNumber: editingEpisode
                      ? f.episodeNumber
                      : computeNextEpisodeNumber(sid),
                  }));
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option value="">Select story</option>
                {stories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Episode Number
              </label>
              <input
                type="number"
                min="1"
                value={form.episodeNumber}
                onChange={(e) => setForm((f) => ({ ...f, episodeNumber: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800">
              Episode Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Episode 1 — The Beginning"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800">
              Episode Description
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Optional episode summary..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Duration (seconds){' '}
                <span className="text-xs text-blue-600">
                  ({formatDuration(form.durationSeconds)})
                </span>
              </label>
              <input
                type="number"
                min="0"
                value={form.durationSeconds}
                onChange={(e) => setForm((f) => ({ ...f, durationSeconds: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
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
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <DropzoneUpload
                type="video"
                label="Episode Video"
                file={videoFile}
                existingUrl={editingEpisode?.video_url || videoUrlInput}
                uploadProgress={uploadProgress}
                onFileSelect={setVideoFile}
                onClear={() => setVideoFile(null)}
                onDurationDetected={(sec) =>
                  setForm((f) => ({ ...f, durationSeconds: sec }))
                }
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
                      + Use YouTube thumbnail
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <DropzoneUpload
                type="image"
                label="Episode Thumbnail (Optional)"
                file={thumbFile}
                existingUrl={
                  (editingEpisode?.has_custom_thumbnail ? editingEpisode.thumbnail_url : '') ||
                  thumbUrlInput
                }
                uploadProgress={null}
                onFileSelect={setThumbFile}
                onClear={() => setThumbFile(null)}
              />
              {!thumbFile && (
                <input
                  type="url"
                  value={thumbUrlInput}
                  onChange={(e) => setThumbUrlInput(e.target.value)}
                  placeholder="Or paste thumbnail URL (https://...)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              )}
            </div>
          </div>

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
              {saving ? 'Uploading...' : editingEpisode ? 'Update Episode' : 'Upload Episode'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Episode"
        message={`Are you sure you want to delete Episode ${deleteTarget?.episode_number}: "${deleteTarget?.title}"? Its video file will also be deleted.`}
      />
    </div>
  );
}
