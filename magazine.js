(() => {
  "use strict";
  const mediaRoot = "assets/media/";
  const $ = (id) => document.getElementById(id);
  const formatNumber = new Intl.NumberFormat("ar-u-nu-arab", {useGrouping: false});
  const digit = (value) => formatNumber.format(value);
  const dateFormat = new Intl.DateTimeFormat("ar-u-nu-arab", {day: "numeric", month: "long", timeZone: "UTC"});
  const where = {baku: "باكو", shahdag: "شاهداغ", laza: "لازا", other: "الرحلة"};
  const archive = (window.tripMedia || []).map(([id, place, date, title, width, height, thumb, path, duration, curated]) => ({
    id, place, date, title, width, height, thumb, path, duration, curated
  }));
  const byId = new Map(archive.map((entry) => [entry.id, entry]));
  const film = {id: "film", title: "فيلم الرحلة", thumb: "film-poster.webp", path: "film.mp4", duration: 186};
  const portraitFilm = matchMedia("(max-width: 700px) and (orientation: portrait)");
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
  const ordered = archive.slice().sort((a,b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const filters = {mode: "selected", place: "all", date: "all", day: "06"};
  const gallery = $("gallery-grid");
  const pageSize = 8;
  let matching = [];
  let shown = 0;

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
  function resetGallery() {
    const group = filters.mode === "selected" ? selected : ordered;
    matching = group.filter((m) => {
      const rightMode = filters.mode === "selected" || (m.duration === null ? filters.mode === "photo" : filters.mode === "video");
      return rightMode && (filters.place === "all" || filters.place === m.place) && (filters.date === "all" || filters.date === m.date);
    });
    gallery.replaceChildren();
    shown = 0;
    for (const button of document.querySelectorAll("[data-mode]")) {
      button.setAttribute("aria-pressed", String(button.dataset.mode === filters.mode));
    }
    $("place-filter").value = filters.place;
    $("date-filter").value = filters.date;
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
  const previous = $("viewer-prev");
  const next = $("viewer-next");
  const chapters = [...document.querySelectorAll("[data-chapter]")];
  let active = [];
  let current = 0;
  let opener = null;
  let pressAt = null;

  function open(items, start, control, autoplay) {
    active = items;
    current = start;
    opener = control;
    if (!dialog.open) dialog.showModal();
    drawViewer(autoplay);
  }
  function clearVideo() {
    video.pause();
    video.removeAttribute("src");
    video.removeAttribute("poster");
    video.load();
  }
  function moveBy(step) {
    if (active.length < 2) return;
    current = (current + step + active.length) % active.length;
    drawViewer(false);
  }
  function drawViewer(autoplay) {
    const entry = active[current];
    const isFilm = entry === film;
    const isVideo = entry.duration !== null;
    const hasButtons = active.length > 1;
    stage.classList.toggle("is-film", !hasButtons);
    previous.hidden = !hasButtons;
    next.hidden = !hasButtons;
    $("viewer-title").textContent = entry.title;
    $("viewer-details").textContent = isFilm ? "أذربيجان · ديسمبر ٢٠٢٦" :
      where[entry.place] + " · " + dateFormat.format(new Date(entry.date + "T00:00:00Z")) +
      (entry.id === "v025" ? " · تاريخ ظاهر على المقطع" : " · تاريخ تقريبي");
    $("viewer-count").textContent = hasButtons ? digit(current + 1) + " من " + digit(active.length) : "";
    $("viewer-error").hidden = true;
    $("player-controls").hidden = !isVideo;
    $("film-chapters").hidden = !isFilm;
    video.hidden = !isVideo;
    image.hidden = isVideo;
    seek.value = 0;
    seek.disabled = isVideo;
    if (isVideo) {
      image.removeAttribute("src");
      const portrait = isFilm && portraitFilm.matches;
      video.poster = mediaRoot + (portrait ? "film-poster-small.webp" : entry.thumb);
      video.src = mediaRoot + (portrait ? "film-mobile.mp4" : entry.path);
      $("player-time").textContent = "٠:٠٠ / " + timeLabel(entry.duration);
      if (autoplay) video.play().catch(() => {});
    } else {
      clearVideo();
      image.alt = entry.title;
      image.src = mediaRoot + entry.path;
      if (hasButtons) {
        const neighbour = active[(current+1) % active.length];
        if (neighbour.duration === null) {
          const preload = new Image();
          preload.src = mediaRoot + neighbour.path;
        }
      }
    }
    setPlaybackLabel();
  }
  function setPlaybackLabel() {
    $("player-play").setAttribute("aria-label", video.paused ? "تشغيل" : "إيقاف مؤقت");
    $("player-mute").setAttribute("aria-label", video.muted ? "إعادة الصوت" : "كتم الصوت");
    $("player-mute").firstElementChild.textContent = video.muted ? "صامت" : "صوت";
  }
  function updateTime() {
    if (Number.isFinite(video.duration)) {
      seek.max = String(video.duration);
      seek.value = String(video.currentTime);
      seek.disabled = false;
      seek.setAttribute("aria-valuetext", timeLabel(video.currentTime) + " من " + timeLabel(video.duration));
      $("player-time").textContent = timeLabel(video.currentTime) + " / " + timeLabel(video.duration);
      if (active[current] === film) {
        const chapter = chapters.findLastIndex((button) => video.currentTime >= Number(button.dataset.chapter));
        chapters.forEach((button, index) => {
          if (index === chapter) button.setAttribute("aria-current", "true");
          else button.removeAttribute("aria-current");
        });
      }
    }
  }
  function togglePlay() {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }
  $("viewer-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    if (document.fullscreenElement === screen) document.exitFullscreen().catch(() => {});
    clearVideo();
    image.removeAttribute("src");
    if (opener) opener.focus({preventScroll:true});
  });
  previous.addEventListener("click", () => moveBy(-1));
  next.addEventListener("click", () => moveBy(1));
  $("player-play").addEventListener("click", togglePlay);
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
  seek.addEventListener("input", () => { video.currentTime = Number(seek.value); });
  chapters.forEach((button) => button.addEventListener("click", () => {
    video.currentTime = Number(button.dataset.chapter);
    if (video.paused) video.play().catch(() => {});
  }));
  for (const event of ["pause","play","ended","volumechange"]) video.addEventListener(event, setPlaybackLabel);
  for (const event of ["loadedmetadata","timeupdate"]) video.addEventListener(event, updateTime);
  function handleMediaError(event) {
    if (dialog.open && event.currentTarget.getAttribute("src")) $("viewer-error").hidden = false;
  }
  video.addEventListener("error", handleMediaError);
  image.addEventListener("error", handleMediaError);
  dialog.addEventListener("keydown", (event) => {
    if (event.target === seek) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      moveBy(event.key === "ArrowLeft" ? 1 : -1);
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
})();
