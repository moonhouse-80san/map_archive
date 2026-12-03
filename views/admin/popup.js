(() => {
    const page = document.querySelector('.rm-popup-page');
    if (!page) return;
    const views = new Set(['dispMap_archiveAdminRecords','dispMap_archiveAdminForm']);
    page.querySelectorAll('a[href]').forEach(link => {
        const url = new URL(link.href, location.href);
        if (url.origin === location.origin && views.has(url.searchParams.get('act'))) { url.searchParams.set('rm_popup','Y'); link.href = url.href; }
    });
    page.querySelectorAll('form').forEach(form => {
        if (form.target === '_blank' || form.querySelector('[name="export_key"]')) return;
        const action = form.querySelector('[name="act"]')?.value;
        if (!views.has(action) && !['procMap_archiveAdminSaveRecord','procMap_archiveAdminDeleteRecord'].includes(action)) return;
        const input = document.createElement('input'); input.type = 'hidden'; input.name = 'rm_popup'; input.value = 'Y'; form.append(input);
    });
})();
