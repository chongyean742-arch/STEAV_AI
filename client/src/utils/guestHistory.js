const GUEST_HISTORY_KEY = 'storyhub_guest_history';

export function getGuestWatchHistory() {
  try {
    const raw = localStorage.getItem(GUEST_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestWatchHistory(entry) {
  try {
    const list = getGuestWatchHistory().filter((item) => item.episode_id !== entry.episode_id);
    const dur = Number(entry.duration_seconds || 0);
    const prog = Number(entry.progress_seconds || 0);
    const next = [
      {
        ...entry,
        progress_percent: dur > 0 ? Math.min(100, Math.round((prog / dur) * 100)) : 0,
        last_watched_at: new Date().toISOString(),
      },
      ...list,
    ].slice(0, 12);
    localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function removeGuestWatchHistory(episodeId) {
  try {
    const next = getGuestWatchHistory().filter((item) => item.episode_id !== episodeId);
    localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}
