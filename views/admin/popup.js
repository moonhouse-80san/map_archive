(() => {
    const page = document.querySelector('.rm-popup-page');
    if (!page) return;
    const isAdmin = act => /^(disp|proc)Map_archiveAdmin/.test(act || '');
    const keep = value => { const url = new URL(value, location.href); if (url.origin !== location.origin || !isAdmin(url.searchParams.get('act'))) return value; url.searchParams.set('rm_popup','Y'); return url.href; };
    page.querySelectorAll('a[href]').forEach(link => { if (link.target !== '_blank') link.href = keep(link.href); });
    page.querySelectorAll('[data-rm-map-switch] option').forEach(option => { option.value = keep(option.value); });
    page.querySelectorAll('form').forEach(form => {
        if (form.target === '_blank' || form.querySelector('[name="export_key"],[name="rm_popup"]')) return;
        if (!isAdmin(form.querySelector('[name="act"]')?.value)) return;
        const input = document.createElement('input'); input.type = 'hidden'; input.name = 'rm_popup'; input.value = 'Y'; form.append(input);
    });
})();
