document.addEventListener('DOMContentLoaded', async () => {
  const dot = document.getElementById('dot');
  const statusBadge = document.getElementById('status-badge');
  const statusText = document.getElementById('status-text');
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  const detectedPill = document.getElementById('detected-pill');
  const urlInput = document.getElementById('url-input');
  const downloadBtn = document.getElementById('download-btn');
  const btnText = document.getElementById('btn-text');
  const msgEl = document.getElementById('msg');
  const btnVideo = document.getElementById('btn-video');
  const btnAudio = document.getElementById('btn-audio');
  const qualitySelect = document.getElementById('quality-select');

  const queueSection = document.getElementById('queue-section');
  const queueTitle = document.getElementById('queue-title');
  const queueClearBtn = document.getElementById('queue-clear-btn');
  const queueList = document.getElementById('queue-list');
  const downloadsMap = new Map();
  const urlActionBtn = document.getElementById('url-action-btn');
  const ytTrimBox = document.getElementById('yt-trim-box');
  const ytStartInput = document.getElementById('yt-start-time');
  const ytEndInput = document.getElementById('yt-end-time');
  const ytStartNowBtn = document.getElementById('yt-start-now');
  const ytEndNowBtn = document.getElementById('yt-end-now');
  const ytTrimClearBtn = document.getElementById('yt-trim-clear');
  const ytTrimDurationEl = document.getElementById('yt-trim-duration');

  function updateUrlActionBtn() {
    if (!urlActionBtn) return;
    urlActionBtn.textContent = urlInput.value.trim() ? 'Clear' : 'Paste';
  }

  if (urlActionBtn) {
    urlActionBtn.addEventListener('click', async () => {
      if (urlInput.value.trim()) {
        urlInput.value = '';
        detectedDirectMediaUrl = null;
        detectedIgCaption = null;
        detectedIgAuthor = null;
        if (detectedPill) detectedPill.style.display = 'none';
        updateYtTrimVisibility('');
        updateUrlActionBtn();
        urlInput.focus();
      } else {
        try {
          const clip = await navigator.clipboard.readText();
          if (clip && clip.trim()) {
            urlInput.value = clip.trim();
            applyEnvatoAudioModeIfNeeded(urlInput.value);
            updateYtTrimVisibility(urlInput.value);
            updateUrlActionBtn();
          }
        } catch {}
      }
    });
  }

  function isYoutubeUrl(uStr) {
    if (!uStr) return false;
    const lower = uStr.toLowerCase();
    return lower.includes('youtube.com/') || lower.includes('youtu.be/');
  }

  function updateYtTrimVisibility(uStr) {
    if (!ytTrimBox) return;
    ytTrimBox.style.display = isYoutubeUrl(uStr) ? 'block' : 'none';
    updateYtClipDuration();
  }

  function parseTimestampSec(val) {
    const s = (val || '').trim();
    if (!s) return null;
    if (!/^\d+(?::\d{1,2}){0,2}(?:\.\d+)?$/.test(s)) return NaN;
    const parts = s.split(':').map(Number);
    if (parts.some(isNaN)) return NaN;
    return parts.reduce((acc, p) => acc * 60 + p, 0);
  }

  function updateYtClipDuration() {
    if (!ytTrimDurationEl) return;
    const sSec = parseTimestampSec(ytStartInput ? ytStartInput.value : '');
    const eSec = parseTimestampSec(ytEndInput ? ytEndInput.value : '');
    if (sSec !== null && eSec !== null && !Number.isNaN(sSec) && !Number.isNaN(eSec) && eSec > sSec) {
      const diff = Math.round(eSec - sSec);
      const m = Math.floor(diff / 60);
      const s = diff % 60;
      ytTrimDurationEl.textContent = m > 0 ? `${m}m ${s}s clip` : `${s}s clip`;
      ytTrimDurationEl.style.display = 'inline-block';
    } else {
      ytTrimDurationEl.style.display = 'none';
    }
  }

  function fillCurrentYtTime(targetInput) {
    if (!chrome.tabs || !chrome.tabs.query || !targetInput) return;
    chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) return;
      chrome.tabs.sendMessage(tab.id, { action: 'getYoutubeCurrentTime' }, (res) => {
        if (!chrome.runtime.lastError && res && res.formatted) {
          targetInput.value = res.formatted;
          updateYtClipDuration();
        }
      });
    });
  }

  if (ytStartNowBtn) ytStartNowBtn.addEventListener('click', () => fillCurrentYtTime(ytStartInput));
  if (ytEndNowBtn) ytEndNowBtn.addEventListener('click', () => fillCurrentYtTime(ytEndInput));
  if (ytStartInput) ytStartInput.addEventListener('input', updateYtClipDuration);
  if (ytEndInput) ytEndInput.addEventListener('input', updateYtClipDuration);
  if (ytTrimClearBtn) {
    ytTrimClearBtn.addEventListener('click', () => {
      if (ytStartInput) ytStartInput.value = '';
      if (ytEndInput) ytEndInput.value = '';
      updateYtClipDuration();
    });
  }

  let currentFormat = 'video';
  let currentTheme = 'dark';
  let detectedDirectMediaUrl = null;
  let detectedIgCaption = null;
  let detectedIgAuthor = null;

  const SUN_SVG = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>`;
  const MOON_SVG = `<svg viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>`;

  function normalizeTheme(th) {
    return (th === 'light' || th === 'creators') ? 'light' : 'dark';
  }

  // Apply Theme Function (1 Dark, 1 Light)
  function setTheme(th) {
    const clean = normalizeTheme(th);
    currentTheme = clean;
    document.body.className = clean;
    if (themeToggleBtn) {
      themeToggleBtn.innerHTML = clean === 'dark' ? SUN_SVG : MOON_SVG;
      themeToggleBtn.title = clean === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
    }
    if (chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ pref_theme: clean });
    }
    try {
      fetch('http://127.0.0.1:18765/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'InstaGrab' },
        body: JSON.stringify({ theme: clean })
      }).catch(() => {});
    } catch {}
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      setTheme(currentTheme === 'dark' ? 'light' : 'dark');
    });
  }

  const VIDEO_QUALITIES = [
    { value: 'best', label: 'Best Quality (Up to 4K)' },
    { value: '2160p', label: '4K UHD (2160p)' },
    { value: '1440p', label: '2K QHD (1440p)' },
    { value: '1080p', label: '1080p FHD' },
    { value: '720p', label: '720p HD' },
    { value: '480p', label: '480p SD' },
    { value: '360p', label: '360p Compact' }
  ];

  const AUDIO_QUALITIES = [
    { value: 'best', label: 'Best (320k)' },
    { value: '320k', label: '320 kbps' },
    { value: '192k', label: '192 kbps' },
    { value: '128k', label: '128 kbps' }
  ];

  function updateQualityOptions(format, selectedVal = 'best') {
    const list = format === 'audio' ? AUDIO_QUALITIES : VIDEO_QUALITIES;
    qualitySelect.innerHTML = '';
    list.forEach(q => {
      const opt = document.createElement('option');
      opt.value = q.value;
      opt.textContent = q.label;
      if (q.value === selectedVal) opt.selected = true;
      qualitySelect.appendChild(opt);
    });
  }

  // Load saved preferences
  if (chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['pref_format', 'pref_quality', 'pref_theme'], (res) => {
      if (res && res.pref_theme) {
        setTheme(res.pref_theme);
      } else {
        setTheme('dark');
      }

      if (res && res.pref_format) {
        currentFormat = res.pref_format;
        if (currentFormat === 'audio') {
          btnAudio.classList.add('active');
          btnVideo.classList.remove('active');
        } else {
          btnVideo.classList.add('active');
          btnAudio.classList.remove('active');
        }
      }
      updateQualityOptions(currentFormat, (res && res.pref_quality) || 'best');
    });
  } else {
    setTheme('dark');
    updateQualityOptions('video');
  }

  btnVideo.addEventListener('click', () => {
    currentFormat = 'video';
    btnVideo.classList.add('active');
    btnAudio.classList.remove('active');
    updateQualityOptions('video');
    btnText.textContent = 'Download to Browser';
    if (chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ pref_format: 'video', pref_quality: qualitySelect.value });
    }
  });

  btnAudio.addEventListener('click', () => {
    currentFormat = 'audio';
    btnAudio.classList.add('active');
    btnVideo.classList.remove('active');
    updateQualityOptions('audio');
    btnText.textContent = 'Download Audio (MP3)';
    if (chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ pref_format: 'audio', pref_quality: qualitySelect.value });
    }
  });

  qualitySelect.addEventListener('change', () => {
    if (chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ pref_quality: qualitySelect.value });
    }
  });

  // Check helper status via background service worker
  if (chrome.runtime && chrome.runtime.sendMessage) {
    chrome.runtime.sendMessage({ action: 'checkHealth' }, (res) => {
      if (res && res.ok) {
        dot.classList.add('connected');
        if (statusBadge) statusBadge.classList.add('connected');
        statusText.textContent = 'Active';
        // Sync theme from helper if local extension theme is unset
        fetch('http://127.0.0.1:18765/api/config', {
          headers: { 'X-Requested-With': 'InstaGrab' }
        }).then(r => r.json()).then(cfg => {
          if (cfg && cfg.theme && (!chrome.storage || !chrome.storage.local)) {
            setTheme(cfg.theme);
          } else if (cfg && cfg.theme && chrome.storage && chrome.storage.local) {
            chrome.storage.local.get(['pref_theme'], (s) => {
              if (!s || !s.pref_theme) {
                setTheme(cfg.theme);
              }
            });
          }
        }).catch(() => {});
      } else {
        dot.classList.remove('connected');
        if (statusBadge) statusBadge.classList.remove('connected');
        statusText.textContent = 'Offline';
        statusText.style.color = '#ef4444';
      }
    });
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function renderDownloadsQueue() {
    if (!queueSection || !queueList) return;
    const items = Array.from(downloadsMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    if (items.length === 0) {
      queueSection.style.display = 'none';
      queueList.innerHTML = '';
      return;
    }

    queueSection.style.display = 'flex';
    const activeCount = items.filter(d => d.state !== 'complete' && d.state !== 'error').length;
    const doneCount = items.length - activeCount;
    if (queueTitle) {
      queueTitle.textContent = activeCount > 0 ? `Active Downloads (${activeCount})` : `Recent (${items.length})`;
    }
    if (queueClearBtn) {
      queueClearBtn.style.display = doneCount > 0 ? 'inline-block' : 'none';
    }

    queueList.innerHTML = items.map(item => {
      const isComplete = item.state === 'complete';
      const isError = item.state === 'error';
      const pct = isComplete ? 100 : (isError ? 100 : Math.max(2, Math.min(100, Math.round(item.progress || 0))));
      const displayName = item.filename || item.url || 'Media Download';
      const badgeLabel = isComplete ? '✓' : (isError ? 'Failed' : `${pct}%`);
      const badgeCls = isComplete ? 'complete' : (isError ? 'error' : '');
      let statusLeft = '';
      if (isComplete) {
        statusLeft = 'Saved to browser downloads';
      } else if (isError) {
        statusLeft = item.error || 'Download failed';
      } else if (item.state === 'extracting') {
        statusLeft = item.speed || 'Extracting streams...';
      } else if (item.state === 'processing') {
        statusLeft = item.speed || 'Finalizing media...';
      } else {
        statusLeft = item.speed || 'Downloading...';
      }
      const statusRight = (!isComplete && !isError && item.eta) ? `ETA ${item.eta}` : '';

      return `
        <div class="dl-item" data-id="${escapeHtml(item.downloadId)}">
          <div class="dl-top">
            <span class="dl-name" title="${escapeHtml(displayName)}">${escapeHtml(displayName)}</span>
            <div class="dl-right">
              <span class="dl-pct ${badgeCls}">${badgeLabel}</span>
              ${(!isComplete && !isError)
                ? `<button type="button" class="dl-icon-btn cancel" data-action="cancel" data-id="${escapeHtml(item.downloadId)}" title="Cancel download">×</button>`
                : `<button type="button" class="dl-icon-btn dismiss" data-action="dismiss" data-id="${escapeHtml(item.downloadId)}" title="Dismiss">×</button>`
              }
            </div>
          </div>
          <div class="dl-track">
            <div class="dl-fill ${badgeCls}" style="width: ${pct}%;"></div>
          </div>
          <div class="dl-meta">
            <span title="${escapeHtml(statusLeft)}">${escapeHtml(statusLeft)}</span>
            <span>${escapeHtml(statusRight)}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function upsertDownloadItem(data) {
    if (!data || !data.downloadId) return;
    const prev = downloadsMap.get(data.downloadId) || { createdAt: Date.now() };
    downloadsMap.set(data.downloadId, { ...prev, ...data });
    renderDownloadsQueue();
  }

  if (queueList) {
    queueList.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const dlId = btn.getAttribute('data-id');
      const act = btn.getAttribute('data-action');
      if (!dlId) return;
      if (act === 'cancel') {
        btn.disabled = true;
        upsertDownloadItem({ downloadId: dlId, state: 'error', error: 'Download cancelled by user' });
        chrome.runtime.sendMessage({ action: 'cancelDownload', downloadId: dlId });
      } else if (act === 'dismiss') {
        downloadsMap.delete(dlId);
        renderDownloadsQueue();
        chrome.runtime.sendMessage({ action: 'dismissDownload', downloadId: dlId });
      }
    });
  }

  if (queueClearBtn) {
    queueClearBtn.addEventListener('click', () => {
      for (const [id, item] of downloadsMap.entries()) {
        if (item.state === 'complete' || item.state === 'error') {
          downloadsMap.delete(id);
          chrome.runtime.sendMessage({ action: 'dismissDownload', downloadId: id });
        }
      }
      renderDownloadsQueue();
    });
  }

  // Load all active/recent background downloads on popup open
  if (chrome.runtime && chrome.runtime.sendMessage) {
    chrome.runtime.sendMessage({ action: 'getActiveDownloads' }, (list) => {
      if (Array.isArray(list)) {
        list.forEach(item => upsertDownloadItem(item));
      }
    });

    // Listen for real-time progress broadcasts from background.js
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg && msg.action === 'downloadProgress' && msg.downloadId) {
        upsertDownloadItem(msg);
      }
    });
  }

  function applyEnvatoAudioModeIfNeeded(uStr) {
    if (uStr && (uStr.includes('envato.com') || uStr.includes('audiojungle.net') || uStr.includes('envatousercontent.com') || uStr.includes('epidemicsound.com') || uStr.includes('spotify.com') || uStr.includes('suno.com') || uStr.includes('suno.ai'))) {
      currentFormat = 'audio';
      btnAudio.classList.add('active');
      btnVideo.classList.remove('active');
      updateQualityOptions('audio');
      btnText.textContent = (/spotify\.com\/(?:playlist|album)\//.test(uStr)) ? 'Download Playlist (.ZIP)' : 'Download Audio (MP3)';
    }
  }

  // Detect active media on the current tab
  async function detectActiveTabMedia() {
    if (!chrome.tabs || !chrome.tabs.query) return;

    try {
      const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      const activeTab = (tabs && tabs[0]) ? tabs[0] : null;
      if (!activeTab || !activeTab.id) return;

      // Ask content script for precise visible media item
      chrome.tabs.sendMessage(activeTab.id, { action: 'detectCurrentMedia' }, (res) => {
        if (chrome.runtime.lastError) {
          // Content script not loaded on this tab (e.g. Chrome Web Store or local file)
          fallbackTabUrl(activeTab.url);
          return;
        }

        if (res && res.url) {
          urlInput.value = res.url;
          detectedDirectMediaUrl = res.direct_media_url || null;
          detectedIgCaption = res.ig_caption || null;
          detectedIgAuthor = res.ig_author || null;
          applyEnvatoAudioModeIfNeeded(res.url);
          updateYtTrimVisibility(res.url);
          updateUrlActionBtn();
          const platformMap = {
            instagram: 'Reel / Post',
            youtube: 'Video',
            envato: 'Envato Audio / SFX',
            epidemic: 'Epidemic Sound Track',
            magnific: 'Magnific Media',
            flaticon: 'Flaticon PNG Icon',
            spotify: /\/(?:playlist|album)\//.test(res.url) ? 'Spotify Playlist / Album' : 'Spotify Track',
            pinterest: 'Pin'
          };
          const platformLabel = platformMap[res.platform] || 'Media';
          detectedPill.textContent = `🎯 Active ${platformLabel} detected on page`;
          detectedPill.style.display = 'flex';
        } else {
          fallbackTabUrl(activeTab.url);
        }
      });
    } catch {
      fallbackClipboard();
    }
  }

  function fallbackTabUrl(rawUrl) {
    if (!rawUrl) {
      fallbackClipboard();
      return;
    }
    const clean = normalizeMediaUrl(rawUrl);
    // Don't auto-fill root/generic pages without specific IDs
    if (clean && !isGenericHomepage(clean)) {
      urlInput.value = clean;
      applyEnvatoAudioModeIfNeeded(clean);
      updateYtTrimVisibility(clean);
      updateUrlActionBtn();
    } else {
      fallbackClipboard();
    }
  }

  async function fallbackClipboard() {
    if (urlInput.value) return;
    try {
      const text = await navigator.clipboard.readText();
      if (text && (
        text.includes('instagram.com') ||
        text.includes('youtu') ||
        text.includes('pinterest.') ||
        text.includes('envato.com') ||
        text.includes('audiojungle.net') ||
        text.includes('envatousercontent.com') ||
        text.includes('epidemicsound.com') ||
        text.includes('magnific.') ||
        text.includes('freepik.com') ||
        text.includes('flaticon.com') ||
        text.includes('spotify.com') ||
        text.includes('suno.com') ||
        text.includes('suno.ai')
      )) {
        const clean = normalizeMediaUrl(text);
        if (clean && !isGenericHomepage(clean)) {
          urlInput.value = clean;
          applyEnvatoAudioModeIfNeeded(clean);
          updateYtTrimVisibility(clean);
          updateUrlActionBtn();
          detectedPill.textContent = '📋 Link pasted from clipboard';
          detectedPill.style.display = 'flex';
        }
      }
    } catch {}
  }

  function isGenericHomepage(uStr) {
    try {
      const u = new URL(uStr);
      const p = u.pathname.replace(/\/+$/, '');
      if (u.hostname.includes('instagram.com')) {
        return p === '' || p === '/reels' || p === '/explore';
      }
      if (u.hostname.includes('pinterest.')) {
        return p === '' || p === '/today';
      }
      if (u.hostname.includes('youtube.com')) {
        return p === '' || p === '/feed/subscriptions' || p === '/feed/trending';
      }
      if (u.hostname.includes('envato.com') || u.hostname.includes('audiojungle.net')) {
        const cats = ['/sound-effects', '/royalty-free-music', '/audio', '/stock-video', '/video-templates', '/graphic-templates', '/photos', '/fonts'];
        if (p === '' || cats.some(c => p.toLowerCase().endsWith(c))) return true;
        return !(/[a-zA-Z0-9-]+-[A-Za-z0-9]{6,10}$/.test(p) || /\/item\/[^/]+\/\d+/.test(p));
      }
      if (u.hostname.includes('epidemicsound.com') && !u.hostname.includes('audiocdn.')) {
        if (u.searchParams.has('term') || u.searchParams.has('instagrab_title')) return false;
        return !(/\/(?:music|sound-effects)\/tracks\/[a-fA-F0-9-]{10,}/.test(p) || /\/track\/[A-Za-z0-9_-]+/.test(p));
      }
      if (u.hostname.includes('magnific.') || u.hostname.includes('freepik.com')) {
        if (u.searchParams.has('instagrab_media') || u.searchParams.has('term') || u.searchParams.has('word')) return false;
        return !(p.endsWith('.htm') || /\/(?:free|premium)-(?:photo|vector|psd|video|ai-image|icon)\//.test(p) || /\/(?:icon|animated-icon|video|serie)\//.test(p));
      }
      if (u.hostname.includes('flaticon.com') && !u.hostname.includes('cdn-icons')) {
        if (u.searchParams.has('instagrab_media') || u.searchParams.has('word')) return false;
        return !(/\/(?:free-icon|free-animated-icon|icon|packs|stickers-pack)\/[^/]+/.test(p));
      }
      if (u.hostname.includes('spotify.com')) {
        return !(/\/(?:track|playlist|album)\/[A-Za-z0-9]+/.test(p));
      }
      if (u.hostname.includes('suno.com') || u.hostname.includes('suno.ai')) {
        if (u.searchParams.has('instagrab_media') || u.searchParams.has('instagrab_id')) return false;
        return !(/\/song\/[0-9a-f-]{8,}/i.test(p) || /\.(?:mp3|m4a|wav|aac|ogg)$/i.test(p));
      }
    } catch {}
    return false;
  }

  urlInput.addEventListener('input', () => {
    detectedDirectMediaUrl = null;
    detectedIgCaption = null;
    detectedIgAuthor = null;
    applyEnvatoAudioModeIfNeeded(urlInput.value);
    updateYtTrimVisibility(urlInput.value);
    updateUrlActionBtn();
  });

  detectActiveTabMedia();

  downloadBtn.addEventListener('click', async () => {
    let url = urlInput.value.trim();

    if (!url) {
      showMessage('Please paste a link or navigate to a video', true);
      return;
    }

    url = normalizeMediaUrl(url);

    if (isGenericHomepage(url)) {
      showMessage('Please open a specific Reel, Post, Video, or Pin', true);
      return;
    }

    const options = {};
    if (detectedDirectMediaUrl) {
      options.direct_media_url = detectedDirectMediaUrl;
    }
    if (detectedIgCaption) {
      options.ig_caption = detectedIgCaption;
    }
    if (detectedIgAuthor) {
      options.ig_author = detectedIgAuthor;
    }

    if (isYoutubeUrl(url)) {
      const startRaw = ytStartInput ? ytStartInput.value.trim() : '';
      const endRaw = ytEndInput ? ytEndInput.value.trim() : '';
      const startSec = parseTimestampSec(startRaw);
      const endSec = parseTimestampSec(endRaw);
      if (Number.isNaN(startSec) || Number.isNaN(endSec)) {
        showMessage('Invalid timestamp. Use SS, MM:SS, or HH:MM:SS.', true);
        return;
      }
      if (startSec !== null && endSec !== null && startSec >= endSec) {
        showMessage('Start timestamp must be before End timestamp.', true);
        return;
      }
      if (startRaw) options.start_time = startRaw;
      if (endRaw) options.end_time = endRaw;
    }

    downloadBtn.disabled = true;
    btnText.textContent = 'Adding...';
    msgEl.style.display = 'none';

    chrome.runtime.sendMessage(
      { 
        action: 'download', 
        url, 
        format_type: currentFormat, 
        quality: qualitySelect.value,
        options
      },
      (res) => {
        downloadBtn.disabled = false;
        btnText.textContent = currentFormat === 'audio' ? 'Download Audio (MP3)' : 'Download to Browser';
        if (chrome.runtime.lastError || !res) {
          showMessage('Desktop Engine offline. Please launch InstaGrab.', true);
          return;
        }

        if (res.success && res.download) {
          upsertDownloadItem(res.download);
        } else if (!res.success) {
          showMessage(res.error || 'Desktop Engine offline. Please launch InstaGrab.', true);
        }
      }
    );
  });

  function normalizeMediaUrl(rawUrl) {
    if (!rawUrl) return rawUrl;
    try {
      let uStr = rawUrl.trim();
      if (!uStr.startsWith('http://') && !uStr.startsWith('https://')) {
        uStr = 'https://' + uStr;
      }
      const u = new URL(uStr);
      if (u.hostname.includes('instagram.com') || u.hostname.includes('instagr.am')) {
        const hlShortMatch = u.pathname.match(/\/s\/([A-Za-z0-9_-]+)/);
        if (hlShortMatch) {
          try {
            const cleanB64 = hlShortMatch[1].replace(/-/g, '+').replace(/_/g, '/');
            const paddedB64 = cleanB64 + '='.repeat((4 - (cleanB64.length % 4)) % 4);
            const decoded = atob(paddedB64);
            const matchId = decoded.match(/highlight:(\d+)/);
            if (matchId) {
              return `https://www.instagram.com/stories/highlights/${matchId[1]}/`;
            }
          } catch (_) {}
          return u.href;
        }
        if (u.pathname.includes('/stories/')) {
          return u.href;
        }
        const match = u.pathname.match(/\/(?:p|reel|reels|tv|share\/reel|share\/p)\/([A-Za-z0-9_-]+)/);
        if (match) {
          const type = u.pathname.includes('reel') ? 'reel' : (u.pathname.includes('tv') ? 'tv' : 'p');
          return `https://www.instagram.com/${type}/${match[1]}/`;
        }
      }
      if (u.hostname.includes('pinterest.')) {
        const match = u.pathname.match(/\/pin\/(\d+)/);
        if (match) {
          return `https://www.pinterest.com/pin/${match[1]}/`;
        }
      }
    } catch {}
    return rawUrl;
  }

  function showMessage(text, isError) {
    msgEl.textContent = text;
    msgEl.style.color = isError ? '#f87171' : '#34d399';
    msgEl.style.background = isError ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)';
    msgEl.style.display = 'block';
  }
});
