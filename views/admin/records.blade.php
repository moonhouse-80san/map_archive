@load ('../../skins/default/pins.js', 'body')
@load ('records-bulk.js', 'body')
@load ('records-bulk.css')
@include ('header')
@load ('admin-redesign.css')
@load ('list-redesign.css')
@load ('record-authors.css')
@load ('records-delete.css')
@load ('records-delete.js', 'body')
@load ('records-export.css')
@load ('records-export.js', 'body')
<div class="rm-admin rmv rmv-records rm-admin-redesign rm-list-redesign"><div class="rmv-breadcrumb">모듈 관리 <span>›</span> 기록 목록</div><div class="rmv-pagehead"><div><h2>기록 목록</h2><p>선택한 지도의 기록을 검색하고 공개 범위와 위치를 확인합니다.</p></div><div class="rmv-pageactions"><a class="x_btn x_btn-primary" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminForm', 'map_srl', $rm_map->module_srl) }}">+ 기록 등록</a></div></div><section class="rm-panel rmv-filter-panel"><form method="get" action="./" rx-autoform="false" class="rm-filter">
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="dispMap_archiveAdminRecords"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}">
@if ($rm_author_srl)<input type="hidden" name="author_srl" value="{{ $rm_author_srl }}">@endif
<label class="rm-author-search">검색어<span><select name="search_target" aria-label="검색 기준"><option value="content" @selected($rm_search_target === 'content')>기록 내용</option><option value="nickname" @selected($rm_search_target === 'nickname')>작성자 닉네임</option><option value="user_id" @selected($rm_search_target === 'user_id')>회원 아이디</option></select><input type="search" name="keyword" value="{{ $rm_keyword }}" maxlength="150" aria-label="검색어" placeholder="검색어 입력"></span></label>
<label>기록 용도<select name="record_purpose" aria-label="기록 용도"><option value="">전체 용도</option>@foreach (\Rhymix\Modules\Map_archive\Models\Profile::presets() as $purpose_key => $purpose_profile)<option value="{{ $purpose_key }}" @selected($rm_record_purpose === $purpose_key)>{{ $purpose_profile['name'] }}</option>@endforeach</select></label>
<label>공개 범위<select name="visibility" aria-label="공개 범위"><option value="">모든 공개 범위</option>
@foreach ($rm_labels as $key => $label)
<option value="{{ $key }}" @selected($rm_visibility === $key)>{{ $label }}</option>
@endforeach
</select></label><div class="rm-actions"><button type="submit" class="x_btn x_btn-primary">검색</button><a class="x_btn" href="{{ getUrl('record_purpose', '', 'keyword', '', 'visibility', '', 'page', '', 'search_target', '', 'author_srl', '') }}">초기화</a></div></form>@if ($rm_author_srl)<div class="rm-author-filter"><span title="{{ $rm_author_name }}">{{ $rm_author_name }}</span><a href="{{ getUrl('author_srl', '', 'page', '') }}" aria-label="작성자 필터 해제">×</a></div>@endif</section><section class="rm-panel rmv-list-panel"><form method="post" action="./" rx-autoform="false" target="_blank" data-rm-export>
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminPrepareExport"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}">
<div class="rm-toolbar"><div class="rmv-listcounts"><strong>기록 {{ number_format($rm_list['count']) }}건</strong><span class="rm-selection" data-rm-selection aria-live="polite">0건 선택</span></div><div class="rm-actions"><button type="button" class="x_btn" data-ma-bulk-open disabled>선택 설정 변경</button><details class="ma-export-menu" data-ma-export-menu data-total="{{ $rm_export_total }}" data-located="{{ $rm_export_located }}">
<summary class="x_btn">내보내기</summary>
<div class="ma-export-options">
<label>대상<select name="export_scope" data-ma-export-scope><option value="all">전체 기록</option><option value="selected" disabled>선택한 기록</option></select></label>
<label>형식<select name="export_format" data-ma-export-format><option value="backup">모듈 백업 — 다시 가져오기</option><option value="gpx">GPX — GPS 위치와 시간</option><option value="csv">CSV — 엑셀 기록 목록</option><option value="print">인쇄 / PDF</option></select></label>
<p>전체 기록은 검색 조건과 관계없이 이 지도의 모든 기록입니다. GPX는 위치가 있는 기록을 포함합니다. 시간은 {{ date_default_timezone_get() }} 기준입니다.</p>
<button type="submit" class="x_btn x_btn-primary" data-ma-export-run data-ma-export-count>내보내기</button>
</div></details><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminImport', 'map_srl', $rm_map->module_srl) }}" target="_blank" rel="noopener">가져오기</a><button type="submit" form="rm-record-delete" class="x_btn rm-record-delete" data-rm-delete-selected disabled>선택 삭제</button></div></div>
<div class="rm-table"><table><thead><tr><th><input type="checkbox" data-rm-select-all aria-label="현재 페이지 전체 선택"></th><th>기록명</th><th>용도</th><th>기록 일시</th><th>공개 범위</th><th>위치</th><th>작성자 / 등록일</th><th></th></tr></thead><tbody>
@foreach ($rm_list['rows'] as $record)
<tr><td><input type="checkbox" name="record_ids[]" value="{{ $record->record_id }}" data-located="{{ \Rhymix\Modules\Map_archive\Models\RecordExport::hasLocation($record) ? 'Y' : 'N' }}" data-revision="{{ $record->revision }}" aria-label="{{ $record->title }} 선택"></td>
<td class="rmv-record-name"><span class="rmv-record-icon" data-rmv-icon="{{ \Rhymix\Modules\Map_archive\Models\Profile::forRecord($record)['preset'] }}"></span><a href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminForm', 'map_srl', $rm_map->module_srl, 'record_id', $record->record_id) }}"><span>{{ $record->title }}</span><small>{{ mb_strimwidth(trim(strip_tags($record->notes ?? '')), 0, 60, '…', 'UTF-8') }}</small></a></td>
<td><span class="rm-badge">{{ \Rhymix\Modules\Map_archive\Models\Profile::forRecord($record)['name'] }}</span></td><td>{{ $record->recorded_at }}</td><td><span class="rm-badge" data-state="{{ $record->visibility }}">{{ $rm_labels[$record->visibility] ?? '' }}</span></td><td>{{ \Rhymix\Modules\Map_archive\Models\Profile::forRecord($record)['location_mode'] === 'address' && ($record->address ?? '') !== '' ? $record->address : $record->latitude . ', ' . $record->longitude }}</td><td class="rm-author-cell"><div class="rm-author-stack">@if ((int)($record->member_srl ?? 0) > 0)<a title="{{ $record->author_title }}" href="{{ getUrl('author_srl', $record->member_srl, 'keyword', '', 'search_target', '', 'page', '') }}">{{ $record->author_name }}</a>@else<span title="{{ $record->author_title }}">{{ $record->author_name }}</span>@endif @if ($record->author_admin)<i title="관리자" aria-label="관리자">관</i>@endif</div><small>{{ substr($record->regdate, 0, 4) }}-{{ substr($record->regdate, 4, 2) }}-{{ substr($record->regdate, 6, 2) }}</small></td><td><div class="rm-record-row-actions"><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminForm', 'map_srl', $rm_map->module_srl, 'record_id', $record->record_id) }}">수정</a><button type="submit" form="rm-record-delete" class="x_btn rm-record-delete" data-rm-delete-id="{{ $record->record_id }}" data-revision="{{ $record->revision }}" data-title="{{ $record->title }}" aria-label="{{ $record->title }} 삭제">삭제</button></div></td></tr>
@endforeach
@if (!count($rm_list['rows']))<tr><td colspan="8" class="rm-empty"><strong>{{ $rm_keyword || $rm_visibility || $rm_author_srl || $rm_record_purpose ? '검색 결과가 없습니다' : '등록된 기록이 없습니다' }}</strong>{{ $rm_keyword || $rm_visibility ? '검색어나 공개 범위를 변경해 주세요.' : '기록 등록 메뉴에서 첫 기록을 남겨 보세요.' }}</td></tr>@endif
</tbody></table></div></form>
<div class="rmv-tablefooter"><span>총 {{ number_format($rm_list['count']) }}건 / {{ $rm_list['page'] }}페이지</span><nav class="rm-pagination" aria-label="기록 페이지">
@foreach ($rm_list['links'] as $page_number)
@if ($page_number === null)
<span class="rm-page-gap" aria-hidden="true">…</span>
@elseif ($page_number === $rm_list['page'])
<span class="rm-page is-current" aria-current="page" aria-label="현재 {{ $page_number }}페이지">{{ $page_number }}</span>
@else
<a class="rm-page" href="{{ getUrl('page', $page_number) }}" aria-label="{{ $page_number }}페이지">{{ $page_number }}</a>
@endif
@endforeach
</nav></div></section><form id="rm-record-delete" method="post" action="./" rx-autoform="false" data-rm-record-delete>
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminDeleteRecord"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}">
@if (($rm_popup ?? 'N') === 'Y')<input type="hidden" name="rm_popup" value="Y">@endif
</form></div>

<dialog class="ma-bulk-dialog" data-ma-bulk-dialog aria-label="선택 기록 설정"><header><h3>선택 기록 설정</h3><button type="button" data-ma-bulk-close aria-label="선택 기록 설정 닫기">×</button></header><p data-ma-bulk-count></p><p>변경할 항목만 선택하세요. 나머지 설정은 유지됩니다.</p><form method="post" action="./" rx-autoform="false">@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminBatchSettings"><input type="hidden" name="rm_popup" value="{{ $rm_popup }}"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}">
<fieldset class="ma-bulk-picker" data-bulk-picker="style"><legend>핀 모양</legend><input type="hidden" name="batch_pin_style" value="keep"><div class="ma-bulk-choices" data-bulk-choices="style"></div></fieldset>
<fieldset class="ma-bulk-picker" data-bulk-picker="color"><legend>핀 색상</legend><input type="hidden" name="batch_pin_color" value="keep"><div class="ma-bulk-choices" data-bulk-choices="color"></div></fieldset>
<div class="ma-bulk-size"><label>핀 크기<select name="batch_pin_size"><option value="keep">변경 안 함</option><option value="">지도 기본값</option>@foreach (\Rhymix\Modules\Map_archive\Models\Config::markerSizes() as $size_key => $size_info)<option value="{{ $size_key }}" data-scale="{{ $size_info['scale'] }}">{{ $size_info['label'] }}</option>@endforeach</select></label>
<div data-bulk-size-preview aria-label="선택 핀 크기 미리보기"></div></div><label class="ma-bulk-visibility">공개 범위<select name="batch_visibility"><option value="keep">변경 안 함</option><option value="public">전체 공개</option><option value="member">로그인 사용자 공개</option><option value="group">선택 그룹 공개</option><option value="private">비공개</option></select></label>
<div data-ma-bulk-groups hidden>@foreach (\MemberModel::getGroups() as $group_key => $group_info)<label><input type="checkbox" name="batch_group_ids[]" value="{{ $group_key }}"> {{ $group_info->title }}</label>@endforeach</div>
<footer><button type="submit" class="x_btn x_btn-primary">선택 기록에 적용</button></footer></form></dialog>


