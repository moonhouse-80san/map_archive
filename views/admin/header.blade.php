@load ('../../skins/default/overlay.js', 'body')
@load ('../../skins/default/extras.css')
@load ('../../skins/default/extras.js', 'body')
@load ('../../skins/default/pins.css')
@load ('../../skins/default/pins.js', 'body')
@load ('admin.css')
@load ('range-control.css')
@load ('range-control.js', 'body')
@load ('admin.js', 'body')
@load ('console.css')
@load ('console.js', 'body')
@load ('alignment.css')
@load ('alignment.js', 'body')
@load ('../../skins/default/datetime.css')
@load ('../../skins/default/datetime.js', 'body')
@load ('../../skins/default/mobile-input.css')
@load ('../../skins/default/mobile-input.js', 'body')
@if (($rm_popup ?? 'N') === 'Y' && in_array($rm_current_act, ['dispMap_archiveAdminRecords', 'dispMap_archiveAdminForm', 'dispMap_archiveAdminTrash'], true))
<div class="rm-admin rm-popup-header"><div><strong>{{ $rm_map->browser_title }}</strong><small>기록 관리</small></div><nav aria-label="기록 관리 메뉴"><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminRecords', 'map_srl', $rm_map->module_srl, 'rm_popup', 'Y') }}" @if ($rm_current_act === 'dispMap_archiveAdminRecords') aria-current="page" @endif>기록 목록</a><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminForm', 'map_srl', $rm_map->module_srl, 'rm_popup', 'Y') }}" @if ($rm_current_act === 'dispMap_archiveAdminForm') aria-current="page" @endif>기록 등록</a><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminTrash', 'map_srl', $rm_map->module_srl, 'rm_popup', 'Y') }}" @if ($rm_current_act === 'dispMap_archiveAdminTrash') aria-current="page" @endif>휴지통</a></nav></div>
@else
<div class="rm-admin rm-header"><div class="rmv-brandrow"><div class="rm-heading"><div><p class="rm-eyebrow">MAP ARCHIVE</p><h1>지도 아카이브</h1></div></div><nav class="rm-nav" aria-label="지도 아카이브"><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminMaps') }}" @if ($rm_current_act === 'dispMap_archiveAdminMaps') aria-current="page" @endif>지도 관리</a><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminConfig') }}" @if ($rm_current_act === 'dispMap_archiveAdminConfig') aria-current="page" @endif>지도 설정</a><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminManual') }}" @if ($rm_current_act === 'dispMap_archiveAdminManual') aria-current="page" @endif>매뉴얼</a></nav></div>
@if (isset($rm_map))
<div class="rm-mapbar"><div class="rm-map-identity"><span class="rm-map-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5zm6-2v16m6-14v16"/></svg></span><div><h2>{{ $rm_map->browser_title }}</h2><small>{{ $rm_map->mid }}</small></div></div><div class="rm-map-tools">@if (count($rm_maps) > 1)<label class="rm-map-switch-label">지도 선택<select data-rm-map-switch>@foreach ($rm_maps as $rm_switch_map)<option value="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminRecords', 'map_srl', $rm_switch_map->module_srl) }}" @selected($rm_map->module_srl == $rm_switch_map->module_srl)>{{ $rm_switch_map->browser_title }}</option>@endforeach</select></label>@endif<a class="x_btn" href="{{ getUrl('', 'mid', $rm_map->mid) }}" target="_blank" rel="noopener noreferrer">지도 보기</a></div></div>
<nav class="rm-nav rm-tabs" aria-label="지도별 관리"><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminRecords', 'map_srl', $rm_map->module_srl) }}" @if ($rm_current_act === 'dispMap_archiveAdminRecords') aria-current="page" @endif>기록 목록</a><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminForm', 'map_srl', $rm_map->module_srl) }}" @if ($rm_current_act === 'dispMap_archiveAdminForm') aria-current="page" @endif>기록 등록</a><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminEquipment', 'map_srl', $rm_map->module_srl) }}" @if ($rm_current_act === 'dispMap_archiveAdminEquipment') aria-current="page" @endif>장비 관리</a><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminProfile', 'map_srl', $rm_map->module_srl) }}" @if ($rm_current_act === 'dispMap_archiveAdminProfile') aria-current="page" @endif>용도 설정</a><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminTrash', 'map_srl', $rm_map->module_srl) }}" @if ($rm_current_act === 'dispMap_archiveAdminTrash') aria-current="page" @endif>휴지통</a></nav>
@endif
</div>
@endif