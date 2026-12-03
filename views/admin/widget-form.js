document.addEventListener('DOMContentLoaded', () => {
  const namesBox = document.querySelector('textarea[name="mid_names"]');
  const colorsBox = document.querySelector('textarea[name="mid_colors"]');
  if (!namesBox || !colorsBox) return;

  const parse = (text, pattern) => Object.fromEntries(text.split(/\r?\n/).map((line) => line.match(pattern)).filter(Boolean).map((found) => [found[1], found[2]]));
  const groups = [namesBox, colorsBox].map((box) => box.closest('.x_control-group') || box.parentElement);
  const panel = document.createElement('div');
  panel.className = 'x_control-group';
  panel.innerHTML = '<label class="x_control-label">지도별 이름·색상</label><div class="x_controls"><p class="x_help-inline" data-empty>대상 지도에서 지도를 체크하면 여기에 표시됩니다. 체크하지 않으면 모든 지도가 대상이며, 이름·색상은 지도 관리의 이름과 기본 주황색이 적용됩니다.</p><table class="x_table" style="width:auto"><tbody></tbody></table></div>';
  groups[0].before(panel);
  groups.forEach((group) => { group.style.display = 'none'; });
  const body = panel.querySelector('tbody');
  const help = panel.querySelector('[data-empty]');
  let names = {};
  let colors = {};
  let last = null;

  const state = () => [...document.querySelectorAll('input[type=checkbox][name="mids"]:checked')].map((box) => box.value).join(',') + '|' + namesBox.value + '|' + colorsBox.value;

  const save = () => {
    const rows = [...body.querySelectorAll('tr')];
    namesBox.value = rows.filter((row) => row.querySelector('input[type=text]').value.trim()).map((row) => `${row.dataset.mid}=${row.querySelector('input[type=text]').value.trim()}`).join('\n');
    colorsBox.value = rows.filter((row) => row.dataset.color).map((row) => `${row.dataset.mid}=${row.dataset.color}`).join('\n');
    last = state();
  };

  const render = () => {
    const checked = [...document.querySelectorAll('input[type=checkbox][name="mids"]:checked')];
    names = parse(namesBox.value, /^\s*(\w+)\s*[=:]\s*(.+?)\s*$/);
    colors = parse(colorsBox.value, /^\s*(\w+)\s*[=:]\s*(#[0-9a-fA-F]{3,6})\s*$/);
    body.innerHTML = '';
    help.style.display = checked.length ? 'none' : '';
    checked.forEach((box) => {
      const mid = box.value;
      const row = document.createElement('tr');
      row.dataset.mid = mid;
      row.dataset.color = colors[mid] || '';
      row.innerHTML = '<th style="white-space:nowrap"></th><td><input type="text" placeholder="표시 이름" maxlength="30"></td><td style="white-space:nowrap"><input type="color" style="width:40px;height:30px;padding:0;vertical-align:middle"> <button type="button" class="x_btn">기본색</button></td>';
      row.querySelector('th').textContent = mid;
      const text = row.querySelector('input[type=text]');
      const color = row.querySelector('input[type=color]');
      text.value = names[mid] || '';
      color.value = /^#[0-9a-f]{6}$/i.test(colors[mid] || '') ? colors[mid] : '#f57c00';
      text.addEventListener('input', save);
      color.addEventListener('input', () => { row.dataset.color = color.value; save(); });
      row.querySelector('button').addEventListener('click', () => { row.dataset.color = ''; color.value = '#f57c00'; save(); });
      body.appendChild(row);
    });
    last = state();
  };

  setInterval(() => { if (state() !== last) render(); }, 400);
  render();
});
