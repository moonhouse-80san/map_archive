@include ('header')
<div class="rm-admin"><section class="rm-panel"><h2>지도 삭제</h2>
<p class="rm-notice">{{ $rm_map->browser_title }} / {{ $rm_map->mid }}<br>기록 {{ number_format($rm_delete_state['records']) }}건, 장비 {{ number_format($rm_delete_state['equipment']) }}건</p>

@if (($rm_delete_state['trash'] ?? 0) > 0)<p class="rm-notice">휴지통에 {{ $rm_delete_state['trash'] }}개 기록이 보관되어 있습니다. 먼저 휴지통에서 복구하거나 비운 후 지도를 삭제해 주세요.</p>@endif
<form method="post" action="./" rx-autoform="false" class="rm-form" data-rm-delete-map>
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminDeleteMap">
<input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}"><input type="hidden" name="delete_key" value="{{ $rm_delete_key }}">
<fieldset><legend>등록 정보 처리</legend>
<label><input type="radio" name="delete_mode" value="transfer" required @disabled(!$rm_destinations)> 다른 지도로 이전 후 삭제</label>
<label><input type="radio" name="delete_mode" value="discard" required> 이전 없이 모두 삭제</label>
</fieldset>
<label>이전 대상 지도<select name="target_map_srl" data-rm-destination disabled><option value="">지도 선택</option>
@foreach ($rm_destinations as $destination)
<option value="{{ $destination->module_srl }}">{{ $destination->browser_title }} / {{ $destination->mid }}</option>
@endforeach
</select></label>
<p class="rm-form-note">이전하면 기록의 위치, 주소, 일시, 사진, 메모, 공개 범위와 장비 연결이 유지됩니다. 대상 지도에 있는 정보는 그대로 남습니다.</p>
<label>삭제할 지도 ID 확인<input name="confirm_mid" required autocomplete="off" maxlength="40" placeholder="{{ $rm_map->mid }}"></label>
<label><input type="checkbox" name="confirm_delete" value="Y" required> 이 지도와 연결된 메뉴가 삭제되며 복구할 수 없음을 확인했습니다.</label>
<div class="rm-actions"><button type="submit" class="x_btn x_btn-danger">지도 삭제 실행</button><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminMaps') }}">취소</a></div>
</form></section></div>
