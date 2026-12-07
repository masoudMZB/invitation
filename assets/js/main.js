/* ============================================================
   دعوت‌نامه عقد — مسعود و حانیه
   منطق تعامل، انیمیشن و داده‌ها
   ============================================================ */
(() => {
  "use strict";

  /* ---------- تنظیمات (اینجا را ویرایش کنید) ---------- */
  const CONFIG = {
    weddingISO: "2026-12-30T18:00:00+03:30",
    weddingEndISO: "2026-12-30T23:30:00+03:30",
    venueName: "تالار",
    address: "تهران، آدرس دقیق تالار",
    mapsQuery: "تهران",
    rsvpPhone: "", // مثال: 989121234567
    music: "assets/music/invitation.mp3",
    couple: "مسعود و حانیه",
    storageKey: "rsvp:masoud-hanieh"
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const FA = "۰۱۲۳۴۵۶۷۸۹";
  const toFa = (value) => String(value).replace(/\d/g, (d) => FA[+d]);
  const pad2 = (n) => String(n).padStart(2, "0");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const body = document.body;

  /* ---------- TOAST ---------- */
  let toastTimer = null;
  function toast(message) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-on"), 3200);
  }

  /* ---------- MUSIC ---------- */
  let padCtx = null;
  let pad = null;

  function unlockAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!padCtx) padCtx = new AC();
    if (padCtx.state === "suspended") padCtx.resume().catch(() => {});
  }

  function createPad() {
    const ctx = padCtx;
    if (!ctx) return null;

    const master = ctx.createGain();
    master.gain.value = 0;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -22;
    comp.knee.value = 24;
    comp.ratio.value = 4;
    comp.attack.value = .02;
    comp.release.value = .6;
    master.connect(comp);
    comp.connect(ctx.destination);

    const delay = ctx.createDelay(2);
    delay.delayTime.value = .46;
    const feedback = ctx.createGain();
    feedback.gain.value = .3;
    const wet = ctx.createGain();
    wet.gain.value = .34;
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(master);

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 380;
    droneFilter.Q.value = .5;

    const droneGain = ctx.createGain();
    droneGain.gain.value = .05;
    droneFilter.connect(droneGain);
    droneGain.connect(master);
    droneGain.connect(delay);

    [73.42, 146.83, 220].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? "sine" : "triangle";
      osc.frequency.value = freq;
      osc.detune.value = i === 1 ? 4 : i === 2 ? -5 : 0;
      const gain = ctx.createGain();
      gain.gain.value = [.9, .32, .16][i];
      osc.connect(gain);
      gain.connect(droneFilter);
      osc.start();
    });

    const lfo = ctx.createOscillator();
    lfo.frequency.value = .05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);
    lfo.start();

    const scale = [293.66, 311.13, 349.23, 392, 440, 466.16, 523.25, 587.33];
    let step = 3;
    let timer = null;
    let stopped = true;

    function pluck() {
      if (stopped) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = "triangle";
      osc.frequency.value = scale[step % scale.length] * (Math.random() > .82 ? 2 : 1);
      osc.detune.value = (Math.random() - .5) * 8;
      filter.type = "lowpass";
      filter.frequency.value = 1400;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(.13, t + .025);
      gain.gain.exponentialRampToValueAtTime(.0001, t + 3.4);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      gain.connect(delay);
      osc.start(t);
      osc.stop(t + 3.5);
      step += [1, 1, 2, -1, -2][Math.floor(Math.random() * 5)];
      timer = setTimeout(pluck, 2900 + Math.random() * 2200);
    }

    return {
      start() {
        if (!stopped) return;
        stopped = false;
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        const t = ctx.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setValueAtTime(Math.max(master.gain.value, .0001), t);
        master.gain.linearRampToValueAtTime(.62, t + 2.2);
        pluck();
      },
      stop() {
        stopped = true;
        clearTimeout(timer);
        const t = ctx.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setValueAtTime(Math.max(master.gain.value, .0001), t);
        master.gain.linearRampToValueAtTime(0, t + .9);
      }
    };
  }

  const audio = $("#bgm");
  const Music = {
    playing: false,
    usingPad: false,
    async start() {
      if (this.playing) return;
      if (audio && CONFIG.music) {
        if (!audio.getAttribute("src")) audio.setAttribute("src", CONFIG.music);
        try {
          audio.volume = .55;
          await audio.play();
          this.playing = true;
          this.usingPad = false;
          updateMusicUI();
          return;
        } catch (_) {
          /* فایل موزیک موجود نیست؛ فالبک محیطی */
        }
      }
      this.startPad();
    },
    startPad() {
      if (!pad) pad = createPad();
      if (pad) pad.start();
      this.playing = true;
      this.usingPad = true;
      updateMusicUI();
    },
    stop() {
      if (audio && !audio.paused) audio.pause();
      if (pad) pad.stop();
      this.playing = false;
      updateMusicUI();
    },
    toggle() {
      if (this.playing) this.stop();
      else this.start();
    }
  };

  function updateMusicUI() {
    const btn = $("#musicBtn");
    if (!btn) return;
    btn.classList.toggle("is-playing", Music.playing);
    btn.setAttribute("aria-pressed", String(Music.playing));
    btn.setAttribute("aria-label", Music.playing ? "توقف موسیقی" : "پخش موسیقی");
  }

  /* ---------- DUST PARTICLES ---------- */
  let dustStarted = false;
  function initDust() {
    if (dustStarted) return;
    const canvas = $("#dust");
    if (!canvas) return;
    dustStarted = true;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let particles = [];
    let active = true;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.round(Math.min(85, (width * height) / 17000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.4 + .3,
        vy: -(Math.random() * .28 + .05),
        vx: (Math.random() - .5) * .12,
        a: Math.random() * .34 + .1,
        tw: Math.random() * Math.PI * 2
      }));
    };

    const draw = (time = 0) => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.x += p.vx + Math.sin(time * .0006 + p.tw) * .06;
        p.y += p.vy;
        if (p.y < -4) { p.y = height + 4; p.x = Math.random() * width; }
        if (p.x < -4) p.x = width + 4;
        if (p.x > width + 4) p.x = -4;
        ctx.globalAlpha = p.a * (.58 + .42 * Math.sin(time * .001 + p.tw));
        ctx.fillStyle = "#e3c778";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    resize();

    if (reduced) {
      draw(0);
      return;
    }

    window.addEventListener("resize", resize, { passive: true });

    const hero = $(".hero");
    if (hero && "IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        active = entry.isIntersecting;
      }, { threshold: 0 }).observe(hero);
    }

    const loop = (time) => {
      if (active) draw(time);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ---------- REVEAL ON SCROLL ---------- */
  let revealIO = null;
  function initReveal() {
    if (revealIO || !("IntersectionObserver" in window)) {
      $$(".reveal").forEach((el) => el.classList.add("in-view"));
      return;
    }
    revealIO = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      });
    }, { threshold: .12, rootMargin: "0px 0px -8% 0px" });
    $$(".reveal").forEach((el) => revealIO.observe(el));
  }

  /* ---------- COUNTDOWN ---------- */
  let countdownTimer = null;
  function initCountdown() {
    if (countdownTimer) return;
    const target = new Date(CONFIG.weddingISO).getTime();
    const els = {
      d: $("#cd-d"), h: $("#cd-h"), m: $("#cd-m"), s: $("#cd-s")
    };

    function set(el, text) {
      if (!el || el.textContent === text) return;
      el.textContent = text;
      el.classList.remove("is-tick");
      void el.offsetWidth;
      el.classList.add("is-tick");
    }

    function tick() {
      let diff = target - Date.now();
      if (diff < 0) diff = 0;
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor(diff / 3600000) % 24;
      const minutes = Math.floor(diff / 60000) % 60;
      const seconds = Math.floor(diff / 1000) % 60;
      set(els.d, toFa(days));
      set(els.h, toFa(pad2(hours)));
      set(els.m, toFa(pad2(minutes)));
      set(els.s, toFa(pad2(seconds)));
    }

    tick();
    countdownTimer = setInterval(tick, 1000);
  }

  /* ---------- VENUE + GUEST ---------- */
  function initContent() {
    const venueName = $("#venueName");
    const venueAddress = $("#venueAddress");
    const cardVenue = $("#cardVenue");
    const query = CONFIG.mapsQuery || CONFIG.address;

    if (venueName) venueName.textContent = CONFIG.venueName;
    if (venueAddress) venueAddress.textContent = CONFIG.address;
    if (cardVenue) cardVenue.textContent = CONFIG.venueName;

    const gmap = $("#gmapLink");
    if (gmap) gmap.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);

    const neshan = $("#neshanLink");
    if (neshan) neshan.href = "https://neshan.org/maps/search/" + encodeURIComponent(query);

    const guestLine = $("#guestLine");
    const nameInput = $("#rsvpName");
    let guest = "";

    try {
      guest = (new URLSearchParams(window.location.search).get("to") || "").trim().replace(/\s+/g, " ").slice(0, 60);
    } catch (_) { /* ignore */ }

    if (guest) {
      if (guestLine) guestLine.textContent = "مهمان گرامی، " + guest;
      if (nameInput) nameInput.value = guest;
    }

    try {
      const saved = JSON.parse(localStorage.getItem(CONFIG.storageKey) || "null");
      if (saved && saved.name) {
        if (nameInput && !nameInput.value) nameInput.value = saved.name;
        const form = $("#rsvpForm");
        if (form) {
          const guests = form.querySelector('[name="guests"]');
          const note = form.querySelector('[name="note"]');
          const attend = form.querySelector(`[name="attend"][value="${saved.attend === "no" ? "no" : "yes"}"]`);
          if (guests && saved.guests) guests.value = saved.guests;
          if (note && saved.note) note.value = saved.note;
          if (attend) attend.checked = true;
        }
      }
    } catch (_) { /* ignore */ }
  }

  /* ---------- COPY ---------- */
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (_) { /* ignore */ }
      ta.remove();
      return ok;
    }
  }

  /* ---------- ICS ---------- */
  function icsDate(date) {
    return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  }
  function downloadICS() {
    const start = new Date(CONFIG.weddingISO);
    const end = new Date(CONFIG.weddingEndISO);
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Masoud & Hanieh//Wedding Invitation//FA",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:" + Date.now() + "@masoudmzb.github.io",
      "DTSTAMP:" + icsDate(new Date()),
      "DTSTART:" + icsDate(start),
      "DTEND:" + icsDate(end),
      "SUMMARY:عقد " + CONFIG.couple,
      "LOCATION:" + CONFIG.address.replace(/([,;])/g, "\\$1"),
      "DESCRIPTION:با شوق و احترام، منتظر حضور شما هستیم.",
      "END:VEVENT",
      "END:VCALENDAR"
    ];
    const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "masoud-hanieh.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast("فایل تقویم آماده شد");
  }

  /* ---------- RSVP ---------- */
  function initRSVP() {
    const form = $("#rsvpForm");
    const success = $("#rsvpSuccess");
    const waLink = $("#waLink");
    const edit = $("#rsvpEdit");
    if (!form || !success) return;

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const nameField = form.querySelector('[name="name"]');
      const name = (nameField?.value || "").trim();
      if (!name) {
        toast("لطفاً نام و نام خانوادگی را وارد کنید");
        nameField?.focus();
        return;
      }

      const guestsField = form.querySelector('[name="guests"]');
      const guests = guestsField ? guestsField.value : "۲";
      const attendField = form.querySelector('[name="attend"]:checked');
      const attend = attendField ? attendField.value : "yes";
      const noteField = form.querySelector('[name="note"]');
      const note = (noteField?.value || "").trim();

      const message = [
        "سلام " + CONFIG.couple + " 🌿",
        "تأیید حضور در دعوت‌نامه:",
        "نام: " + name,
        "تعداد نفرات: " + guests,
        "وضعیت: " + (attend === "yes" ? "با افتخار حضور دارم" : "متأسفانه نمی‌توانم بیایم"),
        note ? "یادداشت: " + note : ""
      ].filter(Boolean).join("\n");

      const phone = String(CONFIG.rsvpPhone || "").replace(/\D/g, "");
      if (waLink) waLink.href = "https://wa.me/" + phone + "?text=" + encodeURIComponent(message);

      try {
        localStorage.setItem(CONFIG.storageKey, JSON.stringify({
          name, guests, attend, note, at: Date.now()
        }));
      } catch (_) { /* ignore */ }

      success.hidden = false;
      form.hidden = true;
      success.classList.remove("is-on");
      void success.offsetWidth;
      success.classList.add("is-on");
      success.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    });

    edit?.addEventListener("click", () => {
      success.hidden = true;
      form.hidden = false;
      const nameField = form.querySelector('[name="name"]');
      nameField?.focus();
    });
  }

  /* ---------- GATE ---------- */
  const gate = $("#gate");
  const openBtn = $("#openInvite");
  let gateOpened = false;

  function finishGate() {
    if (!gate) return;
    gate.classList.add("is-done");
    gate.setAttribute("aria-hidden", "true");
    body.classList.remove("is-locked");
    body.classList.add("is-ready");
    initReveal();
    initCountdown();
    initDust();
    onScroll();
  }

  function openGate() {
    if (gateOpened) return;
    gateOpened = true;
    unlockAudio();
    Music.start();
    if (!gate) { finishGate(); return; }
    gate.classList.add("is-opening");
    if (reduced) { finishGate(); return; }
    setTimeout(() => gate.classList.add("is-open"), 240);
    setTimeout(finishGate, 1680);
  }

  /* ---------- SCROLL / PARALLAX / PROGRESS ---------- */
  const progressBar = $("#progressBar");
  const parallaxEls = $$("[data-parallax]");
  let scrollRaf = null;

  function onScroll() {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      const y = window.scrollY || window.pageYOffset || 0;

      if (!reduced && window.innerWidth > 700) {
        parallaxEls.forEach((el) => {
          const speed = parseFloat(el.dataset.parallax) || .15;
          const rate = Math.min(y * speed, window.innerHeight * .3);
          el.style.transform = "translate3d(0," + rate + "px,0)";
        });
      }

      if (progressBar) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        progressBar.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + "%";
      }
      scrollRaf = null;
    });
  }

  function initNav() {
    const sections = $$("main section[id]");
    const links = $$(".dot-nav a");
    if (!sections.length || !links.length || !("IntersectionObserver" in window)) return;

    const navIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((link) => {
          link.classList.toggle("is-active", link.getAttribute("href") === "#" + entry.target.id);
        });
      });
    }, { rootMargin: "-42% 0px -52% 0px", threshold: 0 });

    sections.forEach((section) => navIO.observe(section));
  }

  function initMusicDock() {
    const dock = $("#musicDock");
    const rsvp = $("#rsvp");
    if (!dock || !rsvp || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      dock.classList.toggle("is-hidden", entry.isIntersecting);
    }, { threshold: .04 });
    observer.observe(rsvp);
  }

  /* ---------- BOOT ---------- */
  body.classList.add("is-locked");
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.scrollTo(0, 0);

  initContent();
  initRSVP();
  initNav();
  initMusicDock();
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  openBtn?.addEventListener("click", openGate);

  // اگر مرورگر کاربر انیمیشن را کم کرده، در باز کردن در هم سریع رفتار می‌کنیم.
  // (دکمه همچنان لازم است تا موزیک با اجازه کاربر پخش شود.)

  $("#icsBtn")?.addEventListener("click", downloadICS);

  $("#copyAddress")?.addEventListener("click", async () => {
    const ok = await copyText(CONFIG.address);
    toast(ok ? "آدرس کپی شد" : "کپی نشد؛ آدرس را دستی انتخاب کنید");
  });

  $("#shareBtn")?.addEventListener("click", async () => {
    const data = {
      title: "دعوت‌نامه عقد " + CONFIG.couple,
      text: "چهارشنبه ۹ دی ۱۴۰۵ — منتظرتان هستیم.",
      url: window.location.href
    };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    const ok = await copyText(window.location.href);
    toast(ok ? "لینک دعوت‌نامه کپی شد" : "لینک را از نوار آدرس کپی کنید");
  });

  $("#musicBtn")?.addEventListener("click", () => Music.toggle());

  // اگر مرورگر کاربر reduce motion دارد، در پشت صحنه هم نمایش درست باشد.
  if (reduced) {
    $$(".reveal").forEach((el) => el.classList.add("in-view"));
  }
})();
