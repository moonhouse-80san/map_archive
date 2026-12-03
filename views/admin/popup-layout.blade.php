@load ('popup.js', 'body')
<div class="rm-popup-page">
@if (Context::get('XE_VALIDATOR_MESSAGE'))
<div class="rm-popup-message" role="status">{{ Context::get('XE_VALIDATOR_MESSAGE') }}</div>
@endif
{!! $content !!}
</div>
