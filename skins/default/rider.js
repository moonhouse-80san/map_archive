(() => {
    const rideDuration = Number(window.mapArchiveRiderData?.rideDuration) || 16980, restDuration = 11, epoch = Date.UTC(2026, 10, 25, 15);
    const distance = (a, b) => {
        const r = Math.PI / 180, dlat = (b[0] - a[0]) * r, dlng = (b[1] - a[1]) * r;
        const h = Math.sin(dlat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dlng / 2) ** 2;
        return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
    };
    const track = (points, stops = []) => {
        if (!Array.isArray(points) || points.length < 2) return null;
        const path = points.map(p => [Number(p[0]), Number(p[1])]);
        if (path.some(p => !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || Math.abs(p[0]) > 90 || Math.abs(p[1]) > 180)) return null;
        if (distance(path[0], path[path.length - 1]) > .1) path.push(path[0]);
        const lengths = [0];
        for (let i = 1; i < path.length; i++) lengths.push(lengths[i - 1] + distance(path[i - 1], path[i]));
        const total = lengths[lengths.length - 1];
        if (!(total > 0)) return null;
        const at = metres => {
            const d = ((metres % total) + total) % total;
            let lo = 1, hi = lengths.length - 1;
            while (lo < hi) { const mid = (lo + hi) >> 1; if (lengths[mid] < d) lo = mid + 1; else hi = mid; }
            const a = path[lo - 1], b = path[lo], span = lengths[lo] - lengths[lo - 1], t = span > 0 ? (d - lengths[lo - 1]) / span : 0;
            return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        };
        const fixed = stops.filter(s => Number.isInteger(s.pointIndex) && s.pointIndex > 0 && s.pointIndex < path.length).sort((a,b) => a.pointIndex-b.pointIndex);
        const schedule = window.mapArchiveRiderData?.scheduledStops;
        const interval = schedule?.recordEvery === 1800 && schedule?.restEvery === 3600 ? 1800 : Infinity;
        const rests = [];
        let riding = 0, elapsed = 0, nextScheduled = interval, index = 0;
        const appendStop = (kind, source, metres, due = null) => {
            const seconds = kind === 'recording' ? 22 : restDuration;
            rests.push({metres,position:at(metres),start:elapsed,seconds,kind,source,due});
            elapsed += seconds;
        };
        while (riding < rideDuration - 1e-8 || index < fixed.length) {
            const stop = fixed[index], nextFixed = stop ? lengths[stop.pointIndex]/total*rideDuration : Infinity;
            if (nextFixed <= riding + 1e-8) { appendStop(stop.kind === 'recording' ? 'recording' : 'rest','fixed',lengths[stop.pointIndex]); index++; continue; }
            if (nextScheduled <= elapsed + 1e-8) {
                const due = nextScheduled; nextScheduled += interval;
                if (due % 3600 === 0) appendStop('rest','scheduled',riding/rideDuration*total,due);
                appendStop('recording','scheduled',riding/rideDuration*total,due);
                continue;
            }
            const advance = Math.min(rideDuration-riding,nextFixed-riding,nextScheduled-elapsed);
            if (!(advance > 0)) break;
            riding += advance; elapsed += advance;
        }
        const period = elapsed;
        return {total, at, rests, period, pose: milliseconds => {
            const elapsed = (((milliseconds - epoch) / 1000 % period) + period) % period;
            let riding = elapsed;
            for (const rest of rests) {
                if (elapsed < rest.start) break;
                if (elapsed >= rest.start + rest.seconds) { riding -= rest.seconds; continue; }
                const seconds = elapsed - rest.start;
                if (rest.kind === 'recording') {
                    let frame, phase;
                    if (seconds < 4.8) { frame=Math.min(7,Math.floor(seconds/.6)); phase=frame<2?'record-dismount':frame<4?'boom-prepare':'headphones-on'; }
                    else if (seconds < 17.2) { frame=8+Math.floor((seconds-4.8)/.65)%4; phase='recording'; }
                    else { frame=Math.max(0,7-Math.floor((seconds-17.2)/.6)); phase=frame>=4?'headphones-off':frame>=2?'boom-pack':'record-mount'; }
                    return {position:rest.position,next:at(rest.metres+10),elapsed,metres:rest.metres,phase,frame,action:'recording',restSeconds:seconds};
                }
                const phase = seconds < 1.5 ? 'dismount' : seconds < 5.5 ? 'drink' : seconds < 9.5 ? 'stretch' : 'mount';
                const frame = seconds < .6 ? 0 : seconds < 1.5 ? 1 : seconds < 2.1 ? 2 : seconds < 5.5 ? 3 : seconds < 9.5 ? 4 + Math.floor((seconds - 5.5) / 1) % 2 : seconds < 10.4 ? 6 : 7;
                return {position:rest.position,next:at(rest.metres+10),elapsed,metres:rest.metres,phase,frame,action:'rest',restSeconds:seconds};
            }
            const metres = riding / rideDuration * total;
            return {position:at(metres),next:at(metres+10),elapsed,metres,phase:'ride',frame:0};
        }};
    };
    const create = (layer, adapter, settings, preview = false) => {
        const route = track(window.mapArchiveRiderData?.points, window.mapArchiveRiderData?.restStops);
        if (!route || (!preview && !adapter?.pixelAt)) return {render: () => {}, destroy: () => {}};
        const node = document.createElement(preview ? 'span' : 'button'); node.className = 'ma-rider'; node.hidden = true; layer.append(node);
        const root = layer.closest('.recording-map'), abort = new AbortController();
        let following = false, lastCamera = 0, lastSize = 14.4;
        const stopFollowing = () => { if (!following) return; following = false; if(root){delete root.dataset.maRiderFollowing;root.dispatchEvent(new Event('recording-map-rider-follow-stop'));} };
        const center = (pose, force = false) => {
            if (!following || !adapter?.followPoint) return;
            const now = performance.now(), p = adapter.pixelAt({lat:pose.position[0],lng:pose.position[1]}), canvas = root?.querySelector('.rm-canvas');
            if (!canvas || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
            if (!force && (now-lastCamera<14 || Math.hypot(p.x-canvas.clientWidth/2,p.y-canvas.clientHeight/2-lastSize/2)<.02)) return;
            lastCamera = now;
            adapter.followPoint({lat:pose.position[0],lng:pose.position[1]},lastSize/2);
        };
        if (preview) node.setAttribute('aria-hidden','true');
        else {
            node.type = 'button'; node.setAttribute('aria-label','라이더 따라가기'); layer.removeAttribute('aria-hidden');
            node.addEventListener('pointerdown',event=>event.stopPropagation(),{signal:abort.signal});
            node.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();following=true;if(root)root.dataset.maRiderFollowing='Y';center(route.pose(Date.now()),true);},{signal:abort.signal});
            const interact = event => {if(!node.contains(event.target))stopFollowing();};
            document.addEventListener('pointerdown',interact,{capture:true,signal:abort.signal});
            document.addEventListener('click',interact,{capture:true,signal:abort.signal});
            document.addEventListener('keydown',interact,{capture:true,signal:abort.signal});
            document.addEventListener('wheel',stopFollowing,{capture:true,passive:true,signal:abort.signal});
            document.addEventListener('pointermove',event=>{if(event.buttons)stopFollowing();},{capture:true,signal:abort.signal});
            root?.addEventListener('recording-map-pinchstart',stopFollowing,{signal:abort.signal});
        }
        const previewStops = [route.rests.find(r=>r.kind==='rest'),route.rests.find(r=>r.kind==='recording')].filter(Boolean);
        const previewDuration = previewStops.reduce((n,r)=>n+(r.seconds+4)*1000,0) || 15000;
        let facing = -1, previewTime = 0;
        const render = (dt, view) => {
            const zoom = preview ? 8 : Number(adapter.map.getZoom()) - Number(adapter.minZoom ?? 0) - 8;
            if (zoom < 0) { node.hidden = true; return; }
            const size = Math.min(160, 14.4 * Math.pow(1.4, zoom));
            if (preview) previewTime = (previewTime + dt * 1000) % previewDuration;
            let previewOffset = previewTime, previewRest = previewStops[0];
            if (preview) for (const stop of previewStops) { previewRest=stop; if(previewOffset < (stop.seconds+4)*1000) break; previewOffset-=(stop.seconds+4)*1000; }
            const pose = route.pose(preview ? epoch + ((previewRest?.start || 2) - 2) * 1000 + previewOffset : Date.now());
            lastSize = size;
            if (!preview) center(pose);
            node.dataset.maRiderPhase = pose.phase;
            node.dataset.maRiderAction = pose.action || 'ride';
            node.style.backgroundPosition = pose.phase === 'ride' ? 'center' : (pose.frame % 4 * 100 / 3) + '% ' + (Math.floor(pose.frame/4)*100/(pose.action==='recording'?2:1)) + '%';
            const p = preview ? {x: view.width / 2, y: view.height - 25} : adapter.pixelAt({lat: pose.position[0], lng: pose.position[1]});
            const next = preview ? {x: p.x - 10, y: p.y} : adapter.pixelAt({lat: pose.next[0], lng: pose.next[1]});
            if (!p || !next || !Number.isFinite(p.x) || !Number.isFinite(p.y)) { node.hidden = true; return; }
            if (Math.abs(next.x - p.x) > .03) facing = next.x < p.x ? -1 : 1;
            const screen=following&&!preview?{x:view.width/2,y:view.height/2+size/2}:p;
            const box = {left: screen.x - size / 2, right: screen.x + size / 2, top: screen.y - size, bottom: screen.y};
            node.hidden = box.right < 0 || box.left > view.width || box.bottom < 0 || box.top > view.height || !preview && view.boxes.some(b => box.left < b.right + 4 && box.right > b.left - 4 && box.top < b.bottom + 4 && box.bottom > b.top - 4);
            node.style.width = size + 'px'; node.style.height = size + 'px';
            node.style.transform = 'translate3d(' + box.left.toFixed(2) + 'px,' + box.top.toFixed(2) + 'px,0) scaleX(' + (-facing) + ')';
        };
        return {render, destroy: () => {stopFollowing();abort.abort();node.remove();}};
    };
    const duration = track(window.mapArchiveRiderData?.points,window.mapArchiveRiderData?.restStops)?.period || rideDuration;
    window.mapArchiveRider = {create, track, distance, duration};
})();
