@include ('header')
@load ('backup.css')
@load ('backup.js', 'body')
<div class="rm-admin ma-transfer"><div class="rmv-pagehead"><div><h2>가져오기 확인</h2><p>{{ $ma_manifest['source']['name'] }} → {{ $rm_map->browser_title }}</p></div></div>
<section class="rm-panel"><div class="ma-transfer-summary"><strong>기록 {{ count($ma_manifest['records']) }}건</strong><span>사진 {{ $ma_manifest['photo_count'] }}장</span><span>장비 {{ count($ma_manifest['equipment']) }}개</span><span>중복 {{ $ma_duplicates }}건</span></div><p class="rm-notice">사진 무결성 확인 완료. 휴지통의 기록도 중복에 포함하며 기존 기록과 지도 기본 설정은 덮어쓰지 않습니다. 장비 연결과 관계없이 기록 당시의 장비 이름은 보존합니다.</p></section>
@if (!$ma_job['started'])
<form method="post" action="./" rx-autoform="false">
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminStartImport"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}"><input type="hidden" name="import_key" value="{{ $ma_import_key }}">
<section class="rm-panel"><h3>가져오기 옵션</h3><div class="ma-transfer-options"><label>중복 기록<select name="duplicate_mode"><option value="skip">중복 건너뛰기 (기본)</option><option value="new">모두 새 기록으로 등록</option></select></label><label>공개 범위<select name="import_visibility"><option value="private">모두 비공개 (기본)</option><option value="preserve">기존 공개 범위 유지 / 그룹 공개는 비공개</option></select></label></div><p class="rm-notice">그룹 번호는 사이트마다 달라 그대로 연결하지 않습니다. 그룹 공개 기록은 가져온 후 공개 대상을 다시 설정해 주세요. 파일 링크의 재생 공개 상태는 백업값을 유지합니다.</p></section>
<section class="rm-panel"><h3>장비 연결</h3><div class="rm-table"><table><thead><tr><th>백업 장비</th><th>판정</th><th>등록 / 연결</th></tr></thead><tbody>
@foreach ($ma_equipment_plan as $ma_key => $ma_equipment)
<tr><td><strong>{{ $ma_equipment['entry']['name'] }}</strong><small>{{ $rm_kinds[$ma_equipment['entry']['kind']] }} / {{ $ma_equipment['entry']['manufacturer'] }} {{ $ma_equipment['entry']['model'] }}</small></td><td>{{ $ma_equipment['status'] }}</td><td><select name="equipment_choices[{{ $ma_key }}]" aria-label="{{ $ma_equipment['entry']['name'] }} 장비 연결" required><option value="" @selected($ma_equipment['choice'] === '')>선택해 주세요</option><option value="new" @selected($ma_equipment['choice'] === 'new')>새 장비로 등록</option>
@foreach ($ma_existing_equipment as $ma_existing)
@if ($ma_existing->kind === $ma_equipment['entry']['kind'])
<option value="{{ $ma_existing->equipment_id }}" @selected($ma_equipment['choice'] === $ma_existing->equipment_id)>기존: {{ $ma_existing->name }} / {{ $ma_existing->manufacturer }} {{ $ma_existing->model }}</option>
@endif
@endforeach
</select></td></tr>
@endforeach
@if (!count($ma_equipment_plan))<tr><td colspan="3">연결할 장비가 없습니다.</td></tr>@endif
</tbody></table></div></section><div class="rm-actions ma-transfer-footer"><button type="submit" class="x_btn x_btn-primary">확인한 내용으로 가져오기</button></div></form>
@else
<section class="rm-panel" data-ma-import-progress data-complete="{{ $ma_job['complete'] ? 'Y' : 'N' }}"><h3>가져오기 진행</h3><progress max="{{ count($ma_manifest['records']) }}" value="{{ $ma_job['cursor'] }}" aria-label="가져오기 진행률"></progress><p data-ma-import-status role="status">{{ $ma_job['cursor'] }} / {{ count($ma_manifest['records']) }}건 처리, 등록 {{ $ma_job['imported'] }}건 / 건너뛰기 {{ $ma_job['skipped'] }}건</p><p class="rm-notice">기록 단위로 저장합니다. 중단하거나 오류가 발생해도 완료된 기록은 유지되며, 다시 진행하면 남은 기록부터 처리합니다.</p><form method="post" action="./" rx-autoform="false" data-ma-import-step>
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminImportStep"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}"><input type="hidden" name="import_key" value="{{ $ma_import_key }}"><button type="submit" class="x_btn x_btn-primary" data-ma-import-resume @if ($ma_job['complete']) hidden @endif>계속 진행</button><button type="button" class="x_btn" data-ma-import-pause @if ($ma_job['complete']) hidden @endif>일시 정지</button></form></section>
@endif
<section class="rm-panel"><details><summary>백업 기록 목록</summary><div class="rm-table"><table><thead><tr><th>기록명</th><th>기록 일시</th><th>사진</th></tr></thead><tbody>@foreach ($ma_manifest['records'] as $ma_record)<tr><td>{{ $ma_record['title'] }}</td><td>{{ $ma_record['recorded_at'] }}</td><td>{{ count($ma_record['photos']) }}장</td></tr>@endforeach</tbody></table></div></details></section>
<form method="post" action="./" rx-autoform="false" data-ma-import-close>
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminCloseImport"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}"><input type="hidden" name="import_key" value="{{ $ma_import_key }}"><div class="rm-actions ma-transfer-footer"><button type="submit" class="x_btn">종료 / 임시 파일 정리</button><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminRecords', 'map_srl', $rm_map->module_srl) }}">기록 목록</a></div></form></div>
