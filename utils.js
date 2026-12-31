(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GancetUtils = api;
})(typeof self !== 'undefined' ? self : this, function () {
  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const cs = Math.floor((seconds % 1) * 100);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
  }
  function clipDuration(clip) {
    const raw = Math.max(0.1, (clip.trimOut ?? clip.duration) - (clip.trimIn || 0));
    return raw / (clip.speed || 1);
  }
  function totalDuration(clips) {
    return clips.reduce((sum, c) => sum + clipDuration(c), 0);
  }
  function locate(clips, time) {
    let cursor = 0;
    for (let i = 0; i < clips.length; i++) {
      const d = clipDuration(clips[i]);
      if (time < cursor + d || i === clips.length - 1) {
        return { index: i, clip: clips[i], offset: Math.min(Math.max(0, time - cursor), d), start: cursor, duration: d };
      }
      cursor += d;
    }
    return null;
  }
  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
  return { formatTime, clipDuration, totalDuration, locate, clamp };
});
