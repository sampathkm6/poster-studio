/* =====================================================================
   Poster Studio – Work Anniversary & Birthday templates (canvas / JS)
   ===================================================================== */
(() => {
    'use strict';

    const W = 1080;
    let H = 1080;                                   // canvas height is per template (see TEMPLATES)
    const SCRIPT = 'Scriptina';
    const SANS = 'Poppins, "Segoe UI", Arial, sans-serif';

    /* ------------------------------------------------------------------
       Template defaults
    ------------------------------------------------------------------ */
    const DEFAULTS = {
        anniversary: {
            dateLabel: 'Date of Joining',
            data: {
                year: '1', suffix: 'st',
                name: 'Employee Name', designation: 'Executive', department: 'Human Resources',
                date: '06.01.2025',
                quote: 'Your dedication, consistency, and people-first approach have made a *meaningful impact*. Thank you for the value you bring and the positive culture you help create every day.'
            }
        },
        birthday: {
            dateLabel: 'Date of Birth',
            data: {
                year: '', suffix: '',
                name: 'Employee Name', designation: 'Software Engineer', department: 'Engineering',
                date: '10.10.1995',
                quote: 'Wishing you a day filled with *joy, laughter* and everything you love. Thank you for being such a wonderful part of our team!'
            }
        }
    };
    const DATA_KEYS = ['year', 'suffix', 'name', 'designation', 'department', 'date', 'quote'];

    /* ------------------------------------------------------------------
       DOM
    ------------------------------------------------------------------ */
    const $ = (id) => document.getElementById(id);
    const canvas = $('poster');
    const ctx = canvas.getContext('2d');
    canvas.width = W;
    canvas.height = H;

    const el = {
        year: $('input-year'), suffix: $('input-suffix'), name: $('input-name'),
        designation: $('input-designation'), department: $('input-department'),
        date: $('input-date'), quote: $('input-quote'), image: $('input-image'),
        rowYear: $('row-year'), labelDate: $('label-date'),
        adjustments: $('adjustments'), dropzone: $('dropzone'), stage: $('stage'),
        sizeLabel: $('size-label')
    };
    const sliders = {                       // [slider, number box]
        zoom: [$('s-zoom'), $('o-zoom')],
        offsetX: [$('s-x'), $('o-x')],
        offsetY: [$('s-y'), $('o-y')],
        rotation: [$('s-rotation'), $('o-rotation')],
        brightness: [$('s-brightness'), $('o-brightness')],
        contrast: [$('s-contrast'), $('o-contrast')],
        saturation: [$('s-saturation'), $('o-saturation')]
    };
    const ADJ_DEFAULT = { zoom: 1, offsetX: 0, offsetY: 0, rotation: 0, brightness: 0, contrast: 100, saturation: 100 };

    /* ------------------------------------------------------------------
       State
    ------------------------------------------------------------------ */
    const ADJ_KEYS = Object.keys(ADJ_DEFAULT);
    // every template owns its own text, photo and photo adjustments
    const store = {};
    Object.keys(DEFAULTS).forEach(t => {
        store[t] = { ...DEFAULTS[t].data, image: null, ...ADJ_DEFAULT };
    });
    const state = { template: 'anniversary', logo: null, ...store.anniversary };
    const PER_TEMPLATE = [...DATA_KEYS, 'image', ...ADJ_KEYS];

    /* ------------------------------------------------------------------
       Drawing helpers
    ------------------------------------------------------------------ */
    const font = (weight, size, family = SANS) => `${weight} ${size}px ${family}`;

    function fitSize(text, weight, family, maxSize, minSize, maxW) {
        let size = maxSize;
        for (; size > minSize; size -= 1) {
            ctx.font = font(weight, size, family);
            if (ctx.measureText(text).width <= maxW) break;
        }
        return size;
    }

    function archPath(x, y, w, h) {
        const r = w / 2;
        ctx.beginPath();
        ctx.moveTo(x, y + h);
        ctx.lineTo(x, y + r);
        ctx.arc(x + r, y + r, r, Math.PI, 0);
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
    }

    function roundTopPath(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x, y + h);
        ctx.lineTo(x, y + r);
        ctx.arcTo(x, y, x + r, y, r);
        ctx.lineTo(x + w - r, y);
        ctx.arcTo(x + w, y, x + w, y + r, r);
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
    }

    function circle(cx, cy, r, fill) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
    }

    /* Rich text: *word* toggles highlight colour ------------------------ */
    function parseRich(text) {
        const tokens = [];
        let hl = false, prevEndsSpace = true, offset = 0;
        text.split(/(\*)/).forEach(part => {
            const from = offset;
            offset += part.length;
            if (part === '*') { hl = !hl; return; }
            const startsWithSpace = /^\s/.test(part);
            [...part.matchAll(/\S+/g)].forEach((m, i) => {
                // a piece that touches the previous one (e.g. "*impact*.") has no gap before it
                tokens.push({ t: m[0], at: from + m.index, hl, glue: i === 0 && !startsWithSpace && !prevEndsSpace && tokens.length > 0 });
            });
            if (part) prevEndsSpace = /\s$/.test(part);
        });
        return tokens;
    }

    const QUOTE_LINES = 7;
    const QUOTE_BOX = {                                   // width and type sizes of each message
        birthday: { w: 370, maxH: 270, max: 26, min: 16, lineHeight: 1.5, weight: 500, hlWeight: 700 },
        anniversary: { w: 610, maxH: 87, max: 20, min: 13, lineHeight: 1.45, weight: 300, hlWeight: 600 }
    };
    /* does the message still fit at its smallest size? */
    function quoteFits(text) {
        const q = QUOTE_BOX[state.template];
        const n = layoutRich(parseRich(text), q.w, font(q.weight, q.min), font(q.hlWeight, q.min)).lines.length;
        return n <= QUOTE_LINES && n * q.min * q.lineHeight <= q.maxH;
    }

    function layoutRich(tokens, maxW, fNormal, fHl) {
        const lines = [];
        let cur = [], curW = 0;
        ctx.font = fNormal;
        const space = ctx.measureText(' ').width;
        tokens.forEach(tok => {
            ctx.font = tok.hl ? fHl : fNormal;
            const w = ctx.measureText(tok.t).width;
            const gap = tok.glue ? 0 : space;
            if (cur.length && !tok.glue && curW + gap + w > maxW) { lines.push(cur); cur = []; curW = 0; }
            const pre = cur.length ? gap : 0;
            curW += pre + w;
            cur.push({ ...tok, w, pre });
        });
        if (cur.length) lines.push(cur);
        return { lines, space };
    }

    /** Draws wrapped, highlight-aware text; shrinks font to fit maxH. Returns bottom y. */
    function drawRichBlock(text, x, y, maxW, maxH, o) {
        const tokens = parseRich(text);
        let size = o.maxSize, res, lh;
        for (; size >= o.minSize; size -= 1) {
            res = layoutRich(tokens, maxW, font(o.weight, size), font(o.hlWeight, size));
            lh = size * o.lineHeight;
            if (res.lines.length * lh <= maxH && res.lines.length <= QUOTE_LINES) break;
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        const carets = [];
        res.lines.forEach((line, i) => {
            let cx = x;
            line.forEach(tok => {
                ctx.font = tok.hl ? font(o.hlWeight, size) : font(o.weight, size);
                ctx.fillStyle = tok.hl ? o.hlColor : o.color;
                cx += tok.pre;
                ctx.fillText(tok.t, cx, y + i * lh);
                for (let j = 0; j <= tok.t.length; j++) {
                    carets[tok.at + j] = { i: tok.at + j, x: cx + width(tok.t.slice(0, j)), base: y + i * lh, size };
                }
                cx += tok.w;
            });
        });
        if (o.key) {
            // spaces and stars are not drawn: the caret stays just after the text before them
            let prev = carets.find(Boolean) || { x, base: y, size };
            for (let i = 0; i <= text.length; i++) {
                if (carets[i]) prev = carets[i];
                else carets[i] = prev = { ...prev, i, x: prev.x + (/\s/.test(text[i - 1] || '') ? res.space * 0.6 : 0) };
            }
            fields[o.key] = carets;
        }
        return y + (res.lines.length - 1) * lh;
    }

    /* Photo -------------------------------------------------------------- */
    function drawPhoto(frame, clipFn, placeholderFn) {
        ctx.save();
        clipFn();
        ctx.clip();
        if (!state.image) {
            placeholderFn(frame);
            ctx.restore();
            return;
        }
        const img = state.image;
        const base = Math.max(frame.w / img.width, frame.h / img.height) * state.zoom;
        ctx.filter = `brightness(${100 + state.brightness * 2}%) contrast(${state.contrast}%) saturate(${state.saturation}%)`;
        ctx.translate(frame.x + frame.w / 2 + (state.offsetX / 100) * frame.w,
            frame.y + frame.h / 2 + (state.offsetY / 100) * frame.h);
        ctx.rotate(state.rotation * Math.PI / 180);
        ctx.scale(base, base);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        ctx.restore();
    }

    function silhouette(frame, bg1, bg2, fg, label, labelColor, labelAt = 0.78) {
        const g = ctx.createLinearGradient(frame.x, frame.y, frame.x + frame.w, frame.y + frame.h);
        g.addColorStop(0, bg1);
        g.addColorStop(1, bg2);
        ctx.fillStyle = g;
        ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
        const cx = frame.x + frame.w / 2;
        const headR = Math.min(frame.w, frame.h) * 0.14;
        const headY = frame.y + frame.h * 0.40;
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(cx, headY, headR, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx, headY + headR * 3.3, headR * 2.6, headR * 2.1, 0, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = labelColor;
        ctx.font = font(500, 26);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(label, cx, frame.y + frame.h * labelAt);
    }

    function splitName(full) {
        const parts = full.trim().split(/\s+/).filter(Boolean);
        return { first: parts[0] || '', rest: parts.slice(1).join(' ') };
    }

    function ordinalSuffix(n) {
        const v = n % 100;
        if (v >= 11 && v <= 13) return 'th';
        return ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th';
    }

    /* Editable text, rebuilt on every draw: for each field, the poster position
       of the caret before / after every character ------------------------- */
    let fields = {};
    const width = t => ctx.measureText(t).width;
    /* call right after fillText, while ctx.font is still the one used */
    function track(key, length, xAt, base, size) {
        fields[key] = Array.from({ length: length + 1 }, (_, i) => ({ i, x: xAt(i), base, size }));
    }
    /* fillText squeezes text that is wider than maxW */
    const squeeze = (text, maxW) => Math.min(1, maxW / (width(text) || 1));
    function trackInfo(x, base, size, maxW = Infinity) {
        const d = state.designation, dep = state.department;
        const k = squeeze([d, dep].filter(Boolean).join('  \u2022  '), maxW);
        if (d) track('designation', d.length, i => x + width(d.slice(0, i)) * k, base, size);
        if (dep) {
            const before = d ? d + '  \u2022  ' : '';
            track('department', dep.length, i => x + width(before + dep.slice(0, i)) * k, base, size);
        }
    }
    /* ==================================================================
       DESIGN A – white + coral, arch photo  (used by the Birthday tab)
    ================================================================== */
    const CORAL_FRAME = { x: 500, y: 470, w: 580, h: 610 };

    function drawCoral(c) {
        const CORAL = '#F2705A', SOFT = '#F9AA98', PALE = '#FDE3DD', INK = '#121212';

        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, W, H);

        // ---- background geometry
        ctx.fillStyle = PALE;
        ctx.fillRect(330, 240, 300, H - 240);

        ctx.fillStyle = SOFT;
        roundTopPath(640, 150, 320, H - 150, 26);
        ctx.fill();

        circle(985, 15, 262, '#fff');
        circle(985, 15, 238, SOFT);

        // ---- photo (arch) with white keyline
        const f = CORAL_FRAME;
        ctx.fillStyle = '#fff';
        archPath(f.x - 16, f.y - 16, f.w + 32, f.h + 16);
        ctx.fill();
        drawPhoto(f, () => archPath(f.x, f.y, f.w, f.h),
            fr => silhouette(fr, '#FFE9E3', '#F9AA98', 'rgba(255,255,255,.75)', 'Click to upload photo','rgba(120,40,25,.55)'));

        // ---- logo
        if (state.logo) ctx.drawImage(state.logo, 60, 40, 56, 63);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        // ---- heading
        ctx.fillStyle = CORAL;
        ctx.font = font(400, 88, `${SCRIPT}, cursive`);
        ctx.strokeStyle = CORAL;
        ctx.lineWidth = 1.6;                       // thicken the hairline script a little
        ctx.lineJoin = 'round';
        ctx.fillText(c.script, 62, 204);
        ctx.strokeText(c.script, 62, 204);

        ctx.fillStyle = INK;
        const workSize = fitSize(c.big, 900, SANS, 172, 100, 800);
        ctx.font = font(900, workSize);
        const workBase = 232 + workSize * 0.74;
        ctx.fillText(c.big, 56, workBase);
        const workW = ctx.measureText(c.big).width;

        const annSize = fitSize(c.sub, 500, SANS, 104, 50, workW * 0.9);
        ctx.fillStyle = CORAL;
        ctx.font = font(500, annSize);
        ctx.fillText(c.sub, 62, workBase + annSize * 0.98);

        // ---- quote
        ctx.fillStyle = CORAL;
        ctx.font = font(800, 150, 'Georgia, serif');
        ctx.fillText('\u201C', 54, 592);
        drawRichBlock(state.quote, 62, 584, QUOTE_BOX.birthday.w, QUOTE_BOX.birthday.maxH, {
            key: 'quote', maxSize: 26, minSize: 16, lineHeight: 1.5,
            weight: 500, hlWeight: 700, color: '#2a2a2a', hlColor: CORAL
        });


        // ---- name, on one line (it may run over the photo)
        const name = state.name.trim();
        ctx.textAlign = 'left';
        if (name) {
            const size = fitSize(name, 400, `${SCRIPT}, cursive`, 80, 36, 620);
            ctx.font = font(400, size, `${SCRIPT}, cursive`);
            ctx.save();
            ctx.shadowColor = 'rgba(255,255,255,.95)';      // soft halo keeps it readable on a dark photo
            ctx.shadowBlur = 14 * res;
            ctx.fillStyle = CORAL;
            ctx.strokeStyle = CORAL;
            ctx.lineWidth = 1.6;                        // same weight as the "Wishing you a" script
            ctx.lineJoin = 'round';
            ctx.fillText(name, 62, 884, 620);
            ctx.shadowBlur = 0;
            ctx.strokeText(name, 62, 884, 620);
            ctx.restore();
            const lead = state.name.length - state.name.trimStart().length, k = squeeze(name, 620);
            track('name', state.name.length, i => 62 + width(state.name.slice(lead, Math.max(lead, i))) * k, 884, size);
        }

        // ---- designation and department, stacked below the name (may run over the photo)
        [['designation', 600, '#333', 958], ['department', 500, '#555', 992]].forEach(([key, weight, color, y]) => {
            const text = state[key];
            if (!text) return;
            const size = fitSize(text, weight, SANS, 26, 14, 520);
            ctx.font = font(weight, size);
            ctx.fillStyle = color;
            ctx.fillText(text, 62, y);
            track(key, text.length, i => 62 + width(text.slice(0, i)), y, size);
        });
        if (state.date) {
            ctx.font = font(500, 22);
            ctx.fillStyle = CORAL;
            ctx.fillText(c.datePrefix + state.date, 62, 1030);
            track('date', state.date.length, i => 62 + width(c.datePrefix + state.date.slice(0, i)), 1030, 22);
        }
    }

    /* ==================================================================
       DESIGN B – full photo, navy panel  (used by the Work Anniversary tab)
    ================================================================== */
    const DARK_FRAME = { x: 0, y: 0, w: W, h: 1080 };     // photo fills the whole poster

    function drawStar(cx, cy, r, color) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = r * 0.3;
        ctx.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
            const a = (Math.PI / 4) * i;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * r * 0.18, cy + Math.sin(a) * r * 0.18);
            ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
            ctx.stroke();
        }
        ctx.restore();
    }

    /* Blurred, dark-blue fog over the lower part of the photo, so the text stays readable */
    const sharp = document.createElement('canvas'), fog = document.createElement('canvas');

    function drawFog() {
        const top = 418, h = H - top, pad = 48;
        sharp.width = fog.width = W;
        sharp.height = fog.height = h;
        const k = canvas.width / W;
        sharp.getContext('2d').drawImage(canvas, 0, top * k, W * k, h * k, 0, 0, W, h);

        const g = fog.getContext('2d');
        g.filter = 'blur(18px)';
        g.drawImage(sharp, -pad, -pad, W + pad * 2, h + pad * 2);
        g.filter = 'none';
        const fade = g.createLinearGradient(0, 0, 0, h);      // soft top edge of the blur
        fade.addColorStop(0, 'rgba(0,0,0,0)');
        fade.addColorStop(0.35, '#000');
        g.globalCompositeOperation = 'destination-in';
        g.fillStyle = fade;
        g.fillRect(0, 0, W, h);
        ctx.drawImage(fog, 0, top);

        const tint = ctx.createLinearGradient(0, top, 0, H);
        tint.addColorStop(0, 'rgba(3,7,20,0)');
        tint.addColorStop(0.12, 'rgba(3,9,32,.5)');    // behind the name
        tint.addColorStop(0.23, 'rgba(2,10,38,.82)');   // behind designation and department
        tint.addColorStop(0.3, 'rgba(2,11,42,.9)');
        tint.addColorStop(0.6, 'rgba(8,20,55,.88)');
        tint.addColorStop(1, 'rgba(3,7,20,.97)');
        ctx.fillStyle = tint;
        ctx.globalAlpha = 0.6;
        ctx.fillRect(0, top, W, h);
        ctx.globalAlpha = 1;
    }

    function drawDark(c) {
        // ---- photo, edge to edge
        const f = DARK_FRAME;
        drawPhoto(f, () => { ctx.beginPath(); ctx.rect(f.x, f.y, f.w, f.h); },
            fr => silhouette(fr, '#B9CE98', '#8FA974', 'rgba(255,255,255,.55)', 'Click to upload photo','rgba(20,50,30,.55)', 0.2));
        drawFog();

        // ---- solid navy panel
        ctx.fillStyle = '#010B2C';
        ctx.fillRect(0, 647, W, H - 647);

        // ---- logo on the right
        if (state.logo) ctx.drawImage(state.logo, 868, 585, 115, 129);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        // ---- name, with designation and department underneath
        const NAME_W = 700;
        const name = state.name.trim();
        if (name) {
            ctx.font = font(600, fitSize(name, 600, SANS, 54, 24, NAME_W));
            ctx.fillStyle = '#fff';
            ctx.fillText(name, 66, 551, NAME_W);
            const lead = state.name.length - state.name.trimStart().length, k = squeeze(name, NAME_W);
            track('name', state.name.length, i => 66 + width(state.name.slice(lead, Math.max(lead, i))) * k,
                551, parseFloat(ctx.font.match(/([\d.]+)px/)[1]));
        }
        const info = [state.designation, state.department].filter(Boolean).join('  \u2022  ');
        if (info) {
            ctx.font = font(400, fitSize(info, 400, SANS, 27, 15, NAME_W));
            ctx.fillStyle = '#C9D3EA';
            ctx.fillText(info, 66, 597, NAME_W);
            trackInfo(66, 597, 27, NAME_W);
        }

        // ---- headline
        const hSize = Math.min(fitSize(c.line2, 700, SANS, 150, 60, 576), 91);
        const base1 = 787;
        ctx.fillStyle = '#fff';
        ctx.font = font(700, hSize);
        // number, then a small suffix level with the top of the digits, then the rest
        let x = 66;
        if (c.num) {
            ctx.fillText(c.num, x, base1);
            track('year', c.num.length, i => 66 + width(c.num.slice(0, i)), base1, hSize);
            x += ctx.measureText(c.num).width + 3;
            const sSize = hSize * 0.45;
            ctx.font = font(700, sSize);
            ctx.fillText(c.suffix, x, base1 - (hSize - sSize) * 0.72);
            x += ctx.measureText(c.suffix).width + hSize * 0.26;
            ctx.font = font(700, hSize);
        }
        ctx.fillText(c.line1, x, base1);
        const hw = x - 66 + ctx.measureText(c.line1).width;
        ctx.fillText(c.line2, 66, base1 + hSize * 1.04);
        drawStar(66 + hw + 46, base1 - hSize * 0.555, 23, '#EDE78F');

        // ---- message
        drawRichBlock(state.quote, 66, 942, 610, 87, {
            key: 'quote', maxSize: 20, minSize: 13, lineHeight: 1.45,
            weight: 300, hlWeight: 600, color: '#C9D3EA', hlColor: '#8FE6CF'
        });


        // ---- date and website, bottom right
        const RX = 1012, RW = 300;
        ctx.textAlign = 'right';
        if (state.date) {
            ctx.fillStyle = '#8FE6CF';
            ctx.fillRect(RX - 86, 804, 86, 6);
            const txt = c.datePrefix + state.date;
            ctx.font = font(400, fitSize(txt, 400, SANS, 33, 18, RW));
            ctx.fillStyle = '#fff';
            ctx.fillText(txt, RX, 856);
            const tw = ctx.measureText(txt).width;
            track('date', state.date.length, i => RX - tw + width(c.datePrefix + state.date.slice(0, i)),
                856, parseFloat(ctx.font.match(/([\d.]+)px/)[1]));
        }
        ctx.font = font(400, 20);
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.fillText('www.kudometrics.com', RX, 1045);
    }

    // Work Anniversary -> dark layout, Birthday -> coral layout
    const TEMPLATES = {
        anniversary: {
            h: 1080, frame: DARK_FRAME, area: { x: 0, y: 0, w: W, h: 647 },
            draw() {
                const yr = (state.year || '').toString().trim();
                const suf = (state.suffix || '').trim() || (yr && !isNaN(+yr) ? ordinalSuffix(+yr) : '');
                drawDark({ num: yr, suffix: suf, line1: 'Work', line2: 'Anniversary', datePrefix: 'Joined  ' });
            }
        },
        birthday: {
            h: 1080, frame: CORAL_FRAME, area: CORAL_FRAME,
            draw() {
                drawCoral({ script: 'Wishing you a', big: 'HAPPY', sub: 'Birthday', datePrefix: '' });
            }
        }
    };

    /* ------------------------------------------------------------------
       Render loop
    ------------------------------------------------------------------ */
    function applySize() {
        const h = TEMPLATES[state.template].h;
        if (H !== h) { H = h; canvas.height = H * res; fitPreview(); }
    }

    let raf = 0;
    function render() {
        applySize();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
            paint(res);
            positionOverlay();
        });
    }

    /* Canvas pixels per poster pixel. Drawing always uses 1080 × 1080 coordinates. */
    let res = 1;
    function paint(k) {
        if (canvas.width !== W * k || canvas.height !== H * k) { canvas.width = W * k; canvas.height = H * k; }
        ctx.save();
        ctx.setTransform(k, 0, 0, k, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.filter = 'none';
        fields = {};
        TEMPLATES[state.template].draw(k);
        ctx.restore();
    }

    /* ------------------------------------------------------------------
       Assets
    ------------------------------------------------------------------ */
    function loadImage(src) {
        return new Promise(res => {
            const img = new Image();
            img.onload = () => res(img);
            img.onerror = () => res(null);
            img.src = src;
        });
    }

    async function loadFonts() {
        const specs = ['300', '400', '500', '600', '700', '800', '900'].map(w => `${w} 40px Poppins`);
        specs.push(`400 40px ${SCRIPT}`, '800 40px Georgia');
        try {
            await Promise.all(specs.map(s => document.fonts.load(s, 'AaWork1')));
            await document.fonts.ready;
        } catch (e) { console.warn('Font loading issue', e); }
    }

    /* ------------------------------------------------------------------
       UI wiring
    ------------------------------------------------------------------ */
    function saveCurrent() {
        PER_TEMPLATE.forEach(k => { store[state.template][k] = state[k]; });
    }

    function loadTemplate(name) {
        saveCurrent();
        state.template = name;
        PER_TEMPLATE.forEach(k => { state[k] = store[name][k]; });
        syncTemplateUI();
    }

    function syncTemplateUI() {
        const d = DEFAULTS[state.template];
        el.labelDate.textContent = d.dateLabel;
        el.rowYear.hidden = state.template !== 'anniversary';
        document.querySelectorAll('.tab').forEach(t =>
            t.classList.toggle('active', t.dataset.template === state.template));
        DATA_KEYS.forEach(k => { textInputs[k].value = state[k]; });
        el.image.value = '';
        el.adjustments.hidden = !state.image;
        stopEditing();
        selectPhoto(false);
        syncSliders();
        el.sizeLabel.textContent = `${W} × ${TEMPLATES[state.template].h} px · ${state.template === 'anniversary' ? 'Work Anniversary' : 'Birthday'}`;
        canvas.classList.toggle('draggable', !!state.image);
        render();
    }

    document.querySelectorAll('.tab').forEach(tab =>
        tab.addEventListener('click', () => loadTemplate(tab.dataset.template)));

    /* Dates are typed as digits and shown as DD.MM.YYYY */
    function formatDate(value) {
        const parts = value.split(/\D+/);
        const typedDot = /\d\D$/.test(value);
        if (typedDot) {                                  // "6." means day or month 06
            const i = parts.length - 2;
            if (parts[i].length === 1) parts[i] = '0' + parts[i];
        }
        const d = parts.join('').slice(0, 8);
        // once both digits are in, keep the day within 01–31 and the month within 01–12
        const limit = (two, max) => two.length < 2 ? two : String(Math.min(max, Math.max(1, +two))).padStart(2, '0');
        const out = [limit(d.slice(0, 2), 31), limit(d.slice(2, 4), 12), d.slice(4)].filter(Boolean).join('.');
        return typedDot && (d.length === 2 || d.length === 4) ? out + '.' : out;
    }
    /* reformat a date box in place, keeping the caret after the same digit */
    function maskDate(input) {
        const raw = input.value, caret = input.selectionStart, out = formatDate(raw);
        if (out === raw) return;
        let pos = out.length;
        if (caret < raw.length) {
            let digits = raw.slice(0, caret).replace(/\D/g, '').length;
            for (pos = 0; pos < out.length && digits > 0; pos++) if (/\d/.test(out[pos])) digits--;
        }
        input.value = out;
        input.setSelectionRange(pos, pos);
    }

    const textInputs = {
        year: el.year, suffix: el.suffix, name: el.name,
        designation: el.designation, department: el.department, date: el.date, quote: el.quote
    };
    Object.entries(textInputs).forEach(([key, input]) =>
        input.addEventListener('input', () => {
            if (key === 'date') maskDate(input);
            if (key === 'quote' && !quoteFits(input.value)) {
                let text = input.value;
                if (quoteFits(state.quote) && text.length === state.quote.length + 1) text = state.quote;
                while (text && !quoteFits(text)) text = text.slice(0, -1);      // long paste: cut the end
                const caret = input.selectionStart - 1;
                input.value = text;
                input.setSelectionRange(caret, caret);
            }
            state[key] = input.value;
            render();
        }));

    // sliders and their number boxes
    const show = v => String(Math.round(v * 100) / 100);

    Object.entries(sliders).forEach(([key, [range, box]]) => {
        range.addEventListener('input', () => {
            state[key] = parseFloat(range.value);
            box.value = show(state[key]);
            render();
        });
        box.addEventListener('input', () => {
            const v = parseFloat(box.value);
            if (Number.isNaN(v)) return;                 // half-typed, e.g. "-"
            state[key] = Math.max(+range.min, Math.min(+range.max, v));
            range.value = state[key];
            render();
        });
        // on Enter or leaving the box, show the value actually applied
        box.addEventListener('change', () => { box.value = show(state[key]); });
        box.addEventListener('blur', () => { box.value = show(state[key]); });
    });

    function syncSliders() {
        Object.entries(sliders).forEach(([key, [range, box]]) => {
            range.value = state[key];
            box.value = show(state[key]);
        });
    }

    $('btn-reset').addEventListener('click', () => { Object.assign(state, ADJ_DEFAULT); syncSliders(); render(); });
    $('btn-remove').addEventListener('click', () => {
        state.image = null;
        el.image.value = '';
        el.adjustments.hidden = true;
        canvas.classList.remove('draggable');
        selectPhoto(false);
        Object.assign(state, ADJ_DEFAULT);
        syncSliders();
        render();
    });

    // photo upload (+ drag & drop)
    function handleFile(file) {
        if (!file || !file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = e => {
            const img = new Image();
            img.onload = () => {
                state.image = img;
                Object.assign(state, ADJ_DEFAULT);
                syncSliders();
                el.adjustments.hidden = false;
                canvas.classList.add('draggable');
                selectPhoto(true);
                render();
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }
    el.image.addEventListener('change', e => handleFile(e.target.files[0]));
    ['dragenter', 'dragover'].forEach(ev => el.dropzone.addEventListener(ev, e => {
        e.preventDefault(); el.dropzone.classList.add('over');
    }));
    ['dragleave', 'drop'].forEach(ev => el.dropzone.addEventListener(ev, e => {
        e.preventDefault(); el.dropzone.classList.remove('over');
    }));
    el.dropzone.addEventListener('drop', e => handleFile(e.dataTransfer.files[0]));
    // photos can be dropped straight onto the preview
    ['dragenter', 'dragover'].forEach(ev => el.stage.addEventListener(ev, e => e.preventDefault()));
    el.stage.addEventListener('drop', e => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); });

    /* ------------------------------------------------------------------
       Direct editing on the poster
       - click text  -> edit it in place
       - click photo -> transform box + floating adjustment card
    ------------------------------------------------------------------ */
    const xform = $('xform'), card = $('float-card');
    let selected = false, editing = null, lastCaret = null, drag = null, press = null;

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const toPoster = e => {
        const r = canvas.getBoundingClientRect(), k = W / r.width;
        return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
    };
    const inside = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
    const onPhoto = p => inside(p, TEMPLATES[state.template].area);

    // one box per drawn line of a field
    function lineBoxes(key) {
        const lines = new Map();
        (fields[key] || []).forEach(c => {
            const l = lines.get(c.base) || { min: c.x, max: c.x, base: c.base, size: c.size };
            l.min = Math.min(l.min, c.x);
            l.max = Math.max(l.max, c.x);
            lines.set(c.base, l);
        });
        return [...lines.values()].map(l => ({ x: l.min - 4, y: l.base - l.size * 0.9, w: l.max - l.min + 8, h: l.size * 1.2 }));
    }
    const textAt = p => Object.keys(fields).find(key => lineBoxes(key).some(b => inside(p, b)));
    // character index closest to a point on the poster
    function indexAt(key, p) {
        let best = 0, score = Infinity;
        (fields[key] || []).forEach(c => {
            const d = Math.abs(c.x - p.x) + Math.abs(c.base - c.size * 0.35 - p.y) * 20;
            if (d < score) { score = d; best = c.i; }
        });
        return best;
    }

    // poster coordinates -> pixels inside the stage (follows preview zoom)
    function toStage(x, y) {
        const r = canvas.getBoundingClientRect(), s = el.stage.getBoundingClientRect(), k = r.width / W;
        return { x: r.left - s.left + x * k, y: r.top - s.top + y * k, k };
    }
    function place(node, box) {
        const p = toStage(box.x, box.y);
        Object.assign(node.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${box.w * p.k}px`, height: `${box.h * p.k}px` });
    }

    /* The poster itself is the editor. A hidden textarea only receives the typing;
       the caret and selection are drawn over the poster text. */
    const typing = document.createElement('textarea');
    typing.className = 'type-catcher';
    typing.spellcheck = false;
    typing.setAttribute('aria-label', 'Edit poster text');
    const marks = document.createElement('div');
    marks.className = 'text-marks';
    el.stage.append(marks, typing);

    function mark(cls, box) {
        const node = document.createElement('i');
        node.className = cls;
        place(node, box);
        marks.appendChild(node);
    }

    function drawMarks() {
        marks.textContent = '';
        if (!editing) return;
        const carets = fields[editing] || [];
        const from = typing.selectionStart, to = typing.selectionEnd;
        if (from !== to) {
            const lines = new Map();
            carets.slice(from, to + 1).forEach(c => {
                if (!lines.has(c.base)) lines.set(c.base, []);
                lines.get(c.base).push(c);
            });
            lines.forEach(list => {
                const xs = list.map(c => c.x), { base, size } = list[0];
                mark('sel', { x: Math.min(...xs), y: base - size * 0.85, w: Math.max(...xs) - Math.min(...xs), h: size * 1.1 });
            });
        }
        lineBoxes(editing).forEach(b => mark('frame', b));
        const at = typing.selectionDirection === 'backward' ? from : to;
        const caret = carets[Math.min(at, carets.length - 1)] || lastCaret;      // empty field: stay put
        if (!caret) return;
        lastCaret = caret;
        mark('caret', { x: caret.x, y: caret.base - caret.size * 0.82, w: 0, h: caret.size * 1.05 });
    }

    function positionOverlay() {
        drawMarks();
        xform.hidden = !(selected && state.image);
        if (!xform.hidden) place(xform, TEMPLATES[state.template].area);
    }

    function selectPhoto(on) {
        selected = on && !!state.image;
        card.hidden = !selected;
        if (el.stage.classList.contains('has-card') !== selected) {
            el.stage.classList.toggle('has-card', selected);     // make room for the card
            fitPreview();
            resetView();
        }
        positionOverlay();
    }

    function startEditing(key, from, to = from) {
        selectPhoto(false);
        editing = key;
        lastCaret = null;
        typing.value = state[key];
        typing.focus({ preventScroll: true });
        typing.setSelectionRange(Math.min(from, to), Math.max(from, to), to < from ? 'backward' : 'forward');
        drawMarks();
    }

    function stopEditing() {
        if (!editing) return;
        const key = editing;
        editing = null;
        typing.blur();
        // an empty text could never be clicked again: bring its sample text back
        if (!state[key].trim()) {
            (key === 'year' ? ['year', 'suffix'] : [key]).forEach(k => {
                textInputs[k].value = DEFAULTS[state.template].data[k];
                textInputs[k].dispatchEvent(new Event('input'));
            });
        }
        drawMarks();
    }

    /* Ctrl+B: add or remove the highlight stars around the selected message words */
    function toggleHighlight() {
        const v = typing.value;
        let from = typing.selectionStart, to = typing.selectionEnd;
        while (from < to && /[\s*]/.test(v[from])) from++;
        while (to > from && /[\s*]/.test(v[to - 1])) to--;
        if (from === to) return;
        const word = v.slice(from, to).replace(/\*/g, '');
        const before = v.slice(0, from), after = v.slice(to);
        const open = (before.split('*').length - 1) % 2 === 1;   // already inside a highlight?
        const left = open ? (before.endsWith('*') ? before.slice(0, -1) : before + '*') : before + '*';
        const right = open ? (after.startsWith('*') ? after.slice(1) : '*' + after) : '*' + after;
        typing.value = left + word + right;
        typing.setSelectionRange(left.length, left.length + word.length);
        typing.dispatchEvent(new Event('input'));
    }

    typing.addEventListener('input', () => {
        if (!editing) return;
        let value = typing.value.replace(/\n/g, ' ');
        if (editing === 'year') value = value.replace(/\D/g, '');
        if (value !== typing.value) typing.value = value;
        if (editing === 'date') {
            maskDate(typing);
            value = typing.value;
        }
        textInputs[editing].value = value;
        textInputs[editing].dispatchEvent(new Event('input'));
        if (editing === 'quote' && textInputs.quote.value !== value) {     // over the line limit
            const caret = Math.max(0, typing.selectionStart - 1);
            typing.value = textInputs.quote.value;
            typing.setSelectionRange(caret, caret);
        }
        if (editing === 'year' && value !== '') {                 // keep the suffix in step
            el.suffix.value = ordinalSuffix(+value);
            el.suffix.dispatchEvent(new Event('input'));
        }
    });
    typing.addEventListener('keydown', e => {
        if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); stopEditing(); return; }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
            e.preventDefault();
            if (editing === 'quote') toggleHighlight();
            return;
        }
        if (e.key === 'Tab') {                                   // Tab / Shift+Tab: next / previous text
            e.preventDefault();
            const order = state.template === 'anniversary'       // top to bottom on the poster
                ? ['name', 'designation', 'department', 'year', 'date', 'quote']
                : ['quote', 'name', 'designation', 'department', 'date'];
            const open = order.filter(k => k === editing || fields[k]);
            const next = open[(open.indexOf(editing) + (e.shiftKey ? -1 : 1) + open.length) % open.length];
            startEditing(next, 0, state[next].length);           // selected, so typing replaces it
            return;
        }
        // up / down / home / end follow the lines on the poster, not the hidden textarea
        if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const carets = fields[editing] || [];
        const back = typing.selectionDirection === 'backward';
        const head = back ? typing.selectionStart : typing.selectionEnd;
        const anchor = back ? typing.selectionEnd : typing.selectionStart;
        const now = carets[head];
        if (!now) return;
        const same = carets.filter(c => c.base === now.base);
        let next = head;
        if (e.key === 'Home') next = same[0].i;
        else if (e.key === 'End') next = same[same.length - 1].i;
        else {
            const bases = [...new Set(carets.map(c => c.base))].sort((a, b) => a - b);
            const base = bases[bases.indexOf(now.base) + (e.key === 'ArrowUp' ? -1 : 1)];
            const line = carets.filter(c => c.base === base);
            if (line.length) next = line.reduce((a, b) => Math.abs(b.x - now.x) < Math.abs(a.x - now.x) ? b : a).i;
        }
        const start = e.shiftKey ? anchor : next;
        typing.setSelectionRange(Math.min(start, next), Math.max(start, next), next < start ? 'backward' : 'forward');
        drawMarks();
    });
    typing.addEventListener('blur', stopEditing);
    document.addEventListener('selectionchange', () => { if (editing) drawMarks(); });
    typing.addEventListener('keyup', drawMarks);

    function movePhoto(e) {
        const k = W / canvas.getBoundingClientRect().width;      // screen px -> canvas px
        const fr = TEMPLATES[state.template].frame;
        state.offsetX = clamp(drag.ox + ((e.clientX - drag.x) * k / fr.w) * 100, -100, 100);
        state.offsetY = clamp(drag.oy + ((e.clientY - drag.y) * k / fr.h) * 100, -100, 100);
        syncSliders();
        render();
    }

    canvas.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        const p = toPoster(e);
        const text = textAt(p);
        press = { x: e.clientX, y: e.clientY, text, photo: !text && onPhoto(p) };
        if (text) {                                              // place the caret; drag to select
            press.from = indexAt(text, p);
            startEditing(text, press.from);
            canvas.setPointerCapture(e.pointerId);
            return;
        }
        stopEditing();
        if (press.photo && state.image) {
            drag = { x: e.clientX, y: e.clientY, ox: state.offsetX, oy: state.offsetY };
            canvas.setPointerCapture(e.pointerId);
        }
    });
    canvas.addEventListener('pointermove', e => {
        if (drag) {
            if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4 && !drag.moved) return;
            drag.moved = true;
            canvas.classList.add('dragging');
            movePhoto(e);
            return;
        }
        const p = toPoster(e);
        if (press && press.text && editing) {
            const to = indexAt(editing, p);
            typing.setSelectionRange(Math.min(press.from, to), Math.max(press.from, to), to < press.from ? 'backward' : 'forward');
            drawMarks();
            return;
        }
        canvas.style.cursor = textAt(p) ? 'text' : onPhoto(p) ? (state.image ? 'grab' : 'pointer') : 'default';
    });
    canvas.addEventListener('pointerup', e => {
        const moved = !press || Math.hypot(e.clientX - press.x, e.clientY - press.y) >= 4;
        const wasPhoto = press && press.photo, wasText = press && press.text;
        drag = null;
        canvas.classList.remove('dragging');
        if (!wasText) {
            if (!moved) {
                if (!wasPhoto) selectPhoto(false);
                else if (state.image) selectPhoto(true);
                else el.image.click();                           // empty photo: choose one
            } else if (wasPhoto && state.image) {
                selectPhoto(true);
            }
        }
        press = null;
    });
    canvas.addEventListener('pointercancel', () => { drag = press = null; canvas.classList.remove('dragging'); });
    // keep the hidden textarea focused while clicking on the poster
    canvas.addEventListener('mousedown', e => e.preventDefault());
    canvas.addEventListener('dblclick', e => {                   // select the whole field
        const key = textAt(toPoster(e));
        if (key) startEditing(key, 0, state[key].length);
    });

    // corner handles resize, top handle rotates
    xform.querySelectorAll('[data-handle]').forEach(handle => {
        let start = null;
        const measure = e => {
            const fr = TEMPLATES[state.template].frame;
            const c = toStage(fr.x + fr.w / 2 + (state.offsetX / 100) * fr.w,
                fr.y + fr.h / 2 + (state.offsetY / 100) * fr.h);
            const s = el.stage.getBoundingClientRect();
            const dx = e.clientX - s.left - c.x, dy = e.clientY - s.top - c.y;
            return { dist: Math.hypot(dx, dy), angle: Math.atan2(dy, dx) * 180 / Math.PI };
        };
        handle.addEventListener('pointerdown', e => {
            e.preventDefault();
            handle.setPointerCapture(e.pointerId);
            start = { ...measure(e), zoom: state.zoom, rotation: state.rotation };
        });
        handle.addEventListener('pointermove', e => {
            if (!start) return;
            const now = measure(e);
            if (handle.dataset.handle === 'rotate') {
                const deg = start.rotation + now.angle - start.angle;
                state.rotation = Math.round(((deg + 540) % 360) - 180);
            } else {
                state.zoom = Math.round(clamp(start.zoom * now.dist / Math.max(start.dist, 1), 1, 3) * 100) / 100;
            }
            syncSliders();
            render();
        });
        const stop = () => { start = null; };
        handle.addEventListener('pointerup', stop);
        handle.addEventListener('pointercancel', stop);
    });

    $('btn-close-card').addEventListener('click', () => selectPhoto(false));
    el.stage.addEventListener('pointerdown', e => { if (e.target === el.stage) selectPhoto(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') selectPhoto(false); });

    // fit preview to the stage
    function fitPreview() {
        const reserve = el.stage.classList.contains('has-card') && el.stage.clientWidth > 700 ? 300 : 0;
        const availW = el.stage.clientWidth - 80 - reserve;
        const availH = el.stage.clientHeight - 100;
        const scale = Math.min(availW / W, availH / H, 1);
        canvas.style.width = `${Math.floor(W * scale)}px`;
        canvas.style.height = `${Math.floor(H * scale)}px`;
    }
    window.addEventListener('resize', () => { fitPreview(); resetView(); });

    // wheel over the preview zooms the poster (towards the pointer), never the page
    const view = { z: 1, x: 0, y: 0 };
    /* redraw with enough pixels for the size on screen, so zooming stays sharp */
    function sharpen() {
        const need = (parseFloat(canvas.style.width) || W) * view.z * (window.devicePixelRatio || 1) / W;
        const k = Math.min(4, Math.max(1, Math.ceil(need * 2) / 2));
        if (k !== res) { res = k; render(); }
    }
    function applyView() {
        sharpen();
        canvas.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
        positionOverlay();
    }
    function resetView() {
        Object.assign(view, { z: 1, x: 0, y: 0 });
        applyView();
    }
    el.stage.addEventListener('wheel', e => {
        if (e.target.closest('.float-card')) return;
        e.preventDefault();                                  // also blocks Ctrl+wheel / pinch page zoom
        const z = Math.max(1, Math.min(4, view.z * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015))));
        const r = canvas.getBoundingClientRect();
        const px = e.clientX - (r.left + r.width / 2 - view.x);
        const py = e.clientY - (r.top + r.height / 2 - view.y);
        const clamp = (v, size) => { const m = size * (z - 1) / 2; return Math.max(-m, Math.min(m, v)); };
        view.x = clamp(px - (px - view.x) * z / view.z, canvas.offsetWidth);
        view.y = clamp(py - (py - view.y) * z / view.z, canvas.offsetHeight);
        view.z = z;
        applyView();
    }, { passive: false });
    el.stage.addEventListener('dblclick', e => { if (e.target === el.stage) resetView(); });

    // download
    $('btn-download').addEventListener('click', () => {
        ctx.save(); ctx.clearRect(0, 0, W, H); TEMPLATES[state.template].draw(); ctx.restore();
        if (res !== 1) { paint(1); render(); }        // toBlob copies the pixels now; render() restores the preview
        canvas.toBlob(blob => {
            const a = document.createElement('a');
            const safe = (state.name || 'poster').trim().replace(/\s+/g, '_');
            a.download = `${state.template === 'anniversary' ? 'Anniversary' : 'Birthday'}_${safe}.png`;
            a.href = URL.createObjectURL(blob);
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        }, 'image/png');
    });

    /* ------------------------------------------------------------------
       Boot
    ------------------------------------------------------------------ */
    (async function init() {
        fitPreview();
        sharpen();
        const t = new URLSearchParams(location.search).get('t');
        if (DEFAULTS[t] && t !== state.template) loadTemplate(t); else syncTemplateUI();
        [state.logo] = await Promise.all([loadImage('kudometrics-logo.svg'), loadFonts()]);
        render();
    })();
})();
