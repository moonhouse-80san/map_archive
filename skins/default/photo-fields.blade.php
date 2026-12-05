<section class="rm-photo-fields" data-rm-photos data-storage-ready="{{ \Rhymix\Modules\Map_archive\Models\Photos::ready() ? 'Y' : 'N' }}" data-existing="{{ json_encode($rm_photos ?? [], JSON_UNESCAPED_UNICODE) }}">
@if (!\Rhymix\Modules\Map_archive\Models\Photos::ready())<p class="rm-extra-status" role="alert">사진 저장 폴더 권한 또는 GD 이미지 처리 설정을 확인해 주세요.</p>@endif
<input type="hidden" name="photo_form" value="Y"><label>사진 (최대 5장)<input type="file" name="photos[]" accept="image/*" multiple data-rm-photo-input></label>
<p class="rm-form-note">JPEG, PNG, WebP / 한 장당 최대 25MB / 사진을 끌어서 순서를 바꿀 수 있습니다.</p><div class="rm-photo-edit-list" data-rm-photo-list></div><p class="rm-extra-status" data-rm-photo-status role="status"></p>
</section>
