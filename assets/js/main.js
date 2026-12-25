/* ============================================================
   دعوت‌نامهٔ عقد حانیه و مسعود
   صفحهٔ ۱: کارت دعوت | صفحهٔ ۲: قاب عکس یادگاری
   ============================================================ */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const CONFIG = {
    musicStart: 0,
    musicVolume: 0.55,
    font: "Vazirmatn, sans-serif",
  };

  /* ---------- توست ---------- */
  let toastTimer = null;
  function toast(message, ms = 3000) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-on"), ms);
  }

  /* ============================================================
     موسیقی — پخش خودکار آهنگ عروس از ابتدا، با تکرار
     ============================================================ */
  const audio = $("#bgm");
  const musicBtn = $("#musicBtn");
  const START_AT = CONFIG.musicStart;
  const GESTURE_EVENTS = ["pointerdown", "touchstart", "mousedown", "keydown", "click", "wheel"];
  let userPaused = false;
  let gestureArmed = false;
  let mutedAutoplay = false;

  if (audio) {
    audio.volume = CONFIG.musicVolume;
    audio.muted = false;
  }

  function setMusicUI(playing) {
    if (!musicBtn) return;
    musicBtn.classList.toggle("is-playing", playing);
    musicBtn.setAttribute("aria-pressed", String(playing));
    musicBtn.setAttribute("aria-label", playing ? "توقف موسیقی" : "پخش موسیقی");
    musicBtn.title = playing ? "توقف موسیقی" : "پخش موسیقی";
  }

  function seekToStart(force) {
    if (!audio || audio.readyState < 1) return;
    const dur = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : START_AT + 1;
    const target = Math.min(START_AT, Math.max(0, dur - 1));
    if (force || audio.currentTime < target - 0.35) {
      try {
        audio.currentTime = target;
      } catch (_) {}
    }
  }

  function disarmGesture() {
    if (musicBtn) musicBtn.classList.remove("is-armed");
    if (!gestureArmed) return;
    gestureArmed = false;
    GESTURE_EVENTS.forEach((type) => {
      document.removeEventListener(type, onFirstGesture, true);
    });
  }

  function onFirstGesture(event) {
    if (!gestureArmed) return;
    if (musicBtn && event.target && (event.target === musicBtn || musicBtn.contains(event.target))) return;
    if (event.type === "wheel" && navigator.userActivation && !navigator.userActivation.isActive) return;
    disarmGesture();
    if (userPaused || !audio) return;
    const wasMuted = audio.muted || mutedAutoplay;
    audio.muted = false;
    mutedAutoplay = false;
    seekToStart(wasMuted);
    let p;
    try {
      p = audio.play();
    } catch (_) {}
    if (p && p.catch) p.catch(() => setMusicUI(false));
    if (!audio.paused) setMusicUI(true);
  }

  function armGesture() {
    if (gestureArmed || !audio) return;
    gestureArmed = true;
    if (musicBtn) musicBtn.classList.add("is-armed");
    GESTURE_EVENTS.forEach((type) => {
      document.addEventListener(type, onFirstGesture, { capture: true, passive: true });
    });
  }

  async function attemptAutoplay() {
    if (!audio || userPaused) return;
    audio.muted = false;
    seekToStart(true);
    try {
      await audio.play();
      mutedAutoplay = false;
      disarmGesture();
      setMusicUI(!audio.paused && !audio.muted);
    } catch (_) {
      /* اگر مرورگر پخش با صدا را بلاک کرد، بی‌صدا ادامه می‌دهیم تا با اولین لمس/اسکرول صدا بی‌درنگ روشن شود */
      try {
        audio.muted = true;
        await audio.play();
        mutedAutoplay = true;
        setMusicUI(false);
        armGesture();
      } catch (_) {
        audio.muted = false;
        mutedAutoplay = false;
        setMusicUI(false);
        armGesture();
      }
    }
  }

  if (audio) {
    audio.addEventListener("loadedmetadata", () => {
      if (audio.currentTime < START_AT) seekToStart(true);
    });
    audio.addEventListener("playing", () => {
      seekToStart(false);
      if (!audio.muted) setMusicUI(true);
    });
    audio.addEventListener("play", () => {
      if (!audio.muted) seekToStart(false);
    });
    audio.addEventListener("pause", () => setMusicUI(false));
    audio.addEventListener("error", () => setMusicUI(false));
    audio.addEventListener("ended", () => {
      try {
        audio.currentTime = START_AT;
      } catch (_) {}
      if (!userPaused) {
        const p = audio.play();
        if (p && p.catch) p.catch(() => setMusicUI(false));
      }
    });

    if (musicBtn) {
      musicBtn.addEventListener("click", async () => {
        if (userPaused) {
          userPaused = false;
          disarmGesture();
          audio.muted = false;
          mutedAutoplay = false;
          seekToStart(false);
          try {
            await audio.play();
          } catch (_) {
            toast("پخش موسیقی ممکن نشد؛ دوباره تلاش کنید.");
          }
          return;
        }
        if (!audio.paused && !audio.muted) {
          userPaused = true;
          disarmGesture();
          audio.pause();
          return;
        }
        userPaused = false;
        disarmGesture();
        audio.muted = false;
        mutedAutoplay = false;
        seekToStart(false);
        try {
          await audio.play();
        } catch (_) {
          toast("پخش موسیقی ممکن نشد؛ دوباره تلاش کنید.");
        }
      });
    }

    attemptAutoplay();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && audio.paused && !userPaused) attemptAutoplay();
    });
  }

  /* ============================================================
     ناوبری بین دو صفحه
     ============================================================ */
  const book = $("#book");
  const sections = { invite: $("#invite"), photo: $("#photo") };
  const dots = $$(".rail__dot");

  function goTo(name, smooth = true) {
    const target = sections[name];
    if (!target || target.hidden) return;
    target.scrollIntoView({
      behavior: smooth && !reduced ? "smooth" : "auto",
      block: "start",
    });
  }

  function setActivePage(name) {
    dots.forEach((dot) => {
      const on = dot.dataset.goto === name;
      dot.classList.toggle("is-active", on);
      if (on) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
    try {
      const nextUrl = name === "invite" ? location.pathname + location.search : "#photo";
      if (location.hash !== (name === "invite" ? "" : "#photo")) {
        history.replaceState(null, "", nextUrl);
      }
    } catch (_) {}
  }

  $$("[data-goto]").forEach((el) => {
    el.addEventListener("click", () => goTo(el.dataset.goto));
  });
  dots.forEach((dot) => dot.addEventListener("click", () => goTo(dot.dataset.goto)));

  if (book && "IntersectionObserver" in window) {
    const pageObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActivePage(entry.target.id);
        });
      },
      { root: book, threshold: 0.55 }
    );
    Object.values(sections).forEach((sec) => sec && pageObserver.observe(sec));
  }

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const t = event.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (event.key === "ArrowDown" || event.key === "PageDown" || event.key === "End") {
      event.preventDefault();
      goTo("photo");
    } else if (event.key === "ArrowUp" || event.key === "PageUp" || event.key === "Home") {
      event.preventDefault();
      goTo("invite");
    }
  });

  /* ============================================================
     قاب عکس یادگاری
     ============================================================ */
  const booth = $("#booth");
  const panels = {
    idle: $("#idlePanel"),
    live: $("#livePanel"),
    result: $("#resultPanel"),
    sent: $("#sentPanel"),
  };
  const stageIdle = $("#stageIdle");
  const video = $("#camera");
  const resultImg = $("#resultImg");
  const countdown = $("#countdown");
  const countdownNum = $("#countdownNum");
  const flash = $("#flash");

  const startCamBtn = $("#startCamBtn");
  const startCamLabel = $("#startCamLabel");
  const camMsg = $("#camMsg");
  const shutterBtn = $("#shutterBtn");
  const flipBtn = $("#flipBtn");
  const pickBtnIdle = $("#pickBtnIdle");
  const pickBtnLive = $("#pickBtnLive");
  const phoneCamBtn = $("#phoneCamBtn");
  const closeCamBtn = $("#closeCamBtn");
  const liveHint = $("#liveHint");

  const guestName = $("#guestName");
  const guestNote = $("#guestNote");
  const formMsg = $("#formMsg");
  const sendBtn = $("#sendBtn");
  const sendLabel = $("#sendLabel");
  const retakeBtn = $("#retakeBtn");
  const downloadBtn = $("#downloadBtn");
  const downloadBtnSent = $("#downloadBtnSent");
  const againBtn = $("#againBtn");
  const sentTitle = $("#sentTitle");

  const galleryInput = $("#galleryInput");
  const phoneCamInput = $("#phoneCamInput");

  const uploadForm = $("#uploadForm");
  const uploadSink = $("#uploadSink");
  const uploadName = $("#uploadName");
  const uploadMessage = $("#uploadMessage");
  const uploadNext = $("#uploadNext");
  const photoFile = $("#photoFile");

  const gallerySupported = "createObjectURL" in URL;

  let state = "idle"; // idle | live | arming | result | sending | sent
  let stream = null;
  let facingMode = "user";
  let starting = false;
  let counting = false;
  let sourcePhoto = null; // canvas حاوی عکس خام
  let previewUrl = null;
  let composeSeq = 0;
  let composeTimer = null;
  let photoInView = true;
  let pendingSend = false;
  let sendToken = "";
  let sendPollTimer = null;
  let sendFallbackTimer = null;
  let sendBlob = null;

  /* ---------- وضعیت رابط ---------- */
  function panelForState(s) {
    if (s === "live" || s === "arming") return "live";
    if (s === "sent") return "sent";
    if (s === "result" || s === "sending") return "result";
    return "idle";
  }

  function renderState() {
    if (booth) booth.dataset.state = state;
    const panel = panelForState(state);
    if (panels.idle) panels.idle.hidden = panel !== "idle";
    if (panels.live) panels.live.hidden = panel !== "live";
    if (panels.result) panels.result.hidden = panel !== "result";
    if (panels.sent) panels.sent.hidden = panel !== "sent";

    const cameraPhase = state === "live" || state === "arming";
    const resultPhase = state === "result" || state === "sending" || state === "sent";
    if (stageIdle) stageIdle.hidden = cameraPhase || resultPhase;
    if (video) video.hidden = !cameraPhase;
    if (resultImg) resultImg.hidden = !resultPhase;
  }

  function showCamMsg(text) {
    if (!camMsg) return;
    camMsg.textContent = text;
    camMsg.hidden = false;
  }
  function hideCamMsg() {
    if (!camMsg) return;
    camMsg.hidden = true;
    camMsg.textContent = "";
  }
  function showFormMsg(text) {
    if (!formMsg) return;
    formMsg.textContent = text;
    formMsg.hidden = false;
  }
  function hideFormMsg() {
    if (!formMsg) return;
    formMsg.hidden = true;
    formMsg.textContent = "";
  }

  function resetStartBtn() {
    if (!startCamBtn) return;
    startCamBtn.disabled = false;
    startCamBtn.classList.remove("is-loading");
    if (startCamLabel) startCamLabel.textContent = "روشن کردن دوربین";
  }
  function setLiveControlsDisabled(disabled) {
    if (shutterBtn) shutterBtn.disabled = disabled;
    if (closeCamBtn) closeCamBtn.disabled = disabled;
    if (flipBtn) flipBtn.disabled = disabled;
    if (pickBtnLive) pickBtnLive.disabled = disabled;
  }

  /* ---------- دوربین ---------- */
  function cameraSupported() {
    return !!(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function");
  }

  function cameraErrorMessage(err) {
    const name = err && err.name;
    if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") {
      return "اجازهٔ دسترسی به دوربین داده نشد؛ می‌توانید عکس را از گالری انتخاب کنید.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "دوربینی پیدا نشد؛ می‌توانید عکس را از گالری انتخاب کنید.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "دوربین در دسترس نیست؛ شاید برنامهٔ دیگری از آن استفاده می‌کند.";
    }
    return "باز کردن دوربین ممکن نشد؛ می‌توانید عکس را از گالری انتخاب کنید.";
  }

  function stopStream() {
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (_) {}
      });
      stream = null;
    }
    if (video) {
      try {
        video.srcObject = null;
      } catch (_) {}
    }
  }

  function stopCameraToIdle() {
    stopStream();
    if (state === "live" || state === "arming") {
      state = "idle";
      renderState();
    }
  }

  async function startCamera() {
    if (starting || counting) return;
    hideCamMsg();
    if (!cameraSupported()) {
      showCamMsg("دوربین در این مرورگر در دسترس نیست؛ لطفاً عکس را از گالری انتخاب کنید.");
      return;
    }
    starting = true;
    if (startCamBtn) {
      startCamBtn.disabled = true;
      startCamBtn.classList.add("is-loading");
    }
    if (startCamLabel) startCamLabel.textContent = "در حال باز کردن دوربین…";
    try {
      stopStream();
      const baseVideo = {
        facingMode: { ideal: facingMode },
        width: { ideal: 1280 },
        height: { ideal: 1280 },
      };
      let s;
      try {
        s = await navigator.mediaDevices.getUserMedia({ audio: false, video: baseVideo });
      } catch (err) {
        const n = err && err.name;
        if (n === "OverconstrainedError" || n === "NotFoundError" || n === "ConstraintNotSatisfiedError") {
          s = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
        } else {
          throw err;
        }
      }

      if (!photoInView) {
        s.getTracks().forEach((t) => t.stop());
        starting = false;
        resetStartBtn();
        return;
      }

      stream = s;
      if (video) {
        video.muted = true;
        video.srcObject = s;
        video.classList.toggle("is-mirror", facingMode === "user");
        try {
          await video.play();
        } catch (_) {}
      }

      let camCount = 0;
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        camCount = devices.filter((d) => d.kind === "videoinput").length;
      } catch (_) {}
      if (flipBtn) flipBtn.hidden = camCount < 2;

      starting = false;
      resetStartBtn();
      setLiveControlsDisabled(false);
      hideCamMsg();
      hideFormMsg();
      state = "live";
      renderState();
    } catch (err) {
      starting = false;
      resetStartBtn();
      stopStream();
      state = "idle";
      renderState();
      showCamMsg(cameraErrorMessage(err));
    }
  }

  async function flipCamera() {
    if (starting || counting || state !== "live") return;
    facingMode = facingMode === "user" ? "environment" : "user";
    await startCamera();
  }

  /* ---------- گرفتن عکس با شمارش معکوس ---------- */
  function animateCountNumber(num) {
    if (!countdownNum) return;
    countdownNum.textContent = num;
    countdownNum.style.animation = "none";
    void countdownNum.offsetWidth;
    countdownNum.style.animation = "";
  }

  async function handleShutter() {
    if (state !== "live" || counting || !stream || !video || !video.videoWidth) return;
    counting = true;
    state = "arming";
    setLiveControlsDisabled(true);
    hideCamMsg();
    try {
      for (const num of ["۳", "۲", "۱"]) {
        animateCountNumber(num);
        if (countdown) countdown.hidden = false;
        await sleep(reduced ? 200 : 650);
      }
    } finally {
      if (countdown) countdown.hidden = true;
      counting = false;
    }

    /* اگر در حین شمارش از صفحهٔ عکس خارج شده باشیم، عکسی گرفته نمی‌شود */
    if (!stream || state !== "arming") return;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) {
      state = "live";
      setLiveControlsDisabled(false);
      renderState();
      return;
    }

    const maxSide = 1600;
    const k = Math.min(1, maxSide / Math.max(vw, vh));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(vw * k));
    c.height = Math.max(1, Math.round(vh * k));
    const cx = c.getContext("2d");
    cx.drawImage(video, 0, 0, c.width, c.height);
    sourcePhoto = c;

    stopStream();
    if (flash) {
      flash.classList.remove("is-flash");
      void flash.offsetWidth;
      flash.classList.add("is-flash");
    }
    if (navigator.vibrate) {
      try {
        navigator.vibrate(12);
      } catch (_) {}
    }
    await showResult();
  }

  /* ---------- انتخاب فایل از گالری / دوربین گوشی ---------- */
  function fileToCanvas(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        if (!img.naturalWidth || !img.naturalHeight) {
          reject(new Error("empty-image"));
          return;
        }
        const maxSide = 1800;
        const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * k));
        c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const cx = c.getContext("2d");
        cx.imageSmoothingQuality = "high";
        cx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("decode-image"));
      };
      img.src = url;
    });
  }

  async function handleFile(file) {
    if (!file) return;
    if (!file.type || !file.type.startsWith("image/")) {
      toast("لطفاً یک فایل تصویری انتخاب کنید.");
      return;
    }
    if (file.size > 30 * 1024 * 1024) {
      toast("حجم عکس زیاد است؛ لطفاً عکس کوچک‌تری انتخاب کنید.");
      return;
    }
    try {
      const canvas = await fileToCanvas(file);
      stopStream();
      counting = false;
      setLiveControlsDisabled(false);
      if (countdown) countdown.hidden = true;
      sourcePhoto = canvas;
      hideCamMsg();
      hideFormMsg();
      endSendingUI();
      await showResult();
    } catch (_) {
      toast("این فایل عکس خوانده نشد؛ لطفاً یک عکس JPG یا PNG انتخاب کنید.");
    }
  }

  function pickFile(input) {
    if (!input) return;
    input.value = "";
    input.click();
  }

  /* ---------- ساخت قاب یادگاری روی Canvas ---------- */
  const CARD = { w: 1080, h: 1512 };
  const MAT = { x: 279, y: 262, w: 522, h: 640, pad: 26, radius: 16 };
  const PHOTO = { x: 305, y: 288, w: 470, h: 588, radius: 9 };

  const composeCanvas = document.createElement("canvas");
  composeCanvas.width = CARD.w;
  composeCanvas.height = CARD.h;
  const composeCtx = composeCanvas.getContext("2d");

  const bgImg = new Image();
  bgImg.decoding = "async";
  bgImg.src = "assets/img/paper-flowers.webp";
  let bgPromise = null;

  function ensureBg() {
    if (bgImg.complete && bgImg.naturalWidth) return Promise.resolve();
    if (!bgPromise) {
      bgPromise = new Promise((resolve) => {
        bgImg.addEventListener("load", resolve, { once: true });
        bgImg.addEventListener("error", resolve, { once: true });
      });
    }
    return bgPromise;
  }

  let fontsPromise = null;
  function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    if (!fontsPromise) {
      const sample = "حانیه مسعود ۹ دی ۱۴۰۵";
      fontsPromise = Promise.all([
        document.fonts.load('300 30px "Vazirmatn"', sample),
        document.fonts.load('400 30px "Vazirmatn"', sample),
        document.fonts.load('500 32px "Vazirmatn"', sample),
        document.fonts.load('600 68px "Vazirmatn"', sample),
        document.fonts.load('700 68px "Vazirmatn"', sample),
      ])
        .then(() => document.fonts.ready)
        .catch(() => {});
    }
    return fontsPromise;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.arcTo(x + w, y, x + w, y + rr, rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    ctx.lineTo(x + rr, y + h);
    ctx.arcTo(x, y + h, x, y + h - rr, rr);
    ctx.lineTo(x, y + rr);
    ctx.arcTo(x, y, x + rr, y, rr);
    ctx.closePath();
  }

  function drawCover(ctx, src, x, y, w, h) {
    const iw = src.naturalWidth || src.videoWidth || src.width;
    const ih = src.naturalHeight || src.videoHeight || src.height;
    if (!iw || !ih) return;
    const scale = Math.max(w / iw, h / ih);
    const sw = w / scale;
    const sh = h / scale;
    const sx = (iw - sw) / 2;
    const sy = (ih - sh) / 2;
    ctx.drawImage(src, sx, sy, sw, sh, x, y, w, h);
  }

  function drawTinyFlower(ctx, cx, cy, r, petal, center) {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.ellipse(
        cx + Math.cos(a) * r * 1.08,
        cy + Math.sin(a) * r * 1.08,
        r * 0.86,
        r * 0.56,
        a,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = petal;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = center;
    ctx.fill();
    ctx.restore();
  }

  function fitFont(ctx, text, weight, maxSize, minSize, maxWidth) {
    let size = maxSize;
    while (size > minSize) {
      ctx.font = `${weight} ${size}px ${CONFIG.font}`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 1;
    }
    ctx.font = `${weight} ${size}px ${CONFIG.font}`;
    return size;
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let idx = 0;
    while (idx < words.length && lines.length < maxLines) {
      let line = words[idx++];
      while (idx < words.length) {
        const test = line + " " + words[idx];
        if (ctx.measureText(test).width <= maxWidth) {
          line = test;
          idx++;
        } else {
          break;
        }
      }
      lines.push(line);
    }
    if (idx < words.length && lines.length) {
      let last = lines[lines.length - 1];
      while (last.length > 1 && ctx.measureText(last + "…").width > maxWidth) {
        last = last.slice(0, -1);
      }
      lines[lines.length - 1] = last.trimEnd() + "…";
    }
    return lines;
  }

  function drawCard(ctx) {
    ctx.save();
    ctx.clearRect(0, 0, CARD.w, CARD.h);

    if (bgImg.naturalWidth) {
      ctx.drawImage(bgImg, 0, 0, CARD.w, CARD.h);
    } else {
      ctx.fillStyle = "#f6f5f3";
      ctx.fillRect(0, 0, CARD.w, CARD.h);
    }

    /* حاشیهٔ کاغذی عکس */
    ctx.save();
    ctx.shadowColor = "rgba(68, 50, 36, 0.30)";
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 18;
    roundRectPath(ctx, MAT.x, MAT.y, MAT.w, MAT.h, MAT.radius);
    ctx.fillStyle = "#fffdf9";
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, MAT.x + 0.75, MAT.y + 0.75, MAT.w - 1.5, MAT.h - 1.5, MAT.radius);
    ctx.strokeStyle = "rgba(70, 52, 38, 0.10)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    /* خود عکس با برش ۴:۵ */
    ctx.save();
    roundRectPath(ctx, PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h, PHOTO.radius);
    ctx.clip();
    drawCover(ctx, sourcePhoto, PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, PHOTO.x + 0.5, PHOTO.y + 0.5, PHOTO.w - 1, PHOTO.h - 1, PHOTO.radius);
    ctx.strokeStyle = "rgba(27, 25, 23, 0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    /* متن‌های قاب */
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.direction = "rtl";

    const cx = CARD.w / 2;

    const names = "حانیه و مسعود";
    ctx.fillStyle = "#1c1a18";
    fitFont(ctx, names, 700, 68, 48, 900);
    ctx.fillText(names, cx, 1086);

    const oy = 1132;
    ctx.strokeStyle = "rgba(158, 88, 108, 0.42)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 162, oy);
    ctx.lineTo(cx - 36, oy);
    ctx.moveTo(cx + 36, oy);
    ctx.lineTo(cx + 162, oy);
    ctx.stroke();
    drawTinyFlower(ctx, cx, oy, 6.5, "#dc9fb0", "#b9825b");

    ctx.fillStyle = "#504a43";
    ctx.font = `500 35px ${CONFIG.font}`;
    ctx.fillText("چهارشنبه ۹ دی ۱۴۰۵", cx, 1200);

    let y = 1268;
    const gName = (guestName && guestName.value ? guestName.value : "").trim();
    const gNote = (guestNote && guestNote.value ? guestNote.value : "").trim();

    if (gName) {
      const fromLine = "از طرفِ " + gName;
      ctx.fillStyle = "#9e586c";
      fitFont(ctx, fromLine, 500, 32, 23, 780);
      ctx.fillText(fromLine, cx, y);
      y += 64;
    }

    if (gNote) {
      ctx.fillStyle = "#55504a";
      ctx.font = `300 30px ${CONFIG.font}`;
      const lines = wrapLines(ctx, "«" + gNote + "»", 840, 2);
      lines.forEach((line, i) => ctx.fillText(line, cx, y + i * 42));
    }

    ctx.restore();
    ctx.restore();
  }

  async function composeBlob() {
    if (!sourcePhoto) return null;
    await Promise.all([ensureBg(), ensureFonts()]);
    drawCard(composeCtx);
    return new Promise((resolve) => {
      composeCanvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.9);
    });
  }

  function showPreviewFromBlob(blob) {
    if (!blob || !resultImg) return;
    const url = URL.createObjectURL(blob);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = url;
    resultImg.src = url;
  }

  async function refreshPreview() {
    const seq = ++composeSeq;
    const blob = await composeBlob();
    if (blob && seq === composeSeq) showPreviewFromBlob(blob);
    return blob;
  }

  function scheduleCompose() {
    clearTimeout(composeTimer);
    composeTimer = setTimeout(() => {
      if (!sourcePhoto) return;
      refreshPreview();
    }, 160);
  }

  /* ---------- حالت‌ها ---------- */
  async function showResult() {
    hideCamMsg();
    hideFormMsg();
    endSendingUI();
    state = "result";
    renderState();
    await refreshPreview();
  }

  function resetBooth() {
    stopStream();
    clearTimeout(composeTimer);
    if (pendingSend) cancelPendingSend();
    sendBlob = null;
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }
    if (resultImg) resultImg.removeAttribute("src");
    sourcePhoto = null;
    composeSeq++;
    counting = false;
    starting = false;
    if (countdown) countdown.hidden = true;
    if (flash) flash.classList.remove("is-flash");
    hideCamMsg();
    hideFormMsg();
    endSendingUI();
    resetStartBtn();
    setLiveControlsDisabled(false);
    state = "idle";
    renderState();
  }

  async function retake() {
    resetBooth();
    await startCamera();
  }

  function beginSendingUI() {
    hideFormMsg();
    if (sendBtn) {
      sendBtn.classList.add("is-loading");
      sendBtn.disabled = true;
    }
    if (sendLabel) sendLabel.textContent = "در حال ارسال…";
    [guestName, guestNote, retakeBtn, downloadBtn].forEach((el) => {
      if (el) el.disabled = true;
    });
    state = "sending";
    renderState();
  }

  function endSendingUI() {
    if (sendBtn) {
      sendBtn.classList.remove("is-loading");
      sendBtn.disabled = false;
    }
    if (sendLabel) sendLabel.textContent = "ارسال برای حانیه و مسعود";
    [guestName, guestNote, retakeBtn, downloadBtn].forEach((el) => {
      if (el) el.disabled = false;
    });
  }

  function cancelPendingSend() {
    pendingSend = false;
    clearInterval(sendPollTimer);
    clearTimeout(sendFallbackTimer);
    sendPollTimer = null;
    sendFallbackTimer = null;
  }

  function sinkHref() {
    if (!uploadSink) return "";
    try {
      return uploadSink.contentWindow.location.href || "";
    } catch (_) {
      return "";
    }
  }

  function checkSinkSuccess() {
    if (!pendingSend || !sendToken) return;
    const href = sinkHref();
    if (href && href.includes("t=" + sendToken)) finishSend(true);
  }

  function finishSend(ok, reason) {
    if (!pendingSend) return;
    cancelPendingSend();
    if (ok) {
      if (sendBlob) showPreviewFromBlob(sendBlob);
      hideFormMsg();
      state = "sent";
      endSendingUI();
      renderState();
      if (sentTitle) {
        try {
          sentTitle.focus({ preventScroll: true });
        } catch (_) {}
      }
      toast("یادگاری‌تان برای حانیه و مسعود فرستاده شد.");
    } else {
      state = "result";
      endSendingUI();
      renderState();
      showFormMsg(
        reason === "timeout"
          ? "ارسال طول کشید؛ اتصال اینترنت را بررسی کنید و دوباره تلاش کنید."
          : "ارسال نشد؛ اتصال اینترنت را بررسی کنید و دوباره بزنید. می‌توانید عکس را دانلود هم بکنید."
      );
    }
  }

  async function sendPhoto() {
    if (state === "sending" || state === "sent" || !sourcePhoto || pendingSend) return;
    beginSendingUI();
    try {
      const blob = await composeBlob();
      if (!blob) throw new Error("no-image");
      if (!uploadForm || !uploadSink || !photoFile) throw new Error("no-form");
      if (typeof DataTransfer === "undefined") throw new Error("no-datatransfer");

      const name = (guestName && guestName.value ? guestName.value : "").trim() || "یک مهمان";
      const note = (guestNote && guestNote.value ? guestNote.value : "").trim();

      sendToken = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

      if (uploadName) uploadName.value = name;
      if (uploadMessage) uploadMessage.value = note || "—";
      if (uploadNext) uploadNext.value = new URL("thanks.html?photo=sent&t=" + sendToken, location.href).href;

      const dt = new DataTransfer();
      dt.items.add(new File([blob], `yadgari-${sendToken}.jpg`, { type: "image/jpeg" }));
      photoFile.files = dt.files;

      sendBlob = blob;
      pendingSend = true;
      uploadForm.submit();

      sendPollTimer = setInterval(checkSinkSuccess, 350);
      sendFallbackTimer = setTimeout(() => {
        if (pendingSend) finishSend(false, "timeout");
      }, 30000);
    } catch (_) {
      if (pendingSend) cancelPendingSend();
      state = "result";
      endSendingUI();
      renderState();
      showFormMsg("ارسال نشد؛ لطفاً دوباره تلاش کنید. می‌توانید عکس را دانلود هم بکنید.");
    }
  }

  async function downloadPhoto() {
    if (!sourcePhoto) return;
    try {
      const blob = await composeBlob();
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "yadgari-hanieh-masoud.jpg";
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast("عکس یادگاری در حال دانلود است.");
    } catch (_) {
      toast("دانلود عکس ممکن نشد؛ دوباره تلاش کنید.");
    }
  }

  /* ---------- رویدادها ---------- */
  if (startCamBtn) startCamBtn.addEventListener("click", startCamera);
  if (shutterBtn) shutterBtn.addEventListener("click", handleShutter);
  if (flipBtn) flipBtn.addEventListener("click", flipCamera);
  if (closeCamBtn) {
    closeCamBtn.addEventListener("click", () => {
      if (counting) return;
      stopCameraToIdle();
      hideCamMsg();
    });
  }
  if (pickBtnIdle) pickBtnIdle.addEventListener("click", () => pickFile(galleryInput));
  if (pickBtnLive) pickBtnLive.addEventListener("click", () => pickFile(galleryInput));
  if (phoneCamBtn) phoneCamBtn.addEventListener("click", () => pickFile(phoneCamInput));

  if (galleryInput) {
    galleryInput.addEventListener("change", () => {
      const f = galleryInput.files && galleryInput.files[0];
      handleFile(f);
    });
  }
  if (phoneCamInput) {
    phoneCamInput.addEventListener("change", () => {
      const f = phoneCamInput.files && phoneCamInput.files[0];
      handleFile(f);
    });
  }

  if (guestName) guestName.addEventListener("input", scheduleCompose);
  if (guestNote) guestNote.addEventListener("input", scheduleCompose);
  if (uploadSink) uploadSink.addEventListener("load", checkSinkSuccess);
  window.addEventListener("message", (event) => {
    if (!pendingSend || event.origin !== location.origin) return;
    const data = event.data;
    if (data && data.type === "guest-photo-sent" && (!data.token || data.token === sendToken)) {
      finishSend(true);
    }
  });
  if (sendBtn) sendBtn.addEventListener("click", sendPhoto);
  if (retakeBtn) retakeBtn.addEventListener("click", retake);
  if (againBtn) againBtn.addEventListener("click", retake);
  if (downloadBtn) downloadBtn.addEventListener("click", downloadPhoto);
  if (downloadBtnSent) downloadBtnSent.addEventListener("click", downloadPhoto);

  /* وقتی از صفحهٔ عکس دور می‌شویم دوربین خاموش شود */
  if (book && "IntersectionObserver" in window && sections.photo) {
    const camObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          photoInView = entry.isIntersecting;
          if (!entry.isIntersecting && (stream || state === "live" || state === "arming")) {
            counting = false;
            stopCameraToIdle();
            hideCamMsg();
          }
        });
      },
      { root: book, threshold: 0.15 }
    );
    camObserver.observe(sections.photo);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && (stream || state === "live" || state === "arming")) {
      counting = false;
      stopCameraToIdle();
    }
  });
  window.addEventListener("pagehide", stopStream);

  /* ---------- مقدار اولیه ---------- */
  try {
    const params = new URLSearchParams(location.search);
    const to = params.get("to") || params.get("name");
    if (to && guestName) guestName.value = to.trim().slice(0, 28);
  } catch (_) {}

  renderState();
  setActivePage("invite");
  if (location.hash === "#photo" && sections.photo && !sections.photo.hidden) {
    requestAnimationFrame(() => {
      goTo("photo", false);
      setActivePage("photo");
    });
  }

  /* برای دسترسی سریع در کنسول */
  window.__invite = { goTo, CONFIG };
})();
