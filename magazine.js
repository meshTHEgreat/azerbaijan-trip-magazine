(() => {
  "use strict";
  const mediaRoot = "assets/media/";
  const $ = (id) => document.getElementById(id);
  const formatNumber = new Intl.NumberFormat("ar-u-nu-arab", {useGrouping: false});
  const digit = (value) => formatNumber.format(value);
  const dateFormat = new Intl.DateTimeFormat("ar-u-nu-arab", {day: "numeric", month: "long", timeZone: "UTC"});
  const where = {baku: "باكو", shahdag: "شاهداغ", laza: "لازا", other: "الرحلة"};
  const readArchive = (rows) => rows.map(([id, place, date, title, width, height, thumb, path, duration, curated]) => ({
    id, place, date, title, width, height, thumb, path, duration, curated
  }));
  const archive = readArchive(window.tripMedia || []);
  const byId = new Map(archive.map((entry) => [entry.id, entry]));
  const film = {id: "film", title: "صوّرت؟", thumb: "sawwart/poster.webp", duration: 628.4};
  const dayDetails = {
    "05": ["بداية السفر", "أول صورة في الأرشيف من ممرّ السفر، وتليها صور الوصول إلى باكو في الدفعة التالية.", ["p001"]],
    "06": ["صباح ممطر في باكو", "من صالة الوصول إلى كورنيش قزوين ونافورة البجع، ثم أضواء السوق في ساحة النوافير.", ["p003","p021"]],
    "07": ["يوم بلا تاريخ مرئي", "تظهر مشاهد باكو والثلج في الدفعتين المحيطتين بهذا اليوم. يظلّ توقيت الانتقال إلى الجبال غير مؤكد.", []],
    "08": ["تساقط الثلج", "السيارات المغطّاة بالثلج والرصيف المضاء يربطان الصور بالمقاطع، وتظهر بعض اللقطات مجددًا في الأيام التالية.", ["p097","p106"]],
    "09": ["شاهداغ تحت سماء صافية", "صور القمم والمصعد والمزلجة والانزلاق بالحبل ترسم يومًا جبليًا. تظهر لقطات دنيز مول أيضًا في هذه الدفعة.", ["p133","p180"]],
    "10": ["المدينة القديمة وطرق الجبال", "في الدفعة الأولى أزقّة باكو ونافورة أزنيفت، وفي مقطعين لاحقين يتكرّر مشهد الطريق الجبلي من السيارة نفسها.", ["p255","v024"]],
    "11": ["قطار باكو ودفعة الذكريات", "يحمل مقطع القطار تاريخ ١١ ديسمبر على الصورة. وتضم الدفعة أيضًا عين باكو وشلال لازا ولقطات سابقة تكرّرت في التصدير.", ["v025","p368"]]
  };
  const highlights = "p074 p368 p180 p293 p007 p449 v010 p155 p016 p328 v025 p468".split(" ");
  const highlightRank = new Map(highlights.map((id, index) => [id,index]));
  const selected = archive.filter((m) => m.curated !== null)
    .sort((a,b) => (highlightRank.get(a.id) ?? (99+a.curated)) - (highlightRank.get(b.id) ?? (99+b.curated)));
  const filters = {mode: "selected", place: "all", date: "all", day: "06"};
  const gallery = $("gallery-grid");
  const pageSize = 8;
  let matching = [];
  let shown = 0;
  let ordered;
  let loadingArchive = false;

  function mediaEl(tag, className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    return element;
  }
  function timeLabel(seconds, padMinutes = false) {
    if (!Number.isFinite(seconds)) seconds = 0;
    const minute = Math.floor(seconds / 60);
    const second = Math.floor(seconds % 60);
    return (padMinutes && minute < 10 ? "٠" : "") + digit(minute) + ":" +
      (second < 10 ? "٠" : "") + digit(second);
  }
  function entryThumb(entry, fullSize) {
    const img = mediaEl("img");
    img.src = mediaRoot + (fullSize && entry.duration === null ? entry.path : entry.thumb);
    if (!fullSize && entry.duration === null) {
      const bigWidth = Math.round(Math.min(480, Math.max(entry.width, entry.height)) * entry.width / Math.max(entry.width, entry.height));
      if (bigWidth > 240) {
        img.srcset = mediaRoot + "thumbs-small/" + entry.id + ".webp 240w, " + mediaRoot + entry.thumb + " " + bigWidth + "w";
        img.sizes = "(max-width: 700px) calc((100vw - 44px) / 2), (max-width: 930px) 30vw, 22vw";
      }
    }
    img.alt = entry.title;
    img.width = entry.width;
    img.height = entry.height;
    img.loading = "lazy";
    img.decoding = "async";
    return img;
  }
  function createTile(entry, isDay = false) {
    const button = mediaEl("button", (isDay ? "day-image" : "gallery-tile") + " media-link");
    const isClip = entry.duration !== null;
    button.type = "button";
    button.dataset.media = entry.id;
    if (isClip) button.dataset.video = "";
    button.setAttribute("aria-label", (isClip ? "شغّل مقطع " : "افتح صورة ") + entry.title);
    button.append(entryThumb(entry, isDay));
    if (isClip && !isDay) {
      const pill = mediaEl("span", "tile-time");
      pill.setAttribute("aria-hidden", "true");
      pill.append(mediaEl("span", "play-icon"));
      const time = mediaEl("bdi");
      time.dir = "ltr";
      time.textContent = timeLabel(entry.duration);
      pill.append(time);
      button.append(pill);
    }
    return button;
  }
  function appendGallery() {
    const frag = document.createDocumentFragment();
    const batch = matching.slice(shown, shown + pageSize);
    for (const entry of batch) frag.append(createTile(entry));
    gallery.append(frag);
    shown += batch.length;
    $("gallery-more").hidden = shown === matching.length;
    $("gallery-empty").hidden = matching.length > 0;
    $("gallery-total").textContent = matching.length ? digit(shown) + " من " + digit(matching.length) + " لقطة" : "";
  }
  function loadArchive() {
    if (loadingArchive) return;
    loadingArchive = true;
    const script = document.createElement("script");
    script.src = "album-data.js";
    script.onload = () => {
      loadingArchive = false;
      ordered = readArchive(window.tripMedia).sort((a,b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
      for (const entry of ordered) byId.set(entry.id, entry);
      if (filters.mode !== "selected") resetGallery();
    };
    script.onerror = () => {
      loadingArchive = false;
      script.remove();
      if (filters.mode !== "selected") $("gallery-total").textContent = "تعذّر فتح الألبوم. اختر نوع العرض للمحاولة مجددًا.";
    };
    document.head.append(script);
  }
  function resetGallery() {
    for (const button of document.querySelectorAll("[data-mode]")) {
      button.setAttribute("aria-pressed", String(button.dataset.mode === filters.mode));
    }
    $("place-filter").value = filters.place;
    $("date-filter").value = filters.date;
    gallery.replaceChildren();
    shown = 0;
    if (filters.mode !== "selected" && !ordered) {
      matching = [];
      $("gallery-more").hidden = true;
      $("gallery-empty").hidden = true;
      $("gallery-total").textContent = "جارٍ تجهيز الألبوم…";
      loadArchive();
      return;
    }
    const group = filters.mode === "selected" ? selected : ordered;
    matching = group.filter((m) => {
      const rightMode = filters.mode === "selected" || (m.duration === null ? filters.mode === "photo" : filters.mode === "video");
      return rightMode && (filters.place === "all" || filters.place === m.place) && (filters.date === "all" || filters.date === m.date);
    });
    appendGallery();
  }
  function setDay(day) {
    filters.day = day;
    const [title, description, list] = dayDetails[day];
    for (const button of document.querySelectorAll("[data-day]")) {
      const chosen = button.dataset.day === day;
      button.setAttribute("aria-selected", String(chosen));
      button.tabIndex = chosen ? 0 : -1;
    }
    $("day-panel").setAttribute("aria-labelledby", "day-" + day);
    $("day-title").textContent = title;
    $("day-copy").textContent = description;
    $("day-gallery").hidden = list.length === 0;
    $("day-images").replaceChildren(...list.map((id) => byId.get(id)).filter(Boolean).map((entry) => createTile(entry, true)));
  }

  const dialog = $("viewer");
  const screen = dialog.querySelector(".viewer-layout");
  const image = $("viewer-image");
  const video = $("viewer-video");
  const stage = $("viewer-stage");
  const seek = $("player-seek");
  const quality = $("film-quality");
  const original = $("viewer-original");
  const engine = window.tripPlayback;
  const player = engine.create(video, (message, error = false) => {
    $("viewer-loading").hidden = !message || error;
    $("viewer-loading").textContent = error ? "" : message;
    $("viewer-error").hidden = !error;
    $("viewer-retry").hidden = !error;
    if (error) $("viewer-error").textContent = message;
    setPlaybackLabel();
  });
  quality.value = engine.http && !navigator.connection?.saveData ? "auto" : "light";
  quality.options[0].hidden = !engine.http;
  const previous = $("viewer-prev");
  const next = $("viewer-next");
  const chapters = [...document.querySelectorAll("[data-chapter]")];
  let active = [];
  let current = 0;
  let opener = null;
  let pressAt = null;
  let previewTime = null;
  let loadingPhoto;
  let filmPosition = 0;

  function open(items, start, control, autoplay) {
    active = items;
    current = start;
    opener = control;
    if (!dialog.open) dialog.showModal();
    drawViewer(autoplay, items[start] === film ? filmPosition : 0);
  }
  function cancelPhotoLoad() {
    const pending = loadingPhoto;
    loadingPhoto = undefined;
    if (pending) pending.removeAttribute("src");
  }
  function sourceFor(entry) {
    if (entry !== film) return {file: mediaRoot + entry.path};
    const file = $("film-download").href;
    const stream = mediaRoot + "sawwart/";
    if (quality.value === "light") return {file: stream + "light.mp4"};
    if (quality.value === "original") return {file};
    return {file, playlist: stream + "index.m3u8", light: stream + "light.mp4"};
  }
  function showPhoto(entry) {
    const thumbnail = document.querySelector(`[data-media="${entry.id}"] img`);
    image.alt = entry.title;
    image.src = thumbnail?.currentSrc || mediaRoot + entry.thumb;
    const pending = new Image();
    loadingPhoto = pending;
    pending.src = mediaRoot + entry.path;
    pending.decode().then(() => {
      if (loadingPhoto === pending) {
        image.src = pending.src;
        loadingPhoto = undefined;
        $("viewer-error").hidden = true;
      }
    }).catch(() => {
      if (loadingPhoto === pending) loadingPhoto = undefined;
    });
  }
  function moveBy(step) {
    if (active.length < 2) return;
    current = (current + step + active.length) % active.length;
    drawViewer(false);
  }
  function drawViewer(autoplay, time = 0) {
    const entry = active[current];
    const isFilm = entry === film;
    const isVideo = entry.duration !== null;
    const hasButtons = active.length > 1;
    stage.classList.toggle("is-film", !hasButtons);
    dialog.classList.toggle("viewer--reel", isFilm);
    revealControls();
    previous.hidden = !hasButtons;
    next.hidden = !hasButtons;
    $("viewer-title").textContent = entry.title;
    $("viewer-details").textContent = isFilm ? "أذربيجان · ديسمبر ٢٠٢٦" :
      where[entry.place] + " · " + dateFormat.format(new Date(entry.date + "T00:00:00Z")) +
      (entry.id === "v025" ? " · تاريخ ظاهر على المقطع" : " · تاريخ تقريبي");
    $("viewer-count").textContent = hasButtons ? digit(current + 1) + " من " + digit(active.length) : "";
    $("viewer-error").hidden = true;
    $("viewer-retry").hidden = true;
    cancelPhotoLoad();
    previewTime = null;
    $("player-controls").hidden = !isVideo;
    $("film-chapters").hidden = !isFilm;
    quality.hidden = !isFilm;
    $("viewer-download").hidden = !isFilm;
    if (isFilm) $("viewer-download").href = $("film-download").href;
    original.hidden = isVideo;
    video.hidden = !isVideo;
    image.hidden = isVideo;
    seek.value = 0;
    seek.disabled = isVideo;
    if (isVideo) {
      image.removeAttribute("src");
      original.removeAttribute("href");
      video.poster = mediaRoot + entry.thumb;
      player.start(sourceFor(entry), {time, play: autoplay});
      $("player-time").textContent = timeLabel(time) + " / " + timeLabel(entry.duration);
    } else {
      player.close();
      video.removeAttribute("poster");
      original.href = mediaRoot + "originals/" + entry.id + ".jpg";
      showPhoto(entry);
    }
    setPlaybackLabel();
  }
  function setPlaybackLabel() {
    $("player-play").setAttribute("aria-label", player.wantsPlay() ? "إيقاف مؤقت" : "تشغيل");
    $("player-mute").setAttribute("aria-label", video.muted ? "إعادة الصوت" : "كتم الصوت");
    $("player-mute").firstElementChild.textContent = video.muted ? "صامت" : "صوت";
  }
  function updateTime() {
    if (Number.isFinite(video.duration)) {
      seek.max = String(video.duration);
      seek.disabled = false;
      const time = previewTime ?? player.time();
      if (previewTime === null) seek.value = String(time);
      seek.setAttribute("aria-valuetext", timeLabel(time) + " من " + timeLabel(video.duration));
      $("player-time").textContent = timeLabel(time) + " / " + timeLabel(video.duration);
      if (active[current] === film) {
        const chapter = chapters.findLastIndex((button) => time >= Number(button.dataset.chapter));
        chapters.forEach((button, index) => {
          if (index === chapter) button.setAttribute("aria-current", "true");
          else button.removeAttribute("aria-current");
        });
      }
    }
  }
  let fadeTimer;
  function revealControls() {
    clearTimeout(fadeTimer);
    dialog.classList.remove("viewer--quiet");
    if (active[current] !== film || video.paused || video.ended) return;
    fadeTimer = setTimeout(() => {
      if (dialog.open && active[current] === film && !video.paused &&
          !video.seeking && video.readyState >= 3 && previewTime === null &&
          !dialog.querySelector(":active") && $("viewer-error").hidden) {
        dialog.classList.add("viewer--quiet");
      }
    }, 3200);
  }
  for (const name of ["playing", "pause", "ended", "waiting", "error", "seeked"]) {
    video.addEventListener(name, revealControls);
  }
  for (const name of ["pointermove", "pointerdown", "pointerup", "keydown", "focusin", "change"]) {
    dialog.addEventListener(name, revealControls);
  }
  function togglePlay() {
    player.toggle();
    setPlaybackLabel();
  }
  $("viewer-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    if (active[current] === film) filmPosition = video.ended ? 0 : player.time();
    if (document.fullscreenElement === screen) document.exitFullscreen().catch(() => {});
    player.close();
    video.removeAttribute("poster");
    cancelPhotoLoad();
    image.removeAttribute("src");
    if (opener) opener.focus({preventScroll:true});
  });
  previous.addEventListener("click", () => moveBy(-1));
  next.addEventListener("click", () => moveBy(1));
  $("player-play").addEventListener("click", togglePlay);
  video.addEventListener("click", () => {
    if (active[current] === film) togglePlay();
  });
  $("player-mute").addEventListener("click", () => { video.muted = !video.muted; });
  $("player-fullscreen").addEventListener("click", async () => {
    if (document.fullscreenElement === screen) await document.exitFullscreen().catch(() => {});
    else if (screen.requestFullscreen && document.fullscreenEnabled) await screen.requestFullscreen().catch(() => {});
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
  });
  if (!document.fullscreenEnabled && !video.webkitEnterFullscreen) $("player-fullscreen").hidden = true;
  document.addEventListener("fullscreenchange", () => {
    $("player-fullscreen").setAttribute("aria-label", document.fullscreenElement === screen ? "إنهاء ملء الشاشة" : "ملء الشاشة");
  });
  seek.addEventListener("input", () => { previewTime = Number(seek.value); updateTime(); });
  seek.addEventListener("change", () => {
    player.seek(Number(seek.value));
    previewTime = null;
    updateTime();
  });
  seek.addEventListener("pointercancel", () => { previewTime = null; updateTime(); });
  chapters.forEach((button) => button.addEventListener("click", () => {
    player.seek(Number(button.dataset.chapter));
    player.setPlaying(true);
    setPlaybackLabel();
    updateTime();
  }));
  quality.addEventListener("change", () => {
    if (active[current] !== film) return;
    player.start(sourceFor(film), {time: player.time(), play: player.wantsPlay()});
    setPlaybackLabel();
  });
  $("viewer-retry").addEventListener("click", () => { player.retry(); setPlaybackLabel(); });
  for (const event of ["pause","play","ended","volumechange"]) video.addEventListener(event, setPlaybackLabel);
  for (const event of ["loadedmetadata","timeupdate"]) video.addEventListener(event, updateTime);
  function handleMediaError(event) {
    if (dialog.open && event.currentTarget.getAttribute("src")) {
      $("viewer-error").textContent = "تعذّر تحميل هذه اللقطة.";
      $("viewer-error").hidden = false;
    }
  }
  image.addEventListener("error", handleMediaError);
  dialog.addEventListener("keydown", (event) => {
    if (event.target === seek || event.target === quality) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      if (active[current] === film && Number.isFinite(video.duration)) {
        player.seek(Math.min(video.duration, Math.max(0, player.time() + (event.key === "ArrowRight" ? 10 : -10))));
      } else moveBy(event.key === "ArrowLeft" ? 1 : -1);
    }
  });
  image.addEventListener("pointerdown", (event) => { if (event.pointerType === "touch") pressAt = event.clientX; });
  image.addEventListener("pointerup", (event) => {
    if (pressAt !== null && Math.abs(event.clientX - pressAt) > 48) moveBy(event.clientX < pressAt ? 1 : -1);
    pressAt = null;
  });
  image.addEventListener("pointercancel", () => { pressAt = null; });

  document.addEventListener("click", (event) => {
    const filmLink = event.target.closest("[data-open-film]");
    if (filmLink) {
      event.preventDefault();
      open([film], 0, filmLink, true);
      return;
    }
    const dayButton = event.target.closest("[data-day]");
    if (dayButton) { setDay(dayButton.dataset.day); return; }
    const mode = event.target.closest("[data-mode]");
    if (mode) { filters.mode = mode.dataset.mode; resetGallery(); return; }
    const chapter = event.target.closest("[data-place]");
    if (chapter) {
      filters.mode = "selected";
      filters.place = chapter.dataset.place;
      filters.date = "all";
      resetGallery();
      return;
    }
    if (event.target.closest("#day-gallery")) {
      filters.mode = "selected";
      filters.place = "all";
      filters.date = "2026-12-" + filters.day;
      resetGallery();
      return;
    }
    const tile = event.target.closest("[data-media]");
    if (!tile) return;
    const items = tile.closest("#day-images") ? dayDetails[filters.day][2].map((id) => byId.get(id)).filter(Boolean) : matching;
    const start = items.findIndex((entry) => entry.id === tile.dataset.media);
    if (start >= 0) open(items, start, tile, items[start].duration !== null);
  });
  $("place-filter").addEventListener("change", (event) => { filters.place = event.target.value; resetGallery(); });
  $("date-filter").addEventListener("change", (event) => { filters.date = event.target.value; resetGallery(); });
  $("gallery-more").addEventListener("click", () => {
    const firstNew = shown;
    appendGallery();
    gallery.children[firstNew]?.focus();
  });
  document.querySelector(".day-tabs").addEventListener("keydown", (event) => {
    const buttons = [...document.querySelectorAll("[data-day]")];
    const currentIndex = buttons.indexOf(document.activeElement);
    if (currentIndex < 0) return;
    let index;
    if (event.key === "Home") index = 0;
    else if (event.key === "End") index = buttons.length - 1;
    else if (event.key === "ArrowLeft") index = (currentIndex + 1) % buttons.length;
    else if (event.key === "ArrowRight") index = (currentIndex + buttons.length - 1) % buttons.length;
    else return;
    event.preventDefault();
    buttons[index].focus();
    setDay(buttons[index].dataset.day);
  });
  resetGallery();
  for (const link of document.querySelectorAll("[data-open-film]")) {
    for (const event of ["pointerenter", "focus", "pointerdown"]) {
      link.addEventListener(event, () => { if (quality.value === "auto") engine.warm(); }, {once:true, passive:true});
    }
  }
})();
