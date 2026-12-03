(() => {
    document.querySelectorAll('[data-ma-participant-select]').forEach(box=>{
        const form=box.closest('form'),selected=new Map(JSON.parse(box.dataset.selected).map(row=>[row.record_id,row])),values=box.querySelector('[data-participant-values]'),results=box.querySelector('[data-participant-results]'),search=box.querySelector('[data-participant-search]'),status=box.querySelector('[data-participant-status]');
        let controller,timer,serial=0;
        const renderChosen=()=>{
            values.replaceChildren();
            for(const row of selected.values()){
                const input=document.createElement('input');input.type='hidden';input.name='banner_list_ids[]';input.value=row.record_id;values.append(input);
            }
            box.querySelector('[data-participant-count]').textContent=selected.size+'개 선택';
        };
        const load=async(selectAll=false)=>{
            controller?.abort();controller=new AbortController();const version=++serial;status.textContent='기록을 찾고 있습니다.';
            try{
                const url=new URL(box.dataset.endpoint,location.href);url.searchParams.set('keyword',search.value);
                if(selectAll===true)url.searchParams.set('banner_all','Y');
                const response=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json'}});if(!response.ok)throw new Error();
                const data=await response.json();if(version!==serial)return;results.replaceChildren();
                if(!Array.isArray(data.records))throw new Error();
                let limitReached=false;
                if(selectAll===true){const merged=new Map(selected);data.records.forEach(row=>merged.set(row.record_id,row));if(merged.size>100)limitReached=true;else{data.records.forEach(row=>selected.set(row.record_id,row));renderChosen();}}
                for(const row of data.records.slice(0,50)){
                    const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');input.type='checkbox';input.value=row.record_id;input.checked=selected.has(row.record_id);text.textContent=row.title+(row.text_tags?' / '+row.text_tags:'');label.append(input,text);
                    input.addEventListener('change',()=>{if(input.checked){if(selected.size>=100){input.checked=false;status.textContent='최대 100개까지 선택할 수 있습니다.';return;}selected.set(row.record_id,row);}else selected.delete(row.record_id);renderChosen();});results.append(label);
                }
                status.textContent=limitReached?'최대 100개까지 선택할 수 있습니다. 검색어를 좁혀 주세요.':data.records.length>=50?'검색 결과 앞 50개 표시':data.records.length?'':'검색 결과가 없습니다.';
            }catch(error){if(error.name!=='AbortError'&&version===serial)status.textContent='기록을 불러오지 못했습니다. 다시 검색해 주세요.';}
        };
        box.querySelector('[data-participant-search-button]').addEventListener('click',()=>load());
        box.querySelector('[data-participant-select-all]').addEventListener('click',()=>load(true));
        box.querySelector('[data-participant-clear-all]').addEventListener('click',()=>{selected.clear();renderChosen();results.querySelectorAll('input').forEach(input=>input.checked=false);});
        search.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(load,300);});search.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();clearTimeout(timer);load();}});
        window.addEventListener('pagehide',()=>{clearTimeout(timer);controller?.abort();},{once:true});renderChosen();load();
    });
})();
