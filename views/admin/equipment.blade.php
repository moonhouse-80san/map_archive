@include ('header')
@load ('admin-redesign.css')
@load ('list-redesign.css')
@load ('equipment-dialog.css')
<div class="rm-admin rmv rmv-equipment rm-admin-redesign rm-list-redesign"><div class="rmv-breadcrumb">모듈 관리 <span>›</span> 장비 관리</div><div class="rmv-pagehead"><div><h2>장비 관리</h2><p>기록에 연결할 장비를 분류별로 등록하고 관리합니다.</p></div><div class="rmv-pageactions">@if ($rm_edit->equipment_id)<a class="x_btn x_btn-primary" href="{{ getUrl('equipment_id', '', 'equipment_new', 'Y') }}">+ 장비 등록</a>@else<button type="button" class="x_btn x_btn-primary" data-rmv-open="rmv-equipment-dialog">+ 장비 등록</button>@endif</div></div><section class="rm-panel rmv-list-panel"><div class="rmv-equipment-filters"><label>장비 검색<input type="search" data-rmv-equipment-search placeholder="장비명, 제조사 또는 모델명"></label><label>분류<select data-rmv-equipment-kind><option value="">전체 분류</option>@foreach ($rm_kinds as $rmv_kind => $rmv_label)<option value="{{ $rmv_label }}">{{ $rmv_label }}</option>@endforeach</select></label></div><div class="rm-table"><table><thead><tr><th>장비명</th><th>분류</th><th>제조사 / 모델</th><th>상태</th><th>관리</th></tr></thead><tbody>@foreach ($rm_equipment as $item)
<tr><td>{{ $item->name }}</td><td>{{ $rm_kinds[$item->kind] }}</td><td>{{ $item->manufacturer }} / {{ $item->model }}</td><td><span class="rm-badge" data-state="{{ $item->active }}">{{ $item->active === 'Y' ? '사용' : '사용 중지' }}</span></td><td><a href="{{ getUrl('equipment_id', $item->equipment_id) }}">수정</a></td></tr>
@endforeach
@if (!count($rm_equipment))<tr><td colspan="5" class="rm-empty"><strong>등록된 장비가 없습니다</strong>아래에서 기록에 사용할 장비를 등록하세요.</td></tr>@endif
</tbody></table></div><div class="rmv-tablefooter"><span data-rmv-equipment-count>등록 장비 {{ count($rm_equipment) }}개</span></div></section><dialog id="rmv-equipment-dialog" class="rmv-dialog" tabindex="-1" autofocus @if ($rm_edit->equipment_id || \Context::get('equipment_new') === 'Y') data-rmv-auto-open @endif><div class="rmv-dialog-head"><h2>{{ $rm_edit->equipment_id ? '장비 수정' : '장비 등록' }}</h2><button type="button" class="rm-equipment-close" data-rmv-close aria-label="장비 입력창 닫기"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="rmv-dialog-body"><form method="post" action="./" rx-autoform="false" class="rm-form rmv-equipment-form">
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminSaveEquipment"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}"><input type="hidden" name="equipment_id" value="{{ $rm_edit->equipment_id }}">
<label>분류<select name="kind">
@foreach ($rm_kinds as $key => $label)
<option value="{{ $key }}" @selected($key === $rm_edit->kind)>{{ $label }}</option>
@endforeach
</select></label>
<label>장비명<input name="name" value="{{ $rm_edit->name }}" maxlength="150" required></label>
<div class="rm-equipment-model-row"><label>제조사<input name="manufacturer" value="{{ $rm_edit->manufacturer }}" maxlength="100"></label>
<label>모델명<input name="model" value="{{ $rm_edit->model }}" maxlength="100"></label></div>
<label>메모<textarea name="memo" maxlength="1000" rows="3">{{ $rm_edit->memo }}</textarea></label>
<label><input type="checkbox" name="active" value="Y" @checked($rm_edit->active === 'Y')> 사용</label>
<div class="rmv-save-actions"><button type="button" class="x_btn" data-rmv-close>취소</button><button type="submit" class="x_btn x_btn-primary">저장</button></div></form>
@if ($rm_edit->equipment_id)
<div class="rm-equipment-secondary"><a class="x_btn" href="{{ getUrl('equipment_id', '', 'equipment_new', 'Y') }}">새 장비 등록</a>
<form method="post" action="./" rx-autoform="false" data-rm-confirm="장비를 삭제하시겠습니까? 기존 기록의 장비 정보는 유지됩니다.">
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminDeleteEquipment"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}"><input type="hidden" name="equipment_id" value="{{ $rm_edit->equipment_id }}"><button type="submit" class="x_btn x_btn-danger">장비 삭제</button></form></div>
@endif
</div></dialog></div>

