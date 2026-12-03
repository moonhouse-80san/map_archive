(() => {
const init=()=>document.querySelectorAll('.rm-admin-record-form').forEach(form=>{
 const profile=form.querySelector('[data-rm-record-profile]'),visibility=form.querySelector('[data-rm-visibility]'),groups=form.querySelector('[data-rm-groups]'),picker=form.querySelector('[data-rm-pin-picker]');
 const privacy=visibility.closest('label');profile.append(privacy,groups);
 const note=profile.querySelector('.rm-usage-applied'),section=picker.closest('.rm-pin-section'),button=document.createElement('button');button.type='button';button.textContent='변경';button.className='rm-admin-pin-change';
 const row=document.createElement('div');row.className='rm-admin-pin-row';note.before(row);row.append(note,button);
 const dialog=document.createElement('dialog');dialog.className='rm-admin-pin-dialog';dialog.setAttribute('aria-label','기록 핀 선택');const close=document.createElement('button');close.type='button';close.textContent='닫기';close.onclick=()=>dialog.close();dialog.append(close,picker);form.append(dialog);section.remove();let release;
 button.onclick=()=>{dialog.showModal();release=window.recordingMapOverlay.acquire(dialog);};dialog.addEventListener('close',()=>{release?.();button.focus();});
 const update=()=>{const n=form.querySelectorAll('[name="equipment_ids[]"]:checked').length;form.querySelector('[data-rm-equipment-count]').textContent=n+'개 선택';};form.addEventListener('change',update);update();
});if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(init));else requestAnimationFrame(init);
})();