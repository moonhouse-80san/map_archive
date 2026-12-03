@load ('profile.css')
@load ('profile.js', 'body')
@load ('usage-pins.css')
@load ('usage-pins.js', 'body')
<section class="rm-record-profile" data-rm-record-profile data-profile="{{ json_encode($rm_profile, JSON_UNESCAPED_UNICODE) }}" data-presets="{{ json_encode(\Rhymix\Modules\Map_archive\Models\Profile::configured((int)$rm_map->module_srl), JSON_UNESCAPED_UNICODE) }}">
<input type="hidden" name="record_profile_form" value="Y">
<div class="rm-record-profile-grid"><label>기록 용도<select name="record_preset">
@foreach (\Rhymix\Modules\Map_archive\Models\Profile::presets() as $profile_key => $profile_preset)<option value="{{ $profile_key }}" @selected($rm_profile['preset'] === $profile_key)>{{ $profile_preset['name'] }}</option>@endforeach
</select></label><label>위치 입력 기준<select name="record_location_mode"><option value="gps" @selected($rm_profile['location_mode'] === 'gps')>GPS 중심</option><option value="address" @selected($rm_profile['location_mode'] === 'address')>주소 중심</option></select></label></div>

<input type="checkbox" name="record_use_equipment" value="Y" @checked($rm_profile['equipment']) hidden aria-hidden="true"><input type="checkbox" name="record_use_media" value="Y" @checked($rm_profile['media']) hidden aria-hidden="true">
</section>

