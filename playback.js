(() => {
  "use strict";
  const http = /^https?:$/.test(location.protocol);
  const nativeHls = !!document.createElement("video").canPlayType("application/vnd.apple.mpegurl");
  let loadingLibrary;

  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.onload = () => resolve(window.Hls || null);
      script.onerror = () => { script.remove(); reject(new Error("stream player unavailable")); };
      document.head.append(script);
    });
  }
  async function loadLibrary() {
    if (typeof DecompressionStream !== "undefined") {
      try {
        const packed = await fetch("assets/player/hls.pack");
        if (!packed.ok || !packed.body) throw new Error("stream package unavailable");
        const unpacked = new Response(packed.body.pipeThrough(new DecompressionStream("gzip")));
        const url = URL.createObjectURL(new Blob([await unpacked.arrayBuffer()], {type: "text/javascript"}));
        try { return await loadScript(url); } finally { URL.revokeObjectURL(url); }
      } catch {
        // The ordinary script supports browsers and servers without gzip decoding.
      }
    }
    return loadScript("assets/player/hls.light.min.js");
  }
  function warm() {
    if (!http || nativeHls || typeof MediaSource === "undefined" && typeof ManagedMediaSource === "undefined") return Promise.resolve(null);
    if (window.Hls) return Promise.resolve(window.Hls);
    if (!loadingLibrary) {
      loadingLibrary = loadLibrary().catch(() => { loadingLibrary = null; return null; });
    }
    return loadingLibrary;
  }

  window.tripPlayback = {
    http,
    warm,
    create(video, report) {
      let stream, source, requestId = 0, pendingTime = null;
      let autoplay = false, fallback = false, waitTimer;

      function waiting(message = "جارٍ التحميل…") {
        clearTimeout(waitTimer);
        waitTimer = setTimeout(() => report(message), 220);
      }
      function clearStatus() {
        clearTimeout(waitTimer);
        report("");
      }
      function reset() {
        requestId++;
        if (stream) { stream.destroy(); stream = undefined; }
        video.pause();
        video.removeAttribute("src");
        video.load();
        delete video.dataset.transport;
        clearStatus();
      }
      function tryPlay(id) {
        if (id !== requestId || !autoplay || !video.getAttribute("src")) return;
        video.play().catch((error) => {
          if (id === requestId && error.name === "NotAllowedError") {
            autoplay = false;
            clearStatus();
          }
        });
      }
      function direct(url, transport, id) {
        video.dataset.transport = transport;
        video.src = url;
        tryPlay(id);
      }
      function failover() {
        const resume = pendingTime ?? (video.currentTime || 0);
        if (!fallback && source?.light && video.dataset.transport !== "light") {
          reset();
          pendingTime = resume || null;
          fallback = true;
          waiting();
          direct(source.light, "light", requestId);
        } else {
          clearTimeout(waitTimer);
          report("تعذّر تشغيل المقطع.", true);
        }
      }
      function start(next, {time = 0, play = false} = {}) {
        source = next;
        fallback = false;
        autoplay = play;
        reset();
        video.preload = play ? "auto" : "metadata";
        pendingTime = time || null;
        waiting();
        const id = requestId;
        if (!next.playlist || !http) {
          direct(next.file, "original", id);
          return;
        }
        if (nativeHls) {
          direct(next.playlist, "adaptive", id);
          return;
        }
        warm().then((Hls) => {
          if (id !== requestId) return;
          if (!Hls?.isSupported()) {
            direct(next.light, "light", id);
            return;
          }
          stream = new Hls({
            startLevel: 0,
            startPosition: pendingTime ?? -1,
            maxBufferLength: 12,
            maxMaxBufferLength: 22,
            backBufferLength: 24,
            capLevelToPlayerSize: true,
            enableWorker: false,
            lowLatencyMode: false,
          });
          const instance = stream;
          video.dataset.transport = "adaptive";
          instance.on(Hls.Events.MEDIA_ATTACHED, () => {
            if (instance !== stream) return;
            instance.loadSource(next.playlist);
            tryPlay(id);
          });
          instance.on(Hls.Events.MANIFEST_PARSED, () => tryPlay(id));
          instance.on(Hls.Events.ERROR, (_event, data) => {
            if (instance === stream && data.fatal) failover();
          });
          instance.attachMedia(video);
          tryPlay(id);
        });
      }
      function seek(time) {
        if (video.readyState < 1) pendingTime = time;
        else video.currentTime = time;
      }
      function setPlaying(value) {
        autoplay = value;
        if (value) tryPlay(requestId);
        else {
          video.pause();
          clearStatus();
        }
      }
      video.addEventListener("loadedmetadata", () => {
        if (pendingTime !== null) {
          const time = pendingTime;
          pendingTime = null;
          if (Math.abs(video.currentTime - time) > .08) seek(time);
        }
      });
      for (const name of ["playing", "canplay", "seeked", "pause", "ended"]) video.addEventListener(name, clearStatus);
      for (const name of ["waiting", "stalled", "seeking"]) video.addEventListener(name, () => {
        if (source && (autoplay || video.seeking)) waiting();
      });
      video.addEventListener("error", () => {
        if (source && video.getAttribute("src") && !stream) failover();
      });
      video.addEventListener("ended", () => { autoplay = false; });

      return {
        start, seek, setPlaying,
        toggle() { setPlaying(!autoplay || video.ended); },
        time() { return pendingTime ?? (video.currentTime || 0); },
        wantsPlay() { return autoplay; },
        retry() { if (source) start(source, {time: pendingTime ?? video.currentTime, play: true}); },
        close() { source = null; autoplay = false; pendingTime = null; reset(); },
      };
    }
  };
})();
