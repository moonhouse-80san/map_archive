<?php
namespace Rhymix\Modules\Map_archive\Models;

class Config
{
    public static function persist(object $config): object
    {
        $current=self::get();
        if (self::canonical($current)===self::canonical($config)) return new \BaseObject();
        return \ModuleController::getInstance()->insertModuleConfig('map_archive',$config);
    }

    private static function canonical($value): string
    {
        $normalize=static function($item) use (&$normalize) {
            if (is_object($item)) $item=(array)$item;
            if (is_array($item)) { if ($item && array_keys($item) !== range(0, count($item) - 1)) ksort($item); foreach($item as $key=>$child)$item[$key]=$normalize($child); }
            return $item;
        };
        return serialize($normalize($value));
    }

	public static function markerSizes(): array
	{
		return ['smaller2'=>['label'=>'작게 2 (60%)','scale'=>0.6], 'smaller1'=>['label'=>'작게 1 (80%)','scale'=>0.8], 'normal'=>['label'=>'기본 (100%)','scale'=>1], 'larger1'=>['label'=>'크게 1 (120%)','scale'=>1.2], 'larger2'=>['label'=>'크게 2 (140%)','scale'=>1.4], 'larger3'=>['label'=>'크게 3 (160%)','scale'=>1.6], 'larger4'=>['label'=>'크게 4 (180%)','scale'=>1.8], 'larger5'=>['label'=>'크게 5 (200%)','scale'=>2.0], 'larger6'=>['label'=>'크게 6 (220%)','scale'=>2.2], 'larger7'=>['label'=>'크게 7 (240%)','scale'=>2.4], 'larger8'=>['label'=>'크게 8 (260%)','scale'=>2.6], 'larger9'=>['label'=>'크게 9 (280%)','scale'=>2.8], 'larger10'=>['label'=>'크게 10 (300%)','scale'=>3.0]];

	}

	public static function markerScale(string $size): float
	{
		return (float)(self::markerSizes()[$size]['scale'] ?? 1);
	}
	public static function opacityDefaults(): array
	{
		return ['popup_compact_opacity'=>50,'popup_detail_opacity'=>55,'youtube_opacity'=>40,'sound_opacity'=>55];
	}

	public static function opacity($value): int
	{
		if ((!is_int($value) && !is_string($value)) || !preg_match('/^(?:[0-9]{1,2}|100)$/D', (string)$value)) throw new \InvalidArgumentException('팝업 불투명도는 0~100 사이의 정수로 입력해 주세요.');
		return (int)$value;
	}

	public static function get(): object
	{
		return (object)array_merge(self::opacityDefaults(), ['freesound_api_key'=>'','kakao_route_enabled'=>'N','kakao_route_key'=>'','kakao_route_modes'=>['car','trn','wlk','bik'],'driving_enabled'=>'N', 'driving_secret'=>'', 'naver_address_enabled'=>'N', 'naver_search_enabled'=>'N','naver_search_id'=>'','naver_search_secret'=>'','kakao_search_enabled'=>'N','google_search_enabled'=>'N', 'google_address_enabled'=>'N', 'naver_gray_style'=>'', 'naver_dark_style'=>'', 'naver_client_id'=>'', 'naver_zoom'=>10, 'naver_daily_limit'=>190000, 'naver_monthly_limit'=>5890000, 'pin_size' => 'normal', 'cluster_size' => 'normal', 'pin_style' => 'original', 'pin_color' => 'coral', 'provider' => 'google', 'kakao_key' => '', 'kakao_level' => 12, 'kakao_daily_limit'=>300000, 'kakao_monthly_limit'=>3000000, 'google_daily_limit' => 300, 'google_monthly_limit' => 10000, 'api_key' => '', 'map_id' => '', 'latitude' => 36.4, 'longitude' => 127.8, 'zoom' => 7, 'height' => 760], (array)\ModuleModel::getModuleConfig('map_archive'));
	}

	public static function limit($value): int
	{
		if ((!is_int($value) && !is_string($value)) || !preg_match('/^[0-9]{1,10}$/D', (string)$value) || (int)$value < 1 || (int)$value > 2147483647) throw new \InvalidArgumentException('지도 제한량은 1~2,147,483,647 사이의 정수로 입력해 주세요.');
		return (int)$value;
	}

	public static function forMap(int $map): object
	{
		$config = self::get();
		$provider = ((array)($config->map_providers ?? []))[(string)$map] ?? $config->provider;
		if (in_array($provider, ['google', 'kakao', 'naver'], true)) $config->provider = $provider;
		$view=(array)(((array)($config->map_views ?? []))[(string)$map] ?? []);
		foreach(MapView::KEYS as $key)if(array_key_exists($key,$view))$config->$key=$view[$key];
		return $config;
	}

	public static function saveProvider(int $map, string $provider): object
	{
		$config = self::get();
		if (!in_array($provider, ['google', 'kakao', 'naver'], true))
		{
			throw new \InvalidArgumentException('지도 제공자를 선택해 주세요.');
		}
		$key = $provider === 'naver' ? $config->naver_client_id : ($provider === 'kakao' ? $config->kakao_key : $config->api_key);
		if ($key === '' || ($provider === 'google' && $config->map_id === ''))
		{
			throw new \InvalidArgumentException('지도 연결 설정에서 선택한 제공자의 API 정보를 먼저 등록해 주세요.');
		}
		$config->map_providers = (array)($config->map_providers ?? []);
		$config->map_providers[(string)$map] = $provider;
		return \Rhymix\Modules\Map_archive\Models\Config::persist($config);
	}

	public static function save(object $vars): object
	{
		$current = self::get();
		foreach (['pin_size','cluster_size'] as $key) if (isset($vars->$key) && (!is_string($vars->$key) || !isset(self::markerSizes()[$vars->$key]))) throw new \InvalidArgumentException('핀과 그룹 원 크기를 확인해 주세요.');
		$modes=array_values(array_intersect(['car','trn','wlk','bik'],(array)($vars->kakao_route_modes ?? [])));
        $routeKey=trim((string)($vars->kakao_route_key ?? '')) ?: $current->kakao_route_key;
        if($routeKey!=='' && !preg_match('/^[a-f0-9]{32}$/Di',$routeKey)) throw new \InvalidArgumentException('카카오 길찾기 REST API 키를 확인해 주세요.');
        $freeKey=trim((string)($vars->freesound_api_key ?? '')) ?: $current->freesound_api_key;
        if(!preg_match('/^[A-Za-z0-9_-]{0,200}$/D',$freeKey)) throw new \InvalidArgumentException('프리사운드 API 키를 확인해 주세요.');
        $data = (object)[
            'freesound_api_key'=>$freeKey,
            'kakao_route_enabled'=>(($vars->kakao_route_enabled ?? 'N')==='Y'?'Y':'N'),
            'kakao_route_key'=>$routeKey,'kakao_route_modes'=>$modes,
			'driving_enabled'=>(($vars->driving_enabled ?? 'N')==='Y'?'Y':'N'),
			'driving_secret'=>trim((string)($vars->driving_secret ?? ''))!==''?trim((string)$vars->driving_secret):$current->driving_secret,
			
			'naver_address_enabled'=>(($vars->naver_address_enabled ?? 'N') === 'Y' ? 'Y' : 'N'),
			'naver_search_enabled'=>(($vars->naver_search_enabled ?? 'N') === 'Y' ? 'Y' : 'N'),
			'naver_search_id'=>trim((string)($vars->naver_search_id ?? $current->naver_search_id)),
			'naver_search_secret'=>trim((string)($vars->naver_search_secret ?? '')) !== '' ? trim((string)$vars->naver_search_secret) : $current->naver_search_secret,
			'kakao_search_enabled'=>(($vars->kakao_search_enabled ?? 'N') === 'Y' ? 'Y' : 'N'),
			'google_search_enabled'=>(($vars->google_search_enabled ?? 'N') === 'Y' ? 'Y' : 'N'),
			'google_address_enabled'=>(($vars->google_address_enabled ?? 'N') === 'Y' ? 'Y' : 'N'),
			'naver_gray_style'=>trim((string)($vars->naver_gray_style ?? $current->naver_gray_style)),
			'naver_dark_style'=>trim((string)($vars->naver_dark_style ?? $current->naver_dark_style)),
			'naver_client_id'=>trim((string)($vars->naver_client_id ?? $current->naver_client_id)),
			'naver_zoom'=>$current->naver_zoom,
			'naver_daily_limit'=>self::limit($vars->naver_daily_limit ?? $current->naver_daily_limit),
			'naver_monthly_limit'=>self::limit($vars->naver_monthly_limit ?? $current->naver_monthly_limit),
			'pin_size' => $vars->pin_size ?? $current->pin_size,
			'cluster_size' => $vars->cluster_size ?? $current->cluster_size,
			'google_daily_limit' => self::limit($vars->google_daily_limit ?? $current->google_daily_limit),
			'google_monthly_limit' => self::limit($vars->google_monthly_limit ?? $current->google_monthly_limit),
			'address_limits' => (array)($current->address_limits ?? []),
			'map_covers' => (array)($current->map_covers ?? []),
			'profiles' => (array)($current->profiles ?? []),
			'registration' => (array)($current->registration ?? []),
			'record_defaults' => (array)($current->record_defaults ?? []),
			'map_banners' => (array)($current->map_banners ?? []),
			'map_views' => (array)($current->map_views ?? []),
			'usage_filters' => (array)($current->usage_filters ?? []),
			'map_providers' => (array)($current->map_providers ?? []),
			'pin_style' => Validation::pin($vars->pin_style ?? $current->pin_style, 'style', false),
			'pin_color' => Validation::pin($vars->pin_color ?? $current->pin_color, 'color', false),
			'provider' => (string)($vars->provider ?? $current->provider),
			'kakao_daily_limit'=>self::limit($vars->kakao_daily_limit ?? $current->kakao_daily_limit),
			'kakao_monthly_limit'=>self::limit($vars->kakao_monthly_limit ?? $current->kakao_monthly_limit),
			'kakao_key' => trim((string)($vars->kakao_key ?? $current->kakao_key)),
			'kakao_level' => $current->kakao_level,
			'api_key' => trim((string)($vars->api_key ?? $current->api_key)),
			'map_id' => trim((string)($vars->google_map_id ?? $current->map_id)),
			'latitude' => Validation::coordinate($current->latitude, 90),
			'longitude' => Validation::coordinate($current->longitude, 180),
			'zoom' => $current->zoom,
			'height' => $current->height,
		];
		foreach (['naver','kakao','google'] as $provider)
		{
			foreach (($provider==='naver'?['geo','rev','car','search']:($provider==='kakao'?['geo','rev','car','trn','wlk','bik','search']:['geo','rev','search'])) as $service)
			{
				$code = $provider . '_' . $service;
				$limits = AddressUsage::limits($current,$provider,$service);
				$data->address_limits[$code] = [self::limit($vars->{$code . '_daily_limit'} ?? $limits[0]), self::limit($vars->{$code . '_monthly_limit'} ?? $limits[1])];
			}
		}
		if (!preg_match('/^[A-Za-z0-9_-]{0,200}$/D', $data->api_key) || !preg_match('/^[A-Za-z0-9_-]{0,100}$/D', $data->map_id)) throw new \InvalidArgumentException('지도 설정값을 확인해 주세요.');
		if (!in_array($data->provider, ['google', 'kakao', 'naver'], true) || ($data->kakao_key !== '' && !preg_match('/^[a-f0-9]{32}$/Di', $data->kakao_key))) throw new \InvalidArgumentException('지도 제공자와 카카오 JavaScript 키를 확인해 주세요.');
		if ($data->provider === 'kakao' && $data->kakao_key === '') throw new \InvalidArgumentException('카카오맵을 사용하려면 JavaScript 키를 입력해 주세요.');
		if(!preg_match('/^[A-Za-z0-9_-]{0,200}$/D',$data->driving_secret)) throw new \InvalidArgumentException('길찾기 Client Secret을 확인해 주세요.');
		if(!preg_match('/^[A-Za-z0-9_-]{0,100}$/D',$data->naver_search_id) || !preg_match('/^[A-Za-z0-9_-]{0,100}$/D',$data->naver_search_secret)) throw new \InvalidArgumentException('네이버 검색 API Client ID와 Secret을 확인해 주세요.');
		if($data->naver_search_enabled==='Y' && ($data->naver_search_id==='' || $data->naver_search_secret==='')) throw new \InvalidArgumentException('장소 검색을 사용하려면 네이버 검색 API Client ID와 Secret을 입력해 주세요.');
		if($data->kakao_search_enabled==='Y' && $data->kakao_key==='') throw new \InvalidArgumentException('카카오 장소 검색을 사용하려면 JavaScript 키를 입력해 주세요.');
		if($data->google_search_enabled==='Y' && $data->api_key==='') throw new \InvalidArgumentException('Google 장소 검색을 사용하려면 Google Maps API 키를 입력해 주세요.');
		if($data->address_limits['naver_search'][0]>25000) throw new \InvalidArgumentException('네이버 검색 API는 하루 25,000회까지 무료입니다. 장소 검색 하루 제한량을 25,000회 이하로 설정해 주세요.');
		if(!preg_match('/^[A-Za-z0-9_-]{0,100}$/D',$data->naver_gray_style)) throw new \InvalidArgumentException('네이버 흑백 지도 스타일 ID를 확인해 주세요.');
		if(!preg_match('/^[A-Za-z0-9_-]{0,100}$/D',$data->naver_dark_style)) throw new \InvalidArgumentException('네이버 다크 스타일 ID를 확인해 주세요.');
		if(!preg_match('/^[A-Za-z0-9_-]{0,100}$/D',$data->naver_client_id) || ($data->provider==='naver' && $data->naver_client_id==='')) throw new \InvalidArgumentException('네이버 지도 Client ID를 확인해 주세요.');
		if($data->naver_daily_limit>190000 || $data->naver_monthly_limit>5890000) throw new \InvalidArgumentException('무료 이용 보호를 위해 네이버 한도는 하루 190,000회, 월 5,890,000회 이하로 설정해 주세요.');
		if ($data->kakao_daily_limit>300000 || $data->kakao_monthly_limit>3000000) throw new \InvalidArgumentException('카카오맵 보호 한도는 하루 300,000회, 월 3,000,000회 이하로 설정해 주세요.');
		foreach (self::opacityDefaults() as $key=>$default) $data->$key=self::opacity($vars->$key ?? $current->$key);
		$data = (object)array_merge((array)$current, (array)$data);
		$data=MapView::freeze($data);
		$data->map_providers = (array)($current->map_providers ?? []);
		foreach (Repository::maps() as $map)
		{
			$data->map_providers[(string)$map->module_srl] ??= $current->provider;
		}
		return \Rhymix\Modules\Map_archive\Models\Config::persist($data);
	}
}


