<?php
namespace Rhymix\Modules\Map_archive\Controllers;

use Rhymix\Modules\Map_archive\Models\Config;
use Rhymix\Modules\Map_archive\Models\Repository;
use Rhymix\Modules\Map_archive\Models\Validation;

class Index extends Base
{
	protected function _access(): array
	{
		$user = \Context::get('logged_info');
		$id = (int)($user->member_srl ?? 0);
		$groups = $id ? array_keys(\MemberModel::getMemberGroups($id)) : [];
		return Repository::access(($user->is_admin ?? 'N') === 'Y', $id, $groups);
	}

	public function dispMap_archiveIndex(): void
	{
		$map = $this->_map();
		$config = Config::forMap((int)$map->module_srl);
		$available = true;
		if ($config->provider === 'google' && $config->api_key !== '' && $config->map_id !== '')
		{
			$available = \Rhymix\Modules\Map_archive\Models\Usage::reserve($config);
			if (!$available) $config->api_key = '';
		}
		if($config->provider==='naver' && $config->naver_client_id!==''){
			$available=\Rhymix\Modules\Map_archive\Models\NaverUsage::reserve($config);
			if(!$available)$config->naver_client_id='';
		}
		if ($config->provider==='kakao' && $config->kakao_key!=='') {
			$available=\Rhymix\Modules\Map_archive\Models\KakaoUsage::reserve($config);
			if (!$available) $config->kakao_key='';
		}
		$key = $config->provider==='naver' ? $config->naver_client_id : ($config->provider === 'kakao' ? $config->kakao_key : $config->api_key);
		if ($config->provider==='google' && $available && $key !== '' && ($config->provider === 'kakao' || $config->map_id !== ''))
		{
			try { \Rhymix\Modules\Map_archive\Models\ApiUsage::record($config->provider, $key); }
			catch (\Throwable $e) { error_log('map_archive usage recording failed'); }
		}
		if (\Context::get('rm_naver_reserve')==='Y') { $this->_json(['allowed'=>$config->provider==='naver' && $available && $config->naver_client_id!=='']); return; }
		header('Cache-Control: private, no-store');
		\Context::set('rm_available', $available);
		\Context::set('rm_participants',\Rhymix\Modules\Map_archive\Models\Banner::entries((int)$map->module_srl,$this->_access()));
		\Context::set('rm_map', $map);
		\Context::set('rm_profile',\Rhymix\Modules\Map_archive\Models\Profile::get((int)$map->module_srl));
		\Context::set('rm_config', $config);
		\Context::set('rm_focus', Repository::record((int)$map->module_srl, (string)\Context::get('record_id'), $this->_access()));
		\Context::set('rm_admin', (\Context::get('logged_info')->is_admin ?? 'N') === 'Y');
		\Context::set('rm_can_create', \Rhymix\Modules\Map_archive\Models\Registration::allowed($map, \Context::get('logged_info') ?: null));
		\Context::set('rm_create_url', $this->_url('dispMap_archiveAdminForm', (int)$map->module_srl));
		\Context::set('rm_manage_url', $this->_url('dispMap_archiveAdminRecords', (int)$map->module_srl));
		\Context::set('rm_settings_url', $this->_url('dispMap_archiveAdminMaps', (int)$map->module_srl));
		$this->setTemplatePath($this->module_path . 'skins/default/');
		$this->setTemplateFile('index');
	}

	public function dispMap_archivePoints(): void
	{
		$map = $this->_map();
		if (!\ModuleModel::getGrant($map,\Context::get('logged_info'))->access) throw new \Rhymix\Framework\Exceptions\NotPermitted;
        $keyword=\Rhymix\Modules\Map_archive\Models\Search::keyword(\Context::get('q'));
        if ($keyword!=='' && !\Rhymix\Modules\Map_archive\Models\Search::config((int)$map->module_srl)['enabled']) throw new \Rhymix\Framework\Exceptions\NotPermitted;
        if (\Context::get('rm_search_list')==='Y') {
            if($keyword===''){$this->_json(['records'=>[],'total'=>0,'page'=>1,'more'=>false,'bounds'=>null]);return;}
            $this->_json(\Rhymix\Modules\Map_archive\Models\Search::results($map,$keyword,$this->_access(),\Context::get('usage_filter'),(int)\Context::get('page')));return;
        }
		$south = Validation::coordinate(\Context::get('south'), 90);
		$north = Validation::coordinate(\Context::get('north'), 90);
		$west = Validation::coordinate(\Context::get('west'), 180);
		$east = Validation::coordinate(\Context::get('east'), 180);
		if ($south > $north) throw new \InvalidArgumentException('지도 범위가 올바르지 않습니다.');
		$span = $east >= $west ? $east - $west : 360 + $east - $west;
		$width = max(128, min(8192, (int)(\Context::get('width') ?: 1024)));
		$height = max(128, min(8192, (int)(\Context::get('height') ?: 768)));
		$latitudeCell = max(0.0000001, ($north - $south) * 36 / $height);
		$longitudeCell = max(0.0000001, $span * 36 / $width);
		[$access, $values] = $this->_access();
		$where = 'module_srl = ? AND latitude >= ? AND latitude <= ? AND ' . ($west <= $east ? '(longitude >= ? AND longitude <= ?)' : '(longitude >= ? OR longitude <= ?)') . ' AND ' . $access;
		$args = array_merge([$map->module_srl, $south, $north, $west, $east], $values);
		[$filter,$filterArgs]=\Rhymix\Modules\Map_archive\Models\Profile::filterWhere((int)$map->module_srl,\Context::get('usage_filter'));
		$where.=$filter; $args=array_merge($args,$filterArgs);
        [$searchWhere,$searchArgs]=\Rhymix\Modules\Map_archive\Models\Search::where(\Rhymix\Modules\Map_archive\Models\Search::keyword(\Context::get('q')));$where.=$searchWhere;$args=array_merge($args,$searchArgs);
		$sql = \Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT MIN(record_id) AS record_id, MIN(title) AS title, MIN(pin_style) AS pin_style, MIN(pin_color) AS pin_color, MIN(profile_snapshot) AS pin_profile, MIN(photos) AS pin_photos, COUNT(*) AS count, AVG(latitude) AS latitude, AVG(longitude) AS longitude, MIN(latitude) AS south, MAX(latitude) AS north, MIN(longitude) AS west, MAX(longitude) AS east, FLOOR(latitude / ?) AS cy, FLOOR(longitude / ?) AS cx FROM map_archive_records WHERE ') . $where . ' GROUP BY cy, cx';
		$points = Repository::db()->query($sql, array_merge([$latitudeCell, $longitudeCell], $args))->fetchAll(\PDO::FETCH_OBJ);
		foreach ($points as $point) { if ((int)$point->count === 1) { $fixed=\Rhymix\Modules\Map_archive\Models\Profile::recordPin((object)['pin_style'=>$point->pin_style,'pin_color'=>$point->pin_color,'profile_snapshot'=>$point->pin_profile]); $point->pin_style=$fixed['pin_style']; $point->pin_color=$fixed['pin_color']; } $profile=json_decode($point->pin_profile ?? '',true); $point->text_tags=(int)$point->count===1 && ($profile['fields']['tags'] ?? true) ? ($profile['text_tags'] ?? '') : ''; $point->pin_size=$profile['pin_size'] ?? ''; $point->pin_front=(int)$point->count===1 && in_array($profile['pin_front'] ?? false,[true,'Y',1,'1'],true); if ((int)$point->count===1 && in_array($point->pin_style,['photo_square','photo_circle'],true)) { $photos=\Rhymix\Modules\Map_archive\Models\Photos::urls((object)['record_id'=>$point->record_id,'photos'=>$point->pin_photos],$map->mid); $point->pin_thumbnail=$photos[0]['thumb'] ?? ''; } unset($point->pin_profile,$point->pin_photos); }
		$this->_json(['points' => $points]);
	}

	public function dispMap_archivePhoto(): void
	{
		$map=$this->_map();
		if(!\ModuleModel::getGrant($map,\Context::get('logged_info'))->access) throw new \Rhymix\Framework\Exceptions\NotPermitted;
		$row=Repository::record((int)$map->module_srl,(string)\Context::get('record_id'),$this->_access());
		$id=(string)\Context::get('photo_id');
		if(!$row || !in_array($id,array_column(\Rhymix\Modules\Map_archive\Models\Photos::decode($row->photos ?? ''),'id'),true)) throw new \Rhymix\Framework\Exceptions\NotPermitted;
		$file=\Rhymix\Modules\Map_archive\Models\Photos::path($id,\Context::get('size')==='thumb');
		if(!is_file($file)){http_response_code(404);exit;}
		if(session_status()===PHP_SESSION_ACTIVE)session_write_close();
		while(ob_get_level())ob_end_clean();
		header('Content-Type: ' . (getimagesize($file)['mime'] ?? 'application/octet-stream'));header('Content-Length: '.filesize($file));header('Cache-Control: private, no-store');header('X-Content-Type-Options: nosniff');readfile($file);exit;
	}

	public function dispMap_archiveAudio(): void
	{
		$preview = (string)\Context::get('media_url');
		if ($preview !== '')
		{
			$this->_requireRegistration();
			$source = \Rhymix\Modules\Map_archive\Models\AudioSource::parse($preview);
		}
		else
		{
			$map = $this->_map();
			if (!\ModuleModel::getGrant($map, \Context::get('logged_info'))->access) throw new \Rhymix\Framework\Exceptions\NotPermitted;
			$row = Repository::record((int)$map->module_srl, (string)\Context::get('record_id'), $this->_access());
			$admin = (\Context::get('logged_info')->is_admin ?? 'N') === 'Y' || \Rhymix\Modules\Map_archive\Models\Registration::owner($row,\Context::get('logged_info') ?: null);
			if (!$row || !\Rhymix\Modules\Map_archive\Models\Profile::forRecord($row)['media'] || (($row->media_public ?? 'N') !== 'Y' && !$admin)) throw new \Rhymix\Framework\Exceptions\NotPermitted;
			$source = \Rhymix\Modules\Map_archive\Models\AudioSource::parse((string)$row->media_url);
		}
        if ($source['type']==='freesound') {
            try {$this->_json(\Rhymix\Modules\Map_archive\Models\Freesound::resolve($source['id']));}
            catch(\RuntimeException $e){$this->_json(['error'=>1,'message'=>$e->getMessage()]);}
        }
		if ($source['type'] !== 'drive') throw new \InvalidArgumentException('구글 드라이브 음원만 전달할 수 있습니다.');
		header('Cache-Control: private, no-store');
		header('Location: ' . $source['preview'], true, 302);
		exit;
	}

	public function dispMap_archiveDetail(): void
	{
		$map = $this->_map();
        if (!\ModuleModel::getGrant($map,\Context::get('logged_info'))->access) throw new \Rhymix\Framework\Exceptions\NotPermitted;
		$access = $this->_access();
		if (\Context::get('record_id'))
		{
			$row = Repository::record((int)$map->module_srl, (string)\Context::get('record_id'), $access);
			$rows = $row ? [$row] : [];
			$total = count($rows);
		}
		else
		{
			$south = Validation::coordinate(\Context::get('south'), 90);
			$north = Validation::coordinate(\Context::get('north'), 90);
			$west = Validation::coordinate(\Context::get('west'), 180);
			$east = Validation::coordinate(\Context::get('east'), 180);
			$where = 'module_srl = ? AND latitude >= ? AND latitude <= ? AND longitude >= ? AND longitude <= ? AND ' . $access[0];
			$args = array_merge([$map->module_srl, $south, $north, $west, $east], $access[1]);
			[$filter,$filterArgs]=\Rhymix\Modules\Map_archive\Models\Profile::filterWhere((int)$map->module_srl,\Context::get('usage_filter'));
			$where.=$filter; $args=array_merge($args,$filterArgs);
        [$searchWhere,$searchArgs]=\Rhymix\Modules\Map_archive\Models\Search::where(\Rhymix\Modules\Map_archive\Models\Search::keyword(\Context::get('q')));$where.=$searchWhere;$args=array_merge($args,$searchArgs);
			$total = (int)Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT COUNT(*) FROM map_archive_records WHERE ') . $where, $args)->fetchColumn();
			$pageSize = (string)\Context::get('page_size') === '9' ? 9 : 10;
			$page = max(1, min(max(1, (int)ceil($total / $pageSize)), (int)\Context::get('page')));
			$rows = Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_records WHERE ') . $where . ' ORDER BY recorded_at DESC, record_id LIMIT ' . $pageSize . ' OFFSET ' . (($page - 1) * $pageSize), $args)->fetchAll(\PDO::FETCH_OBJ);
		}
		$data = [];
		foreach ($rows as $row)
		{
			$profile=\Rhymix\Modules\Map_archive\Models\Profile::forRecord($row);
			$media = $profile['media'] ? \Rhymix\Modules\Map_archive\Models\AudioSource::forViewer($row, (\Context::get('logged_info')->is_admin ?? 'N') === 'Y' || \Rhymix\Modules\Map_archive\Models\Registration::owner($row,\Context::get('logged_info') ?: null)) : ['type'=>'none','playable'=>false,'locked'=>true];
			if (empty($profile['media']) || ($row->media_public ?? 'N') !== 'Y' || empty($media['playable']) || !empty($media['locked'])) $profile['original_file_url']='';
			if ($media['type'] === 'drive') $media['src'] = $media['preview'];
			$data[] = ['view_id'=>$row->record_id, 'admin_visibility'=>(\Context::get('logged_info')->is_admin ?? 'N')==='Y' ? $row->visibility : '', 'author_nickname'=>\Rhymix\Modules\Map_archive\Models\Registration::authorNickname($row,\Context::get('logged_info') ?: null), 'visibility'=>$row->visibility, 'profile'=>$profile, 'media' => $media, 'record_id' => \Rhymix\Modules\Map_archive\Models\Registration::editable($map,\Context::get('logged_info') ?: null,$row) ? $row->record_id : '', 'photos'=>\Rhymix\Modules\Map_archive\Models\Photos::urls($row,$map->mid), 'address'=>$row->address ?? '', 'title' => $row->title, 'latitude' => (float)$row->latitude, 'longitude' => (float)$row->longitude, 'recorded_at' => $row->recorded_at, 'environment' => $row->environment, 'notes' => $row->notes, 'equipment' => $profile['equipment'] ? (json_decode($row->equipment, true) ?: []) : []];
		}
		$this->_json(['profile'=>\Rhymix\Modules\Map_archive\Models\Profile::get((int)$map->module_srl), 'records' => $data, 'total' => $total, 'page' => $page ?? 1, 'page_size'=>$pageSize ?? 1]);
	}

	public function dispRecording_mapPhoto(): void
	{
		$this->act = 'dispMap_archivePhoto';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archivePhoto();
	}

	public function dispRecording_mapAudio(): void
	{
		$this->act = 'dispMap_archiveAudio';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAudio();
	}

	public function dispRecording_mapIndex(): void
	{
		$this->act = 'dispMap_archiveIndex';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveIndex();
	}

	public function dispRecording_mapPoints(): void
	{
		$this->act = 'dispMap_archivePoints';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archivePoints();
	}

	public function dispRecording_mapDetail(): void
	{
		$this->act = 'dispMap_archiveDetail';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveDetail();
	}
}
