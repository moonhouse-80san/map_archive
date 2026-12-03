(() => {
    const root=document.querySelector('.ma-manual');if(!root)return;
    const sections=Array.from(root.querySelectorAll('[data-manual-section]')),links=Array.from(root.querySelectorAll('[data-manual-target]')),search=root.querySelector('[data-manual-search]'),status=root.querySelector('[data-manual-status]');
    const filter=()=>{const word=search.value.trim().toLocaleLowerCase();let count=0;sections.forEach(section=>{const match=!word||section.textContent.toLocaleLowerCase().includes(word);section.hidden=!match;if(match){count++;if(word)section.open=true;}});links.forEach(link=>link.hidden=!!word&&root.querySelector('#manual-'+link.dataset.manualTarget)?.hidden);status.textContent=word?count?'관련 안내 '+count+'개':'검색 결과가 없습니다. 다른 단어로 검색해 주세요.':'';};
    search.addEventListener('input',filter);
    links.forEach(link=>link.addEventListener('click',()=>{const section=root.querySelector('#manual-'+link.dataset.manualTarget);if(section){if(section.hidden){search.value='';filter();}section.open=true;}}));
    root.querySelector('[data-manual-expand]').addEventListener('click',()=>sections.forEach(section=>{if(!section.hidden)section.open=true;}));
    root.querySelector('[data-manual-collapse]').addEventListener('click',()=>sections.forEach(section=>section.open=false));
    const target=location.hash&&sections.find(section=>'#'+section.id===location.hash);if(target)target.open=true;
})();
