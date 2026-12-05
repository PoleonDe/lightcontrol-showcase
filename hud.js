/* Light Control – operator HUD for the showcase
   Draws the header shown next to each plate demo: an 80×80 widget, title,
   mode and values. Layout follows the Figma "OperationHeader Horizontal"
   components (node 16:1727); every widget follows the add-on's draw function
   in LC_drawing.py. Frame data comes from assets/media/plate/hud-data.js. */
(() => {
  "use strict";

  const Y = "#FFC805";            // add-on yellow (1.0, 0.784, 0.0196)
  const W = "#ffffff";
  const INDICATOR = "#e6e6e6";    // add-on indicator grey (0.9)
  // the two longest titles get a smaller header font so the shared column can stay narrow
  const COMPACT_TITLES = new Set(["BRIGHTNESS", "MANAGE LIGHTING"]);

  /* ---------- tiny SVG helpers (80×80 canvas, y down) ---------- */
  const f1 = (n) => Math.round(n * 100) / 100;
  const svg = (inner, defs = "") =>
    `<svg viewBox="0 0 80 80" width="80" height="80" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${defs ? `<defs>${defs}</defs>` : ""}${inner}</svg>`;
  const line = (x1, y1, x2, y2, c, w, extra = "") =>
    `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${w}" ${extra}/>`;
  const circle = (cx, cy, r, stroke, w, fill = "none", extra = "") =>
    `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" stroke="${stroke}" stroke-width="${w}" fill="${fill}" ${extra}/>`;
  const poly = (pts, c, w, close = false) =>
    `<${close ? "polygon" : "polyline"} points="${pts.map((p) => f1(p[0]) + "," + f1(p[1])).join(" ")}" stroke="${c}" stroke-width="${w}"/>`;
  /* Figma arrow head: 13.86 wide, 12 tall, pointing up; (cx, cy) is its centre */
  const head = (cx, cy, rot, c, opacity = 1) =>
    `<path d="M0,-7 L6.93,5 L-6.93,5 Z" fill="${c}" fill-opacity="${opacity}" transform="translate(${f1(cx)} ${f1(cy)}) rotate(${f1(rot)})"/>`;
  const dot = (cx, cy, r = 6, c = Y) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>`;
  const rad = (d) => (d * Math.PI) / 180;

  function hsv(h, s, v) {
    const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
    const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][((i % 6) + 6) % 6];
    return `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
  }

  function blackbody(k) {                       // Tanner Helland approximation
    const t = k / 100;
    const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
    const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
    const c = (v) => Math.round(Math.max(0, Math.min(255, v)));
    return `rgb(${c(r)},${c(g)},${c(b)})`;
  }

  /* ---------- widgets ---------- */
  const widgets = {
    // drawMoveWidget – Operators_Move_Snap / Operators_Move_Free
    grab(s) {
      if (!s) return svg(
        line(40, 5, 40, 75, W, 1.5, 'stroke-opacity=".75"') + line(5, 40, 75, 40, W, 1.5, 'stroke-opacity=".75"') + dot(40, 40));
      return svg(
        line(40, 22, 40, 58, W, 1.5, 'stroke-opacity=".75"') + line(22, 40, 58, 40, W, 1.5, 'stroke-opacity=".75"') +
        head(40, 12, 0, Y) + head(68, 40, 90, Y) + head(40, 68, 180, Y) + head(12, 40, -90, Y));
    },

    // drawFocusWidget – Operators_Focus_Normal / Operators_Focus_Reflection
    focus(s) {
      const base = line(5, 60, 75, 60, W, 1);
      if (!s) return svg(base + line(40, 22, 40, 60, Y, 3) + head(40, 15, 0, Y) + dot(40, 60));
      const ang = Math.atan2(64 - 40, 60 - 25) * 180 / Math.PI;     // reflected ray direction
      return svg(base + line(11, 21, 40, 60, W, 1.5) + line(40, 60, 62, 28, Y, 3) + head(64.5, 23.5, ang, Y) + dot(40, 60));
    },

    // drawDistanceWidget – Operators_Distance
    distance() {
      return svg(line(15.5, 64.5, 64.5, 15.5, Y, 3, 'stroke-dasharray="5 5" stroke-linecap="butt"') +
        circle(12, 68, 3.5, W, 1.5) + circle(68, 12, 3.5, W, 1.5));
    },

    // drawBrightnessWidget – Operators_Brightness
    brightness() {
      let rays = "";
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4, sx = Math.sin(a), cy = Math.cos(a);
        rays += line(40 + 21 * sx, 40 - 21 * cy, 40 + 35 * sx, 40 - 35 * cy, Y, 3, 'stroke-linecap="butt"');
      }
      return svg(circle(40, 40, 15, W, 1.5) + rays);
    },

    // drawIlluminationWidget – arrow opacity = -0.25 r² + r, r in 0..2
    illumination(s) {
      const op = (r) => { r = Math.max(0, Math.min(2, r)); return f1(-0.25 * r * r + r); };
      const d = op(s[0]), i = op(s[1]);
      return svg(
        line(22, 11, 22, 56, W, 2.5, `stroke-opacity="${d}" stroke-linecap="butt"`) + head(22, 58, 180, W, d) +
        line(57, 63, 57, 18, Y, 2.5, `stroke-opacity="${i}" stroke-linecap="butt"`) + head(57, 16, 0, Y, i) +
        line(5, 68.5, 75, 68.5, W, 2, 'stroke-linecap="butt"'));
    },

    // drawLightSizeWidget – dotted frame + yellow rectangle with the light's aspect
    size(s) {
      const m = Math.max(s[0], s[1], 1e-9), w = 78 * s[0] / m, h = 78 * s[1] / m;
      return svg(
        `<rect x="1.5" y="1.5" width="77" height="77" stroke="${W}" stroke-width="1" stroke-dasharray="4 3"/>` +
        `<rect x="${f1(40 - w / 2 + 1.5)}" y="${f1(40 - h / 2 + 1.5)}" width="${f1(Math.max(w - 3, 1))}" height="${f1(Math.max(h - 3, 1))}" stroke="${Y}" stroke-width="3" stroke-linejoin="miter"/>`);
    },

    // drawAngleWidget – underline, connection lines, yellow arc (radius 38)
    angle(a) {
      a = Math.max(0.5, Math.min(359.5, a));
      const R = 38, cx = 40, cy = 46;
      const p = (deg) => [cx + R * Math.sin(rad(deg)), cy - R * Math.cos(rad(deg))];
      const [x1, y1] = p(-a / 2), [x2, y2] = p(a / 2);
      let out = line(2, cy, 78, cy, W, 2, 'stroke-linecap="butt"');
      if (a < 179.5) out += line(cx, cy, x1, y1, W, 1) + line(cx, cy, x2, y2, W, 1);
      out += `<path d="M${f1(x1)},${f1(y1)} A${R},${R} 0 ${a > 180 ? 1 : 0} 1 ${f1(x2)},${f1(y2)}" stroke="${Y}" stroke-width="4"/>`;
      return svg(out);
    },

    // drawRotationWidget – projected ground circle, elevation arc and the light rod
    orbit(s) {
      const k = 0.987, map = (pts) => pts.map(([x, y]) => [40 + x * k, 40 + y * k]);
      return svg(
        circle(40, 40, 39, W, 1.5, "none", 'stroke-opacity=".6"') +
        poly(map(s.ground), W, 1, true) + poly(map(s.arc), W, 1) + poly(map(s.flat), W, 1) +
        poly(map(s.rod), Y, 4));
    },

    // drawColorWidget (ALL COLORS) – hue wheel, colour disc, hue + saturation indicators
    color(s) {
      const [h, sat] = s, cx = 40, cy = 35, a = h * 2 * Math.PI;
      const hx = (r) => cx - r * Math.sin(a), hy = (r) => cy - r * Math.cos(a);
      const defs = `<linearGradient id="lcSat" x1="0" x2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${hsv(h, 1, 1)}"/></linearGradient>`;
      return `<div class="lc-hud__wheel"></div>` + svg(
        circle(cx, cy, 24, "none", 0, hsv(h, sat, 1)) +
        line(hx(27), hy(27), hx(34), hy(34), INDICATOR, 2) +
        `<rect x="10" y="69" width="60" height="4" fill="url(#lcSat)"/>` +
        line(10 + 60 * sat, 67, 10 + 60 * sat, 75, INDICATOR, 2, 'stroke-linecap="butt"'), defs);
    },

    // drawColorWidget (BLACKBODY) – half disc in the light colour + Kelvin scale
    temperature(k) {
      const t = Math.max(0, Math.min(1, (k - 1000) / 14000)), x = 10 + 60 * t;
      const defs = `<linearGradient id="lcKelvin" x1="0" x2="1">` +
        [["0", "#ff0500"], [".14", "#ff7300"], [".31", "#ffa952"], [".48", "#fff2ee"], [".8", "#97b9ff"], [".975", "#93b6ff"]]
          .map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("") + `</linearGradient>`;
      return svg(
        `<path d="M10,48 A30,30 0 0 1 70,48 Z" fill="${blackbody(k)}"/>` +
        `<rect x="10" y="51" width="60" height="4" fill="url(#lcKelvin)"/>` +
        line(x, 49, x, 57, INDICATOR, 2, 'stroke-linecap="butt"'), defs);
    },

    // drawTiltWidget – the light outline tilted in perspective, yellow aim line
    tilt(s) {
      const [pitch, yaw] = s.map(rad);
      const rot = ([x, y, z]) => {                 // tiltX @ tiltY @ p
        const x1 = x * Math.cos(yaw) + z * Math.sin(yaw), z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
        return [x1, y * Math.cos(pitch) - z1 * Math.sin(pitch), y * Math.sin(pitch) + z1 * Math.cos(pitch)];
      };
      const proj = ([x, y, z]) => { const f = (35 * 3) / (3 - z); return [40 + x * f, 40 - y * f]; };
      const sq = [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]].map((p) => proj(rot(p)));
      const tip = proj(rot([0, 0, 1]));
      const flat = Math.abs(pitch) < 0.0002 && Math.abs(yaw) < 0.0002;
      return svg(poly(sq, W, 1, true) +
        (flat ? dot(40, 40, 2) : line(40, 40, tip[0], tip[1], Y, 3) + dot(f1(tip[0]), f1(tip[1]), 2.5)));
    },

    // drawWindingWidget – Operators_Winding_Circle + needle turned clockwise
    winding(w) {
      const a = rad(w);
      return svg(circle(40, 40, 36, W, 1) + line(40, 40, 40 + 36 * Math.sin(a), 40 - 36 * Math.cos(a), Y, 3));
    },

    // drawTextureWidget – the active mask texture
    texture(file) {
      return `<img class="lc-hud__tex" src="${(window.LC_MEDIA && window.LC_MEDIA.tex[file]) || "assets/img/textures/" + file}" alt="">`;
    },

    // Set Pivot has no widget in the add-on: pivot target in the same style
    pivot() {
      let ticks = "";
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ticks += line(40 + 16 * Math.sin(a), 40 - 16 * Math.cos(a), 40 + 34 * Math.sin(a), 40 - 34 * Math.cos(a), W, 1.3);
      }
      return svg(circle(40, 40, 30, W, 1, "none", 'stroke-opacity=".75"') + ticks + circle(40, 40, 10, Y, 2.5));
    },

    // Manage Lighting (add / next / previous / solo light) is text only
    rig() { return ""; },
  };

  /* drawSoftboxTextureWidget – the add-on's softbox shader, evaluated per pixel */
  function drawSoftbox(canvas, hDeg, vDeg) {
    const N = canvas.width, ctx = canvas.getContext("2d"), img = ctx.createImageData(N, N);
    const ht = rad(hDeg), vt = rad(vDeg), L = 1.0472;
    const mapRange = (v, a, b, c, d) => { const t = (v - a) / (b - a), r = c + t * (d - c); return Math.max(Math.min(c, d), Math.min(Math.max(c, d), r)); };
    const lerp = (a, b, t) => a + t * (b - a);
    const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / Math.max(k, 1e-6); return Math.min(a, b) - h * h * h * k / 6; };
    const slant = (u, t01) => { const m = Math.abs(mapRange(t01, 0, 1, -1, 1)) * -0.5 + 1; return m * lerp(1 - u, u, t01) * 2; };
    const hOff = mapRange(ht, -L, L, 0.5, -0.5), vOff = mapRange(vt, -L, L, 0.5, -0.5), comp = Math.hypot(hOff, vOff);
    const h01 = mapRange(ht, -L, L, 0, 1), v01 = mapRange(vt, -L, L, 0, 1);
    for (let j = 0; j < N; j++) {
      const uy = 1 - (j + 0.5) / N;                 // GL uv: y up
      const my = slant(uy, v01);
      for (let i = 0; i < N; i++) {
        const ux = (i + 0.5) / N;
        const m = smin(slant(ux, h01), my, 0.5);
        const c = Math.max(0, Math.min(1, 1 - (Math.hypot(ux - 0.5 + hOff, uy - 0.5 + vOff) - comp + 0.41421)));
        const lin = Math.pow(Math.max(0, lerp(c, m, 0.5)), 2.2);
        const o = (j * N + i) * 4, g = Math.round(Math.min(1, lin) * 255);
        img.data[o] = img.data[o + 1] = img.data[o + 2] = g; img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  /* value icons (16×16): Icon_Angle, Icon_Azimuth, Icon_Hue, Icon_Saturation */
  const valueIcons = {
    angle: '<path d="M2 13.5H14.5M2 13.5L11 3.5M7.6 13.5A5.6 5.6 0 0 0 5.9 9.3"/>',
    azimuth: '<circle cx="8" cy="8" r="6.5"/><circle cx="8" cy="8" r="1.3" fill="#edefff" stroke="none"/>',
    hue: '<circle cx="8" cy="8" r="6" stroke-dasharray="1.6 1.55"/>',
    saturation: '<path d="M1.5 13.5H14.5V3.5Z"/>',
  };
  const valueIcon = (k) =>
    `<svg class="lc-hud__vicon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="#edefff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${valueIcons[k] || ""}</svg>`;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- HUD instance ---------- */
  function create(root) {
    root.innerHTML =
      '<div class="lc-hud__icon"></div>' +
      '<div class="lc-hud__text"><p class="lc-hud__title lc-trim"></p><p class="lc-hud__mode lc-trim"></p><div class="lc-hud__vals"></div></div>';
    const icon = root.querySelector(".lc-hud__icon");
    const title = root.querySelector(".lc-hud__title");
    const mode = root.querySelector(".lc-hud__mode");
    const vals = root.querySelector(".lc-hud__vals");
    let data = null, lastRaw = -1, lastIcon = "", lastText = "", softCanvas = null;

    function render(fr) {
      root.classList.toggle("no-icon", fr.w === "rig");
      const iconKey = fr.w + "|" + JSON.stringify(fr.s ?? null);
      if (iconKey !== lastIcon) {
        lastIcon = iconKey;
        if (fr.w === "softbox") {
          if (!softCanvas || !icon.contains(softCanvas)) {
            icon.innerHTML = '<canvas class="lc-hud__soft" width="80" height="80"></canvas>';
            softCanvas = icon.firstChild;
          }
          drawSoftbox(softCanvas, fr.s[0], fr.s[1]);
        } else {
          const draw = widgets[fr.w];
          icon.innerHTML = draw ? draw(fr.s) : "";
        }
      }

      const textKey = fr.t + "|" + fr.m + "|" + JSON.stringify(fr.v || fr.p);
      if (textKey === lastText) return;
      lastText = textKey;
      title.textContent = fr.t;
      title.classList.toggle("is-compact", COMPACT_TITLES.has(fr.t));
      mode.textContent = fr.m || "";
      root.classList.toggle("has-mode", !!fr.m);
      if (fr.p) {
        vals.className = "lc-hud__vals is-pairs";
        vals.innerHTML = fr.p.map(([k, v]) => `<p class="lc-trim">${esc(k)}</p><p class="lc-trim">${esc(v)}</p>`).join("");
      } else {
        vals.className = "lc-hud__vals";
        vals.innerHTML = (fr.v || []).map((v, i) => {
          const ic = fr.i && fr.i[i];
          return `<div class="lc-hud__val${ic ? " has-icon" : ""}">${ic ? valueIcon(ic) : ""}<p class="lc-trim">${esc(v)}</p></div>`;
        }).join("");
      }
    }

    return {
      /** switch to a demo (folder name in assets/media/plate) */
      load(demo) {
        data = (window.LC_HUD || {})[demo] || null;
        lastRaw = -1;
        root.hidden = !data;
        if (data) this.update(0);
      },
      /** show the HUD state for a playback time in seconds */
      update(seconds) {
        if (!data) return;
        const f = Math.max(0, Math.min(data.order.length - 1, Math.floor(seconds * data.fps)));
        const raw = data.order[f];
        if (raw === lastRaw) return;
        lastRaw = raw;
        render(data.frames[raw]);
      },
    };
  }

  window.LCHud = { create };
})();
