(()=>{
const paint=range=>range.style.setProperty('--rm-range-value',((Number(range.value)-Number(range.min||0))/(Number(range.max||100)-Number(range.min||0))*100)+'%');
const init=()=>document.querySelectorAll('.rm-admin input[data-rm-opacity-range],.rm-admin input[name=banner_opacity]').forEach(range=>{range.setAttribute('data-rm-ui-range','');paint(range);range.addEventListener('input',()=>paint(range));range.addEventListener('change',()=>paint(range));});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();