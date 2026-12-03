(() => {
    const start = () => {
        const form = document.querySelector('[data-ma-effects-form]'), preview = document.querySelector('[data-ma-effects-preview]');
        if (!form || !preview || !window.recordingMapEffects) return;
        document.querySelectorAll('[data-ma-effect-icon]').forEach(node => { node.innerHTML = window.recordingMapEffects.icons[node.dataset.maEffectIcon] || ''; });
        const note = document.querySelector('[data-ma-effects-note]'), button = document.querySelector('[data-ma-effects-burst]');
        let engine;
        const update = () => {
            engine?.destroy();
            const settings = {airportPreview: document.querySelector("[data-ma-airport-preview]")?.value, mobile: true, speed: form.elements.effect_speed.value};
            for (const key of ['balloon', 'plane', 'fireworks', 'stream', 'airport_incheon', 'airport_gimpo', 'rider']) settings[key] = form.elements['effect_' + key].checked;
            const picker=document.querySelector('[data-ma-airport-preview]');
            picker.disabled=!settings.airport_incheon&&!settings.airport_gimpo;
            if(!picker.disabled&&!settings['airport_'+picker.value])picker.value=settings.airport_incheon?'incheon':'gimpo';
            settings.airportPreview=picker.value;
            for (const key of ['balloon_count', 'plane_count']) settings[key] = Number(form.elements['effect_' + key].value);
            engine = window.recordingMapEffects.create(preview, settings);
            button.disabled = !settings.fireworks || matchMedia('(prefers-reduced-motion: reduce)').matches;
            note.textContent = matchMedia('(prefers-reduced-motion: reduce)').matches ? '기기의 동작 줄이기 설정이 적용 중입니다.' : settings.balloon || settings.plane || settings.fireworks || settings.stream || settings.airport_incheon || settings.airport_gimpo || settings.rider ? '선택한 효과를 미리 보고 있습니다.' : '표시할 효과를 선택해 주세요.';
        };
        form.addEventListener('change', update);
        document.querySelector('[data-ma-airport-preview]').addEventListener('change',update);
        button.addEventListener('click', () => engine.saved([{record_id: 'preview'}]));
        update();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
})();
