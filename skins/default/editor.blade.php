@load ('photo-batch.js', 'body')
@load ('editor-options.js', 'body')
@load ('editor-options.css')
@load ('photo-batch.css')
@load ('vendor/exifr-7.1.3.js', 'body')
@load ('photo-metadata.js', 'body')
@load ('photo-log.js', 'body')
@load ('compact-editor.css')
@load ('compact-editor.js', 'body')
@load ('entry-redesign.css')
<aside class="rm-editor rm-compact-editor rm-entry-redesign" role="dialog" aria-label="기록 입력" aria-modal="false" hidden data-rm-editor data-endpoint="{{ getNotEncodedUrl('', 'mid', $rm_map->mid, 'act', 'dispMap_archiveEditorData') }}"@if ($rm_admin) data-move-maps="{{ json_encode(\Rhymix\Modules\Map_archive\Models\Repository::moveTargets($rm_map->module_srl), JSON_UNESCAPED_UNICODE) }}"@endif>
<div class="rm-pick-bar"><div><strong>위치 선택</strong><p data-rm-pick-summary role="status"></p></div><div class="rm-pick-actions"><button type="button" data-rm-use-current aria-label="현재 위치 사용" title="현재 위치 사용"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg></button><button type="button" data-rm-pick-done>위치 선택 완료</button></div></div>
<div class="rm-editor-head"><h2 data-rm-editor-title>기록 등록</h2><button type="button" data-rm-close class="rm-close-icon" aria-label="기록 입력창 닫기">×</button></div>
@if (!$rm_admin)<p class="rm-editor-help">등록 후 수정과 삭제는 관리자만 할 수 있습니다. 비공개로 저장한 기록은 관리자에게만 표시됩니다.</p>@endif
<p class="rm-editor-feedback" role="status" data-rm-editor-feedback></p>
<form method="post" action="{{ getNotEncodedUrl('', 'mid', $rm_map->mid) }}" rx-autoform="false" data-rm-editor-form enctype="multipart/form-data">
@csrf
<input type="hidden" name="act" value="procMap_archiveEditorSave"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}"><input type="hidden" name="record_id"><input type="hidden" name="revision">
<div class="rm-editor-scroll"><fieldset data-rm-editor-fields>
@include ('profile-fields')
<label><span class="rm-entry-caption">기록명 *</span><input name="title" maxlength="150" required aria-label="기록명" placeholder=""></label>
<label class="rm-tag-hint-field"><span class="rm-entry-caption">태그 (선택)</span><input name="text_tags" maxlength="40" aria-label="태그 (선택), 쉼표로 구분, 최대 3개, 각각 12자" placeholder="최대 3개 / 각 12자" title="쉼표로 구분하여 입력해 주세요. 최대 3개, 각각 12자"></label>
@include ('record-fields')
<section class="rm-editor-location"><div class="rm-editor-location-head"><h3>기록 위치</h3><button type="button" data-rm-pick aria-pressed="false">지도에서 선택</button></div><p data-rm-pick-status>GPS를 입력하거나 지도에서 위치를 선택해 주세요.</p>
<div class="rm-location-grid"><div class="rm-location-actions"><button type="button" data-rm-use-current aria-label="현재 위치 사용" title="현재 위치 사용"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg></button></div>
<div class="rm-editor-columns"><label>위도 *<input name="latitude" type="number" step="0.00000001" min="-90" max="90" required></label><label>경도 *<input name="longitude" type="number" step="0.00000001" min="-180" max="180" required></label></div></div></section>
@include ('datetime')
<label><span data-rm-record-label="environment">{{ $rm_profile['environment'] }}</span><textarea name="environment" rows="2" maxlength="500"></textarea></label>
<details class="rm-editor-equipment" data-rm-record-equipment><summary>사용 장비 <span data-rm-equipment-count>0개 선택</span></summary><div data-rm-equipment></div></details><div class="rm-equipment-chips" data-rm-equipment-chips aria-live="polite"></div>

<section class="rm-media-fields"><input type="hidden" name="media_form" value="Y">
<label>파일 링크<span class="rm-media-input"><input type="url" name="media_url" maxlength="2048" placeholder="https://" ><button type="button" data-rm-media-clear aria-label="파일 링크 지우기" title="파일 링크 지우기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button></span></label>
<div class="rm-media-options"><label class="rm-media-switch"><input type="checkbox" name="media_public" value="Y" aria-label="음원 링크 공개" ><span class="rm-media-switch-track"><span class="rm-media-switch-thumb"></span></span></label><button type="button" data-rm-media-preview>재생 확인</button></div>
<p class="rm-media-help">MP3 직접 링크, 구글 드라이브 공개 파일, 유튜브 영상, 프리사운드 또는 사운드클라우드 음원을 연결합니다. 공개하면 핀 보기 권한 있는 사용자도 재생할 수 있습니다.</p></section>
<section class="rm-original-file-field"><label>Original recording file<span class="rm-media-input"><input type="url" name="original_file_url" maxlength="2048" placeholder="https://"><button type="button" data-rm-original-clear aria-label="원본 파일 링크 지우기" title="원본 파일 링크 지우기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button></span></label></section>
<section class="rm-photo-fields" data-rm-photos data-storage-ready="{{ \Rhymix\Modules\Map_archive\Models\Photos::ready() ? 'Y' : 'N' }}" data-existing="{{ json_encode($rm_photos ?? [], JSON_UNESCAPED_UNICODE) }}">
<input type="hidden" name="photo_form" value="Y">
<div class="rm-photo-heading"><span>사진 <span data-rm-photo-count>0/5</span></span><span class="rm-photo-actions"><label class="rm-photo-add rm-photo-camera">사진찍기<input type="file" accept="image/*" capture="environment" data-rm-photo-camera aria-label="사진찍기 (카메라 촬영)"></label><label class="rm-photo-add">+ 사진 추가<input type="file" name="photos[]" accept="image/*" multiple data-rm-photo-input aria-label="사진 추가 (최대 5장)"></label></span></div>
@if (!\Rhymix\Modules\Map_archive\Models\Photos::ready())<p class="rm-extra-status" role="alert">사진 저장 폴더 권한 또는 GD 이미지 처리 설정을 확인해 주세요.</p>@endif
<div class="rm-photo-edit-list" data-rm-photo-list title="사진을 끌어서 순서를 바꿀 수 있습니다."></div><p class="rm-extra-status" data-rm-photo-status role="status"></p>
</section>
<label><span data-rm-record-label="notes">{{ $rm_profile['notes'] }}</span><textarea name="notes" rows="2" maxlength="2000"></textarea></label>
<div class="rm-compact-bottom"><label>공개 범위<select name="visibility"><option value="public" selected>전체 공개</option><option value="member">로그인 사용자 공개</option><option value="group">선택 그룹 공개</option><option value="admin">관리자 공개</option><option value="private">비공개</option></select></label>
<details class="rm-pin-section"><summary><span>기록 핀</span><span data-rm-compact-pin aria-label="선택한 기록 핀"></span><span aria-hidden="true">⌄</span></summary><div data-rm-pin-picker data-record-size="Y" data-default-scale="{{ \Rhymix\Modules\Map_archive\Models\Config::markerScale($rm_config->pin_size) }}" data-compact="Y" data-default-style="{{ $rm_config->pin_style }}" data-default-color="{{ $rm_config->pin_color }}"></div></details></div>
<fieldset data-rm-editor-groups hidden><legend>공개 그룹</legend><div data-rm-groups-list></div></fieldset>
</fieldset></div>
<div class="rm-editor-actions"><button type="button" data-rm-move hidden>다른 지도로 이동</button><button type="button" data-rm-delete hidden>삭제</button><button type="button" data-rm-cancel>취소</button><button type="submit" class="rm-editor-primary">저장</button></div>
</form></aside>


