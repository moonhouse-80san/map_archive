(() => {
    const icons = {
        balloon: '<svg viewBox="0 0 24 36" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M4 17C-5-3 29-3 20 17l-6 9h-4Z" fill="#df7958" stroke="#fff6e5"/><path d="M10 25C3 6 9 3 12 3s9 3 2 22" fill="#f2c879"/><path d="m9 26 1 4m5-4-1 4" stroke="#806447"/><path d="M9 30h6l-1 5h-4Z" fill="#a67c50"/></svg>',
        plane: '<svg viewBox="0 0 36 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M3 10h10L9 1h5l9 9h6c5 0 5 4 0 4h-6l-9 9H9l4-9H3l-2 4H0l1-6-1-6h1Z" fill="#4b83a5" stroke="#f7f2dd" stroke-width=".8"/><path d="M16 12h13" stroke="#efd49d" stroke-width="1.8" stroke-linecap="round"/><g class="ma-effect-propeller"><path d="M33 6v12" stroke="#d9a46c" stroke-width="1.6" stroke-linecap="round"/></g></svg>'
    };
    const noop = {saved: () => {}, motion: () => {}, refresh: () => {}, destroy: () => {}};
    const create = (root, settings = {}, adapter = null) => {
        if (!settings.balloon && !settings.plane && !settings.fireworks && !settings.stream && !settings.airport_incheon && !settings.airport_gimpo && !settings.rider) return noop;
        const canvas = root.querySelector('.rm-canvas');
        if (!canvas) return noop;
        const layer = document.createElement('div');
        layer.className = 'ma-map-effects'; layer.setAttribute('aria-hidden', 'true');
        root.append(layer);
        const stream = settings.stream ? window.mapArchiveStreamLife?.create(layer, adapter, root.hasAttribute('data-ma-effects-preview')) : null;
        const airports = settings.airport_incheon || settings.airport_gimpo ? window.mapArchiveAirportEffects?.create(layer, adapter, settings, root.hasAttribute('data-ma-effects-preview')) : null;
        const rider = settings.rider ? window.mapArchiveRider?.create(layer, adapter, settings, root.hasAttribute('data-ma-effects-preview')) : null;
        let revision = 0;
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        const mobile = matchMedia('(max-width: 900px), (pointer: coarse)');
        const abort = new AbortController(), sprites = [], bursts = new Set(), queue = [];
        let frame = 0, last = 0, movedAt = 0, destroyed = false, moving = false, visible = true, dirty = true;
        let boxes = [], pins = [], obstructed = false, width = 0, height = 0;
        const speed = {slow: 1, normal: 1.6, fast: 2.2}[settings.speed] || 1;
        const rect = () => canvas.getBoundingClientRect();
        const overlap = (a, b, margin = 0) => a.left < b.right + margin && a.right > b.left - margin && a.top < b.bottom + margin && a.bottom > b.top - margin;
        const boxFor = element => {
            const r = element.getBoundingClientRect(), base = rect();
            return {left: r.left - base.left, top: r.top - base.top, right: r.right - base.left, bottom: r.bottom - base.top, width: r.width, height: r.height, element};
        };
        const shown = element => {
            const r = element.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && !element.closest('[hidden]');
        };
        const hidden = (element, value) => { if (element.hidden !== value) element.hidden = value; };
        for (const kind of ['balloon', 'plane']) {
            if (!settings[kind]) continue;
            const count = Math.max(1, Math.min(3, Number(settings[kind + '_count']) || 1));
            for (let i = 0; i < count; i++) {
                const node = document.createElement('span'); node.className = 'ma-effect-sprite ma-effect-' + kind;
                const shape = document.createElement('span'); shape.className = 'ma-effect-shape'; shape.innerHTML = icons[kind]; node.append(shape); layer.append(node);
                const direction = kind === 'plane' && i % 2 === 1 ? -1 : 1;
                sprites.push({node, shape, kind, x: null, y: 0, phase: (i + (kind === 'plane' ? 0.6 : 0.15)) / count, seed: (i + 1) * 1.7 + (kind === 'plane' ? 1 : 0), age: 0, heading: direction < 0 ? Math.PI : 0, angle: 0, w: kind === 'plane' ? 30 : 20, h: kind === 'plane' ? 20 : 30});
            }
        }
        const scan = () => {
            const base = rect(); width = base.width; height = base.height;
            pins = [...canvas.querySelectorAll('[data-rm-effect-record]')].filter(shown).map(boxFor);
            boxes = [...canvas.querySelectorAll('.rm-pin-image,.rm-map-cluster,.rm-draft-pin,[data-rm-effect-record]')].filter(shown).map(boxFor);
            boxes.push(...[...root.querySelectorAll('.rm-toolbar,.rm-fullscreen-control,.rm-location-control,.rm-map-type-control,.rm-status:not([hidden])')].filter(shown).map(boxFor));
            if (!root.hasAttribute('data-ma-effects-preview')) boxes.push({left:width - 100,right:width,top:0,bottom:Math.min(350,height)}, {left:width - 85,right:width,top:height - 180,bottom:height}, {left:0,right:width,top:height - 28,bottom:height});
            obstructed = [...document.querySelectorAll('.rm-editor:not([hidden]),.rm-map-popup,.rm-map-context,.rm-purpose-menu,.rm-usage-menu,.rm-photo-viewer,dialog[open]')].some(element => shown(element) && overlap(base, element.getBoundingClientRect()));
            dirty = false; movedAt = performance.now(); revision++;
        };
        const removeBurst = item => { clearTimeout(item.timer); item.node.remove(); bursts.delete(item); };
        const clearBursts = () => [...bursts].forEach(removeBurst);
        const allowed = () => !destroyed && visible && !document.hidden && !reduced.matches && (settings.mobile || !mobile.matches) && !moving && !root.classList.contains('rm-ipad-pinching');
        const burst = target => {
            const x = (target.left + target.right) / 2;
            const radius = 38, y = target.top - 28;
            const node = document.createElement('span'); node.className = 'ma-effect-burst'; node.style.left = x + 'px'; node.style.top = y + 'px';
            const colors = ['#ed9b12', '#e65138', '#168dac', '#9b57c8'];
            for (let i = 0; i < 16; i++) {
                const spark = document.createElement('i'), angle = i * Math.PI / 8;
                spark.style.setProperty('--ma-spark-x', Math.cos(angle) * radius + 'px'); spark.style.setProperty('--ma-spark-y', Math.sin(angle) * radius + 'px'); spark.style.background = colors[i % colors.length]; node.append(spark);
            }
            layer.append(node);
            const item = {node, timer: setTimeout(() => removeBurst(item), 1500)}; bursts.add(item);
        };
        const flush = now => {
            for (let i = queue.length - 1; i >= 0; i--) if (now > queue[i].expires) queue.splice(i, 1);
            if (obstructed) return;
            const used = new Set();
            for (let i = 0; i < queue.length && bursts.size < 3;) {
                const row = queue[i];
                let target = pins.find(pin => pin.element.dataset.rmEffectRecord === row.record_id);
                if (!target && Number.isFinite(row.lat) && Number.isFinite(row.lng)) target = pins.find(pin => {
                    try { const b = JSON.parse(pin.element.dataset.rmEffectBounds || 'null'); return b && row.lat >= b.south - 1e-7 && row.lat <= b.north + 1e-7 && row.lng >= b.west - 1e-7 && row.lng <= b.east + 1e-7; } catch { return false; }
                });
                if (!target) { i++; continue; }
                queue.splice(i, 1);
                if (!used.has(target.element)) { used.add(target.element); burst(target); }
            }
        };
        const tick = now => {
            frame = 0;
            if (!root.isConnected) { destroy(); return; }
            if (!allowed()) { layer.dataset.paused = 'Y'; hidden(layer, true); last = 0; return; }
            if (last && now - last < (root.dataset.maRiderFollowing==='Y'?14:30)) { frame = requestAnimationFrame(tick); return; }
            if (dirty || now - movedAt > 160) scan();
            if (obstructed || width < 100 || height < 100) { hidden(layer, true); layer.dataset.paused = 'Y'; last = 0; return; }
            hidden(layer, false); layer.dataset.paused = 'N';
            const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
            for (const sprite of sprites) {
                window.recordingMapFlight.advance(sprite, dt, width, height, speed);
                sprite.shape.style.rotate = (sprite.kind === 'plane' ? sprite.angle : Math.sin(sprite.age * 0.7 + sprite.seed) * 4).toFixed(2) + 'deg';
                const a = {left: sprite.x - 8, right: sprite.x + sprite.w + 8, top: sprite.y - 12, bottom: sprite.y + sprite.h + 12};
                hidden(sprite.node, boxes.some(box => overlap(a, box, 22)));
                sprite.node.style.transform = 'translate3d(' + sprite.x.toFixed(2) + 'px,' + sprite.y.toFixed(2) + 'px,0)';
            }
            stream?.render(dt, {boxes, width, height, revision});
            airports?.render(dt, {boxes, width, height, revision});
            rider?.render(dt, {boxes, width, height, revision});
            flush(now);
            if (sprites.length || queue.length || stream || airports || rider) frame = requestAnimationFrame(tick);
        };
        const wake = () => { dirty = true; if (!frame && !destroyed) frame = requestAnimationFrame(tick); };
        const pause = () => { if (frame) cancelAnimationFrame(frame); frame = 0; last = 0; hidden(layer, true); layer.dataset.paused = 'Y'; clearBursts(); wake(); };
        const observer = new MutationObserver(wake);
        observer.observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'class']});
        const resize = new ResizeObserver(wake); resize.observe(canvas);
        const intersection = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (!visible) pause(); else wake(); }); intersection.observe(canvas);
        document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else wake(); }, {signal: abort.signal});
        window.addEventListener('pagehide', pause, {signal: abort.signal}); window.addEventListener('pageshow', wake, {signal: abort.signal});
        document.addEventListener('scroll', wake, {capture: true, passive: true, signal: abort.signal});
        reduced.addEventListener('change', pause, {signal: abort.signal}); mobile.addEventListener('change', pause, {signal: abort.signal});
        const destroy = () => {
            if (destroyed) return; destroyed = true; cancelAnimationFrame(frame); clearBursts(); queue.length = 0;
            observer.disconnect(); resize.disconnect(); intersection.disconnect(); abort.abort(); stream?.destroy(); airports?.destroy(); rider?.destroy(); layer.remove();
        };
        wake();
        return {
            saved: rows => { if (!settings.fireworks || reduced.matches || document.hidden || (!settings.mobile && mobile.matches)) return; for (const row of rows.slice(0, 6)) if (row.record_id && !queue.some(item => item.record_id === row.record_id)) queue.push({...row, expires: performance.now() + 8000}); wake(); },
            motion: value => { moving = value; if (moving) pause(); else wake(); },
            refresh: wake, destroy
        };
    };
    window.recordingMapEffects = {create, icons};
})();
