@include ('header')
@load ('admin-redesign.css')
@load ('list-redesign.css')
@load ('trash.js', 'body')
<div class="rm-admin rmv rmv-trash rm-admin-redesign rm-list-redesign"><div class="rmv-breadcrumb">모듈 관리 <span>›</span> 휴지통</div><div class="rmv-pagehead"><div><h2>휴지통</h2><p>삭제한 기록을 확인하고 필요한 기록을 복원합니다.</p></div><div class="rmv-pageactions"></div></div><section class="rm-panel">
<div class="rm-panel-heading rmv-trash-count"><h2>삭제한 기록</h2><span class="rm-count">총 {{ number_format($rm_trash_count) }}건</span></div>
<p class="rm-notice">삭제한 기록과 첨부 사진은 자동으로 삭제되지 않습니다. 수동으로 휴지통을 비우기 전까지 보관되며, 복구하면 원래 지도에 다시 표시됩니다.</p>
@if ($rm_trash_count)
<div class="rm-table"><table><thead><tr><th>기록명</th><th>기록 일시</th><th>사진</th><th>삭제 일시</th><th>복구</th></tr></thead><tbody>
@foreach ($rm_trash_rows as $trash_item)
<tr><td>{{ $trash_item->record->title }}</td><td>{{ $trash_item->record->recorded_at }}</td><td>{{ count(\Rhymix\Modules\Map_archive\Models\Photos::decode($trash_item->record->photos ?? '')) }}장</td><td>{{ substr($trash_item->deleted_at, 0, 4) }}-{{ substr($trash_item->deleted_at, 4, 2) }}-{{ substr($trash_item->deleted_at, 6, 2) }} {{ substr($trash_item->deleted_at, 8, 2) }}:{{ substr($trash_item->deleted_at, 10, 2) }}</td><td>
@if ($trash_item->purging === 'N')
<form method="post" action="./" rx-autoform="false">
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminRestoreRecord"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}"><input type="hidden" name="record_id" value="{{ $trash_item->record_id }}"><input type="hidden" name="revision" value="{{ $trash_item->revision }}">
@if (($rm_popup ?? 'N') === 'Y')<input type="hidden" name="rm_popup" value="Y">@endif
<button type="submit" class="x_btn">복구</button></form>
@else
<span>영구 삭제 처리 중 · 비우기로 재시도</span>
@endif
</td></tr>
@endforeach
@if (!$rm_trash_count)<tr><td colspan="5" class="rm-empty">휴지통이 비어 있습니다.</td></tr>@endif
</tbody></table></div>
<nav class="rm-pagination" aria-label="휴지통 페이지">
@if ($rm_trash_page > 1)<a class="rm-page" href="{{ getUrl('page', $rm_trash_page - 1) }}">이전</a>@endif
<span class="rm-page">{{ $rm_trash_page }} / {{ $rm_trash_pages }}</span>
@if ($rm_trash_page < $rm_trash_pages)<a class="rm-page" href="{{ getUrl('page', $rm_trash_page + 1) }}">다음</a>@endif
</nav>
@else
<div class="rmv-empty"><span data-rmv-icon="trash"></span><h3>휴지통이 비어 있습니다</h3><p>삭제한 기록은 이곳에서 확인하고 복원할 수 있습니다.</p><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminRecords', 'map_srl', $rm_map->module_srl) }}">기록 목록으로</a></div>
@endif
@if ($rm_trash_count)
<details class="rm-danger-zone"><summary>휴지통 비우기</summary>
<p>이 지도의 휴지통에 있는 {{ number_format($rm_trash_count) }}개 기록과 첨부 사진을 영구 삭제합니다. 실행 후에는 복구할 수 없습니다. 현재 지도에 표시되는 기록은 삭제하지 않습니다.</p>
<form method="post" action="./" rx-autoform="false" class="rm-form" data-rm-trash-empty data-status-url="{{ getNotEncodedUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminTrashStatus', 'map_srl', $rm_map->module_srl, 'trash_confirmation_key', $rm_trash_confirmation_key) }}">
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminEmptyTrash"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}"><input type="hidden" name="trash_confirmation_key" value="{{ $rm_trash_confirmation_key }}">
@if (($rm_popup ?? 'N') === 'Y')<input type="hidden" name="rm_popup" value="Y">@endif
<label>확인 문구<input type="text" name="empty_confirm" required autocomplete="off" placeholder="휴지통 비우기" pattern="휴지통 비우기"></label>
<label><input type="checkbox" name="confirm_empty" value="Y" required> 휴지통의 기록과 첨부 사진을 영구 삭제하는 데 동의합니다.</label>
<p data-rm-trash-status role="status">휴지통 상태를 확인 중입니다.</p><div class="rm-actions"><button type="submit" class="x_btn x_btn-danger" disabled>영구 삭제 실행</button></div>
</form></details>
@endif
</section></div>

