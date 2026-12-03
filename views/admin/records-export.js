(() => {
    const list = document.querySelector('[data-rm-export]');
    const menu = document.querySelector('[data-ma-export-menu]');
    if (!list || !menu) return;
    const scope = menu.querySelector('[data-ma-export-scope]');
    const format = menu.querySelector('[data-ma-export-format]');
    const count = menu.querySelector('[data-ma-export-count]');
    const button = menu.querySelector('[data-ma-export-run]');
    const selected = () => [...list.querySelectorAll('[name="record_ids[]"]:checked')];
    const update = () => {
        const boxes = selected();
        const selectedOption = scope.querySelector('[value="selected"]');
        selectedOption.disabled = !boxes.length;
        const total = scope.value === 'selected' ? boxes.length : Number(menu.dataset.total);
        const located = scope.value === 'selected' ? boxes.filter(box => box.dataset.located === 'Y').length : Number(menu.dataset.located);
        count.textContent = format.value === 'gpx' ? 'GPS 위치 ' + located + '건 내보내기' : total + '건 내보내기';
        button.disabled = !(format.value === 'gpx' ? located : total);
    };
    list.addEventListener('change', event => {
        if (!event.target.matches('[name="record_ids[]"], [data-rm-select-all]')) return;
        scope.value = selected().length ? 'selected' : 'all';
        update();
    });
    scope.addEventListener('change', update);
    format.addEventListener('change', update);
    document.addEventListener('click', event => { if (!menu.contains(event.target)) menu.open = false; });
    menu.addEventListener('keydown', event => {
        if (event.key === 'Escape') { menu.open = false; menu.querySelector('summary').focus(); }
    });
    list.addEventListener('submit', event => {
        if (event.defaultPrevented || event.submitter !== button) return;
        if (scope.value === 'selected' && !selected().length) { event.preventDefault(); return; }
        list.elements.namedItem('act').value = {
            backup: 'procMap_archiveAdminPrepareBackup',
            print: 'procMap_archiveAdminPrepareExport',
            gpx: 'procMap_archiveAdminDownloadRecords',
            csv: 'procMap_archiveAdminDownloadRecords'
        }[format.value];
        menu.open = false;
    });
    update();
})();
