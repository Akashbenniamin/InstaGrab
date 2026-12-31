// InstaGrab - Cross-Platform Content Script (Pinterest, YouTube, Instagram, Spotify, Magnific, Flaticon, Envato & Epidemic Sound)
(function () {
  const DOWNLOAD_ICON = `<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;
  const COPY_ICON = `<svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;
  const SPINNER_ICON = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="12"></circle></svg>`;
  const CHECK_ICON = `<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  const PASTE_ICON = `<svg viewBox="0 0 24 24"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect><path d="M9 12h6"></path><path d="M9 16h6"></path></svg>`;

  const toastTimers = new Map();
  const activeButtonsByDownloadId = new Map();

  function getToastStack() {
    let stack = document.getElementById('instagrab-toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'instagrab-toast-stack';
      stack.className = 'instagrab-toast-stack';
      document.body.appendChild(stack);
    }
    return stack;
  }

  function removeToast(toastKey, delayMs = 0) {
    if (toastTimers.has(toastKey)) {
      clearTimeout(toastTimers.get(toastKey));
      toastTimers.delete(toastKey);
    }
    const execRemove = () => {
      const stack = document.getElementById('instagrab-toast-stack');
      if (!stack) return;
      const el = stack.querySelector(`.instagrab-toast[data-dl-id="${toastKey}"]`);
      if (el) {
        el.classList.remove('show');
        setTimeout(() => el.remove(), 240);
      }
    };
    if (delayMs > 0) {
      toastTimers.set(toastKey, setTimeout(execRemove, delayMs));
    } else {
      execRemove();
    }
  }

  // Rich Live Stacked Toast Notification with Per-Download Progress Bar & Cancel
  function updateToast({ downloadId = 'default', message = '', progress = 0, speed = '', eta = '', state = 'starting', isError = false, replaceId = null }) {
    const stack = getToastStack();
    const toastKey = String(downloadId || 'default');
    let toast = stack.querySelector(`.instagrab-toast[data-dl-id="${toastKey}"]`);
    const pendingToast = replaceId ? stack.querySelector(`.instagrab-toast[data-dl-id="${replaceId}"]`) : null;
    if (toast && pendingToast && pendingToast !== toast) {
      pendingToast.remove();
      if (toastTimers.has(String(replaceId))) {
        clearTimeout(toastTimers.get(String(replaceId)));
        toastTimers.delete(String(replaceId));
      }
    } else if (!toast && pendingToast) {
      toast = pendingToast;
      toast.setAttribute('data-dl-id', toastKey);
    }

    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'instagrab-toast';
      toast.setAttribute('data-dl-id', toastKey);
      toast.innerHTML = `
        <div class="instagrab-toast-header">
          <div class="instagrab-toast-title-row">
            <div class="instagrab-toast-icon">
              <svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            </div>
            <span class="instagrab-toast-title">InstaGrab Downloader</span>
          </div>
          <div class="instagrab-toast-actions">
            <span class="instagrab-toast-badge"></span>
            <button type="button" class="instagrab-toast-cancel" title="Cancel Download">
              <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </div>
        <span class="instagrab-toast-msg">Starting download...</span>
        <div class="instagrab-toast-bar-track">
          <div class="instagrab-toast-bar-fill"></div>
        </div>
      `;
      stack.appendChild(toast);
    }

    const iconEl = toast.querySelector('.instagrab-toast-icon');
    const badgeEl = toast.querySelector('.instagrab-toast-badge');
    const msgEl = toast.querySelector('.instagrab-toast-msg');
    const fillEl = toast.querySelector('.instagrab-toast-bar-fill');
    const cancelBtn = toast.querySelector('.instagrab-toast-cancel');

    if (cancelBtn && !cancelBtn.dataset.bound) {
      cancelBtn.dataset.bound = 'true';
      cancelBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const curId = toast.getAttribute('data-dl-id');
        cancelBtn.disabled = true;
        if (msgEl) msgEl.textContent = 'Cancelling download...';
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          chrome.runtime.sendMessage({ action: 'cancelDownload', downloadId: curId === 'default' || curId.startsWith('pending_') ? null : curId });
        }
      });
    }

    if (toastTimers.has(toastKey)) {
      clearTimeout(toastTimers.get(toastKey));
      toastTimers.delete(toastKey);
    }

    if (cancelBtn) {
      if (isError || state === 'error' || state === 'complete') {
        cancelBtn.style.display = 'none';
      } else {
        cancelBtn.style.display = 'inline-flex';
        cancelBtn.disabled = false;
      }
    }

    if (isError || state === 'error') {
      if (iconEl) {
        iconEl.className = 'instagrab-toast-icon error';
        iconEl.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;
      }
      if (badgeEl) badgeEl.textContent = 'Error';
      if (msgEl) msgEl.textContent = message || 'Download failed';
      if (fillEl) {
        fillEl.className = 'instagrab-toast-bar-fill error';
        fillEl.style.setProperty('width', '100%', 'important');
      }
      requestAnimationFrame(() => toast.classList.add('show'));
      removeToast(toastKey, 4800);
      return;
    }

    if (state === 'complete') {
      if (iconEl) {
        iconEl.className = 'instagrab-toast-icon success';
        iconEl.innerHTML = `<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
      }
      if (badgeEl) badgeEl.textContent = '100%';
      if (msgEl) msgEl.textContent = message || '✓ Download complete! Saving to browser...';
      if (fillEl) {
        fillEl.className = 'instagrab-toast-bar-fill complete';
        fillEl.style.setProperty('width', '100%', 'important');
      }
      requestAnimationFrame(() => toast.classList.add('show'));
      removeToast(toastKey, 4000);
      return;
    }

    // Downloading or Processing state
    const pct = Math.max(3, Math.min(100, Math.round(progress)));
    if (iconEl) {
      iconEl.className = 'instagrab-toast-icon';
      iconEl.innerHTML = `<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;
    }
    if (badgeEl) badgeEl.textContent = `${pct}%`;
    if (msgEl) {
      if (state === 'processing') {
        msgEl.textContent = speed || message || `Processing media files... ${pct}%`;
      } else if (state === 'extracting') {
        msgEl.textContent = speed || 'Extracting media info...';
      } else if (speed) {
        msgEl.textContent = `${message || 'Downloading'} • ${speed}${eta ? ' • ETA ' + eta : ''}`;
      } else {
        msgEl.textContent = message || `Downloading... ${pct}%`;
      }
    }
    if (fillEl) {
      fillEl.className = 'instagrab-toast-bar-fill';
      fillEl.style.setProperty('width', `${pct}%`, 'important');
    }

    requestAnimationFrame(() => toast.classList.add('show'));
  }

  // Resolve the canonical, exact Instagram Post or Reel URL
  function getInstagramPostUrl(container = null, clickedElement = null) {
    try {
      const path = window.location.pathname;

      // 1. If currently on a direct reel/post page (e.g. /reel/Deb4rV9pCfD/ or /p/XYZ/)
      // and the clicked button is on the main post (NOT inside a "More posts from..." grid)
      const directMatch = path.match(/\/(?:p|reel|reels|tv|share\/reel|share\/p)\/([A-Za-z0-9_-]+)/);
      if (directMatch) {
        const isMorePosts = clickedElement && clickedElement.closest('[data-testid="user-posts"], [aria-label*="More posts"]');
        if (!isMorePosts) {
          const type = path.includes('reel') ? 'reel' : (path.includes('tv') ? 'tv' : 'p');
          return `https://www.instagram.com/${type}/${directMatch[1]}/`;
        }
      }

      // 2. Check open modal/dialog first
      const dialog = (clickedElement && clickedElement.closest('div[role="dialog"]')) || document.querySelector('div[role="dialog"]');
      if (dialog) {
        // Timestamp permalink is the official link to the modal post
        const timeLink = dialog.querySelector('a:has(time), a > time, time')?.closest('a');
        if (timeLink && timeLink.getAttribute('href')) {
          const href = timeLink.getAttribute('href');
          const m = href.match(/\/(?:p|reel|reels|tv|share\/reel|share\/p)\/([A-Za-z0-9_-]+)/);
          if (m) {
            const type = href.includes('reel') ? 'reel' : 'p';
            return `https://www.instagram.com/${type}/${m[1]}/`;
          }
        }
        if (directMatch) {
          const type = path.includes('reel') ? 'reel' : 'p';
          return `https://www.instagram.com/${type}/${directMatch[1]}/`;
        }
      }

      // 3. If inside a specific container (e.g. home feed article)
      const scope = container || (clickedElement ? (clickedElement.closest('article') || clickedElement.closest('section') || clickedElement.closest('div[role="dialog"]')) : null);
      if (scope) {
        // Look for timestamp permalink first
        const timeLink = scope.querySelector('a:has(time), a > time, time')?.closest('a');
        if (timeLink && timeLink.getAttribute('href')) {
          const href = timeLink.getAttribute('href');
          const m = href.match(/\/(?:p|reel|reels|tv|share\/reel|share\/p)\/([A-Za-z0-9_-]+)/);
          if (m) {
            const type = href.includes('reel') ? 'reel' : 'p';
            return `https://www.instagram.com/${type}/${m[1]}/`;
          }
        }

        // Canonical post links that are NOT inside "More posts" recommendations
        const links = Array.from(scope.querySelectorAll('a[href*="/p/"], a[href*="/reel/"]'));
        for (const l of links) {
          const href = l.getAttribute('href') || '';
          const m = href.match(/\/(?:p|reel|reels|tv|share\/reel|share\/p)\/([A-Za-z0-9_-]+)/);
          if (m && !l.closest('[aria-label*="More posts"]')) {
            const type = href.includes('reel') ? 'reel' : 'p';
            return `https://www.instagram.com/${type}/${m[1]}/`;
          }
        }
      }

      // 4. Fallback to direct page URL
      if (directMatch) {
        const type = path.includes('reel') ? 'reel' : 'p';
        return `https://www.instagram.com/${type}/${directMatch[1]}/`;
      }
      return window.location.href;
    } catch (e) {
      console.warn('[InstaGrab] getInstagramPostUrl error:', e);
      return window.location.href;
    }
  }

  // Extract direct playable CDN stream/image URL from Instagram DOM / performance resources
  function findInstagramMediaUrl(container = null) {
    try {
      if (!container) return null; // Never scan entire document indiscriminately!
      const scope = container;

      // 1. Direct active or visible <video> element
      const videos = Array.from(scope.querySelectorAll('video'));
      let targetVideo = videos.find(v => !v.paused && v.offsetWidth > 100);
      if (!targetVideo && videos.length > 0) {
        targetVideo = videos.reduce((prev, curr) => {
          return (curr.offsetWidth * curr.offsetHeight > (prev ? prev.offsetWidth * prev.offsetHeight : 0)) ? curr : prev;
        }, null);
      }

      if (targetVideo) {
        const vSrc = targetVideo.currentSrc || targetVideo.src;
        if (vSrc && vSrc.startsWith('http') && vSrc.includes('cdninstagram.com')) {
          return vSrc;
        }
        const source = targetVideo.querySelector('source');
        if (source && source.src && source.src.startsWith('http') && source.src.includes('cdninstagram.com')) {
          return source.src;
        }
        // If a video exists in this container, it is a video post!
        // NEVER fall back to <img> elements because on video reels/posts,
        // any <img> elements in the container or page are thumbnails or "More posts" images!
        // Returning an <img> URL when downloading a video causes the wrong image/audio to be downloaded!
        return null;
      }

      // 2. Pure photo/carousel post (only when NO video elements exist in container)
      const imgs = Array.from(scope.querySelectorAll('img[src*="cdninstagram.com"], img[srcset*="cdninstagram.com"]'));
      let targetImg = imgs.find(img => img.offsetWidth > 200 && img.offsetHeight > 200 && !img.closest('[aria-label*="More posts"]'));
      if (targetImg) {
        if (targetImg.srcset) {
          const parts = targetImg.srcset.split(',').map(s => s.trim().split(/\s+/));
          if (parts.length > 0) {
            parts.sort((a, b) => (parseInt(b[1]) || 0) - (parseInt(a[1]) || 0));
            if (parts[0][0]) return parts[0][0];
          }
        }
        if (targetImg.src && targetImg.src.startsWith('http')) {
          return targetImg.src;
        }
      }
    } catch (e) {
      console.warn('[InstaGrab] findInstagramMediaUrl error:', e);
    }
    return null;
  }

  function extractInstagramMetadata(container) {
    let ig_author = '';
    let ig_caption = '';
    try {
      const scope = (container && container.nodeType === 1) ? container : document;
      const skipPaths = new Set(['explore', 'reels', 'reel', 'p', 'stories', 'direct', 'accounts', 'about', 'legal', 's']);

      // 1. Author handle from header/profile links inside container
      const headerLinks = scope.querySelectorAll('header a[href^="/"], a[role="link"][href^="/"]');
      for (const a of headerLinks) {
        const href = (a.getAttribute('href') || '').trim();
        const m = href.match(/^\/([A-Za-z0-9_.]{1,40})\/?(?:\?|$)/);
        if (m && !skipPaths.has(m[1].toLowerCase())) {
          ig_author = m[1];
          break;
        }
      }

      if (!ig_author) {
        const ogTitle = document.querySelector('meta[property="og:title"]')?.content || document.title || '';
        const titleMatch = ogTitle.match(/^([^:(\n]+?)\s+on\s+Instagram/i);
        if (titleMatch) {
          ig_author = titleMatch[1].trim().replace(/^@/, '');
        }
      }

      // 2. Caption from h1 or caption spans inside container
      const h1 = scope.querySelector('h1');
      if (h1 && h1.innerText && h1.innerText.trim().length > 1) {
        ig_caption = h1.innerText.trim();
      }
      if (!ig_caption) {
        const spans = scope.querySelectorAll('span[dir="auto"]');
        for (const sp of spans) {
          if (sp.closest('header') || sp.closest('button')) continue;
          const txt = (sp.innerText || '').trim();
          if (!txt || txt.length < 3) continue;
          if (/^(?:Liked by|View all|See translation|Add a comment|Original audio|Follow|Following)$/i.test(txt)) continue;
          if (ig_author && txt.toLowerCase() === ig_author.toLowerCase()) continue;
          if (/^\d+\s*(?:w|d|h|m|s|likes?)$/i.test(txt)) continue;
          if (txt.includes('#') || txt.split(/\s+/).length >= 2) {
            ig_caption = txt;
            break;
          }
        }
      }
      if (!ig_caption) {
        const ogDesc = document.querySelector('meta[property="og:description"]')?.content || '';
        const descMatch = ogDesc.match(/on Instagram:\s*["“]([\s\S]+)["”]\s*$/);
        if (descMatch) {
          ig_caption = descMatch[1].trim();
        }
      }
    } catch (e) {
      console.warn('[InstaGrab] extractInstagramMetadata error:', e);
    }
    return {
      ig_caption: ig_caption.slice(0, 1500),
      ig_author: ig_author.slice(0, 80)
    };
  }

  // Detect currently active/playing media on the webpage
  function detectActiveMediaOnPage() {
    const host = window.location.hostname.toLowerCase();
    const path = window.location.pathname;

    // 1. YouTube
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      if (path === '/watch' || path.startsWith('/shorts/')) {
        return { url: window.location.href, platform: 'youtube' };
      }
      const activeShort = document.querySelector('ytd-reel-video-renderer[is-active]');
      if (activeShort) {
        const link = activeShort.querySelector('a[href*="/shorts/"]');
        if (link && link.href) return { url: link.href, platform: 'youtube' };
      }
    }

    // 2. Pinterest
    if (host.includes('pinterest.')) {
      const pinMatch = path.match(/\/pin\/(\d+)/i);
      if (pinMatch) {
        return { url: `https://www.pinterest.com/pin/${pinMatch[1]}/`, platform: 'pinterest' };
      }
      const closeupLink = document.querySelector('[data-test-id="closeup-stage"] a[href*="/pin/"], div[role="dialog"] a[href*="/pin/"]');
      if (closeupLink && closeupLink.href) {
        const m = closeupLink.href.match(/\/pin\/(\d+)/i);
        if (m) return { url: `https://www.pinterest.com/pin/${m[1]}/`, platform: 'pinterest' };
      }
    }

    // 3. Instagram
    if (host.includes('instagram.com')) {
      const targetUrl = getInstagramPostUrl();
      const activeContainer = document.querySelector('div[role="dialog"]') || document.querySelector('article') || document.querySelector('section');
      const directMediaUrl = findInstagramMediaUrl(activeContainer);
      const igMeta = extractInstagramMetadata(activeContainer);

      return { url: targetUrl, platform: 'instagram', direct_media_url: directMediaUrl, ...igMeta };
    }

    // 4. Envato Elements & AudioJungle
    if (host.includes('envato.com') || host.includes('audiojungle.net')) {
      const cleanPath = path.replace(/\/+$/, '');
      // Check if on a single item page
      if (/[a-zA-Z0-9-]+-[A-Za-z0-9]{6,10}$/.test(cleanPath) && !cleanPath.endsWith('/sound-effects') && !cleanPath.endsWith('/royalty-free-music')) {
        return { url: window.location.href.split('?')[0], platform: 'envato' };
      }
      if (/\/item\/[^/]+\/\d+/.test(cleanPath)) {
        return { url: window.location.href.split('?')[0], platform: 'envato' };
      }
      // On listing/search pages, check if an <audio> element is currently playing or has progress
      const audios = Array.from(document.querySelectorAll('audio'));
      const activeAudio = audios.find(a => !a.paused || a.currentTime > 0);
      if (activeAudio) {
        const row = activeAudio.parentElement?.parentElement || activeAudio.closest('div');
        const titleLink = row ? row.querySelector('a[data-testid="title-link"], a[href*="-"]') : null;
        if (titleLink && titleLink.getAttribute('href')) {
          return { url: new URL(titleLink.getAttribute('href'), window.location.origin).href, platform: 'envato' };
        }
        const srcEl = activeAudio.querySelector('source[type="audio/mpeg"]') || activeAudio.querySelector('source');
        const srcUrl = activeAudio.currentSrc || (srcEl ? srcEl.src : '');
        if (srcUrl) {
          return { url: srcUrl, platform: 'envato' };
        }
      }
    }

    // 5. Epidemic Sound
    if (host.includes('epidemicsound.com')) {
      const cleanPath = path.replace(/\/+$/, '');
      if (/\/(?:music|sound-effects)\/tracks\/[a-fA-F0-9-]{10,}/.test(cleanPath) || /\/track\/[A-Za-z0-9_-]+/.test(cleanPath)) {
        return { url: window.location.href.split('?')[0], platform: 'epidemic' };
      }
      const audios = Array.from(document.querySelectorAll('audio'));
      const activeAudio = audios.find(a => (!a.paused || a.currentTime > 0) && (a.currentSrc || a.src));
      if (activeAudio) {
        const srcUrl = activeAudio.currentSrc || activeAudio.src;
        if (srcUrl && srcUrl.includes('epidemicsound.com')) {
          return { url: srcUrl, platform: 'epidemic' };
        }
      }
      if (window.location.search.includes('term=')) {
        return { url: window.location.href, platform: 'epidemic' };
      }
    }

    // 5B. Suno AI
    if (host.includes('suno.com') || host.includes('suno.ai')) {
      const m = path.match(/\/song\/([0-9a-f-]{8,})/i);
      if (m) {
        return { url: `https://suno.com/song/${m[1]}`, platform: 'suno' };
      }
      const audios = Array.from(document.querySelectorAll('audio'));
      const activeAudio = audios.find(a => (!a.paused || a.currentTime > 0) && (a.currentSrc || a.src));
      if (activeAudio) {
        const srcUrl = activeAudio.currentSrc || activeAudio.src;
        if (srcUrl && (srcUrl.includes('suno.ai') || srcUrl.includes('suno.com'))) {
          return { url: srcUrl, platform: 'suno' };
        }
      }
    }

    // 6. Magnific / Freepik
    if (host.includes('magnific.') || host.includes('freepik.com')) {
      return { url: window.location.href, platform: 'magnific' };
    }

    // 7. Flaticon
    if (host.includes('flaticon.com')) {
      return { url: window.location.href, platform: 'flaticon' };
    }

    // 8. Spotify
    if (host.includes('spotify.com')) {
      const cleanPath = path.replace(/\/+$/, '');
      if (/\/(?:track|playlist|album)\/[A-Za-z0-9]+/.test(cleanPath)) {
        return { url: window.location.href.split('?')[0], platform: 'spotify' };
      }
      const nowPlayingLink = document.querySelector('[data-testid="now-playing-widget"] a[href*="/track/"], [data-testid="context-item-info-title"] a[href*="/track/"]');
      if (nowPlayingLink && nowPlayingLink.getAttribute('href')) {
        return { url: new URL(nowPlayingLink.getAttribute('href'), window.location.origin).href.split('?')[0], platform: 'spotify' };
      }
    }

    return null;
  }

  let currentActiveButton = null;
  let currentActiveButtonOriginal = '';

  function formatYtSeconds(sec) {
    if (typeof sec !== 'number' || !isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function getActiveYoutubeTime() {
    const videos = Array.from(document.querySelectorAll('video.html5-main-video, ytd-reel-video-renderer[is-active] video, video'));
    const active = videos.find(v => !v.paused && v.offsetWidth > 0) || videos.find(v => v.offsetWidth > 0 && v.duration > 0) || videos[0];
    if (active && isFinite(active.currentTime)) {
      return { seconds: active.currentTime, formatted: formatYtSeconds(active.currentTime) };
    }
    return { seconds: 0, formatted: '0:00' };
  }

  // Listen for messages from popup and background service worker
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg && msg.action === 'detectCurrentMedia') {
        const detected = detectActiveMediaOnPage();
        sendResponse(detected);
        return true;
      }
      if (msg && msg.action === 'getYoutubeCurrentTime') {
        sendResponse(getActiveYoutubeTime());
        return true;
      }
      if (msg && msg.action === 'convertImageToPng') {
        const srcUrl = msg.srcUrl;
        (async () => {
          try {
            const imgs = Array.from(document.querySelectorAll('img'));
            const matchingImg = imgs.find(img => img.src === srcUrl || img.currentSrc === srcUrl);
            if (matchingImg && matchingImg.naturalWidth && matchingImg.complete) {
              const canvas = document.createElement('canvas');
              canvas.width = matchingImg.naturalWidth;
              canvas.height = matchingImg.naturalHeight;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(matchingImg, 0, 0);
              const dataUrl = canvas.toDataURL('image/png');
              if (dataUrl && dataUrl.startsWith('data:image/png')) {
                sendResponse({ dataUrl });
                return;
              }
            }
          } catch (e) {}

          try {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              try {
                const canvas = document.createElement('canvas');
                canvas.width = img.naturalWidth;
                canvas.height = img.naturalHeight;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);
                const dataUrl = canvas.toDataURL('image/png');
                sendResponse({ dataUrl });
              } catch (err) {
                sendResponse(null);
              }
            };
            img.onerror = () => sendResponse(null);
            img.src = srcUrl;
          } catch (err) {
            sendResponse(null);
          }
        })();
        return true;
      }
      if (msg && msg.action === 'downloadProgress') {
        const dlId = msg.downloadId || 'default';
        updateToast({
          downloadId: dlId,
          state: msg.state,
          progress: msg.progress,
          speed: msg.speed,
          eta: msg.eta,
          message: msg.error ? msg.error : (msg.state === 'error' ? 'Download failed' : (msg.filename ? msg.filename : (msg.state === 'processing' ? 'Processing media...' : 'Downloading...'))),
          isError: msg.state === 'error'
        });

        const btnEntry = activeButtonsByDownloadId.get(dlId);
        const btnRef = btnEntry ? btnEntry.button : currentActiveButton;
        const origHtml = btnEntry ? btnEntry.origHtml : currentActiveButtonOriginal;

        if (btnRef) {
          if (msg.state === 'complete') {
            btnRef.classList.remove('instagrab-loading');
            btnRef.classList.add('instagrab-success');
            btnRef.innerHTML = origHtml.includes('<span')
              ? `${CHECK_ICON} <span>Downloaded ✓</span>`
              : `${CHECK_ICON}`;
            setTimeout(() => {
              btnRef.classList.remove('instagrab-success');
              btnRef.innerHTML = origHtml;
            }, 3500);
            activeButtonsByDownloadId.delete(dlId);
            if (currentActiveButton === btnRef) currentActiveButton = null;
          } else if (msg.state === 'error') {
            btnRef.classList.remove('instagrab-loading');
            btnRef.innerHTML = origHtml;
            activeButtonsByDownloadId.delete(dlId);
            if (currentActiveButton === btnRef) currentActiveButton = null;
          }
        }
      }
    });
  }

  // Read user's selected preferences from extension storage (Format & Quality)
  async function getUserPreferences() {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(['pref_format', 'pref_quality'], (res) => {
          resolve({
            format_type: (res && res.pref_format) ? res.pref_format : 'video',
            quality: (res && res.pref_quality) ? res.pref_quality : 'best'
          });
        });
      } else {
        resolve({ format_type: 'video', quality: 'best' });
      }
    });
  }

  function normalizeMediaUrl(rawUrl) {
    if (!rawUrl) return rawUrl;
    try {
      let uStr = rawUrl.trim();
      if (!uStr.startsWith('http://') && !uStr.startsWith('https://')) {
        uStr = 'https://' + uStr;
      }
      const u = new URL(uStr);

      // 1. YouTube watch URLs: strip playlist and secondary params
      if (u.hostname.includes('youtube.com') || u.hostname.includes('youtu.be')) {
        if (u.pathname === '/watch' || u.pathname === '/watch_popup') {
          const v = u.searchParams.get('v');
          if (v) return `https://www.youtube.com/watch?v=${v}`;
        }
        if (u.pathname.startsWith('/shorts/')) {
          const sMatch = u.pathname.match(/\/shorts\/([A-Za-z0-9_-]+)/);
          if (sMatch) return `https://www.youtube.com/shorts/${sMatch[1]}`;
        }
        if (u.hostname.includes('youtu.be')) {
          const id = u.pathname.replace(/^\/+/, '').split('/')[0];
          if (id) return `https://www.youtube.com/watch?v=${id}`;
        }
      }

      // 2. Instagram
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

      // 3. Pinterest
      if (u.hostname.includes('pinterest.') || u.hostname.includes('pin.it')) {
        const pinMatch = u.pathname.match(/\/pin\/(\d+)/i);
        if (pinMatch) return `https://www.pinterest.com/pin/${pinMatch[1]}/`;
      }
    } catch {}
    return rawUrl;
  }

  let activePanelCleanup = null;
  let activePanelAnchorBtn = null;

  function closeDownloadSettingsPanel() {
    const existing = document.getElementById('instagrab-mini-panel');
    if (existing) existing.remove();
    if (activePanelCleanup) {
      activePanelCleanup();
      activePanelCleanup = null;
    }
    activePanelAnchorBtn = null;
  }

  function parsePanelTimestampSec(val) {
    const s = (val || '').trim();
    if (!s) return null;
    if (!/^\d+(?::\d{1,2}){0,2}(?:\.\d+)?$/.test(s)) return NaN;
    const parts = s.split(':').map(Number);
    if (parts.some(isNaN)) return NaN;
    return parts.reduce((acc, p) => acc * 60 + p, 0);
  }

  async function openDownloadSettingsPanel(url, button, label = 'Download', extraOptions = {}) {
    if (button && activePanelAnchorBtn === button && document.getElementById('instagrab-mini-panel')) {
      closeDownloadSettingsPanel();
      return;
    }
    closeDownloadSettingsPanel();

    const prefs = await getUserPreferences();
    const isAudioPlatform = url && (
      url.includes('envato.com') ||
      url.includes('audiojungle.net') ||
      url.includes('envatousercontent.com') ||
      url.includes('epidemicsound.com') ||
      url.includes('spotify.com') ||
      url.includes('suno.com') ||
      url.includes('suno.ai')
    );
    const isVisualPlatform = url && (
      url.includes('magnific.') ||
      url.includes('freepik.com') ||
      url.includes('cdnpk.net') ||
      url.includes('flaticon.com')
    );
    const isYoutube = url && (url.toLowerCase().includes('youtube.com/') || url.toLowerCase().includes('youtu.be/'));

    let selectedFormat = extraOptions.format_type || (isAudioPlatform ? 'audio' : (isVisualPlatform ? 'video' : prefs.format_type));
    let selectedQuality = extraOptions.quality || prefs.quality;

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

    const panel = document.createElement('div');
    panel.id = 'instagrab-mini-panel';
    panel.className = 'instagrab-mini-panel';
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['pref_theme'], (res) => {
        if (res && (res.pref_theme === 'light' || res.pref_theme === 'creators')) {
          panel.classList.add('instagrab-mp-light');
        }
      });
    }
    panel.innerHTML = `
      <div class="instagrab-mp-header">
        <div class="instagrab-mp-title">
          <span class="instagrab-mp-dot"></span>
          <span>InstaGrab Settings</span>
        </div>
        <button type="button" class="instagrab-mp-close" title="Close">×</button>
      </div>
      <div class="instagrab-mp-row">
        <div class="instagrab-mp-pills">
          <button type="button" class="instagrab-mp-pill" data-fmt="video">🎬 Video</button>
          <button type="button" class="instagrab-mp-pill" data-fmt="audio">🎵 Audio</button>
        </div>
      </div>
      <select class="instagrab-mp-select"></select>
      ${isYoutube ? `
        <div class="instagrab-mp-trim">
          <div class="instagrab-mp-trim-head">
            <span>✂️ Trim <span style="opacity:0.65;font-weight:500;">(MM:SS)</span></span>
            <div class="instagrab-mp-trim-meta">
              <span class="instagrab-mp-trim-dur"></span>
              <button type="button" class="instagrab-mp-trim-clear">Clear</button>
            </div>
          </div>
          <div class="instagrab-mp-trim-grid">
            <div class="instagrab-mp-trim-col">
              <label>Start</label>
              <div class="instagrab-mp-ts-wrap">
                <input type="text" class="instagrab-mp-start" placeholder="0:00" />
                <button type="button" class="instagrab-mp-now" data-target="start" title="Use current video time">Now</button>
              </div>
            </div>
            <div class="instagrab-mp-trim-col">
              <label>End</label>
              <div class="instagrab-mp-ts-wrap">
                <input type="text" class="instagrab-mp-end" placeholder="End" />
                <button type="button" class="instagrab-mp-now" data-target="end" title="Use current video time">Now</button>
              </div>
            </div>
          </div>
        </div>
      ` : ''}
      <div class="instagrab-mp-err"></div>
      <button type="button" class="instagrab-mp-dl">${DOWNLOAD_ICON} <span>Download</span></button>
    `;

    panel.addEventListener('click', (e) => e.stopPropagation());
    panel.addEventListener('mousedown', (e) => e.stopPropagation());

    const closeBtn = panel.querySelector('.instagrab-mp-close');
    const pills = Array.from(panel.querySelectorAll('.instagrab-mp-pill'));
    const qualitySelect = panel.querySelector('.instagrab-mp-select');
    const dlBtn = panel.querySelector('.instagrab-mp-dl');
    const dlBtnSpan = dlBtn.querySelector('span');
    const errEl = panel.querySelector('.instagrab-mp-err');
    const startInput = panel.querySelector('.instagrab-mp-start');
    const endInput = panel.querySelector('.instagrab-mp-end');
    const clearTrimBtn = panel.querySelector('.instagrab-mp-trim-clear');
    const durBadge = panel.querySelector('.instagrab-mp-trim-dur');
    const marks = isYoutube ? marksFor(url) : {};
    if (startInput && marks.start_time) startInput.value = marks.start_time;
    if (endInput && marks.end_time) endInput.value = marks.end_time;

    function updatePanelDuration() {
      if (!durBadge) return;
      const sSec = parsePanelTimestampSec(startInput ? startInput.value : '');
      const eSec = parsePanelTimestampSec(endInput ? endInput.value : '');
      if (sSec !== null && eSec !== null && !Number.isNaN(sSec) && !Number.isNaN(eSec) && eSec > sSec) {
        const diff = Math.round(eSec - sSec);
        const m = Math.floor(diff / 60);
        const s = diff % 60;
        durBadge.textContent = m > 0 ? `${m}m ${s}s` : `${s}s`;
        durBadge.style.display = 'inline-block';
      } else {
        durBadge.style.display = 'none';
      }
    }

    function savePrefs() {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ pref_format: selectedFormat, pref_quality: selectedQuality });
      }
    }

    function refreshQualityAndButton() {
      pills.forEach(p => {
        p.classList.toggle('active', p.dataset.fmt === selectedFormat);
      });
      const list = selectedFormat === 'audio' ? AUDIO_QUALITIES : VIDEO_QUALITIES;
      qualitySelect.innerHTML = '';
      let matched = false;
      list.forEach(q => {
        const opt = document.createElement('option');
        opt.value = q.value;
        opt.textContent = q.label;
        if (q.value === selectedQuality) {
          opt.selected = true;
          matched = true;
        }
        qualitySelect.appendChild(opt);
      });
      if (!matched) {
        selectedQuality = 'best';
        qualitySelect.value = 'best';
      }

      const hasTrim = isYoutube && ((startInput && startInput.value.trim()) || (endInput && endInput.value.trim()));
      if (hasTrim) {
        dlBtnSpan.textContent = selectedFormat === 'audio' ? 'Download Clip (MP3)' : 'Download Clip (MP4)';
      } else {
        dlBtnSpan.textContent = selectedFormat === 'audio' ? 'Download Audio (MP3)' : (label !== 'Download' ? `Download ${label}` : 'Download Video');
      }
      updatePanelDuration();
    }

    refreshQualityAndButton();

    pills.forEach(p => {
      p.addEventListener('click', () => {
        selectedFormat = p.dataset.fmt;
        selectedQuality = 'best';
        refreshQualityAndButton();
        savePrefs();
      });
    });

    qualitySelect.addEventListener('change', () => {
      selectedQuality = qualitySelect.value;
      savePrefs();
    });

    if (isYoutube) {
      panel.querySelectorAll('.instagrab-mp-now').forEach(nowBtn => {
        nowBtn.addEventListener('click', () => {
          const t = getActiveYoutubeTime().formatted;
          if (nowBtn.dataset.target === 'start' && startInput) startInput.value = t;
          if (nowBtn.dataset.target === 'end' && endInput) endInput.value = t;
          if (errEl) errEl.style.display = 'none';
          refreshQualityAndButton();
        });
      });
      if (clearTrimBtn) {
        clearTrimBtn.addEventListener('click', () => {
          if (startInput) startInput.value = '';
          if (endInput) endInput.value = '';
          if (errEl) errEl.style.display = 'none';
          refreshQualityAndButton();
        });
      }
      [startInput, endInput].forEach(inp => {
        if (inp) {
          inp.addEventListener('input', () => {
            if (errEl) errEl.style.display = 'none';
            refreshQualityAndButton();
          });
        }
      });
    }

    closeBtn.addEventListener('click', closeDownloadSettingsPanel);

    dlBtn.addEventListener('click', () => {
      const nextOptions = { ...extraOptions, format_type: selectedFormat, quality: selectedQuality, _confirmed: true };
      if (isYoutube) {
        const sRaw = startInput ? startInput.value.trim() : '';
        const eRaw = endInput ? endInput.value.trim() : '';
        const sSec = parsePanelTimestampSec(sRaw);
        const eSec = parsePanelTimestampSec(eRaw);
        if (Number.isNaN(sSec) || Number.isNaN(eSec)) {
          errEl.textContent = 'Invalid timestamp. Use SS, MM:SS, or HH:MM:SS.';
          errEl.style.display = 'block';
          return;
        }
        if (sSec !== null && eSec !== null && sSec >= eSec) {
          errEl.textContent = 'Start time must be before End time.';
          errEl.style.display = 'block';
          return;
        }
        if (sRaw) nextOptions.start_time = sRaw;
        if (eRaw) nextOptions.end_time = eRaw;
      }
      savePrefs();
      closeDownloadSettingsPanel();
      downloadMedia(url, button, label, nextOptions);
    });

    document.body.appendChild(panel);
    activePanelAnchorBtn = button || null;

    // Position panel smartly near clicked button within viewport
    const pw = panel.offsetWidth || 268;
    const ph = panel.offsetHeight || 200;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (button && button.getBoundingClientRect) {
      const rect = button.getBoundingClientRect();
      let top = rect.bottom + 8;
      if (top + ph > vh - 12) {
        top = rect.top - ph - 8;
      }
      top = Math.max(12, Math.min(vh - ph - 12, top));

      let left = rect.right - pw;
      if (left < 12) left = rect.left;
      left = Math.max(12, Math.min(vw - pw - 12, left));

      panel.style.top = `${Math.round(top)}px`;
      panel.style.left = `${Math.round(left)}px`;
    } else {
      panel.style.bottom = '24px';
      panel.style.right = '24px';
    }

    const onOutsideClick = (e) => {
      if (!panel.contains(e.target) && (!button || !button.contains(e.target))) {
        closeDownloadSettingsPanel();
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeDownloadSettingsPanel();
    };
    setTimeout(() => {
      document.addEventListener('click', onOutsideClick, true);
      document.addEventListener('keydown', onKeyDown, true);
    }, 0);
    activePanelCleanup = () => {
      document.removeEventListener('click', onOutsideClick, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }

  // Trigger download via Background Service Worker -> Browser Download Manager
  // ================= FAST SHORTCUTS: HELPERS =================
  let quickMode = null; // set only while a shortcut or Shift+click runs: { audio, panel }
  let lastMouse = null;
  let clipMarks = { id: '', start_time: '', end_time: '' };

  function youtubeId(url) {
    const m = String(url || '').match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : '';
  }

  function marksFor(url) {
    const id = youtubeId(url);
    if (!id || clipMarks.id !== id) return {};
    const out = {};
    if (clipMarks.start_time) out.start_time = clipMarks.start_time;
    if (clipMarks.end_time) out.end_time = clipMarks.end_time;
    return out;
  }

  function shortcutHint(message, isError = false) {
    updateToast({ downloadId: 'shortcut', message, state: 'complete', isError });
  }

  async function quickOptions(mode, url) {
    const soundSite = /envato|audiojungle|epidemicsound|spotify|suno\./.test(url);
    const prefs = await getUserPreferences();
    if (mode.audio || soundSite) return { format_type: 'audio', quality: prefs.format_type === 'audio' ? prefs.quality : 'best', ...marksFor(url) };
    return { format_type: 'video', quality: prefs.format_type === 'video' ? prefs.quality : 'best', ...marksFor(url) };
  }

  function markClip(which) {
    const id = youtubeId(window.location.href);
    if (clipMarks.id !== id) clipMarks = { id, start_time: '', end_time: '' };
    clipMarks[which] = getActiveYoutubeTime().formatted;
    const s = parsePanelTimestampSec(clipMarks.start_time);
    const e = parsePanelTimestampSec(clipMarks.end_time);
    if (s !== null && e !== null && s >= e) clipMarks[which === 'start_time' ? 'end_time' : 'start_time'] = ''; // the newer mark counts
    shortcutHint(`Clip ${clipMarks.start_time || 'from the start'} to ${clipMarks.end_time || 'the end'}. Alt+S grabs it`);
  }

  // Post, reel, video or pin under the mouse, on pages that show many of them
  function linkUnderMouse() {
    if (!lastMouse) return '';
    for (const el of document.elementsFromPoint(lastMouse.x, lastMouse.y)) {
      const card = el.closest('ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, yt-lockup-view-model, ytm-shorts-lockup-view-model');
      const link = el.closest('a[href]') || (card && card.querySelector('a[href*="/watch?v="], a[href*="/shorts/"]'));
      if (!link) continue;
      const url = new URL(link.getAttribute('href'), window.location.href);
      const here = window.location.hostname;
      if (here.includes('youtube.') && youtubeId(url.href)) return url.pathname === '/watch' ? `https://www.youtube.com/watch?v=${youtubeId(url.href)}` : url.origin + url.pathname;
      if (here.includes('instagram.') && /\/(p|reel|reels|tv)\/[A-Za-z0-9_-]{5,}/.test(url.pathname)) return url.origin + url.pathname;
      if (here.includes('pinterest.') && /\/pin\/\d+/.test(url.pathname)) return url.origin + url.pathname.match(/\/pin\/\d+/)[0] + '/';
    }
    return '';
  }

  // InstaGrab button of the post that is nearest to the middle of the screen
  function nearestButton() {
    const own = 'button.instagrab-ig-btn, button.instagrab-ig-reel-btn, button.instagrab-ig-story-btn';
    const mid = window.innerHeight / 2;
    return Array.from(document.querySelectorAll(own))
      .map((b) => ({ b, r: b.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.bottom > 0 && r.top < window.innerHeight)
      .sort((x, y) => Math.abs((x.r.top + x.r.bottom) / 2 - mid) - Math.abs((y.r.top + y.r.bottom) / 2 - mid))
      .map(({ b }) => b)[0] || null;
  }

  function grabNow(mode) {
    const { hostname: host, pathname: path } = window.location;
    const open = /^\/(watch|shorts\/|pin\/\d)/.test(path) || (host.includes('instagram.') && (/\/(p|reel|reels|tv)\/[A-Za-z0-9_-]{5,}/.test(path) || path.startsWith('/stories/')));
    quickMode = mode;
    try {
      const hovered = open ? '' : linkUnderMouse();
      if (hovered) { downloadMedia(hovered, null); return; }
      if (host.includes('instagram.')) {
        const btn = nearestButton();
        if (btn) { btn.click(); return; }
        if (!open) { shortcutHint('Nothing to grab here. Point the mouse at a post and press again', true); return; }
      }
      const found = detectActiveMediaOnPage();
      if (!found || !found.url) { shortcutHint('Nothing to grab here. Point the mouse at a video and press again', true); return; }
      const { url, platform, ...rest } = found;
      downloadMedia(url, null, 'Download', rest);
    } finally {
      quickMode = null; // the panel question is already answered: downloadMedia reads it before its first pause
    }
  }

  async function downloadMedia(url, button, label = 'Download', extraOptions = {}) {
    if (button && button.classList.contains('instagrab-loading')) return;
    url = normalizeMediaUrl(url);

    // Keyboard shortcut or Shift+click: no settings panel, start at once
    if (!extraOptions._confirmed && quickMode && !quickMode.panel) {
      extraOptions = { ...extraOptions, ...(await quickOptions(quickMode, url)), _confirmed: true };
    }

    if (!extraOptions._confirmed) {
      openDownloadSettingsPanel(url, button, label, extraOptions);
      return;
    }

    if (button) {
      currentActiveButton = button;
      currentActiveButtonOriginal = button.innerHTML;
      button.classList.add('instagrab-loading');
      button.innerHTML = currentActiveButtonOriginal.includes('<span') 
        ? `${SPINNER_ICON} <span>Starting...</span>` 
        : `${SPINNER_ICON}`;
    }

    const resetBtn = () => {
      if (currentActiveButton) {
        currentActiveButton.classList.remove('instagrab-loading');
        currentActiveButton.innerHTML = currentActiveButtonOriginal;
        currentActiveButton = null;
      }
    };

    try {
      const prefs = await getUserPreferences();
      const isAudioPlatform = url && (
        url.includes('envato.com') ||
        url.includes('audiojungle.net') ||
        url.includes('envatousercontent.com') ||
        url.includes('epidemicsound.com') ||
        url.includes('spotify.com')
      );
      const isVisualPlatform = url && (
        url.includes('magnific.') ||
        url.includes('freepik.com') ||
        url.includes('cdnpk.net') ||
        url.includes('flaticon.com')
      );
      const effectiveFormat = extraOptions.format_type || (isAudioPlatform ? 'audio' : (isVisualPlatform ? 'video' : prefs.format_type));
      const effectiveQuality = extraOptions.quality || prefs.quality;
      const formatLabel = label !== 'Download' ? label : (effectiveFormat === 'audio' ? 'Audio (MP3)' : (effectiveQuality === 'best' ? 'Full HD' : effectiveQuality));

      const pendingToastId = `pending_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      updateToast({
        downloadId: pendingToastId,
        message: `Starting ${formatLabel} download...`,
        progress: 5,
        state: 'starting'
      });

      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage(
          {
            action: 'download',
            url: url,
            format_type: effectiveFormat,
            quality: effectiveQuality,
            options: extraOptions
          },
          (response) => {
            if (chrome.runtime.lastError || !response) {
              resetBtn();
              updateToast({
                downloadId: pendingToastId,
                message: '⚠️ Desktop Engine is offline. Please launch InstaGrab on your PC!',
                isError: true
              });
              return;
            }

            if (response.success) {
              if (button && response.downloadId) {
                activeButtonsByDownloadId.set(response.downloadId, {
                  button,
                  origHtml: currentActiveButtonOriginal
                });
              }
              updateToast({
                downloadId: response.downloadId || pendingToastId,
                replaceId: pendingToastId,
                message: `Downloading ${formatLabel}...`,
                progress: 10,
                state: 'starting'
              });
            } else if (response.offline) {
              resetBtn();
              updateToast({
                downloadId: pendingToastId,
                message: '⚠️ Desktop Engine is offline. Please launch InstaGrab on your PC!',
                isError: true
              });
            } else {
              resetBtn();
              updateToast({
                downloadId: pendingToastId,
                message: '❌ ' + (response.error || 'Download failed'),
                isError: true
              });
            }
          }
        );
      } else {
        resetBtn();
        updateToast({
          downloadId: pendingToastId,
          message: '⚠️ Extension context error. Please reload the page.',
          isError: true
        });
      }
    } catch (err) {
      resetBtn();
      updateToast({
        message: '⚠️ Could not trigger download. Ensure InstaGrab is running.',
        isError: true
      });
    }
  }

  // Copy any image/icon URL as a pure PNG to the system clipboard
  // Direct Image Download via background service worker (High-Res Browser Fetch + Native Save)
  async function downloadImageDirectly(imageUrl, filename, button, label = 'Image') {
    if (!imageUrl || (button && button.classList.contains('instagrab-loading'))) return;
    const origHtml = button ? button.innerHTML : '';
    if (button) {
      button.classList.add('instagrab-loading');
      button.innerHTML = origHtml.includes('<span') ? `${SPINNER_ICON} <span>Downloading...</span>` : `${SPINNER_ICON}`;
    }

    const restoreBtn = (isSuccess = false) => {
      if (!button) return;
      button.classList.remove('instagrab-loading');
      if (isSuccess) {
        button.classList.add('instagrab-success');
        button.innerHTML = origHtml.includes('<span') ? `${CHECK_ICON} <span>Saved!</span>` : `${CHECK_ICON}`;
        setTimeout(() => {
          button.classList.remove('instagrab-success');
          button.innerHTML = origHtml;
        }, 3000);
      } else {
        button.innerHTML = origHtml;
      }
    };

    updateToast({
      message: `Downloading ${label}...`,
      progress: 30,
      state: 'downloading'
    });

    try {
      const res = await new Promise((resolve) => {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          chrome.runtime.sendMessage({
            action: 'directDownloadImage',
            url: imageUrl,
            filename: filename
          }, resolve);
        } else {
          resolve({ success: false, error: 'Extension runtime unavailable' });
        }
      });

      if (res && res.success) {
        restoreBtn(true);
        updateToast({
          message: `✓ Saved to Downloads folder!`,
          progress: 100,
          state: 'complete'
        });
      } else {
        console.warn('[InstaGrab] directDownloadImage error, falling back:', res && res.error);
        restoreBtn(false);
        updateToast({
          message: '❌ ' + ((res && res.error) || 'Download failed'),
          isError: true
        });
      }
    } catch (err) {
      console.warn('[InstaGrab] directDownloadImage exception:', err);
      restoreBtn(false);
      updateToast({
        message: '❌ Could not download: ' + (err.message || 'Permission denied'),
        isError: true
      });
    }
  }

  async function copyImageAsPngToClipboard(imageUrl, button) {
    if (!imageUrl || (button && button.classList.contains('instagrab-loading'))) return;
    const origHtml = button ? button.innerHTML : '';
    if (button) {
      button.classList.add('instagrab-loading');
      button.innerHTML = origHtml.includes('<span') ? `${SPINNER_ICON} <span>Copying...</span>` : `${SPINNER_ICON}`;
    }

    const restoreBtn = (isSuccess = false) => {
      if (!button) return;
      button.classList.remove('instagrab-loading');
      if (isSuccess) {
        button.classList.add('instagrab-success');
        button.innerHTML = origHtml.includes('<span') ? `${CHECK_ICON} <span>Copied!</span>` : `${CHECK_ICON}`;
        setTimeout(() => {
          button.classList.remove('instagrab-success');
          button.innerHTML = origHtml;
        }, 2500);
      } else {
        button.innerHTML = origHtml;
      }
    };

    try {
      updateToast({
        message: 'Converting & copying PNG to clipboard...',
        progress: 45,
        state: 'processing'
      });

      const dataUrl = await new Promise((resolve, reject) => {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          chrome.runtime.sendMessage({ action: 'fetchPngDataUrl', url: imageUrl }, (res) => {
            if (chrome.runtime.lastError || !res || !res.success || !res.dataUrl) {
              reject(new Error((res && res.error) || 'Failed to fetch PNG'));
            } else {
              resolve(res.dataUrl);
            }
          });
        } else {
          reject(new Error('Extension runtime unavailable'));
        }
      });

      const resp = await fetch(dataUrl);
      const pngBlob = await resp.blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);

      restoreBtn(true);
      updateToast({
        message: '✓ Crisp PNG copied to clipboard!',
        progress: 100,
        state: 'complete'
      });
    } catch (err) {
      console.warn('[InstaGrab] Copy PNG error:', err);
      restoreBtn(false);
      updateToast({
        message: '❌ Could not copy PNG to clipboard: ' + (err.message || 'Permission denied'),
        isError: true
      });
    }
  }

  // ================= PINTEREST MODULE =================
  function scanPinterest() {
    const pinMatch = window.location.pathname.match(/\/pin\/(\d+)/i);

    // 1. Opened Pin Closeup (Top Action Bar next to Save)
    if (pinMatch || document.querySelector('div[role="dialog"]') || window.location.pathname.includes('/pin/')) {
      const pinId = pinMatch ? pinMatch[1] : '';
      const pinUrl = pinId ? `https://www.pinterest.com/pin/${pinId}/` : window.location.href;

      // 1A. Top Action Row (Single native button next to Red Save Button)
      let hasTopBtn = !!document.getElementById('instagrab-pin-top-btn');
      if (!hasTopBtn) {
        const allButtons = Array.from(document.querySelectorAll('button, div[role="button"]'));
        const saveBtn = allButtons.find(b => {
          const txt = (b.textContent || '').trim();
          return (txt === 'Save' || txt === 'सहेजें' || txt === 'Enregistrer' || txt === 'Guardar') && b.offsetWidth > 20;
        }) || document.querySelector(
          'button[data-test-id="PinBetterSaveCanvas"], div[data-test-id="PinBetterSaveCanvas"], button[data-test-id="official-board-pin-save-button"], [data-test-id="closeup-action-bar"] button'
        );

        if (saveBtn && saveBtn.parentNode) {
          const topBtn = document.createElement('button');
          topBtn.id = 'instagrab-pin-top-btn';
          topBtn.type = 'button';
          topBtn.className = 'instagrab-opened-top-btn';
          topBtn.innerHTML = `${DOWNLOAD_ICON} <span>Download</span>`;
          topBtn.title = 'Download video/image to browser with InstaGrab';
          topBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            downloadMedia(pinUrl, topBtn, 'Download');
          });

          saveBtn.parentNode.insertBefore(topBtn, saveBtn);
          hasTopBtn = true;
        }
      }

      // If top action button exists, remove any description-area duplicate to guarantee strictly ONE button
      if (hasTopBtn) {
        const oldWrap = document.querySelector('.instagrab-opened-wrap');
        if (oldWrap) oldWrap.remove();
      } else {
        // Fallback only if Save button wasn't found
        const existingWrap = document.querySelector('.instagrab-opened-wrap');
        if (!existingWrap || existingWrap.dataset.pinUrl !== pinUrl) {
          if (existingWrap) existingWrap.remove();

          const titleEl = document.querySelector('[data-test-id="pin-title"], h1[data-test-id="pin-title"], [data-test-id="closeup-title"], h1');
          const descEl = document.querySelector('[data-test-id="truncated-description"], [data-test-id="closeup-description"], [data-test-id="pin-description"], [data-test-id="user-story-description"]');
          const targetEl = titleEl || descEl;

          if (targetEl && targetEl.parentNode) {
            const wrap = document.createElement('div');
            wrap.className = 'instagrab-opened-wrap';
            wrap.dataset.pinUrl = pinUrl;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'instagrab-opened-btn';
            btn.innerHTML = `${DOWNLOAD_ICON} <span>Download</span>`;
            btn.title = 'Download video/image to browser with InstaGrab';
            btn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              downloadMedia(pinUrl, btn, 'Download');
            });

            wrap.appendChild(btn);
            targetEl.parentNode.insertBefore(wrap, targetEl.nextSibling);
          }
        }
      }
    }

    // 2. Feed Grid Pins (Red Hover-Only Circular Icon-Only Button)
    const pinCards = document.querySelectorAll('[data-test-id="pin"], [data-test-id="pinWrapper"], div[data-grid-item="true"], div.Pin, a[href*="/pin/"]');
    pinCards.forEach((card) => {
      if (card.dataset.instagrabInjected) return;
      if (card.closest('[data-test-id="closeup-stage"]') || card.closest('div[role="dialog"]')) return;

      const anchor = card.tagName === 'A' && card.href.includes('/pin/')
        ? card
        : card.querySelector('a[href*="/pin/"]');

      if (!anchor || !anchor.href) return;
      const match = anchor.href.match(/https?:\/\/[^/]*pinterest\.[a-z.]+\/pin\/(\d+)/i);
      if (!match) return;

      const pinUrl = `https://www.pinterest.com/pin/${match[1]}/`;
      card.dataset.instagrabInjected = 'true';

      const style = window.getComputedStyle(card);
      if (style.position === 'static') card.classList.add('instagrab-pin-container');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'instagrab-pin-btn';
      btn.innerHTML = DOWNLOAD_ICON;
      btn.title = 'Download to browser with InstaGrab';

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        downloadMedia(pinUrl, btn);
      });

      card.appendChild(btn);
    });
  }

  // ================= YOUTUBE MODULE =================
  function scanYouTube() {
    const isWatch = window.location.pathname === '/watch';
    const isShorts = window.location.pathname.startsWith('/shorts/');

    // 1. YouTube Watch Page Action Bar
    if (isWatch) {
      const actionsContainer = document.querySelector('ytd-watch-metadata #actions, #actions #top-level-buttons-computed, ytd-menu-renderer#top-level-buttons-computed');
      if (actionsContainer && !document.getElementById('instagrab-yt-btn')) {
        const btn = document.createElement('button');
        btn.id = 'instagrab-yt-btn';
        btn.type = 'button';
        btn.className = 'instagrab-yt-btn';
        btn.innerHTML = `${DOWNLOAD_ICON} <span>InstaGrab</span>`;
        btn.title = 'Download video/audio to browser with InstaGrab';

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          downloadMedia(window.location.href, btn, 'InstaGrab');
        });

        actionsContainer.insertBefore(btn, actionsContainer.firstChild);
      }
    }

    // 2. YouTube Shorts Vertical Action Bar
    if (isShorts) {
      // New Shorts layout (Dec 2026): <reel-action-bar-view-model>. Older layout: ytd-reel-video-renderer #actions.
      // Never use a bare "#actions": the hidden normal video page has one too, a button in there is invisible.
      const newColumns = Array.from(document.querySelectorAll('reel-action-bar-view-model'));
      const activeReel = document.querySelector('ytd-reel-video-renderer[is-active]') || document.querySelector('ytd-reel-video-renderer');
      const actionColumns = newColumns.length > 0
        ? newColumns
        : (activeReel ? Array.from(activeReel.querySelectorAll('#actions-inner, #actions')) : []);

      actionColumns.forEach((actionColumn) => {
        if (actionColumn.querySelector('.instagrab-yt-short-wrap')) return;

        const likeEl = actionColumn.querySelector('like-button-view-model, ytd-like-button-renderer, #like-button') || actionColumn.firstElementChild;
        if (!likeEl) return;

        const wrap = document.createElement('div');
        wrap.className = 'instagrab-yt-short-wrap';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'instagrab-yt-short-btn';
        btn.innerHTML = DOWNLOAD_ICON;
        btn.title = 'Download Short to browser with InstaGrab';

        const label = document.createElement('span');
        label.className = 'instagrab-yt-short-label';
        label.textContent = 'Download';

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          downloadMedia(window.location.href, btn);
        });

        wrap.appendChild(btn);
        wrap.appendChild(label);

        if (likeEl.parentElement === actionColumn) {
          actionColumn.insertBefore(wrap, likeEl);
        } else {
          actionColumn.insertBefore(wrap, actionColumn.firstChild);
        }
      });
    }
  }

  // ================= INSTAGRAM MODULE =================
  function scanInstagram() {
    // 1. Instagram Feed / Post Action Rows
    const postActionBars = document.querySelectorAll('section > div:has(svg), article section');
    postActionBars.forEach((bar) => {
      if (bar.dataset.instagrabInjected) return;
      const bookmarkSvg = bar.querySelector('svg[aria-label*="Save"], svg[aria-label*="Bookmark"], svg[aria-label*="सुरक्षित"]');
      if (bookmarkSvg) {
        bar.dataset.instagrabInjected = 'true';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'instagrab-ig-btn';
        btn.innerHTML = DOWNLOAD_ICON;
        btn.title = 'Download to browser with InstaGrab';
        // Keeps Instagram's "Collections" list closed: it opens when the mouse is over anything beside the Save flag
        btn.addEventListener('mouseover', (e) => e.stopPropagation());

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const container = bar.closest('article') || bar.closest('section') || bar.parentElement;
          const targetUrl = getInstagramPostUrl(container, btn);
          const directMediaUrl = findInstagramMediaUrl(container);
          const igMeta = extractInstagramMetadata(container);
          const opts = { ...igMeta };
          if (directMediaUrl) opts.direct_media_url = directMediaUrl;
          downloadMedia(targetUrl, btn, 'Download', opts);
        });

        const bookmarkContainer = bookmarkSvg.closest('div[role="button"]') || bookmarkSvg.parentElement;
        if (bookmarkContainer && bookmarkContainer.parentNode) {
          bookmarkContainer.parentNode.insertBefore(btn, bookmarkContainer);
          // Only button and Save flag in this box: put them side by side with a gap, else the button sits on top of the flag
          if (bookmarkContainer.parentNode.childElementCount === 2) {
            bookmarkContainer.parentNode.classList.add('instagrab-ig-slot');
          }
        } else {
          bar.appendChild(btn);
        }
      }
    });

    // 2. Instagram Reels Action Stack
    const reelsContainers = document.querySelectorAll('div[role="dialog"] section, div:has(> svg[aria-label*="Like"])');
    reelsContainers.forEach((stack) => {
      if (stack.dataset.instagrabInjected) return;
      if (window.location.pathname.includes('/reels/') || window.location.pathname.includes('/reel/')) {
        const bookmark = stack.querySelector('svg[aria-label*="Save"], svg[aria-label*="Bookmark"]');
        if (bookmark) {
          stack.dataset.instagrabInjected = 'true';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'instagrab-ig-reel-btn';
          btn.innerHTML = DOWNLOAD_ICON;
          btn.title = 'Download Reel to browser with InstaGrab';

          btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const reelContainer = stack.closest('div[role="dialog"]') || stack.closest('article') || stack.closest('section') || stack.parentElement?.parentElement || document;
            const targetUrl = getInstagramPostUrl(reelContainer, btn);
            const directMediaUrl = findInstagramMediaUrl(reelContainer);
            const igMeta = extractInstagramMetadata(reelContainer);
            const opts = { ...igMeta };
            if (directMediaUrl) opts.direct_media_url = directMediaUrl;
            downloadMedia(targetUrl, btn, 'Download', opts);
          });

          const bookmarkBtn = bookmark.closest('div[role="button"]') || bookmark.parentElement;
          if (bookmarkBtn && bookmarkBtn.parentNode) {
            bookmarkBtn.parentNode.insertBefore(btn, bookmarkBtn);
          }
        }
      }
    });

    // 2b. Reels feed (/reels/<id>/, layout Dec 2026): upright column with Like, Comment, Share, Save beside each video
    if (window.location.pathname.startsWith('/reels/')) {
      document.querySelectorAll('svg[aria-label="Like"], svg[aria-label="Unlike"]').forEach((like) => {
        let column = like.parentElement;
        for (let i = 0; i < 9 && column; i++, column = column.parentElement) {
          if (column.childElementCount >= 4 && column.querySelector('svg[aria-label="Comment"]')) break;
        }
        if (!column || column.offsetWidth > 120 || column.childElementCount < 4 || column.querySelector('.instagrab-ig-feed-btn')) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'instagrab-ig-reel-btn instagrab-ig-feed-btn';
        btn.innerHTML = DOWNLOAD_ICON;
        btn.title = 'Download Reel to browser with InstaGrab';
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const scope = column.parentElement?.parentElement?.parentElement || column.parentElement;
          const directMediaUrl = findInstagramMediaUrl(scope);
          const opts = { ...extractInstagramMetadata(scope) };
          if (directMediaUrl) opts.direct_media_url = directMediaUrl;
          downloadMedia(getInstagramPostUrl(scope, btn), btn, 'Download', opts);
        });
        column.insertBefore(btn, column.firstElementChild);
      });
    }

    // 3. Instagram Stories & Highlights Viewer
    if (window.location.pathname.includes('/stories/') || window.location.pathname.startsWith('/s/')) {
      const closeBtn = document.querySelector('svg[aria-label*="Close"], svg[aria-label*="बंद करें"]')?.closest('button, div[role="button"]');
      const moreBtn = document.querySelector('svg[aria-label*="More options"], svg[aria-label*="विकल्प"], svg[aria-label*="Options"]')?.closest('button, div[role="button"]');
      const muteBtn = document.querySelector('svg[aria-label*="Audio"], svg[aria-label*="Mute"], svg[aria-label*="Unmute"]')?.closest('button, div[role="button"]');
      const storyHeader = document.querySelector('section header, div[role="dialog"] header, header:has(svg)');
      const targetContainer = (closeBtn?.parentNode) || (moreBtn?.parentNode) || (muteBtn?.parentNode) || storyHeader;

      if (targetContainer && !document.getElementById('instagrab-ig-story-btn')) {
        const btn = document.createElement('button');
        btn.id = 'instagrab-ig-story-btn';
        btn.type = 'button';
        btn.className = 'instagrab-ig-story-btn';
        btn.innerHTML = DOWNLOAD_ICON;
        btn.title = 'Download Story / Highlight with InstaGrab';

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const storyContainer = document.querySelector('section[role="region"]') || document.querySelector('div[role="dialog"]') || document;
          const directMediaUrl = findInstagramMediaUrl(storyContainer);
          const igMeta = extractInstagramMetadata(storyContainer);
          const opts = { ...igMeta };
          if (directMediaUrl) opts.direct_media_url = directMediaUrl;
          downloadMedia(window.location.href, btn, 'Download', opts);
        });

        if (closeBtn && closeBtn.parentNode) {
          closeBtn.parentNode.insertBefore(btn, closeBtn);
        } else if (moreBtn && moreBtn.parentNode) {
          moreBtn.parentNode.insertBefore(btn, moreBtn);
        } else {
          targetContainer.appendChild(btn);
        }
      }
    }
  }

  // ================= ENVATO AUDIO & SFX MODULE =================
  // Helper: Resolve the un-watermarked Play Button <audio data-testid="audio-element"> stream URL
  // (https://public-assets.content-platform.envatousercontent.com/.../preview.mp3)
  // rather than the "Download preview" link (audio-previews.elements.envatousercontent.com).
  function resolveEnvatoPlayButtonUrl(scopeEl, fallbackItemUrl, titleText) {
    try {
      const audioEl = scopeEl
        ? (scopeEl.tagName === 'AUDIO' ? scopeEl : scopeEl.querySelector('audio[data-testid="audio-element"], audio'))
        : document.querySelector('audio[data-testid="audio-element"], audio');
      if (audioEl) {
        const sources = Array.from(audioEl.querySelectorAll('source'));
        const mp3Source = sources.find(s => (s.type === 'audio/mpeg' || (s.src && s.src.includes('.mp3'))) && s.src && s.src.includes('public-assets.content-platform.envatousercontent.com'))
          || sources.find(s => s.src && s.src.includes('public-assets.content-platform.envatousercontent.com'));
        const rawSrc = (mp3Source && mp3Source.src) || (audioEl.currentSrc && audioEl.currentSrc.includes('public-assets.content-platform.envatousercontent.com') ? audioEl.currentSrc : '');
        if (rawSrc) {
          const u = new URL(rawSrc);
          if (titleText) u.searchParams.set('instagrab_title', titleText.trim());
          return u.href;
        }
      }
    } catch (_) {}
    return fallbackItemUrl;
  }

  function scanEnvato() {
    // 1. Track Rows on Envato Elements Music & Sound Effects listings
    const titleLinks = document.querySelectorAll('a[data-testid="title-link"]');
    titleLinks.forEach((link) => {
      const href = link.getAttribute('href');
      if (!href) return;

      // Locate the enclosing track row container that holds both the title link and item-actions / waveform
      let row = link.parentElement;
      for (let i = 0; i < 6 && row; i++) {
        if (row.querySelector('[data-testid="item-actions"]') || row.querySelector('[data-testid="audio-waveform"]')) {
          break;
        }
        row = row.parentElement;
      }
      if (!row || row.dataset.instagrabInjected) return;
      row.dataset.instagrabInjected = 'true';

      const itemUrl = new URL(href, window.location.origin).href;
      const rowTitle = (link.textContent || '').trim();
      const actionsArea = row.querySelector('[data-testid="item-actions"]')?.firstElementChild || row.querySelector('[data-testid="item-actions"]');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'instagrab-envato-row-btn';
      btn.innerHTML = `${DOWNLOAD_ICON} <span>MP3</span>`;
      btn.title = 'Download Play Button Audio (MP3) with InstaGrab';

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const targetUrl = resolveEnvatoPlayButtonUrl(row, itemUrl, rowTitle);
        downloadMedia(targetUrl, btn, 'MP3');
      });

      if (actionsArea) {
        actionsArea.insertBefore(btn, actionsArea.firstChild);
      } else {
        link.parentElement?.appendChild(btn);
      }
    });

    // 2. Single Audio / SFX Item Detail Page on Envato Elements or AudioJungle
    const cleanPath = window.location.pathname.replace(/\/+$/, '');
    const isItemPage = (
      (/[a-zA-Z0-9-]+-[A-Za-z0-9]{6,10}$/.test(cleanPath) && !cleanPath.endsWith('/sound-effects') && !cleanPath.endsWith('/royalty-free-music')) ||
      /\/item\/[^/]+\/\d+/.test(cleanPath)
    );
    const hasAudioOnPage = !!(document.querySelector('audio') || document.querySelector('[data-testid="audio-waveform"]'));

    if (isItemPage && hasAudioOnPage && !document.getElementById('instagrab-envato-item-btn')) {
      const h1 = document.querySelector('h1');
      if (h1 && h1.parentElement) {
        const btn = document.createElement('button');
        btn.id = 'instagrab-envato-item-btn';
        btn.type = 'button';
        btn.className = 'instagrab-envato-item-btn';
        btn.innerHTML = `${DOWNLOAD_ICON} <span>Download Audio (MP3)</span>`;
        btn.title = 'Download Play Button Audio (MP3) with InstaGrab';

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const currentTitle = document.querySelector('h1')?.textContent?.trim() || '';
          const firstAudio = document.querySelector('audio[data-testid="audio-element"]');
          const pageUrl = window.location.href.split('?')[0];
          const targetUrl = resolveEnvatoPlayButtonUrl(firstAudio, pageUrl, currentTitle);
          downloadMedia(targetUrl, btn, 'Download Audio (MP3)');
        });

        h1.parentElement.appendChild(btn);
      }
    }
  }

  // ================= EPIDEMIC SOUND MODULE =================
  function resolveEpidemicRowTargetUrl(row) {
    try {
      // 1. Check for direct track link inside row
      const trackLink = row.querySelector('a[href*="/music/tracks/"], a[href*="/sound-effects/tracks/"], a[href*="/track/"]');
      if (trackLink && trackLink.getAttribute('href')) {
        return new URL(trackLink.getAttribute('href'), window.location.origin).href;
      }

      // 2. Extract track title from row (<img alt="Title"> or title text element)
      let title = '';
      const imgWithAlt = row.querySelector('img[alt]');
      if (imgWithAlt && imgWithAlt.getAttribute('alt')) {
        const altVal = imgWithAlt.getAttribute('alt').trim();
        if (altVal && altVal.toLowerCase() !== 'cover' && altVal.toLowerCase() !== 'waveform') {
          title = altVal;
        }
      }
      if (!title) {
        const textEls = Array.from(row.querySelectorAll('[class*="Title"], [class*="title"], [class*="_text_"], a, span, p'));
        for (const el of textEls) {
          const t = (el.textContent || '').trim();
          if (t && t.length >= 2 && t.length <= 90 && !/^\d{2}:\d{2}/.test(t) && !/^(MP3|Download|Like|Share|Similar)$/i.test(t)) {
            title = t;
            break;
          }
        }
      }

      // 3. If this row is currently playing (has Pause button) or is the bottom player bar, check active <audio>
      const isPlayingRow = !!row.querySelector('button[aria-label*="Pause"], [aria-label*="Pause"]');
      const isBottomBar = row.tagName === 'FOOTER' || row.closest('footer') || (row.getBoundingClientRect && row.getBoundingClientRect().top > window.innerHeight - 120);
      if (isPlayingRow || isBottomBar) {
        const audios = Array.from(document.querySelectorAll('audio'));
        const activeAudio = audios.find(a => (a.currentSrc || a.src) && (a.currentSrc || a.src).includes('epidemicsound.com'));
        if (activeAudio) {
          const audioSrc = activeAudio.currentSrc || activeAudio.src;
          const u = new URL(audioSrc);
          if (title) u.searchParams.set('instagrab_title', title);
          return u.href;
        }
      }

      // 4. Construct search/title lookup URL resolved by local-helper via /json/search/sfx/ or /json/search/tracks/
      if (title) {
        const isSfx = window.location.pathname.includes('sound-effects') ? '1' : '0';
        const basePath = window.location.pathname.includes('sound-effects') ? '/sound-effects/search' : '/music/search';
        return `https://www.epidemicsound.com${basePath}?term=${encodeURIComponent(title)}&instagrab_title=${encodeURIComponent(title)}&instagrab_sfx=${isSfx}`;
      }
    } catch (_) {}
    return window.location.href;
  }

  function injectEpidemicRowButton(row, insertBeforeEl) {
    if (!row || row.dataset.instagrabInjected) return;
    row.dataset.instagrabInjected = 'true';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'instagrab-epidemic-row-btn';
    btn.innerHTML = `${DOWNLOAD_ICON} <span>MP3</span>`;
    btn.title = 'Download 320kbps MP3 Audio / SFX with InstaGrab';

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const targetUrl = resolveEpidemicRowTargetUrl(row);
      downloadMedia(targetUrl, btn, 'MP3');
    });

    if (insertBeforeEl && insertBeforeEl.parentElement) {
      insertBeforeEl.parentElement.insertBefore(btn, insertBeforeEl);
    } else {
      const actionBtn = row.querySelector('button[aria-label*="Download"], button[title*="Download"], button[aria-label*="Like"], button[aria-label*="Add"], button[aria-label*="More"]');
      if (actionBtn && actionBtn.parentElement) {
        actionBtn.parentElement.insertBefore(btn, actionBtn);
      } else {
        row.appendChild(btn);
      }
    }
  }

  function scanEpidemic() {
    // 1A. Scan all native Download buttons on list/carousel/search rows & bottom player bar
    // (Covers /sound-effects/search?term=pop, /music/search, category carousels, and sticky player)
    const nativeDlBtns = document.querySelectorAll('button[aria-label="Download"], button[aria-label*="Download"], a[aria-label="Download"]');
    nativeDlBtns.forEach((dlBtn) => {
      if (dlBtn.classList.contains('instagrab-epidemic-row-btn') || dlBtn.classList.contains('instagrab-epidemic-item-btn')) return;

      // Walk up to find the enclosing track row or player bar container
      let row = dlBtn.closest('[class*="TrackRow"], [role="row"], li, footer');
      if (!row) {
        let curr = dlBtn.parentElement;
        for (let i = 0; i < 6 && curr && curr !== document.body; i++) {
          if (
            curr.querySelector('img[alt]') ||
            curr.querySelector('button[aria-label*="Play"], button[aria-label*="Pause"]') ||
            curr.querySelector('a[href*="/track"]')
          ) {
            row = curr;
            break;
          }
          curr = curr.parentElement;
        }
      }
      if (!row) row = dlBtn.parentElement?.parentElement || dlBtn.parentElement;
      if (!row || row.dataset.instagrabInjected) return;

      injectEpidemicRowButton(row, dlBtn);
    });

    // 1B. Scan any track links that didn't have a native Download button
    const trackLinks = document.querySelectorAll('a[href*="/music/tracks/"], a[href*="/sound-effects/tracks/"], a[href*="/track/"]');
    trackLinks.forEach((link) => {
      const href = link.getAttribute('href');
      if (!href) return;
      const row = link.closest('[class*="TrackRow"], [role="row"], li') || link.parentElement?.parentElement;
      if (!row || row.dataset.instagrabInjected) return;
      injectEpidemicRowButton(row, null);
    });

    // 2. Single Track Detail Page on Epidemic Sound
    const cleanPath = window.location.pathname.replace(/\/+$/, '');
    const isTrackPage = (
      /\/(?:music|sound-effects)\/tracks\/[a-fA-F0-9-]{10,}/.test(cleanPath) ||
      /\/track\/[A-Za-z0-9_-]+/.test(cleanPath)
    );

    if (isTrackPage && !document.getElementById('instagrab-epidemic-item-btn')) {
      const h1 = document.querySelector('h1');
      if (h1 && h1.parentElement) {
        const btn = document.createElement('button');
        btn.id = 'instagrab-epidemic-item-btn';
        btn.type = 'button';
        btn.className = 'instagrab-epidemic-item-btn';
        btn.innerHTML = `${DOWNLOAD_ICON} <span>Download Audio (MP3)</span>`;
        btn.title = 'Download 320kbps MP3 with InstaGrab';

        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          downloadMedia(window.location.href.split('?')[0], btn, 'Download Audio (MP3)');
        });

        h1.parentElement.appendChild(btn);
      }
    }
  }

  // ================= MAGNIFIC / FREEPIK MODULE =================
  // Supports:
  // - Search/Grid/Carousel Cards: Direct Preview download (as-is), Video + Video Thumbnail download, Icon PNG + Copy
  // - Opened Detail Modal / Single Page: Full Size (HD 2000px) download, Copy as PNG, Full Video MP4 + HD Thumbnail
  function getMagnificFullImageUrl(imgEl, fallbackUrl) {
    let bestUrl = fallbackUrl || '';
    if (imgEl) {
      const srcset = imgEl.getAttribute('srcset') || '';
      if (srcset) {
        let maxW = 0;
        srcset.split(',').forEach(part => {
          const tokens = part.trim().split(/\s+/);
          if (tokens[0]) {
            const wMatch = (tokens[1] || '').match(/(\d+)w/);
            const w = wMatch ? parseInt(wMatch[1], 10) : 0;
            if (w >= maxW) {
              maxW = w;
              bestUrl = tokens[0];
            }
          }
        });
      }
      if (!bestUrl) {
        bestUrl = imgEl.currentSrc || imgEl.src || '';
      }
    }
    if (bestUrl && bestUrl.includes('img.freepik.com')) {
      try {
        const u = new URL(bestUrl);
        if (!u.searchParams.has('token') && !u.searchParams.has('hmac')) {
          return `${u.origin}${u.pathname}?w=2000`;
        }
      } catch (_) {}
    }
    if (bestUrl && bestUrl.includes('cdn-icons-png.freepik.com')) {
      bestUrl = bestUrl.replace(/\/(?:128|256)\//, '/512/');
    }
    return bestUrl;
  }

  function buildMagnificActionUrl({ pageUrl, mediaUrl, mode, type, title }) {
    try {
      const u = new URL(pageUrl || window.location.href, window.location.origin);
      if (mediaUrl) u.searchParams.set('instagrab_media', mediaUrl);
      if (mode) u.searchParams.set('instagrab_mode', mode);
      if (type) u.searchParams.set('instagrab_type', type);
      if (title) u.searchParams.set('instagrab_title', title.slice(0, 100));
      return u.href;
    } catch (_) {
      return mediaUrl || pageUrl || window.location.href;
    }
  }

  // Detects and injects Download + Copy buttons on Freepik / Magnific Expanded Image Views
  function scanMagnificExpandedView() {
    // 1. Find the main expanded image (largest visible image on screen not in carousels/grids)
    const imgs = Array.from(document.querySelectorAll('img')).filter(img => {
      const src = img.currentSrc || img.src || '';
      if (!src) return false;
      if (src.includes('avatar') || src.includes('profile') || src.includes('logo') || src.includes('icon')) return false;
      if (img.closest('.instagrab-ignore') || img.closest('.instagrab-card-bar')) return false;
      if (img.closest('[class*="carousel" i], [class*="similar" i], [class*="related" i], [class*="more-from" i], div.showcase__item')) return false;

      const rect = img.getBoundingClientRect();
      const naturalW = img.naturalWidth || 0;
      const naturalH = img.naturalHeight || 0;
      return (rect.width >= 220 && rect.height >= 220) || (naturalW >= 300 && naturalH >= 300);
    });

    if (imgs.length === 0) return;

    imgs.sort((a, b) => {
      const rA = a.getBoundingClientRect();
      const rB = b.getBoundingClientRect();
      return (rB.width * rB.height) - (rA.width * rA.height);
    });

    const mainImg = imgs[0];
    const mainSrc = mainImg.currentSrc || mainImg.src || '';
    if (!mainSrc) return;

    const fullImgUrl = getMagnificFullImageUrl(mainImg, mainSrc);
    const titleEl = document.querySelector('h1') || document.querySelector('[class*="title" i], [data-cy*="title" i]');
    const rawTitle = (titleEl?.textContent || mainImg.alt || document.title || 'Freepik Media').trim();
    const cleanTitle = rawTitle.replace(/[<>:"/\\|?*]/g, '_').slice(0, 80) || 'Freepik_Image';
    const filename = `${cleanTitle}.png`;

    // A. Inject Floating Pill Bar in Top-Right Corner of the Expanded Image Card
    const imgContainer = mainImg.closest('div[class*="preview" i], div[class*="card" i], div[class*="image" i], div[class*="modal" i], div[class*="dialog" i], figure') || mainImg.parentElement;
    if (imgContainer) {
      if (window.getComputedStyle(imgContainer).position === 'static') {
        imgContainer.style.position = 'relative';
      }

      if (!imgContainer.querySelector('.instagrab-expanded-overlay-bar') || imgContainer.dataset.instagrabMediaKey !== mainSrc) {
        imgContainer.dataset.instagrabMediaKey = mainSrc;
        const oldBar = imgContainer.querySelector('.instagrab-expanded-overlay-bar');
        if (oldBar) oldBar.remove();

        const floatBar = document.createElement('div');
        floatBar.className = 'instagrab-expanded-overlay-bar';

        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'instagrab-magnific-detail-btn';
        dlBtn.innerHTML = `${DOWNLOAD_ICON} <span>Download HD</span>`;
        dlBtn.title = 'Download Full Resolution HD Image (PNG)';
        dlBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          downloadImageDirectly(fullImgUrl, filename, dlBtn, 'Full HD Image');
        });
        floatBar.appendChild(dlBtn);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'instagrab-magnific-detail-btn secondary';
        copyBtn.innerHTML = `${COPY_ICON} <span>Copy PNG</span>`;
        copyBtn.title = 'Copy crisp transparent PNG to clipboard';
        copyBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          copyImageAsPngToClipboard(fullImgUrl, copyBtn);
        });
        floatBar.appendChild(copyBtn);

        imgContainer.appendChild(floatBar);
      }
    }

    // B. Inject Action Buttons near "Remove background", "Resize", "Variations" row
    const actionButtons = Array.from(document.querySelectorAll('button, a, div[role="button"]'));
    const rmBgBtn = actionButtons.find(b => {
      const txt = (b.textContent || '').trim().toLowerCase();
      return (txt.includes('remove background') || txt.includes('variations') || txt.includes('resize')) && !b.classList.contains('instagrab-magnific-row-btn');
    });

    if (rmBgBtn && rmBgBtn.parentElement && !rmBgBtn.parentElement.querySelector('.instagrab-magnific-row-btn')) {
      const rowContainer = rmBgBtn.parentElement;

      const dlRowBtn = document.createElement('button');
      dlRowBtn.type = 'button';
      dlRowBtn.className = 'instagrab-magnific-row-btn';
      dlRowBtn.innerHTML = `${DOWNLOAD_ICON} <span>Download HD</span>`;
      dlRowBtn.title = 'Download Full Resolution Image';
      dlRowBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        downloadImageDirectly(fullImgUrl, filename, dlRowBtn, 'Full HD Image');
      });

      const copyRowBtn = document.createElement('button');
      copyRowBtn.type = 'button';
      copyRowBtn.className = 'instagrab-magnific-row-btn secondary';
      copyRowBtn.innerHTML = `${COPY_ICON} <span>Copy PNG</span>`;
      copyRowBtn.title = 'Copy to Clipboard as PNG';
      copyRowBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        copyImageAsPngToClipboard(fullImgUrl, copyRowBtn);
      });

      rowContainer.appendChild(dlRowBtn);
      rowContainer.appendChild(copyRowBtn);
    }

    // C. Inject Buttons in the Right Sidebar (near "Get Premium" or author)
    const premiumBtn = actionButtons.find(b => {
      const txt = (b.textContent || '').trim().toLowerCase();
      return (txt.includes('get premium') || txt === 'download' || txt.startsWith('download ')) &&
             !b.classList.contains('instagrab-magnific-detail-btn') &&
             !b.classList.contains('instagrab-magnific-sidebar-btn');
    });

    if (premiumBtn && premiumBtn.parentElement && !premiumBtn.parentElement.querySelector('.instagrab-magnific-sidebar-bar')) {
      const sideContainer = premiumBtn.parentElement;
      const sideBar = document.createElement('div');
      sideBar.className = 'instagrab-magnific-sidebar-bar';

      const sideDlBtn = document.createElement('button');
      sideDlBtn.type = 'button';
      sideDlBtn.className = 'instagrab-magnific-sidebar-btn';
      sideDlBtn.innerHTML = `${DOWNLOAD_ICON} <span>Download Full Size (HD)</span>`;
      sideDlBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        downloadImageDirectly(fullImgUrl, filename, sideDlBtn, 'Full Size HD');
      });
      sideBar.appendChild(sideDlBtn);

      const sideCopyBtn = document.createElement('button');
      sideCopyBtn.type = 'button';
      sideCopyBtn.className = 'instagrab-magnific-sidebar-btn secondary';
      sideCopyBtn.innerHTML = `${COPY_ICON} <span>Copy as PNG</span>`;
      sideCopyBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        copyImageAsPngToClipboard(fullImgUrl, sideCopyBtn);
      });
      sideBar.appendChild(sideCopyBtn);

      sideContainer.insertBefore(sideBar, premiumBtn.nextSibling);
    }
  }

  function scanMagnific() {
    scanMagnificExpandedView();
    const path = window.location.pathname.replace(/\/+$/, '');
    const isSingleItemPage = (
      path.endsWith('.htm') ||
      /\/(?:free|premium)-(?:photo|vector|psd|video|ai-image|icon)\//.test(path) ||
      /\/(?:icon|animated-icon|video)\//.test(path)
    );

    // Detect opened detail modal / drawer on search page or single item page
    const detailModal = document.querySelector(
      'aside[data-cy="resource-detail"], [data-cy="resource-detail-modal"], div[role="dialog"]:has(img[src*="freepik.com"]), div[role="dialog"]:has(video), aside:has(img[src*="img.freepik.com"]), aside:has(video)'
    );
    const detailRoot = detailModal || (isSingleItemPage ? document.querySelector('main') || document.body : null);

    // 1. Opened Item View (Detail Modal or Single Item Page) -> FULL SIZE Download
    if (detailRoot) {
      const videoEl = detailRoot.querySelector('video');
      const allImgs = Array.from(detailRoot.querySelectorAll('img')).filter(img => {
        const src = img.currentSrc || img.src || '';
        if (!src || src.includes('avatar') || src.includes('profile') || src.includes('logo')) return false;
        if (img.closest('.instagrab-card-bar')) return false;
        const rect = img.getBoundingClientRect();
        return rect.width >= 140 || img.naturalWidth >= 200 || src.includes('img.freepik.com') || src.includes('cdn-icons-png');
      });
      const mainImg = allImgs[0] || null;
      const mainSrc = videoEl
        ? (videoEl.currentSrc || videoEl.src || videoEl.querySelector('source')?.src || '')
        : (mainImg ? (mainImg.currentSrc || mainImg.src || '') : '');

      if (mainSrc || isSingleItemPage) {
        const existingBar = detailRoot.querySelector('.instagrab-magnific-detail-bar');
        if (!existingBar || existingBar.dataset.mediaKey !== mainSrc) {
          if (existingBar) existingBar.remove();

          const titleEl = detailRoot.querySelector('h1') || document.querySelector('h1');
          const titleText = (titleEl?.textContent || mainImg?.alt || document.title || 'Magnific Media').trim();
          const isVideoItem = !!videoEl || /\/(?:free|premium)-video\//.test(path) || /\/video\//.test(path);
          const isIconItem = (mainSrc && mainSrc.includes('cdn-icons-png')) || /\/(?:free-)?icon\//.test(path);

          const bar = document.createElement('div');
          bar.className = 'instagrab-magnific-detail-bar';
          bar.dataset.mediaKey = mainSrc;

          if (isVideoItem) {
            const rawVidUrl = mainSrc ? mainSrc.replace('/small.mp4', '/large.mp4').replace('/medium.mp4', '/large.mp4') : '';
            const rawThumbUrl = (videoEl && videoEl.poster) || (mainImg ? getMagnificFullImageUrl(mainImg, mainImg.src) : '');

            const vidBtn = document.createElement('button');
            vidBtn.type = 'button';
            vidBtn.className = 'instagrab-magnific-detail-btn';
            vidBtn.innerHTML = `${DOWNLOAD_ICON} <span>Download Full Video (MP4)</span>`;
            vidBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              const targetUrl = buildMagnificActionUrl({
                pageUrl: window.location.href,
                mediaUrl: rawVidUrl,
                mode: 'full',
                type: 'video',
                title: titleText
              });
              downloadMedia(targetUrl, vidBtn, 'Full Video (MP4)', { quality: 'best' });
            });
            bar.appendChild(vidBtn);

            if (rawThumbUrl) {
              const thumbBtn = document.createElement('button');
              thumbBtn.type = 'button';
              thumbBtn.className = 'instagrab-magnific-detail-btn secondary';
              thumbBtn.innerHTML = `${DOWNLOAD_ICON} <span>Download Video Thumbnail (HD)</span>`;
              thumbBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const targetUrl = buildMagnificActionUrl({
                  pageUrl: window.location.href,
                  mediaUrl: rawThumbUrl,
                  mode: 'full',
                  type: 'thumbnail',
                  title: titleText
                });
                downloadMedia(targetUrl, thumbBtn, 'Video Thumbnail', { quality: 'best' });
              });
              bar.appendChild(thumbBtn);
            }
          } else {
            const fullImgUrl = getMagnificFullImageUrl(mainImg, mainSrc);

            const dlBtn = document.createElement('button');
            dlBtn.type = 'button';
            dlBtn.className = 'instagrab-magnific-detail-btn';
            dlBtn.innerHTML = `${DOWNLOAD_ICON} <span>${isIconItem ? 'Download Icon (512px PNG)' : 'Download Full Size (HD)'}</span>`;
            dlBtn.title = 'Download full-resolution image with InstaGrab';
            dlBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              const safeName = `${titleText.replace(/[<>:"/\\|?*]/g, '_').slice(0, 80)}.png`;
              downloadImageDirectly(fullImgUrl, safeName, dlBtn, isIconItem ? 'Icon PNG' : 'Full Size HD');
            });
            bar.appendChild(dlBtn);

            if (fullImgUrl) {
              const copyBtn = document.createElement('button');
              copyBtn.type = 'button';
              copyBtn.className = 'instagrab-magnific-detail-btn secondary';
              copyBtn.innerHTML = `${COPY_ICON} <span>Copy as PNG</span>`;
              copyBtn.title = 'Copy high-res PNG directly to clipboard';
              copyBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                copyImageAsPngToClipboard(fullImgUrl, copyBtn);
              });
              bar.appendChild(copyBtn);
            }
          }

          if (titleEl && titleEl.parentElement) {
            titleEl.parentElement.insertBefore(bar, titleEl.nextSibling);
          } else if (mainImg && mainImg.parentElement) {
            mainImg.parentElement.appendChild(bar);
          } else {
            detailRoot.prepend(bar);
          }
        }
      }
    }

    // 2. Search / Carousel / Grid Cards -> Direct PREVIEW Download (as-is) without opening
    const cardCandidates = document.querySelectorAll(
      'figure, [data-cy*="resource-thumbnail"], div.showcase__item, a[href*=".htm"], a[href*="/free-"], a[href*="/premium-"], a[href*="/icon/"], a[href*="/video/"]'
    );

    cardCandidates.forEach((el) => {
      if (detailModal && detailModal.contains(el)) return;

      const card = el.tagName === 'A' ? (el.closest('figure, [data-cy*="resource-thumbnail"], div.showcase__item, li') || el.parentElement || el) : el;
      if (!card || card.dataset.instagrabInjected) return;

      const videoEl = card.querySelector('video');
      const imgEl = card.querySelector('img');
      if (!videoEl && !imgEl) return;

      // Skip tiny UI icons/avatars
      const imgSrc = imgEl ? (imgEl.currentSrc || imgEl.src || imgEl.getAttribute('data-src') || '') : '';
      if (!videoEl && (!imgSrc || imgSrc.includes('avatar') || imgSrc.includes('profile'))) return;

      card.dataset.instagrabInjected = 'true';
      const style = window.getComputedStyle(card);
      if (style.position === 'static') card.classList.add('instagrab-rel-card');

      const linkEl = card.tagName === 'A' ? card : card.querySelector('a[href]');
      const itemPageUrl = (linkEl && linkEl.href) ? linkEl.href : window.location.href;
      const cardTitle = (imgEl?.alt || linkEl?.getAttribute('title') || linkEl?.textContent || 'Magnific Preview').trim();

      const isVideoCard = !!videoEl || /\/(?:free|premium)-video\//.test(itemPageUrl) || /\/video\//.test(itemPageUrl);
      const isIconCard = imgSrc.includes('cdn-icons-png') || /\/(?:free-)?icon\//.test(itemPageUrl);

      const bar = document.createElement('div');
      bar.className = 'instagrab-card-bar';

      if (isVideoCard) {
        // Video Button + Video Thumbnail Button
        const vidBtn = document.createElement('button');
        vidBtn.type = 'button';
        vidBtn.className = 'instagrab-card-pill';
        vidBtn.innerHTML = `${DOWNLOAD_ICON} <span>Video</span>`;
        vidBtn.title = 'Download Video (MP4)';
        vidBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const vEl = card.querySelector('video');
          const vSrc = vEl ? (vEl.currentSrc || vEl.src || vEl.querySelector('source')?.src || '') : '';
          const targetUrl = buildMagnificActionUrl({
            pageUrl: itemPageUrl,
            mediaUrl: vSrc,
            mode: 'preview',
            type: 'video',
            title: cardTitle
          });
          downloadMedia(targetUrl, vidBtn, 'Video (MP4)', { quality: 'best' });
        });
        bar.appendChild(vidBtn);

        const thumbBtn = document.createElement('button');
        thumbBtn.type = 'button';
        thumbBtn.className = 'instagrab-card-pill secondary';
        thumbBtn.innerHTML = `${DOWNLOAD_ICON} <span>Thumb</span>`;
        thumbBtn.title = 'Download Video Thumbnail Image';
        thumbBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const vEl = card.querySelector('video');
          const iEl = card.querySelector('img');
          const tSrc = (vEl && vEl.poster) || (iEl && (iEl.currentSrc || iEl.src)) || imgSrc;
          const targetUrl = buildMagnificActionUrl({
            pageUrl: itemPageUrl,
            mediaUrl: tSrc,
            mode: 'preview',
            type: 'thumbnail',
            title: cardTitle
          });
          downloadMedia(targetUrl, thumbBtn, 'Thumbnail', { quality: '720p' });
        });
        bar.appendChild(thumbBtn);
      } else if (isIconCard) {
        // Icon PNG Download + Copy PNG
        const iconPngUrl = imgSrc.replace(/\/(?:128|256)\//, '/512/');
        const pngBtn = document.createElement('button');
        pngBtn.type = 'button';
        pngBtn.className = 'instagrab-card-pill';
        pngBtn.innerHTML = `${DOWNLOAD_ICON} <span>PNG</span>`;
        pngBtn.title = 'Download Icon as 512px PNG';
        pngBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const targetUrl = buildMagnificActionUrl({
            pageUrl: itemPageUrl,
            mediaUrl: iconPngUrl,
            mode: 'full',
            type: 'icon',
            title: cardTitle
          });
          downloadMedia(targetUrl, pngBtn, 'Icon PNG', { quality: 'best' });
        });
        bar.appendChild(pngBtn);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'instagrab-card-pill secondary';
        copyBtn.innerHTML = `${COPY_ICON} <span>Copy</span>`;
        copyBtn.title = 'Copy Icon as PNG to Clipboard';
        copyBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          copyImageAsPngToClipboard(iconPngUrl, copyBtn);
        });
        bar.appendChild(copyBtn);
      } else {
        // Standard Image / Vector / AI-Image Card -> Download Preview as-is!
        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.className = 'instagrab-card-pill';
        prevBtn.innerHTML = `${DOWNLOAD_ICON} <span>Preview</span>`;
        prevBtn.title = 'Download Preview Image as-is (Open image to download Full Size HD)';
        prevBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const currentImg = card.querySelector('img');
          const previewSrc = (currentImg && (currentImg.currentSrc || currentImg.src)) || imgSrc;
          const safeName = `${cardTitle.replace(/[<>:"/\\|?*]/g, '_').slice(0, 60)}_preview.png`;
          downloadImageDirectly(previewSrc, safeName, prevBtn, 'Preview Image');
        });
        bar.appendChild(prevBtn);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'instagrab-card-pill secondary';
        copyBtn.innerHTML = `${COPY_ICON} <span>Copy</span>`;
        copyBtn.title = 'Copy Preview Image as PNG to Clipboard';
        copyBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const currentImg = card.querySelector('img');
          const previewSrc = (currentImg && (currentImg.currentSrc || currentImg.src)) || imgSrc;
          copyImageAsPngToClipboard(previewSrc, copyBtn);
        });
        bar.appendChild(copyBtn);
      }

      card.appendChild(bar);
    });
  }

  // ================= FLATICON MODULE =================
  // Supports:
  // - Search & Pack Grid Cards (https://www.flaticon.com/search?word=fail): 512px PNG Download + 512px PNG Copy to Clipboard
  // - Opened Icon Detail Page / Modal: 512px PNG Download + 512px PNG Copy to Clipboard
  function upgradeFlaticonTo512(rawImgSrc, linkHref) {
    if (rawImgSrc && rawImgSrc.includes('cdn-icons-png.flaticon.com')) {
      return rawImgSrc.split('?')[0].replace(/\/(?:64|128|256)\//, '/512/');
    }
    const source = linkHref || rawImgSrc || '';
    const m = source.match(/_(\d+)(?:\.htm)?(?:[/?#]|$)/) || source.match(/\/(\d+)\.png/);
    if (m && m[1]) {
      const iconId = m[1];
      const folder = iconId.length > 3 ? iconId.slice(0, -3) : '0';
      return `https://cdn-icons-png.flaticon.com/512/${folder}/${iconId}.png`;
    }
    return rawImgSrc || '';
  }

  function scanFlaticon() {
    // 1. Search / Pack Grid Icon Cards (e.g. https://www.flaticon.com/search?word=fail)
    const iconCards = document.querySelectorAll('li.icon--item, div.icon--holder, a.view.link-icon-detail, a[href*="/free-icon/"], a[href*="/free-animated-icon/"]');
    iconCards.forEach((el) => {
      const card = el.closest('li.icon--item, div.icon--holder') || (el.tagName === 'A' ? el.parentElement : el);
      if (!card || card.dataset.instagrabInjected) return;

      // Skip tiny variant thumbnails (e.g. left-side style strip on icon detail page)
      const rect = card.getBoundingClientRect();
      if (rect.width < 84 || rect.height < 84) return;

      const imgEl = card.querySelector('img');
      const linkEl = card.tagName === 'A' ? card : card.querySelector('a[href*="/free-icon/"], a[href*="/free-animated-icon/"], a[href]');
      if (!imgEl && !linkEl) return;

      const rawSrc = imgEl ? (imgEl.currentSrc || imgEl.src || imgEl.getAttribute('data-src') || '') : '';
      const linkHref = linkEl ? linkEl.href : window.location.href;
      const png512Url = upgradeFlaticonTo512(rawSrc, linkHref);
      if (!png512Url) return;

      card.dataset.instagrabInjected = 'true';
      const style = window.getComputedStyle(card);
      if (style.position === 'static') card.classList.add('instagrab-rel-card');

      const iconTitle = (imgEl?.alt || linkEl?.getAttribute('title') || 'Flaticon Icon').replace(/\s+free\s+icon$/i, '').trim();

      const bar = document.createElement('div');
      bar.className = 'instagrab-flaticon-bar';

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'instagrab-flaticon-mini-btn';
      dlBtn.innerHTML = DOWNLOAD_ICON;
      dlBtn.title = 'Download 512px Transparent PNG';
      dlBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const u = new URL(linkHref || window.location.href, window.location.origin);
        u.searchParams.set('instagrab_media', png512Url);
        u.searchParams.set('instagrab_title', iconTitle);
        downloadMedia(u.href, dlBtn, '512px PNG', { quality: 'best' });
      });
      bar.appendChild(dlBtn);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'instagrab-flaticon-mini-btn secondary';
      copyBtn.innerHTML = COPY_ICON;
      copyBtn.title = 'Copy 512px Transparent PNG to Clipboard';
      copyBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        copyImageAsPngToClipboard(png512Url, copyBtn);
      });
      bar.appendChild(copyBtn);

      card.appendChild(bar);
    });

    // 2. Opened Icon Detail Page / Modal (/free-icon/...)
    const path = window.location.pathname;
    if (/\/(?:free-icon|free-animated-icon|icon)\/[^/]+/.test(path)) {
      const detailImg = document.querySelector('img[src*="cdn-icons-png.flaticon.com/512/"], div.detail img[src*="cdn-icons-png.flaticon.com"], section img[src*="cdn-icons-png.flaticon.com"]');
      const png512Url = upgradeFlaticonTo512(detailImg?.src || '', window.location.href);
      if (png512Url && !document.getElementById('instagrab-flaticon-detail-bar')) {
        const h1 = document.querySelector('h1');
        const titleText = (h1?.textContent || detailImg?.alt || 'Flaticon Icon').trim();

        const bar = document.createElement('div');
        bar.id = 'instagrab-flaticon-detail-bar';
        bar.className = 'instagrab-magnific-detail-bar';

        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'instagrab-magnific-detail-btn';
        dlBtn.innerHTML = `${DOWNLOAD_ICON} <span>Download PNG (512px)</span>`;
        dlBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const u = new URL(window.location.href);
          u.searchParams.set('instagrab_media', png512Url);
          u.searchParams.set('instagrab_title', titleText);
          downloadMedia(u.href, dlBtn, '512px PNG', { quality: 'best' });
        });
        bar.appendChild(dlBtn);

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'instagrab-magnific-detail-btn secondary';
        copyBtn.innerHTML = `${COPY_ICON} <span>Copy PNG</span>`;
        copyBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          copyImageAsPngToClipboard(png512Url, copyBtn);
        });
        bar.appendChild(copyBtn);

        const previewBox = detailImg
          ? (detailImg.closest('.detail__preview, .main-icon-wrapper, [class*="preview" i]') || detailImg.parentElement)
          : null;

        if (previewBox) {
          if (window.getComputedStyle(previewBox).position === 'static') {
            previewBox.style.position = 'relative';
          }
          bar.classList.add('instagrab-flaticon-floating');
          previewBox.appendChild(bar);
        } else if (h1 && h1.parentElement) {
          h1.parentElement.insertBefore(bar, h1.nextSibling);
        }
      }
    }
  }

  // ================= SPOTIFY MODULE =================
  // Supports:
  // - Single Track MP3 download on every track row ([data-testid="tracklist-row"]), single track page, and bottom player bar
  // - Bulk Playlist / Album download (.ZIP or individual MP3s) on /playlist/<id> and /album/<id>
  function scanSpotify() {
    const cleanPath = window.location.pathname.replace(/\/+$/, '');
    const spMatch = cleanPath.match(/\/(?:intl-[a-zA-Z-]+\/)?(track|playlist|album)\/([A-Za-z0-9]+)/);
    const pageType = spMatch ? spMatch[1] : null;
    const pageId = spMatch ? spMatch[2] : null;
    const canonicalPageUrl = (pageType && pageId) ? `https://open.spotify.com/${pageType}/${pageId}` : window.location.href.split('?')[0];

    // 1. Main Action Bar on Playlist, Album, or Single Track Page
    const actionBar = document.querySelector('[data-testid="action-bar-row"]');
    if (actionBar && pageType && pageId) {
      const existingBar = document.getElementById('instagrab-spotify-action-wrap');
      if (!existingBar || existingBar.dataset.pageUrl !== canonicalPageUrl) {
        if (existingBar) existingBar.remove();

        const wrap = document.createElement('div');
        wrap.id = 'instagrab-spotify-action-wrap';
        wrap.className = 'instagrab-spotify-action-wrap';
        wrap.dataset.pageUrl = canonicalPageUrl;

        if (pageType === 'playlist' || pageType === 'album') {
          const labelNoun = pageType === 'album' ? 'Album' : 'Playlist';

          const zipBtn = document.createElement('button');
          zipBtn.type = 'button';
          zipBtn.className = 'instagrab-spotify-main-btn';
          zipBtn.innerHTML = `${DOWNLOAD_ICON} <span>Download ${labelNoun} (.ZIP)</span>`;
          zipBtn.title = `Bulk download entire Spotify ${labelNoun.toLowerCase()} as a .ZIP of 320kbps MP3s`;
          zipBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            downloadMedia(canonicalPageUrl, zipBtn, `${labelNoun} (.ZIP)`, { format_type: 'audio', as_zip: true });
          });
          wrap.appendChild(zipBtn);

          const multiBtn = document.createElement('button');
          multiBtn.type = 'button';
          multiBtn.className = 'instagrab-spotify-main-btn secondary';
          multiBtn.innerHTML = `${DOWNLOAD_ICON} <span>All MP3s</span>`;
          multiBtn.title = `Download all tracks in ${labelNoun.toLowerCase()} one by one as MP3s`;
          multiBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            downloadMedia(canonicalPageUrl, multiBtn, `All ${labelNoun} MP3s`, { format_type: 'audio', as_zip: false });
          });
          wrap.appendChild(multiBtn);
        } else if (pageType === 'track') {
          const trackBtn = document.createElement('button');
          trackBtn.type = 'button';
          trackBtn.className = 'instagrab-spotify-main-btn';
          trackBtn.innerHTML = `${DOWNLOAD_ICON} <span>Download Track (MP3)</span>`;
          trackBtn.title = 'Download 320kbps MP3 with InstaGrab';
          trackBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            downloadMedia(canonicalPageUrl, trackBtn, 'Spotify MP3', { format_type: 'audio' });
          });
          wrap.appendChild(trackBtn);
        }

        actionBar.appendChild(wrap);
      }
    }

    // 2. Individual Track Rows ([data-testid="tracklist-row"])
    const rows = document.querySelectorAll('[data-testid="tracklist-row"]');
    rows.forEach((row, rowIdx) => {
      if (row.dataset.instagrabInjected) return;
      row.dataset.instagrabInjected = 'true';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'instagrab-spotify-row-btn';
      btn.innerHTML = `${DOWNLOAD_ICON} <span>MP3</span>`;
      btn.title = 'Download this track as 320kbps MP3';

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const trackLink = row.querySelector('a[href*="/track/"]');
        if (trackLink && trackLink.getAttribute('href')) {
          const m = trackLink.getAttribute('href').match(/\/track\/([A-Za-z0-9]+)/);
          if (m && m[1]) {
            downloadMedia(`https://open.spotify.com/track/${m[1]}`, btn, 'Track MP3', { format_type: 'audio' });
            return;
          }
        }
        // Fallback for album rows without explicit <a href="/track/...">: use 1-based item_index on the album/playlist URL
        downloadMedia(canonicalPageUrl, btn, `Track #${rowIdx + 1} MP3`, { format_type: 'audio', item_index: rowIdx + 1, as_zip: false });
      });

      const moreBtn = row.querySelector('button[data-testid="more-button"], button[aria-label*="More"]');
      if (moreBtn && moreBtn.parentElement) {
        moreBtn.parentElement.insertBefore(btn, moreBtn);
      } else {
        row.appendChild(btn);
      }
    });

    // 3. Bottom Now-Playing Bar ([data-testid="now-playing-widget"])
    const nowPlaying = document.querySelector('[data-testid="now-playing-widget"]');
    if (nowPlaying && !document.getElementById('instagrab-spotify-now-btn')) {
      const btn = document.createElement('button');
      btn.id = 'instagrab-spotify-now-btn';
      btn.type = 'button';
      btn.className = 'instagrab-spotify-row-btn';
      btn.innerHTML = `${DOWNLOAD_ICON} <span>MP3</span>`;
      btn.title = 'Download currently playing track as MP3';

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const npLink = nowPlaying.querySelector('a[href*="/track/"]');
        if (npLink && npLink.getAttribute('href')) {
          const m = npLink.getAttribute('href').match(/\/track\/([A-Za-z0-9]+)/);
          if (m && m[1]) {
            downloadMedia(`https://open.spotify.com/track/${m[1]}`, btn, 'Now Playing MP3', { format_type: 'audio' });
            return;
          }
        }
        downloadMedia(canonicalPageUrl, btn, 'Spotify MP3', { format_type: 'audio' });
      });

      nowPlaying.appendChild(btn);
    }
  }

  // ================= CANVA BACKGROUND REMOVER MODULE =================
  // Enables 1-click "Copy Image" as transparent PNG to clipboard on Canva's background remover tool,
  // without needing to download files to disk or battle non-copyable overlays.

  function extractCanvaCutoutCandidates(container) {
    const roots = [];
    if (container && container !== document.body) roots.push(container);
    roots.push(document.body);

    const candidates = [];
    const seen = new Set();

    for (const root of roots) {
      // 1. Check for canvas elements
      const canvases = Array.from(root.querySelectorAll('canvas')).filter(c => {
        const rect = c.getBoundingClientRect();
        return (c.width > 50 && c.height > 50) && (rect.width > 50 && rect.height > 50);
      });
      canvases.sort((a, b) => (b.width * b.height) - (a.width * a.height));
      for (const c of canvases) {
        if (!seen.has(c)) {
          seen.add(c);
          candidates.push({ type: 'canvas', element: c });
        }
      }

      // 2. Check for img elements
      const imgs = Array.from(root.querySelectorAll('img')).filter(img => {
        const src = img.currentSrc || img.src || '';
        if (!src || src.startsWith('data:image/svg')) return false;
        if (src.includes('logo') || src.includes('avatar') || src.includes('icon') || src.includes('brand') || src.includes('checker')) return false;
        const rect = img.getBoundingClientRect();
        const w = img.naturalWidth || rect.width || img.width || 0;
        const h = img.naturalHeight || rect.height || img.height || 0;
        return (w > 80 && h > 80) || src.startsWith('blob:') || src.startsWith('data:');
      });
      imgs.sort((a, b) => {
        const aBlob = (a.src || '').startsWith('blob:') || (a.src || '').startsWith('data:');
        const bBlob = (b.src || '').startsWith('blob:') || (b.src || '').startsWith('data:');
        if (aBlob && !bBlob) return -1;
        if (!aBlob && bBlob) return 1;
        const aArea = (a.naturalWidth || a.width || 0) * (a.naturalHeight || a.height || 0);
        const bArea = (b.naturalWidth || b.width || 0) * (b.naturalHeight || b.height || 0);
        return bArea - aArea;
      });
      for (const img of imgs) {
        if (!seen.has(img)) {
          seen.add(img);
          candidates.push({ type: 'img', element: img, url: img.currentSrc || img.src });
        }
      }

      // 3. Check for background-image
      const bgEls = Array.from(root.querySelectorAll('div, section, span')).filter(el => {
        const rect = el.getBoundingClientRect();
        if (rect.width < 80 || rect.height < 80) return false;
        const bg = window.getComputedStyle(el).backgroundImage;
        return bg && bg.startsWith('url(') && !bg.includes('logo') && !bg.includes('icon') && !bg.includes('data:image/svg');
      });
      for (const el of bgEls) {
        const match = window.getComputedStyle(el).backgroundImage.match(/url\(['"]?(.*?)['"]?\)/);
        if (match && match[1] && !seen.has(el)) {
          seen.add(el);
          candidates.push({ type: 'bg', element: el, url: match[1] });
        }
      }

      // 4. Check for <a> or download link
      const dlLinks = Array.from(root.querySelectorAll('a[download], a[href^="blob:"], a[href^="data:"]'));
      for (const link of dlLinks) {
        if (link.href && !seen.has(link)) {
          seen.add(link);
          candidates.push({ type: 'link', element: link, url: link.href });
        }
      }
    }

    return candidates;
  }

  function extractCanvaCutout(container) {
    const candidates = extractCanvaCutoutCandidates(container);
    return candidates.length > 0 ? candidates[0] : null;
  }

  async function resolveCandidateToPngBlob(candidate) {
    if (!candidate) return null;
    let pngBlob = null;

    // 1. Try canvas.toBlob()
    if (candidate.type === 'canvas' && candidate.element) {
      try {
        pngBlob = await new Promise((resolve) => {
          candidate.element.toBlob(resolve, 'image/png');
        });
        if (pngBlob && pngBlob.size > 200) return pngBlob;
        pngBlob = null;
      } catch (_) {}
    }

    // 2. Directly fetch blob: or data: URL without canvas tainting
    const targetUrl = candidate.url || (candidate.element && (candidate.element.currentSrc || candidate.element.src));
    if (!pngBlob && targetUrl && (targetUrl.startsWith('blob:') || targetUrl.startsWith('data:'))) {
      try {
        const res = await fetch(targetUrl);
        const rawBlob = await res.blob();
        if (rawBlob.type === 'image/png' && rawBlob.size > 200) {
          return rawBlob;
        }
        if (rawBlob.size > 200) {
          const bmp = await createImageBitmap(rawBlob);
          const off = document.createElement('canvas');
          off.width = bmp.width;
          off.height = bmp.height;
          const ctx = off.getContext('2d');
          ctx.drawImage(bmp, 0, 0);
          pngBlob = await new Promise((resolve) => off.toBlob(resolve, 'image/png'));
          if (pngBlob && pngBlob.size > 200) return pngBlob;
          pngBlob = null;
        }
      } catch (_) {}
    }

    // 3. If http(s): URL, fetch via background worker to bypass CORS entirely
    if (!pngBlob && targetUrl && targetUrl.startsWith('http')) {
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          chrome.runtime.sendMessage({ action: 'fetchPngDataUrl', url: targetUrl }, (res) => {
            if (chrome.runtime.lastError || !res || !res.success || !res.dataUrl) {
              reject(new Error((res && res.error) || 'Failed to fetch image'));
            } else {
              resolve(res.dataUrl);
            }
          });
        });
        const res = await fetch(dataUrl);
        pngBlob = await res.blob();
        if (pngBlob && pngBlob.size > 200) return pngBlob;
        pngBlob = null;
      } catch (_) {}
    }

    // 4. Fallback: Draw to offscreen canvas if image is complete and same-origin/safe
    if (!pngBlob && candidate.type === 'img' && candidate.element) {
      const img = candidate.element;
      if (img.complete && (img.naturalWidth || img.width)) {
        try {
          const off = document.createElement('canvas');
          const w = img.naturalWidth || img.width || 800;
          const h = img.naturalHeight || img.height || 800;
          off.width = w;
          off.height = h;
          const ctx = off.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          pngBlob = await new Promise((resolve) => off.toBlob(resolve, 'image/png'));
          if (pngBlob && pngBlob.size > 200) return pngBlob;
        } catch (_) {}
      }
    }

    return null;
  }

  async function copyCanvaCutoutToClipboard(cutoutInfo, button, dlBtn) {
    if (button && button.classList.contains('instagrab-loading')) return;
    const origHtml = button ? button.innerHTML : '';
    if (button) {
      button.classList.add('instagrab-loading');
      button.innerHTML = `${SPINNER_ICON} <span>Copying...</span>`;
    }

    const restoreBtn = (isSuccess) => {
      if (!button) return;
      button.classList.remove('instagrab-loading');
      if (isSuccess) {
        button.classList.add('instagrab-success');
        button.innerHTML = `${CHECK_ICON} <span>Copied!</span>`;
        setTimeout(() => {
          button.classList.remove('instagrab-success');
          button.innerHTML = origHtml;
        }, 2500);
      } else {
        button.innerHTML = origHtml;
      }
    };

    try {
      updateToast({
        message: 'Converting cutout to crisp PNG...',
        progress: 35,
        state: 'processing'
      });

      let pngBlob = null;
      const modalRoot = (dlBtn && (dlBtn.closest('[role="dialog"]') || dlBtn.closest('div[class*="modal" i]') || dlBtn.closest('section'))) || document.body;
      const candidates = [];
      if (cutoutInfo) candidates.push(cutoutInfo);
      for (const c of extractCanvaCutoutCandidates(modalRoot)) {
        if (!cutoutInfo || c.element !== cutoutInfo.element) {
          candidates.push(c);
        }
      }

      for (const cand of candidates) {
        pngBlob = await resolveCandidateToPngBlob(cand);
        if (pngBlob) break;
      }

      // Final fallback: If dlBtn exists, intercept Canva's async programmatic anchor click (wait up to 2.5s)
      if (!pngBlob && dlBtn) {
        const capturedUrl = await new Promise((resolve) => {
          let done = false;
          const origClick = HTMLAnchorElement.prototype.click;
          const finish = (url) => {
            if (done) return;
            done = true;
            HTMLAnchorElement.prototype.click = origClick;
            resolve(url || null);
          };
          HTMLAnchorElement.prototype.click = function () {
            if (this.href && (this.href.startsWith('blob:') || this.href.startsWith('data:') || this.href.includes('.png'))) {
              finish(this.href);
              return;
            }
            return origClick.apply(this, arguments);
          };
          setTimeout(() => finish(null), 2500);
          try {
            dlBtn.click();
          } catch (_) {
            finish(null);
          }
        });

        if (capturedUrl) {
          try {
            const res = await fetch(capturedUrl);
            pngBlob = await res.blob();
          } catch (_) {}
        }
      }

      if (!pngBlob) {
        throw new Error('Unable to capture cutout image data.');
      }

      // Ensure blob is genuine image/png for ClipboardItem
      if (pngBlob.type !== 'image/png') {
        const bmp = await createImageBitmap(pngBlob);
        const off = document.createElement('canvas');
        off.width = bmp.width;
        off.height = bmp.height;
        const ctx = off.getContext('2d');
        ctx.drawImage(bmp, 0, 0);
        pngBlob = await new Promise((resolve) => off.toBlob(resolve, 'image/png'));
      }

      updateToast({
        message: 'Writing transparent PNG to clipboard...',
        progress: 85,
        state: 'processing'
      });

      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': pngBlob })
      ]);

      restoreBtn(true);
      updateToast({
        message: '✓ Transparent PNG copied to clipboard!',
        progress: 100,
        state: 'complete'
      });
    } catch (err) {
      console.warn('[InstaGrab] Canva copy error:', err);
      restoreBtn(false);
      updateToast({
        message: '❌ Failed to copy PNG: ' + (err.message || 'Permission denied'),
        isError: true
      });
    }
  }

  // Handle pasting image from clipboard directly into Canva
  async function handleCanvaPaste(container, button) {
    if (button && button.classList.contains('instagrab-loading')) return;
    const origHtml = button ? button.innerHTML : '';
    if (button) {
      button.classList.add('instagrab-loading');
      button.innerHTML = `${SPINNER_ICON} <span>Pasting...</span>`;
    }

    const restore = (isSuccess, msg) => {
      if (button) {
        button.classList.remove('instagrab-loading');
        if (isSuccess) {
          button.classList.add('instagrab-success');
          button.innerHTML = `${CHECK_ICON} <span>Pasted!</span>`;
          setTimeout(() => {
            button.classList.remove('instagrab-success');
            button.innerHTML = origHtml;
          }, 2500);
        } else {
          button.innerHTML = origHtml;
        }
      }
      if (msg) {
        updateToast({
          message: msg,
          isError: !isSuccess,
          state: isSuccess ? 'complete' : 'error',
          progress: isSuccess ? 100 : 0
        });
      }
    };

    try {
      updateToast({
        message: 'Reading image from clipboard...',
        progress: 30,
        state: 'processing'
      });

      let imageBlob = null;

      // 1. Read from Async Clipboard API
      if (navigator.clipboard && navigator.clipboard.read) {
        try {
          const items = await navigator.clipboard.read();
          for (const item of items) {
            const imgType = item.types.find(t => t.startsWith('image/'));
            if (imgType) {
              imageBlob = await item.getType(imgType);
              break;
            }
          }
        } catch (clipErr) {
          console.warn('[InstaGrab] navigator.clipboard.read warning:', clipErr);
        }
      }

      if (!imageBlob) {
        restore(false, '⚠️ No image found in clipboard! Copy an image first, then click Paste.');
        return;
      }

      const ext = imageBlob.type === 'image/jpeg' ? 'jpg' : (imageBlob.type === 'image/webp' ? 'webp' : 'png');
      const file = new File([imageBlob], `pasted_image_${Date.now()}.${ext}`, {
        type: imageBlob.type || 'image/png',
        lastModified: Date.now()
      });

      const dt = new DataTransfer();
      dt.items.add(file);

      // Method A: Feed directly to Canva input[type="file"]
      const fileInput = container.querySelector('input[type="file"]') || document.querySelector('input[type="file"]');
      if (fileInput) {
        try {
          fileInput.files = dt.files;
        } catch (_) {
          Object.defineProperty(fileInput, 'files', {
            value: dt.files,
            writable: true
          });
        }
        fileInput.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
        fileInput.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
      }

      // Method B: Dispatch synthetic Drag & Drop event on dropzone
      const dropZone = container.querySelector('div[class*="drop" i], div[class*="upload" i], [role="presentation"]') || container;
      if (dropZone) {
        const dropEvent = new DragEvent('drop', {
          bubbles: true,
          cancelable: true,
          dataTransfer: dt
        });
        dropZone.dispatchEvent(dropEvent);
      }

      // Method C: Dispatch synthetic Paste event on document and dropzone
      const pasteEvent = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: dt
      });
      (dropZone || document.activeElement || document.body).dispatchEvent(pasteEvent);

      restore(true, '✓ Image pasted into Canva background remover!');

    } catch (err) {
      console.error('[InstaGrab] Paste error:', err);
      restore(false, '⚠️ Failed to paste image: ' + (err.message || 'Permission denied'));
    }
  }

  // Inject "Paste Image" button into Canva's background remover & upload interfaces
  function scanCanvaUploadInterfaces() {
    // 1. Look for upload / select buttons: "Select image", "Upload image", "Choose image", "Choose file"
    const allButtons = Array.from(document.querySelectorAll('button, label, div[role="button"]'));
    const selectButtons = allButtons.filter(b => {
      if (b.classList.contains('instagrab-ignore') || b.classList.contains('instagrab-canva-paste-btn')) return false;
      const txt = (b.textContent || '').trim().toLowerCase();
      return (
        txt === 'select image' ||
        txt.includes('select image') ||
        txt.includes('upload image') ||
        txt.includes('choose image') ||
        txt.includes('choose file') ||
        txt.includes('select files')
      );
    });

    selectButtons.forEach(selBtn => {
      const parent = selBtn.parentElement;
      if (!parent || parent.querySelector('.instagrab-canva-paste-btn')) return;

      const container = selBtn.closest('[role="dialog"]') ||
                        selBtn.closest('div[class*="modal" i]') ||
                        selBtn.closest('div[class*="drop" i]') ||
                        selBtn.closest('div[class*="upload" i]') ||
                        selBtn.closest('section') ||
                        parent;

      const pasteBtn = document.createElement('button');
      pasteBtn.type = 'button';
      pasteBtn.className = 'instagrab-canva-paste-btn';
      pasteBtn.innerHTML = `${PASTE_ICON} <span>Paste Image</span>`;
      pasteBtn.title = 'Paste copied image directly from clipboard (or press Ctrl+V)';

      pasteBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        await handleCanvaPaste(container, pasteBtn);
      });

      if (selBtn.nextSibling) {
        parent.insertBefore(pasteBtn, selBtn.nextSibling);
      } else {
        parent.appendChild(pasteBtn);
      }
    });

    // 2. Also look for dashed drop zones containing "Drop image here" or "Drop files here"
    const dropAreas = Array.from(document.querySelectorAll('div, section, form')).filter(el => {
      if (el.dataset.instagrabPasteBound) return false;
      const txt = (el.innerText || '').toLowerCase();
      return (txt.includes('drop image here') || txt.includes('drag and drop any image') || txt.includes('drop your image')) && el.querySelector('input[type="file"]');
    });

    dropAreas.forEach(dropZone => {
      dropZone.dataset.instagrabPasteBound = 'true';
      dropZone.addEventListener('paste', async (e) => {
        if (e.clipboardData && e.clipboardData.files && e.clipboardData.files.length > 0) {
          return;
        }
        e.preventDefault();
        await handleCanvaPaste(dropZone, null);
      });
    });
  }

  function scanCanva() {
    scanCanvaUploadInterfaces();
    // 1. Search for Canva's "Download" buttons on the background remover tool / modal
    const allButtons = Array.from(document.querySelectorAll('button, a, div[role="button"]'));
    const dlButtons = allButtons.filter(b => {
      if (b.classList.contains('instagrab-ignore') || b.classList.contains('instagrab-canva-copy-btn')) return false;
      const txt = b.textContent.trim().toLowerCase();
      return txt === 'download' || (txt.startsWith('download') && !txt.includes('app'));
    });

    dlButtons.forEach(dlBtn => {
      const parentBar = dlBtn.parentElement;
      if (!parentBar) return;

      if (parentBar.querySelector('.instagrab-canva-copy-btn')) return;

      const modal = dlBtn.closest('[role="dialog"]') ||
                    dlBtn.closest('div[class*="modal" i]') ||
                    dlBtn.closest('div[class*="dialog" i]') ||
                    dlBtn.closest('section') ||
                    document.body;

      let cutout = extractCanvaCutout(modal);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'instagrab-canva-copy-btn';
      copyBtn.innerHTML = `${COPY_ICON} <span>Copy Image</span>`;
      copyBtn.title = 'Copy transparent PNG directly to clipboard without downloading';
      copyBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const freshCutout = extractCanvaCutout(modal) || cutout;
        copyCanvaCutoutToClipboard(freshCutout, copyBtn, dlBtn);
      });

      if (dlBtn.nextSibling) {
        parentBar.insertBefore(copyBtn, dlBtn.nextSibling);
      } else {
        parentBar.appendChild(copyBtn);
      }

      if (cutout && cutout.element) {
        const previewEl = cutout.element;
        previewEl.style.pointerEvents = 'auto';
        previewEl.style.userSelect = 'auto';

        const previewCard = previewEl.closest('div[class*="preview" i], div[class*="card" i], div[class*="image" i]') || previewEl.parentElement;
        if (previewCard && !previewCard.querySelector('.instagrab-canva-floating-copy')) {
          const floatBtn = document.createElement('button');
          floatBtn.type = 'button';
          floatBtn.className = 'instagrab-canva-floating-copy';
          floatBtn.innerHTML = `${COPY_ICON} <span>Copy PNG</span>`;
          floatBtn.title = 'Copy cutout directly to clipboard';
          floatBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const freshCutout = extractCanvaCutout(modal) || cutout;
            copyCanvaCutoutToClipboard(freshCutout, floatBtn, dlBtn);
          });

          const overlays = previewCard.querySelectorAll('div');
          overlays.forEach(ov => {
            if (ov !== previewCard && !ov.contains(floatBtn)) {
              const cs = window.getComputedStyle(ov);
              if (cs.position === 'absolute' && cs.pointerEvents !== 'none' && !ov.innerText.trim()) {
                ov.style.pointerEvents = 'none';
              }
            }
          });

          previewCard.addEventListener('contextmenu', (e) => {
            e.stopPropagation();
          }, true);

          const computedPos = window.getComputedStyle(previewCard).position;
          if (computedPos === 'static') {
            previewCard.style.position = 'relative';
          }
          previewCard.appendChild(floatBtn);
        }
      }
    });

    // 2. Also check opened "Remove background" dialogs
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"], [aria-modal="true"]'));
    dialogs.forEach(dialog => {
      const text = dialog.textContent.toLowerCase();
      if ((text.includes('remove background') || text.includes('background remover')) && !dialog.querySelector('.instagrab-canva-floating-copy')) {
        const cutout = extractCanvaCutout(dialog);
        if (cutout && cutout.element) {
          const previewCard = cutout.element.closest('div[class*="preview" i], div[class*="card" i]') || cutout.element.parentElement;
          if (previewCard && !previewCard.querySelector('.instagrab-canva-floating-copy')) {
            const floatBtn = document.createElement('button');
            floatBtn.type = 'button';
            floatBtn.className = 'instagrab-canva-floating-copy';
            floatBtn.innerHTML = `${COPY_ICON} <span>Copy PNG</span>`;
            floatBtn.title = 'Copy cutout directly to clipboard';
            floatBtn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              copyCanvaCutoutToClipboard(cutout, floatBtn, null);
            });
            const computedPos = window.getComputedStyle(previewCard).position;
            if (computedPos === 'static') {
              previewCard.style.position = 'relative';
            }
            previewCard.appendChild(floatBtn);
          }
        }
      }
    });
  }

  // ================= SUNO AI MODULE =================
  function resolveSunoRowTargetUrl(row) {
    let clipId = null;
    let title = '';
    let directAudioUrl = '';

    try {
      const songLink = row.querySelector('a[href*="/song/"]');
      if (songLink && songLink.href) {
        const m = songLink.href.match(/\/song\/([0-9a-f-]{8,})/i);
        if (m) clipId = m[1];
        const linkTxt = (songLink.textContent || '').trim();
        if (linkTxt && linkTxt.length > 1) title = linkTxt;
      }

      if (!clipId) {
        const imgs = Array.from(row.querySelectorAll('img'));
        for (const img of imgs) {
          const src = img.currentSrc || img.src || '';
          const m = src.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
          if (m) {
            clipId = m[1];
            break;
          }
        }
      }

      if (!clipId) {
        const uuidMatch = (row.innerHTML || '').match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
        if (uuidMatch) clipId = uuidMatch[1];
      }

      if (!title) {
        const candidates = Array.from(row.querySelectorAll('a, span, div, p, h1, h2, h3'))
          .filter(el => el.children.length === 0)
          .map(el => (el.textContent || '').trim())
          .filter(t => t && t.length >= 2 && t.length <= 120 && !/^(?:\d+:\d+|Share|Remix|Upgrade for full song|V\d+(?:\.\d+)?(?:\s*(?:MINI|PREVIEW))?)$/i.test(t));
        if (candidates.length > 0) title = candidates[0];
      }

      const isPlayingRow = !!row.querySelector('button[aria-label*="Pause" i], [aria-label*="Pause" i]');
      const audios = Array.from(document.querySelectorAll('audio'));
      const activeAudio = audios.find(a => (a.currentSrc || a.src) && (a.currentSrc || a.src).includes('suno'));
      if (activeAudio && (isPlayingRow || !clipId)) {
        const src = activeAudio.currentSrc || activeAudio.src;
        if (src && (!clipId || src.includes(clipId))) {
          directAudioUrl = src;
        }
      }

      if (!clipId && window.location.pathname.includes('/song/')) {
        const m = window.location.pathname.match(/\/song\/([0-9a-f-]{8,})/i);
        if (m) clipId = m[1];
      }

      if (clipId) {
        const u = new URL(`https://suno.com/song/${clipId}`);
        if (title) u.searchParams.set('instagrab_title', title);
        if (directAudioUrl) u.searchParams.set('instagrab_media', directAudioUrl);
        return u.href;
      }

      if (directAudioUrl) {
        const u = new URL(directAudioUrl);
        if (title) u.searchParams.set('instagrab_title', title);
        return u.href;
      }
    } catch (_) {}

    return window.location.href;
  }

  function scanSuno() {
    const shareBtns = Array.from(document.querySelectorAll('button')).filter(b => {
      if (b.classList.contains('instagrab-suno-btn')) return false;
      const txt = (b.textContent || '').trim().toLowerCase();
      return txt === 'share' || (b.getAttribute('aria-label') || '').toLowerCase().includes('share');
    });

    shareBtns.forEach((shareBtn) => {
      const bar = shareBtn.parentElement;
      if (!bar || bar.querySelector('.instagrab-suno-btn')) return;

      let row = shareBtn.closest('li, [role="row"], [data-testid*="clip"], [data-testid*="song"]');
      if (!row) {
        let curr = bar.parentElement;
        for (let i = 0; i < 6 && curr && curr !== document.body; i++) {
          const r = curr.getBoundingClientRect();
          if (r.height >= 54 && r.height <= 320 && (curr.querySelector('img') || curr.querySelector('a[href*="/song/"]'))) {
            row = curr;
            break;
          }
          curr = curr.parentElement;
        }
      }
      if (!row) row = bar.parentElement || bar;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'instagrab-suno-btn';
      btn.innerHTML = `${DOWNLOAD_ICON} <span>MP3</span>`;
      btn.title = 'Download Suno track (MP3) with InstaGrab';

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const targetUrl = resolveSunoRowTargetUrl(row);
        downloadMedia(targetUrl, btn, 'MP3', { format_type: 'audio' });
      });

      if (shareBtn.nextSibling) {
        bar.insertBefore(btn, shareBtn.nextSibling);
      } else {
        bar.appendChild(btn);
      }
    });
  }

  // ================= DISPATCHER & OBSERVER =================
  function scanAll() {
    const host = window.location.hostname.toLowerCase();
    if (host.includes('pinterest.')) {
      scanPinterest();
    } else if (host.includes('youtube.com')) {
      scanYouTube();
    } else if (host.includes('instagram.com')) {
      scanInstagram();
    } else if (host.includes('envato.com') || host.includes('audiojungle.net')) {
      scanEnvato();
    } else if (host.includes('epidemicsound.com')) {
      scanEpidemic();
    } else if (host.includes('suno.com') || host.includes('suno.ai')) {
      scanSuno();
    } else if (host.includes('magnific.') || host.includes('freepik.com')) {
      scanMagnific();
    } else if (host.includes('flaticon.com')) {
      scanFlaticon();
    } else if (host.includes('spotify.com')) {
      scanSpotify();
    } else if (host.includes('canva.com')) {
      scanCanva();
    }
  }

  let isScanning = false;
  function requestScan() {
    if (isScanning) return;
    isScanning = true;
    requestAnimationFrame(() => {
      scanAll();
      isScanning = false;
    });
  }

  window.addEventListener('popstate', requestScan);
  window.addEventListener('yt-navigate-finish', requestScan);

  const origPushState = history.pushState;
  history.pushState = function () {
    origPushState.apply(this, arguments);
    setTimeout(requestScan, 200);
  };
  const origReplaceState = history.replaceState;
  history.replaceState = function () {
    origReplaceState.apply(this, arguments);
    setTimeout(requestScan, 200);
  };

  const observer = new MutationObserver((mutations) => {
    requestScan();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['is-active', 'class']
  });

  // Dynamic SPA heartbeat scan (every 1000ms) for Shorts and Pinterest modal changes
  setInterval(requestScan, 1000);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scanAll);
  } else {
    scanAll();
  }


  // ================= FAST SHORTCUTS =================
  // Alt+S video now | Alt+A sound only (MP3) | Alt+Q settings panel | Alt+1 / Alt+2 start and end of a YouTube clip | Shift+click on a button: no panel
  document.addEventListener('mousemove', (e) => { lastMouse = { x: e.clientX, y: e.clientY }; }, { passive: true, capture: true });

  document.addEventListener('click', (e) => {
    if (!e.shiftKey || !(e.target instanceof Element) || !e.target.closest('button[class*="instagrab-"]')) return;
    quickMode = {};
    setTimeout(() => { quickMode = null; }, 0);
  }, true);

  document.addEventListener('keydown', (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return;
    const typing = document.activeElement;
    if (typing && (/^(input|textarea|select)$/i.test(typing.tagName) || typing.isContentEditable)) return;
    const run = { KeyS: () => grabNow({}), KeyA: () => grabNow({ audio: true }), KeyQ: () => grabNow({ panel: true }), Digit1: () => markClip('start_time'), Digit2: () => markClip('end_time') }[e.code];
    if (!run || ((e.code === 'Digit1' || e.code === 'Digit2') && !youtubeId(window.location.href))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    run();
  }, true);

  // Global Ctrl+V / Cmd+V keyboard shortcut for Canva background remover upload
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'v' || e.key === 'V')) {
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea' || document.activeElement?.isContentEditable) {
        return;
      }
      const canvaModal = document.querySelector('[role="dialog"], div[class*="modal" i], div[class*="drop" i]');
      if (canvaModal && (canvaModal.innerText || '').toLowerCase().includes('remove background')) {
        handleCanvaPaste(canvaModal, canvaModal.querySelector('.instagrab-canva-paste-btn'));
      }
    }
  });

  console.log('[InstaGrab] Universal media downloader & copy active (Pinterest, YouTube, Instagram, Spotify, Magnific, Flaticon, Canva, Envato & Epidemic Sound)');
})();
