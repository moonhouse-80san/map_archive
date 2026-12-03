(() => {
	const root = document.querySelector('.rmv-records');
	if (!root) return;
	const form = root.querySelector('[data-rm-record-delete]');
	const list = root.querySelector('[data-rm-export]');
	const selectedButton = root.querySelector('[data-rm-delete-selected]');
	const boxes = () => Array.from(list.querySelectorAll('[name="record_ids[]"]:checked'));
	const update = () => { selectedButton.disabled = boxes().length === 0; };
	list.addEventListener('change', update);
	update();
	form.addEventListener('submit', event => {
		if (form.dataset.rmSubmitting === 'Y') { event.preventDefault(); return; }
		const button = event.submitter;
		if (!button) { event.preventDefault(); return; }
		const single = button.dataset.rmDeleteId;
		const rows = single ? [{value:single, dataset:{revision:button.dataset.revision}}] : boxes();
		if (!rows.length) { event.preventDefault(); window.alert('삭제할 기록을 선택해 주세요.'); return; }
		const message = single ? '「' + button.dataset.title + '」 기록을 삭제하시겠습니까?' : '선택한 기록 ' + rows.length + '건을 삭제하시겠습니까?';
		if (!window.confirm(message + '\n휴지통으로 이동하며 첨부 사진도 보관됩니다. 휴지통에서 복원할 수 있습니다.')) { event.preventDefault(); return; }
		form.querySelectorAll('[data-rm-delete-payload]').forEach(input => input.remove());
		for (const row of rows) {
			for (const [name,value] of [['record_ids[]',row.value],['record_revisions['+row.value+']',row.dataset.revision]]) {
				const input = document.createElement('input');
				input.type = 'hidden'; input.name = name; input.value = value;
				input.dataset.rmDeletePayload = 'Y'; form.append(input);
			}
		}
	}, true);
})();
