@include ('header')
@load ('shared-editor.css')
<div class="rm-admin rm-shared-registration">
@php
$rm_config = $rm_pin_defaults;
$rm_admin = true;
$rm_can_create = true;
$rm_available = $rm_form_available;
$rm_manage_url = getNotEncodedUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminRecords', 'map_srl', $rm_map->module_srl);
$rm_admin_editor_id = $rm_record->record_id;
@endphp
@include ('../../skins/default/index')
</div>
