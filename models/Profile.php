<?php
namespace Rhymix\Modules\Map_archive\Models;

class Profile
{
	public static function presets(): array
	{
		return [
			'recording' => ['name'=>'녹음','heading'=>'녹음 히스토리 지도','date'=>'녹음 일시','environment'=>'녹음 환경','notes'=>'관련 기록','equipment'=>true,'media'=>true,'kinds'=>['recorder'=>'레코더','microphone'=>'마이크','other'=>'기타 장비']],
			'daily' => ['name'=>'일상','heading'=>'일상 지도','date'=>'기록 일시','environment'=>'장소 설명','notes'=>'일상 기록','equipment'=>false,'media'=>true],
			'photo' => ['name'=>'사진','heading'=>'사진 지도','date'=>'촬영 일시','environment'=>'촬영 환경','notes'=>'사진 기록','equipment'=>true,'media'=>false,'kinds'=>['camera'=>'카메라','lens'=>'렌즈','other'=>'기타 장비']],
			'video' => ['name'=>'영상','heading'=>'영상 지도','date'=>'촬영 일시','environment'=>'촬영 환경','notes'=>'영상 기록','equipment'=>true,'media'=>true,'kinds'=>['camera'=>'카메라','microphone'=>'마이크','other'=>'기타 장비']],
			'food' => ['name'=>'맛집','heading'=>'맛집 지도','date'=>'방문 일시','environment'=>'방문 후기','notes'=>'메뉴와 메모','equipment'=>false,'media'=>false],
			'place' => ['name'=>'장소','heading'=>'장소 지도','date'=>'방문 일시','environment'=>'장소 설명','notes'=>'관련 기록','equipment'=>false,'media'=>true],
		];
	}

	public static function filterMenu(int $map): array
	{
		$stored=(array)(((array)(Config::get()->usage_filters ?? []))[(string)$map] ?? []);
		$items=array_values(array_intersect(array_keys(self::presets()),(array)($stored['items'] ?? array_keys(self::presets()))));
		return ['enabled'=>(bool)($stored['enabled'] ?? true),'items'=>$items];
	}

	public static function filterWhere(int $map, $value): array
	{
		if ($value===null || $value==='') return ['',[]];
		if (!is_string($value)) throw new \InvalidArgumentException('지도 용도 필터를 확인해 주세요.');
		if ($value==='none') return [' AND 1=0',[]];
		$keys=array_values(array_unique(explode(',',$value)));
		if (array_diff($keys,array_keys(self::presets()))) throw new \InvalidArgumentException('지도 용도 필터를 확인해 주세요.');
		$default=self::get($map)['preset'];
		$expr="CASE WHEN JSON_VALID(profile_snapshot) THEN COALESCE(JSON_UNQUOTE(JSON_EXTRACT(profile_snapshot, '$.preset')), ?) ELSE ? END";
		return [' AND ('.$expr.') IN ('.implode(',',array_fill(0,count($keys),'?')).')',array_merge([$default,$default],$keys)];
	}

	public static function fieldLabels(): array
	{
		return ['title'=>'기록명','address'=>'주소','location'=>'기록 위치','date'=>'기록 일시 - 날짜','environment'=>'녹음 환경','equipment'=>'사용 장비','media'=>'파일 링크','original'=>'Original recording file','photos'=>'사진','notes'=>'관련 기록','tags'=>'텍스트 태그'];
	}

	public static function preserveHidden(object $vars, ?object $old, array $profile): void
	{
		$fields = $profile['fields'];
		foreach (['title'=>['title'], 'address'=>['address'], 'date'=>['recorded_at'], 'environment'=>['environment'], 'notes'=>['notes'], 'media'=>['media_url','media_public']] as $key => $names)
		{
			if ($fields[$key]) continue;
			foreach ($names as $name) $vars->$name = $old->$name ?? ($name === 'media_public' ? 'N' : '');
		}
		if (!$fields['title'] && !$old) $vars->title = $profile['name'] . ' ' . date('Y-m-d H:i');
		if (!$fields['location'])
		{
			$config = Config::get();
			foreach (['latitude','longitude'] as $name) $vars->$name = $old->$name ?? (($vars->$name ?? '') !== '' ? $vars->$name : $config->$name);
		}
		if (!$fields['photos']) unset($vars->photo_form);
		if (!$fields['equipment']) unset($vars->photo_equipment);
	}

	public static function kinds(): array
	{
		return ['recorder'=>'레코더','microphone'=>'마이크','camera'=>'카메라','lens'=>'렌즈','other'=>'기타 장비'];
	}

	public static function configured(int $map): array
	{
		$stored = (array)(((array)(Config::get()->profiles ?? []))[(string)$map] ?? []);
		$variants = (array)($stored['usage_profiles'] ?? []);
		if (isset(self::presets()[$stored['preset'] ?? ''])) $variants[$stored['preset']] = array_diff_key($stored, ['usage_profiles'=>true]);
		$result = [];
		foreach (self::presets() as $key => $preset) $result[$key] = self::freeze(array_merge(self::defaults($key), (array)($variants[$key] ?? [])));
		return $result;
	}

	public static function recordDefaults(int $map): array
	{
		$stored=(array)(((array)(Config::get()->record_defaults ?? []))[(string)$map] ?? []);
		$visibility=in_array($stored['visibility'] ?? '',['public','member','group','admin','private'],true) ? $stored['visibility'] : 'public';
		$groups=array_values(array_intersect(array_map('intval',(array)($stored['groups'] ?? [])),array_map('intval',array_keys((array)\MemberModel::getGroups()))));
		if ($visibility==='group' && !$groups) $visibility='private';
		return ['visibility'=>$visibility,'groups'=>$visibility==='group' ? $groups : []];
	}

	public static function get(int $map): array
	{
		$stored = (array)(((array)(Config::get()->profiles ?? []))[(string)$map] ?? []);
		return self::configured($map)[$stored['preset'] ?? 'recording'] ?? self::defaults('recording');
	}

	public static function defaults(string $preset): array
	{
		$presets=self::presets();
		if (!isset($presets[$preset])) throw new \InvalidArgumentException('기록 용도를 확인해 주세요.');
		return $presets[$preset] + ['preset'=>$preset,'location_mode'=>'gps','kinds'=>['recorder'=>'장비','microphone'=>'보조 장비','other'=>'기타 장비'],'snapshot_version'=>1];
	}

	public static function freeze(array $profile): array
	{
		$base=self::defaults((string)($profile['preset'] ?? 'recording'));
		$legacyNames=['녹음 아카이브'=>'녹음','일상 로그'=>'일상','사진 로그'=>'사진','영상 로그'=>'영상','장소 기록'=>'장소','맛집 로그'=>'맛집'];
		if (isset($profile['name'], $legacyNames[$profile['name']])) $profile['name']=$legacyNames[$profile['name']];
		$result=['snapshot_version'=>1,'preset'=>$base['preset'],'name'=>Validation::text($profile['name'] ?? $base['name'],60,true)];
		foreach (['heading','date','environment','notes'] as $key) $result[$key]=Validation::text($profile[$key] ?? $base[$key],60,true);
		$result['location_mode']=(string)($profile['location_mode'] ?? 'gps');
		$result['pin_style']=Validation::pin($profile['pin_style'] ?? '', 'style');
		$result['pin_color']=Validation::pin($profile['pin_color'] ?? '', 'color');
		if (!in_array($result['location_mode'],['gps','address'],true)) throw new \InvalidArgumentException('위치 입력 기준을 확인해 주세요.');
		foreach (['equipment','media'] as $key) $result[$key]=(bool)($profile[$key] ?? $base[$key]);
		$result['text_tags']=self::tags($profile['text_tags'] ?? '');
		$result['fields'] = [];
		foreach (self::fieldLabels() as $key => $label) $result['fields'][$key] = (bool)($profile['fields'][$key] ?? ($key === 'tags' ? true : ($key === 'original' ? ($profile['fields']['media'] ?? $result['media']) : (in_array($key, ['equipment','media'], true) ? $result[$key] : true))));
		$result['fields']['address'] = $result['fields']['location'] = true;
		foreach (['equipment','media'] as $key) $result[$key] = $result['fields'][$key];
		$front=$profile['pin_front'] ?? false;
		if (!in_array($front,[true,false,'Y','N',0,1,'0','1'],true)) throw new \InvalidArgumentException('핀 표시 순서를 확인해 주세요.');
		$result['pin_front']=in_array($front,[true,'Y',1,'1'],true);
		$result['pin_size']=(string)($profile['pin_size'] ?? '');
		if ($result['pin_size']!=='' && !isset(Config::markerSizes()[$result['pin_size']])) throw new \InvalidArgumentException('핀 크기를 확인해 주세요.');
		$result['original_file_url']=Validation::text($profile['original_file_url'] ?? '',2048);
		if ($result['original_file_url']!=='' && (!filter_var($result['original_file_url'],FILTER_VALIDATE_URL) || !in_array(strtolower((string)parse_url($result['original_file_url'],PHP_URL_SCHEME)),['https','http'],true) || parse_url($result['original_file_url'],PHP_URL_USER)!==null || parse_url($result['original_file_url'],PHP_URL_PASS)!==null)) throw new \InvalidArgumentException('원본 파일의 http 또는 https 링크를 확인해 주세요.');
		$result['kinds']=[];
		foreach ((array)($profile['kinds'] ?? $base['kinds']) as $key => $label) if (isset(self::kinds()[$key])) $result['kinds'][$key]=Validation::text($label,60,true);
		return $result;
	}

	public static function tags($value): string
	{
		if (!is_string($value)) throw new \InvalidArgumentException('텍스트 태그를 확인해 주세요.');
		$tags=[];
		foreach (preg_split('/[,，]/u',$value) ?: [] as $tag)
		{
			$tag=trim(preg_replace('/\s+/u',' ',strip_tags($tag)) ?? '');
			if ($tag==='') continue;
			if (mb_strlen($tag)>12) throw new \InvalidArgumentException('태그는 각각 12자까지 입력할 수 있습니다.');
			if (!in_array($tag,$tags,true)) $tags[]=$tag;
		}
		if (count($tags)>3) throw new \InvalidArgumentException('태그는 최대 3개까지 입력할 수 있습니다.');
		return implode(', ',$tags);
	}

	public static function recordPin(object $record): array
	{
		$snapshot = json_decode((string)($record->profile_snapshot ?? ''), true);
		$snapshot = is_array($snapshot) ? $snapshot : [];
		$result = [];
		foreach (['style'=>'original', 'color'=>'coral'] as $kind=>$fallback)
		{
			$key = 'pin_' . $kind;
			$value = (string)($record->{$key} ?? '');
			if ($value === '') $value = (string)($snapshot[$key] ?? '');
			try { $result[$key] = Validation::pin($value !== '' ? $value : $fallback, $kind, false); }
			catch (\InvalidArgumentException $e) { $result[$key] = $fallback; }
		}
		return $result;
	}

	public static function forRecord(object $record): array
	{
		$snapshot=json_decode((string)($record->profile_snapshot ?? ''),true);
		return self::freeze(is_array($snapshot) && ($snapshot['snapshot_version'] ?? 0)===1 ? $snapshot : self::get((int)($record->module_srl ?? 0)));
	}

	public static function forEditing(object $record): array
	{
		$profile=self::forRecord($record);
		$current=self::configured((int)$record->module_srl)[$profile['preset']];
		$profile['kinds'] += $current['kinds'];
		$profile['fields'] = $current['fields'];
		foreach (['equipment','media'] as $key) $profile[$key] = $current[$key];
		return $profile;
	}
	public static function input(int $map, ?object $old, object $vars): array
	{
		$current=self::forEditing($old ?? (object)['module_srl'=>$map]);
		$size=isset($vars->pin_size) ? (string)$vars->pin_size : ($current['pin_size'] ?? '');
		$current['pin_size']=$size;
		$front=$current['pin_front'] ?? false;
		if (($vars->pin_front_form ?? '')==='Y')
		{
			if (!in_array($vars->pin_front ?? 'N',['Y','N'],true)) throw new \InvalidArgumentException('핀 표시 순서를 확인해 주세요.');
			$front=($vars->pin_front ?? 'N')==='Y';
		}
		$current['pin_front']=$front;
		$tags=isset($vars->text_tags) ? self::tags($vars->text_tags) : ($current['text_tags'] ?? '');
		$current['text_tags']=$current['fields']['tags'] ? $tags : ($old ? (self::forRecord($old)['text_tags'] ?? '') : '');
		$original=isset($vars->original_file_url) ? (string)$vars->original_file_url : ($current['original_file_url'] ?? '');
		$current['original_file_url']=$current['fields']['original'] ? $original : ($old ? (self::forRecord($old)['original_file_url'] ?? '') : '');
		if (($vars->record_profile_form ?? '') !== 'Y') return self::freeze($current);
		$preset=(string)($vars->record_preset ?? '');
		$configured=self::configured($map);
		if (!isset($configured[$preset])) throw new \InvalidArgumentException('기록 용도를 확인해 주세요.');
		$base=$old && $preset===$current['preset'] ? $current : $configured[$preset];
		$base['location_mode']=$configured[$preset]['location_mode'];
		$base['fields']=$configured[$preset]['fields'];
		foreach (['equipment','media'] as $key) $base[$key]=$base['fields'][$key];
		$base['pin_size']=$size;
		$base['pin_front']=$front;
		$base['text_tags']=$base['fields']['tags'] ? $tags : ($old ? (self::forRecord($old)['text_tags'] ?? '') : '');
		$base['original_file_url']=$base['fields']['original'] ? $original : ($old ? (self::forRecord($old)['original_file_url'] ?? '') : '');
		return self::freeze($base);
	}

	public static function migrate(?int $map = null): void
	{
		$db=Repository::db();
		foreach (Repository::maps() as $item)
		{
			$id=(int)$item->module_srl;
			if ($map!==null && $id!==$map) continue;
			$db->begin();
			try
			{
				$db->query('SELECT module_srl FROM modules WHERE module_srl = ? FOR UPDATE',$id)->fetchAll();
				$profile=self::freeze(self::get($id));
				$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql("UPDATE map_archive_records SET profile_snapshot = ? WHERE module_srl = ? AND (profile_snapshot = '' OR profile_snapshot IS NULL)"),json_encode($profile,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),$id);
				$db->commit();
			}
			catch (\Throwable $e) { $db->rollback(); throw $e; }
		}
	}

	public static function save(int $map, object $vars): object
	{
		$presets = self::presets(); $preset = (string)($vars->preset ?? '');
		if (!isset($presets[$preset]) || !in_array($vars->location_mode ?? '', ['gps','address'], true)) throw new \InvalidArgumentException('용도와 위치 입력 기준을 확인해 주세요.');
		$profile = ['preset'=>$preset,'location_mode'=>$vars->location_mode,'equipment'=>($vars->use_equipment ?? '') === 'Y','media'=>($vars->use_media ?? '') === 'Y'];
		if (($vars->display_fields_form ?? '') === 'Y')
		{
			$selected = (array)($vars->display_fields ?? []);
			if (array_diff($selected, array_keys(self::fieldLabels()))) throw new \InvalidArgumentException('표시 항목을 확인해 주세요.');
			foreach (self::fieldLabels() as $key => $label) $profile['fields'][$key] = in_array($key, $selected, true);
			foreach (['equipment','media'] as $key) $profile[$key] = $profile['fields'][$key];
		}
		foreach (['heading','date','environment','notes'] as $key) $profile[$key] = Validation::text($vars->{'label_'.$key} ?? $presets[$preset][$key], 60, true);
		if (($vars->equipment_kinds_form ?? '') === 'Y')
		{
			$selected=(array)($vars->equipment_kinds ?? []);
			if (array_diff($selected,array_keys(self::kinds()))) throw new \InvalidArgumentException('장비 분류를 확인해 주세요.');
			$profile['kinds']=array_intersect_key(self::kinds(),array_flip($selected));
			if ($profile['equipment'] && !$profile['kinds']) throw new \InvalidArgumentException('표시할 장비 분류를 하나 이상 선택해 주세요.');
		}
		else $profile['kinds']=self::configured($map)[$preset]['kinds'];
		$variants=self::configured($map);
		$variants[$preset]=self::freeze($profile);
		foreach ($variants as $key => &$variant)
		{
			foreach (['style','color'] as $field) $variant['pin_'.$field]=Validation::pin(((array)($vars->{'usage_pin_'.$field} ?? []))[$key] ?? (self::configured($map)[$key]['pin_'.$field] ?? ''), $field);
		}
		unset($variant);
		$default=(string)($vars->default_preset ?? $preset);
		if (!isset($presets[$default])) throw new \InvalidArgumentException('기본 용도를 확인해 주세요.');
		if (isset($vars->default_location_mode))
		{
			if (!in_array($vars->default_location_mode,['gps','address'],true)) throw new \InvalidArgumentException('위치 입력 기준을 확인해 주세요.');
			$variants[$default]['location_mode']=$vars->default_location_mode;
		}
		$profile=$variants[$default];
		$profile['usage_profiles']=$variants;
		self::migrate($map);
		$config = (object)(array)\ModuleModel::getModuleConfig('map_archive');
		if (($vars->usage_filter_form ?? '')==='Y')
		{
			$items=(array)($vars->usage_filter_items ?? []);
			if (array_diff($items,array_keys(self::presets()))) throw new \InvalidArgumentException('사이드 메뉴 용도를 확인해 주세요.');
			$config->usage_filters=(array)($config->usage_filters ?? []);
			$config->usage_filters[(string)$map]=['enabled'=>($vars->usage_filter_enabled ?? '')==='Y','items'=>array_values(array_unique($items))];
		}
		if (($vars->search_form ?? '')==='Y') {
            $search=[];
            foreach(['desktop'=>20,'mobile'=>10] as $key=>$maximum) {
                $value=$vars->{'search_'.$key} ?? '';
                if(!is_scalar($value) || !preg_match('/^[0-9]{1,2}$/D',(string)$value) || (int)$value<1 || (int)$value>$maximum) throw new \InvalidArgumentException('검색 표시 개수를 확인해 주세요.');
                $search[$key]=(int)$value;
            }
            $search['enabled']=($vars->search_enabled ?? '')==='Y';$search['auto']=($vars->search_auto ?? '')==='Y';$search['follow']=($vars->search_follow ?? '')==='Y';
            $config->record_search=(array)($config->record_search ?? []);$config->record_search[(string)$map]=$search;
        }
		if (isset($vars->default_visibility))
		{
			$visibility=(string)$vars->default_visibility;
			if (!in_array($visibility,['public','member','group','admin','private'],true)) throw new \InvalidArgumentException('기본 공개 범위를 확인해 주세요.');
			$selected=array_values(array_unique(array_map('intval',(array)($vars->default_visibility_groups ?? []))));
			$groups=array_values(array_intersect($selected,array_map('intval',array_keys((array)\MemberModel::getGroups()))));
			if ($visibility==='group' && (!$groups || array_diff($selected,$groups))) throw new \InvalidArgumentException('기본 공개 대상 그룹을 선택해 주세요.');
			$config->record_defaults=(array)($config->record_defaults ?? []);
			$config->record_defaults[(string)$map]=['visibility'=>$visibility,'groups'=>$visibility==='group' ? $groups : []];
		}
		$config->profiles = (array)($config->profiles ?? []); $config->profiles[(string)$map] = $profile;
		return \Rhymix\Modules\Map_archive\Models\Config::persist($config);
	}
	public static function saveRecordDefaults(int $map, object $vars): object
	{
		$visibility = (string)($vars->default_visibility ?? '');
		if (!in_array($visibility, ['public', 'member', 'group', 'admin', 'private'], true)) throw new \InvalidArgumentException('기본 공개 범위를 확인해 주세요.');
		$current = self::recordDefaults($map);
		$selected = array_values(array_unique(array_map('intval', (array)($vars->default_visibility_groups ?? $current['groups']))));
		$groups = array_values(array_intersect($selected, array_map('intval', array_keys((array)\MemberModel::getGroups()))));
		if ($visibility === 'group' && !$groups) throw new \InvalidArgumentException('선택 그룹 공개는 용도 설정에서 공개 대상 그룹을 먼저 지정해 주세요.');
		$config = (object)(array)\ModuleModel::getModuleConfig('map_archive');
		$config->record_defaults = (array)($config->record_defaults ?? []);
		$config->record_defaults[(string)$map] = ['visibility' => $visibility, 'groups' => $visibility === 'group' ? $groups : []];
		return \Rhymix\Modules\Map_archive\Models\Config::persist($config);
	}

}
