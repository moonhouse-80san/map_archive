(() => {
    const list=document.querySelector('[data-rm-export]');
    const backup=document.querySelector('[data-ma-backup-form]');
    if(list&&backup){
        const selected=()=>[...list.querySelectorAll('[name="record_ids[]"]:checked')];
        const button=document.querySelector('[data-ma-backup-selected]');
        const update=()=>{button.disabled=!selected().length;};
        list.addEventListener('change',update);update();
        backup.addEventListener('submit',event=>{
            backup.querySelectorAll('[data-ma-backup-id]').forEach(input=>input.remove());
            if(event.submitter?.value!=='selected')return;
            const boxes=selected();if(!boxes.length){event.preventDefault();return;}
            boxes.forEach(box=>{const input=document.createElement('input');input.type='hidden';input.name='record_ids[]';input.value=box.value;input.dataset.maBackupId='Y';backup.append(input);});
        });
    }
    const root=document.querySelector('[data-ma-import-progress]');
    if(!root)return;
    const form=root.querySelector('[data-ma-import-step]'),resume=root.querySelector('[data-ma-import-resume]'),pause=root.querySelector('[data-ma-import-pause]'),status=root.querySelector('[data-ma-import-status]'),meter=root.querySelector('progress');
    const close=document.querySelector('[data-ma-import-close] button');
    let active=false,paused=false;
    const run=async()=>{
        if(active||root.dataset.complete==='Y')return;
        active=true;paused=false;resume.disabled=true;pause.disabled=false;close.disabled=true;
        try{
            while(!paused){
                const data=new FormData(form);
                const response=await fetch(form.action,{method:'POST',body:data,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
                if(!response.ok)throw new Error('서버 연결에 실패했습니다. 다시 진행해 주세요.');
                const result=await response.json();if(!result.ok)throw new Error(result.message||'가져오기를 진행하지 못했습니다.');
                meter.value=result.processed;
                status.textContent=result.processed+' / '+result.total+'건 처리, 등록 '+result.imported+'건 / 건너뛰기 '+result.skipped+'건';
                if(result.done){root.dataset.complete='Y';resume.hidden=true;pause.hidden=true;status.textContent+=' — 완료';break;}
            }
        }catch(error){status.textContent=error.message||'연결이 중단되었습니다. 다시 진행해 주세요.';}
        finally{active=false;resume.disabled=false;pause.disabled=false;close.disabled=false;if(paused)status.textContent+=' — 일시 정지';}
    };
    form.addEventListener('submit',event=>{event.preventDefault();run();},true);
    pause.addEventListener('click',()=>{paused=true;pause.disabled=true;});
    if(root.dataset.complete!=='Y')run();
})();
