/* Light Control – Superhive product page
   - WebKit (Safari, every iOS browser) cannot play VP9 video with alpha, so each
     transparent <video> is swapped for its animated WebP (data-webp).
   - The two softbox crops show one video and are kept in sync.
   - The showcase plays the 17 plate demos in turn; the operator HUD (hud.js)
     follows the plate's playback time.
   - Videos pause while scrolled out of view. */
(() => {
  "use strict";

  const ua = navigator.userAgent;
  // LC_MEDIA (set by the Superhive showcase embed) maps each demo to a hosted animated WebP;
  // the embed then always takes the WebP path, since that host accepts images only
  const MEDIA = window.LC_MEDIA || null;
  const NO_ALPHA_VIDEO = !!MEDIA || (/AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg\/|OPR\//.test(ua));
  const PLATE_DIR = "assets/media/plate/";
  const plateWebp = (demo) => (MEDIA && MEDIA.plate[demo]) || PLATE_DIR + demo + "/plate.webp";

  /* ---------- helpers ---------- */
  const ready = (v) => new Promise((resolve) => {
    if (v.readyState >= 3) return resolve();
    const done = () => { v.removeEventListener("canplay", done); resolve(); };
    v.addEventListener("canplay", done);
  });

  const play = (v) => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };

  /** keep `follower` locked to `leader` while both play */
  function lockTogether(leader, follower) {
    const tick = () => {
      if (!leader.paused && !follower.paused &&
          Math.abs(follower.currentTime - leader.currentTime) > 0.05) {
        follower.currentTime = leader.currentTime;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function toImg(video) {
    const img = new Image();
    img.className = video.className;
    img.alt = video.getAttribute("aria-label") || "";
    if (video.getAttribute("aria-hidden")) img.setAttribute("aria-hidden", "true");
    img.decoding = "async";
    img.src = video.dataset.webp;
    video.replaceWith(img);
    return img;
  }

  /* ---------- static loops (motorcycle, softbox) ---------- */
  const loops = [...document.querySelectorAll("video.lc-anim")];
  if (NO_ALPHA_VIDEO) {
    // identical WebP URLs share one decoder, so both softbox crops stay in sync
    loops.forEach(toImg);
  } else {
    const [shoe, tex] = document.querySelectorAll('[data-sync="softbox"] video');
    if (shoe && tex) {
      Promise.all([ready(shoe), ready(tex)]).then(() => {
        shoe.currentTime = 0; tex.currentTime = 0; play(shoe); play(tex);
      });
      lockTogether(shoe, tex);
    }
  }

  /* ---------- showcase ---------- */
  const sc = document.querySelector(".lc-showcase");
  let showcaseVisible = true;
  const showcase = sc && (() => {
    const dots = [...sc.querySelectorAll(".lc-dot")];
    const hud = window.LCHud ? window.LCHud.create(sc.querySelector(".lc-hud")) : null;
    let plate = sc.querySelector(".lc-showcase__plate");
    let idx = -1, token = 0, timer = 0, preloader = null, webpStart = 0;

    if (NO_ALPHA_VIDEO) {
      plate.dataset.webp = plateWebp(dots[0].dataset.demo);
      plate = toImg(plate);
      plate.addEventListener("load", () => { webpStart = performance.now(); });
    } else {
      plate.addEventListener("ended", () => show(idx + 1));
    }

    // the HUD follows the plate's playback time
    const clock = () => NO_ALPHA_VIDEO ? (performance.now() - webpStart) / 1000 : plate.currentTime;
    (function tick() {
      if (hud && idx >= 0) hud.update(clock());
      requestAnimationFrame(tick);
    })();

    function preloadNext(i) {
      const d = dots[i].dataset.demo;
      if (NO_ALPHA_VIDEO) { new Image().src = plateWebp(d); return; }
      preloader = document.createElement("video");
      preloader.muted = true; preloader.preload = "auto";
      preloader.src = PLATE_DIR + d + "/plate.webm";
    }

    function show(i) {
      idx = (i + dots.length) % dots.length;
      const my = ++token;
      const demo = dots[idx].dataset.demo;
      dots.forEach((d, k) => {
        d.classList.toggle("is-active", k === idx);
        d.setAttribute("aria-selected", k === idx ? "true" : "false");
        d.tabIndex = k === idx ? 0 : -1;
      });
      if (hud) hud.load(demo);

      if (NO_ALPHA_VIDEO) {
        clearTimeout(timer);
        webpStart = performance.now();
        plate.src = plateWebp(demo);
        timer = setTimeout(() => show(idx + 1), parseFloat(dots[idx].dataset.duration || "5") * 1000);
      } else {
        plate.poster = PLATE_DIR + demo + "/poster.png";
        plate.src = PLATE_DIR + demo + "/plate.webm";
        ready(plate).then(() => {
          if (my !== token) return;              // user already picked another demo
          plate.currentTime = 0;
          if (showcaseVisible) play(plate);
        });
      }
      preloadNext((idx + 1) % dots.length);
    }

    // previous / next arrows: switch demo and replay the "shoot" animation
    sc.querySelectorAll(".lc-arrow").forEach((btn) => {
      const step = btn.classList.contains("lc-arrow--prev") ? -1 : 1;
      btn.addEventListener("click", () => {
        show(idx + step);
        btn.classList.remove("is-pressed");
        void btn.offsetWidth;                    // restart the CSS animation
        btn.classList.add("is-pressed");
      });
      btn.addEventListener("animationend", (e) => {
        if (e.animationName.startsWith("lc-arrow-shoot")) btn.classList.remove("is-pressed");
      });
    });

    dots.forEach((d, k) => {
      d.addEventListener("click", () => show(k));
      d.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        show(idx + (e.key === "ArrowRight" ? 1 : -1));
        dots[idx].focus();
      });
    });

    show(0);
    return {
      pause() { if (!NO_ALPHA_VIDEO) plate.pause(); },
      resume() { if (!NO_ALPHA_VIDEO && plate.readyState >= 3) play(plate); },
    };
  })();

  /* ---------- pause what is not on screen ---------- */
  if ("IntersectionObserver" in window && !NO_ALPHA_VIDEO) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.target === sc) {
          showcaseVisible = e.isIntersecting;
          showcaseVisible ? showcase.resume() : showcase.pause();
          return;
        }
        e.target.querySelectorAll("video.lc-anim").forEach((v) => (e.isIntersecting ? play(v) : v.pause()));
      });
    }, { rootMargin: "200px 0px" });
    document.querySelectorAll(".lc-hero, .lc-softbox, .lc-showcase").forEach((el) => io.observe(el));
  }
})();
