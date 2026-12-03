import { useEffect, useState } from 'react';
import { HardDrive, Save } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export function AdminSettings() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    site_name: 'STEAV_AI',
    site_tagline: '',
    allow_registration: true,
    featured_autoplay: true,
    max_thumbnail_mb: 20,
    max_video_mb: 2048,
    storage_driver: 'local',
  });

  useEffect(() => {
    api
      .get('/admin/settings')
      .then((res) => setForm(res.data.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/admin/settings', {
        site_name: form.site_name,
        site_tagline: form.site_tagline,
        allow_registration: form.allow_registration,
        featured_autoplay: form.featured_autoplay,
      });
      toast.success('Platform settings saved.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-80 animate-pulse rounded-2xl bg-slate-200" />;
  }

  return (
    <div className="animate-page-enter max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure platform behavior and inspect active storage limits.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-800">Platform Name</label>
          <input
            type="text"
            value={form.site_name}
            onChange={(e) => setForm((f) => ({ ...f, site_name: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-800">Tagline</label>
          <input
            type="text"
            value={form.site_tagline}
            onChange={(e) => setForm((f) => ({ ...f, site_tagline: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Allow Public Registration</p>
            <p className="text-xs text-slate-500">
              Let new visitors create viewer accounts on /register.
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.allow_registration}
            onChange={(e) => setForm((f) => ({ ...f, allow_registration: e.target.checked }))}
            className="h-4 w-4 rounded accent-blue-600"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Auto-cycle Featured Hero</p>
            <p className="text-xs text-slate-500">
              Rotate featured stories automatically on the homepage hero.
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.featured_autoplay}
            onChange={(e) => setForm((f) => ({ ...f, featured_autoplay: e.target.checked }))}
            className="h-4 w-4 rounded accent-blue-600"
          />
        </label>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Storage Architecture Overview */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <HardDrive className="h-5 w-5 text-blue-600" />
          <h2 className="font-display text-lg font-bold text-slate-900">Media Storage Configuration</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Active Driver</p>
            <p className="mt-1 font-semibold uppercase text-blue-600">{form.storage_driver}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Max Thumbnail Size</p>
            <p className="mt-1 font-semibold text-slate-900">{form.max_thumbnail_mb} MB (WebP)</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Max Video Size</p>
            <p className="mt-1 font-semibold text-slate-900">{form.max_video_mb} MB</p>
          </div>
        </div>
      </div>
    </div>
  );
}
