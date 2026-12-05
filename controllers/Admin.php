<?php
namespace Rhymix\Modules\Map_archive\Controllers;

use Rhymix\Modules\Map_archive\Models\Config;
use Rhymix\Modules\Map_archive\Models\Repository;
use Rhymix\Modules\Map_archive\Models\Validation;
use Rhymix\Modules\Map_archive\Models\PrintDocument;

class Admin extends Base
{
	protected array $photoCreated = [];
	protected array $photoRemoved = [];
	protected array $trashToPurge = [];
	public function init(): void
	{
		$this->_requireAdmin();
		\Context::set('rm_popup', \Context::get('rm_popup') === 'Y' && in_array($this->act, ['dispMap_archiveAdminRecords','dispMap_archiveAdminForm','procMap_archiveAdminSaveRecord','procMap_archiveAdminDeleteRecord','dispMap_archiveAdminTrash','procMap_archiveAdminRestoreRecord','procMap_archiveAdminEmptyTrash','procMap_archiveAdminBatchSettings'], true) ? 'Y' : 'N');
		$this->setTemplatePath($this->module_path . 'views/admin/');
		\Context::set('rm_maps', Repository::maps());
		\Context::set('rm_labels', ['public' => '전체 공개', 'member' => '로그인 사용자 공개', 'group' => '선택 그룹 공개', 'admin' => '관리자 공개', 'private' => '비공개']);
		\Context::set('rm_kinds', \Rhymix\Modules\Map_archive\Models\Profile::kinds());
		\Context::set('rm_current_act', $this->act);
	}

	protected function _view(string $template, bool $map = true): void
	{
		if ($map) { $info=$this->_map(); \Context::set('rm_map',$info); $profile=\Rhymix\Modules\Map_archive\Models\Profile::get((int)$info->module_srl); \Context::set('rm_profile',$profile); \Context::set('rm_kinds',\Rhymix\Modules\Map_archive\Models\Profile::kinds()); }
		if (\Context::get('rm_popup') === 'Y')
		{
			header('Cache-Control: private, no-store');
			$this->setLayoutPath($this->module_path . 'views/admin/');
			$this->setLayoutFile('popup-layout.blade.php');
		}
		$this->setTemplateFile($template);
	}

	protected function _url(string $act, int $map = 0, array $extra = []): string
	{
		if (\Context::get('rm_popup') === 'Y' && in_array($act, ['dispMap_archiveAdminRecords','dispMap_archiveAdminForm','dispMap_archiveAdminTrash'], true)) $extra['rm_popup'] = 'Y';
		return parent::_url($act, $map, $extra);
	}

	protected function _requireWriteAccess(): void
	{
		$this->_requireAdmin(true);
	}

	protected function _write(callable $callback, bool $lockMap = true): object
	{
		$this->_requireWriteAccess();
		$db = Repository::db();
		$locked = false;
		try
		{
			$id = (int)\Context::get('map_srl');
			if ($lockMap && $id > 0)
			{
				$db->query('SELECT 1')->fetchAll();
				$db->begin();
				$locked = true;
				if (!$db->getHandle()->inTransaction()) throw new \RuntimeException('데이터베이스 트랜잭션을 시작하지 못했습니다.');
				$exists = $db->query('SELECT module_srl FROM modules WHERE module_srl = ? AND module = ? FOR UPDATE', $id, 'map_archive')->fetchColumn();
				if (!$exists) throw new \InvalidArgumentException('지도가 삭제되었거나 변경되었습니다. 지도 목록을 다시 열어 주세요.');
			}
			$result = $callback();
			if ($locked)
			{
				$db->query('SELECT 1')->fetchAll();
				if ($result instanceof \BaseObject && !$result->toBool()) $db->rollback();
				else $db->commit();
				$locked = false;
			}
			if ($result instanceof \BaseObject && !$result->toBool()) \Rhymix\Modules\Map_archive\Models\Photos::discard($this->photoCreated);
			else
			{
				\Rhymix\Modules\Map_archive\Models\Photos::discard($this->photoRemoved);
				foreach ($this->trashToPurge as [$map, $id]) \Rhymix\Modules\Map_archive\Models\Trash::purge($map, $id);
			}
			return $result instanceof \BaseObject ? $result : new \BaseObject();
		}
		catch (\Throwable $e)
		{
			if ($locked)
			{
				$db->query('SELECT 1')->fetchAll();
				$db->rollback();
			}
			\Rhymix\Modules\Map_archive\Models\Photos::cleanup($this->photoCreated);
			if ($e instanceof \InvalidArgumentException) return new \BaseObject(-1, $e->getMessage());
			throw $e;
		}
	}

	public function dispMap_archiveAdminDeleteMap(): void
	{
		$map = $this->_map();
		$state = \Rhymix\Modules\Map_archive\Models\MapLifecycle::snapshot((int)$map->module_srl);
		$key = bin2hex(random_bytes(24));
		$_SESSION['map_archive_deletions'] = array_filter($_SESSION['map_archive_deletions'] ?? [], static fn($item) => $item['expires'] > time());
		if (count($_SESSION['map_archive_deletions']) >= 10) array_shift($_SESSION['map_archive_deletions']);
		$_SESSION['map_archive_deletions'][$key] = ['source' => (int)$map->module_srl, 'member' => (int)\Context::get('logged_info')->member_srl, 'fingerprint' => $state['fingerprint'], 'expires' => time() + 900];
		\Context::set('rm_delete_key', $key);
		\Context::set('rm_delete_state', $state);
		\Context::set('rm_destinations', array_filter(Repository::maps(), static fn($item) => (int)$item->module_srl !== (int)$map->module_srl && (int)$item->site_srl === (int)$map->site_srl));
		$this->_view('delete_map');
	}

	public function procMap_archiveAdminDeleteMap(): object
	{
		return $this->_write(function () {
			$key = (string)\Context::get('delete_key');
			$plan = $_SESSION['map_archive_deletions'][$key] ?? null;
			$source = (int)\Context::get('map_srl');
			if (!$plan || $plan['expires'] < time() || $plan['source'] !== $source || $plan['member'] !== (int)\Context::get('logged_info')->member_srl) throw new \InvalidArgumentException('삭제 요청이 만료되었습니다. 삭제 화면을 다시 열어 주세요.');
			$mode = (string)\Context::get('delete_mode');
			if (!in_array($mode, ['transfer', 'discard'], true) || \Context::get('confirm_delete') !== 'Y') throw new \InvalidArgumentException('정보 처리 방법과 삭제 확인을 선택해 주세요.');
			$target = $mode === 'transfer' ? (int)\Context::get('target_map_srl') : 0;
			if ($mode === 'transfer' && $target < 1) throw new \InvalidArgumentException('이전 대상 지도를 선택해 주세요.');
			$mid = (string)\Context::get('confirm_mid');
			$menus = Repository::db()->query('SELECT DISTINCT menu_srl FROM menu_item WHERE url = ?', $mid)->fetchAll(\PDO::FETCH_COLUMN);
			try
			{
				\Rhymix\Modules\Map_archive\Models\MapLifecycle::remove($source, $target, $mid, $plan['fingerprint'], static fn($id) => \ModuleController::getInstance()->deleteModule($id));
			}
			finally
			{
				\Rhymix\Framework\Cache::clearGroup('site_and_module');
				\ModuleModel::$_mid_map = \ModuleModel::$_module_srl_map = [];
				foreach ($menus as $menu) getAdminController('menu')->makeXmlFile((int)$menu);
			}
			unset($_SESSION['map_archive_deletions'][$key]);
			$this->setMessage($target ? '등록 정보를 이전하고 지도를 삭제했습니다.' : '지도와 등록 정보를 삭제했습니다.');
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminMaps'));
		}, false);
	}


	public function procMap_archiveAdminMigrate(): object
	{
		$this->_requireAdmin(true);
		try
		{
			$count = \Rhymix\Modules\Map_archive\Models\Rename::migrate();
			if (\Rhymix\Modules\Map_archive\Models\StorageMigration::pending()) \Rhymix\Modules\Map_archive\Models\StorageMigration::migrate();
			$this->setMessage('지도 아카이브로 이전했습니다. 기존 지도 ' . $count . '개를 연결했습니다.');
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminMaps'));
			return new \BaseObject();
		}
		catch (\Throwable $e) { return new \BaseObject(-1, $e->getMessage()); }
	}

	public function dispMap_archiveAdminMaps(): void
	{
		\Context::set('rm_rename_pending', \Rhymix\Modules\Map_archive\Models\Rename::pending());
		\Context::set('rm_storage_pending', \Rhymix\Modules\Map_archive\Models\StorageMigration::pending());
		$stats = [];
		foreach (Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT module_srl, COUNT(*) AS total FROM map_archive_records GROUP BY module_srl'))->fetchAll(\PDO::FETCH_OBJ) as $row) $stats[(int)$row->module_srl]['records'] = (int)$row->total;
		foreach (Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT module_srl, COUNT(*) AS total FROM map_archive_equipment GROUP BY module_srl'))->fetchAll(\PDO::FETCH_OBJ) as $row) $stats[(int)$row->module_srl]['equipment'] = (int)$row->total;
		\Context::set('rm_map_stats', $stats);
		\Context::set('rm_map_covers', (array)(Config::get()->map_covers ?? []));
		\Context::set('rm_cover_choices', ['recording'=>'녹음','daily'=>'일상','photo'=>'사진','video'=>'영상','food'=>'맛집','place'=>'장소']);
		\Context::set('rm_map_providers', array_map(static fn($map) => Config::forMap((int)$map->module_srl)->provider, array_column(Repository::maps(), null, 'module_srl')));
		$defaults = [];
		foreach (Repository::maps() as $map) $defaults[(int)$map->module_srl] = \Rhymix\Modules\Map_archive\Models\Profile::recordDefaults((int)$map->module_srl);
		\Context::set('rm_map_record_defaults', $defaults);
		$this->_view('maps', false);
	}

	public function procMap_archiveAdminSaveCover(): object
	{
		return $this->_write(function () {
			$map = $this->_map();
			$icon = (string)\Context::get('cover_icon');
			if (!isset(\Rhymix\Modules\Map_archive\Models\Profile::presets()[$icon])) throw new \InvalidArgumentException('대표 아이콘을 확인해 주세요.');
			$config = (object)(array)\ModuleModel::getModuleConfig('map_archive');
			$config->map_covers = (array)($config->map_covers ?? []);
			$config->map_covers[(string)$map->module_srl] = $icon;
			return \Rhymix\Modules\Map_archive\Models\Config::persist($config);
		});
	}

	public function procMap_archiveAdminSaveProvider(): object
	{
		return $this->_write(function () {
			$map = $this->_map();
			$result = Config::saveProvider((int)$map->module_srl, (string)\Context::get('map_provider'));
			if (!$result->toBool()) return $result;
			$this->setMessage('지도 제공자를 저장했습니다.');
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminMaps'));
		});
	}

	public function procMap_archiveAdminSaveDefaultVisibility(): object
	{
		return $this->_write(function () {
			$map = $this->_map();
			$result = \Rhymix\Modules\Map_archive\Models\Profile::saveRecordDefaults((int)$map->module_srl, \Context::getRequestVars());
			if (!$result->toBool()) return $result;
			$this->setMessage('기본 공개 범위를 저장했습니다.');
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminMaps'));
		});
	}

	public function procMap_archiveAdminSaveMap(): object
	{
		return $this->_write(function () {
			$v = \Context::getRequestVars();
			$mid = Validation::text($v->map_mid ?? '', 40, true);
			if (!preg_match('/^[a-zA-Z][a-zA-Z0-9_]{1,39}$/D', $mid)) throw new \InvalidArgumentException('지도 ID는 영문자로 시작하는 영문, 숫자, 밑줄 2~40자로 입력해 주세요.');
			$args = (object)['module' => 'map_archive', 'mid' => $mid, 'browser_title' => Validation::text($v->browser_title ?? '', 150, true), 'skin' => 'default', 'mskin' => '/USE_RESPONSIVE/', 'is_skin_fix' => 'Y', 'is_mskin_fix' => 'N', 'use_mobile' => 'N', 'layout_srl' => -1, 'mlayout_srl' => -1, 'site_srl' => (int)(\Context::get('site_module_info')->site_srl ?? 0)];
			$output = \ModuleController::getInstance()->insertModule($args);
			if (!$output->toBool()) return $output;
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminMaps'));
		});
	}

	public function dispMap_archiveAdminApiUsage(): void
	{
		$this->_requireAdmin();
		\Context::set('rm_popup', \Context::get('rm_popup') === 'Y' && in_array($this->act, ['dispMap_archiveAdminRecords','dispMap_archiveAdminForm','procMap_archiveAdminSaveRecord','procMap_archiveAdminDeleteRecord','dispMap_archiveAdminTrash','procMap_archiveAdminRestoreRecord','procMap_archiveAdminEmptyTrash','procMap_archiveAdminBatchSettings'], true) ? 'Y' : 'N');
		$this->_json(\Rhymix\Modules\Map_archive\Models\ApiUsage::summary(Config::get()));
	}

	public function dispMap_archiveAdminProfile(): void
	{
		\Context::set('rm_config', Config::get());
		\Context::set('rm_registration', \Rhymix\Modules\Map_archive\Models\Registration::get((int)$this->_map()->module_srl));
		\Context::set('rm_groups', \MemberModel::getGroups());
		\Context::set('rm_presets',\Rhymix\Modules\Map_archive\Models\Profile::configured((int)$this->_map()->module_srl));
		$this->_view('profile');
	}

	public function procMap_archiveAdminSaveRegistration(): object
	{
		return $this->_write(function () {
			$map = $this->_map();
			$result = \Rhymix\Modules\Map_archive\Models\Registration::save((int)$map->module_srl, \Context::getRequestVars());
			if (!$result->toBool()) return $result;
			$this->setMessage('기록 등록 권한을 저장했습니다.');
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminProfile', (int)$map->module_srl));
		});
	}

	public function procMap_archiveAdminSaveProfile(): object
	{
		return $this->_write(function(){
			$result=\Rhymix\Modules\Map_archive\Models\Profile::save((int)$this->_map()->module_srl,\Context::getRequestVars());
			if(!$result->toBool())return $result;
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminProfile',(int)$this->_map()->module_srl));
		});
	}

	public function dispMap_archiveAdminConfig(): void
	{
		\Context::set('rm_config', Config::get());
		\Context::set('rm_api_usage', \Rhymix\Modules\Map_archive\Models\ApiUsage::summary(Config::get()));
		$this->_view('config', false);
	}

	public function procMap_archiveAdminSaveConfig(): object
	{
		return $this->_write(function () {
			$vars = \Context::getRequestVars();
			foreach (['api_key', 'google_map_id', 'kakao_key', 'google_daily_limit', 'google_monthly_limit'] as $field)
			{
				if (array_key_exists($field, $_POST) && $_POST[$field] === '') $vars->{$field} = '';
			}
			$output = Config::save($vars);
			if (!$output->toBool()) return $output;
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminConfig'));
		});
	}

	public function dispMap_archiveAdminRecords(): void
	{
		$map = $this->_map();
		\Context::set('rm_keyword', Validation::text(\Context::get('keyword') ?? '', 150));
		\Context::set('rm_visibility', (string)\Context::get('visibility'));
		$purpose=(string)\Context::get('record_purpose');
		if ($purpose!=='' && !array_key_exists($purpose, \Rhymix\Modules\Map_archive\Models\Profile::presets())) throw new \InvalidArgumentException('기록 용도를 확인해 주세요.');
		\Context::set('rm_record_purpose',$purpose);
		$target = (string)\Context::get('search_target');
		\Context::set('rm_search_target', in_array($target, ['nickname','user_id'], true) ? $target : 'content');
		$author = max(0, (int)\Context::get('author_srl'));
		\Context::set('rm_author_srl', $author);
		$member = $author > 0 ? \MemberModel::getMemberInfoByMemberSrl($author) : null;
		\Context::set('rm_author_name', $author > 0 ? ($member ? $member->nick_name : '탈퇴 회원') : '');
		\Context::set('rm_list', Repository::list((int)$map->module_srl, max(1, (int)\Context::get('page')), (string)\Context::get('rm_keyword'), (string)\Context::get('rm_visibility'), (string)\Context::get('rm_search_target'), $author, $purpose));
		$counts = Repository::db()->query('SELECT COUNT(*) AS total, COALESCE(SUM(latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180), 0) AS located FROM map_archive_records WHERE module_srl = ?', $map->module_srl)->fetch(\PDO::FETCH_OBJ);
		\Context::set('rm_export_total', (int)$counts->total);
		\Context::set('rm_export_located', (int)$counts->located);
		$this->_view('records');
	}

	protected function _formData(): array
	{
		$map = $this->_map();
		$id = (string)\Context::get('record_id');
		$row = $id !== '' ? Repository::record((int)$map->module_srl, $id) : (object)['record_id' => '', 'title' => '', 'latitude' => '', 'longitude' => '', 'recorded_at' => '', 'environment' => '', 'notes' => '', 'equipment' => '[]', 'visibility' => 'public', 'group_ids' => '', 'revision' => '', 'media_url' => '', 'media_public' => 'N', 'pin_style' => '', 'pin_color' => '', 'address'=>'', 'photos'=>'[]'];
		if ($id==='')
		{
			$defaults=\Rhymix\Modules\Map_archive\Models\Profile::recordDefaults((int)$map->module_srl);
			$row->visibility=$defaults['visibility'];
			$row->group_ids=$defaults['groups'] ? '|'.implode('|',$defaults['groups']).'|' : '';
		}
		if (!$row) throw new \InvalidArgumentException('기록을 찾을 수 없습니다.');
		$items = Repository::equipment((int)$map->module_srl);
		$snapshot = json_decode($row->equipment, true) ?: [];
		$existing = array_column($snapshot, 'equipment_id');
		$byId = [];
		foreach ($items as $item) $byId[$item->equipment_id] = $item;
		foreach ($snapshot as $item)
		{
			$byId[$item['equipment_id']] = (object)array_merge((array)($byId[$item['equipment_id']] ?? []), $item);
		}
		return ['rm_profile'=>\Rhymix\Modules\Map_archive\Models\Profile::forEditing($row->record_id ? $row : (object)['module_srl'=>(int)$map->module_srl]), 'rm_photos'=>\Rhymix\Modules\Map_archive\Models\Photos::urls($row,(string)($map->mid ?? '')), 'rm_pin_defaults' => Config::forMap((int)$map->module_srl), 'rm_map' => $map, 'rm_record' => $row, 'rm_selected_equipment' => $existing, 'rm_equipment' => array_values(array_filter($byId, static fn($item) => ($item->active ?? 'N') === 'Y' || in_array($item->equipment_id, $existing, true))), 'rm_groups' => \MemberModel::getGroups()];
	}

	public function dispMap_archiveAdminForm(): void
	{
		foreach ($this->_formData() as $key => $value) \Context::set($key, $value);
		\Context::set('rm_kinds',\Rhymix\Modules\Map_archive\Models\Profile::kinds());
		$config = Config::forMap((int)$this->_map()->module_srl);
		$available = true;
		if ($config->provider === 'naver' && $config->naver_client_id !== '') $available = \Rhymix\Modules\Map_archive\Models\NaverUsage::reserve($config);
		if ($config->provider === 'kakao' && $config->kakao_key !== '') $available = \Rhymix\Modules\Map_archive\Models\KakaoUsage::reserve($config);
		if ($config->provider === 'google' && $config->api_key !== '' && $config->map_id !== '') $available = \Rhymix\Modules\Map_archive\Models\Usage::reserve($config);
		\Context::set('rm_form_available', $available);
		$this->_view('form', false);
	}

	protected function _saveRecord(): string
	{
		$map = $this->_map();
		$v = \Context::getRequestVars();
		$id = (string)($v->record_id ?? '');
		$old = $id !== '' ? Repository::record((int)$map->module_srl, $id) : null;
		if ($id !== '' && !$old) throw new \InvalidArgumentException('기록을 찾을 수 없습니다.');
		$available = [];
		foreach (Repository::equipment((int)$map->module_srl) as $item)
		{
			if ($item->active === 'Y') $available[$item->equipment_id] = ['equipment_id' => $item->equipment_id, 'kind' => $item->kind, 'name' => $item->name];
		}
		foreach (json_decode($old->equipment ?? '[]', true) ?: [] as $item) $available[$item['equipment_id']] = $item;
		if (!isset($v->media_form))
		{
			$v->media_url = $old->media_url ?? '';
			$v->media_public = $old->media_public ?? 'N';
		}
		if (!isset($v->pin_form)) { $fixed=$old ? \Rhymix\Modules\Map_archive\Models\Profile::recordPin($old) : []; $v->pin_style = $fixed['pin_style'] ?? ''; $v->pin_color = $fixed['pin_color'] ?? ''; }
		if (isset($v->pin_form)) { $v->pin_style = $v->pin_style ?? ''; $v->pin_color = $v->pin_color ?? ''; }
		$profile=\Rhymix\Modules\Map_archive\Models\Profile::input((int)$map->module_srl,$old,$v);
		\Rhymix\Modules\Map_archive\Models\Profile::preserveHidden($v, $old, $profile);
		if ($old)
		{
			$fixed=\Rhymix\Modules\Map_archive\Models\Profile::recordPin($old);
			foreach (['pin_style','pin_color'] as $key) if ($v->{$key} === '') $v->{$key}=$fixed[$key];
		}
		if (!$old)
		{
			$defaults=Config::get();
			if ($v->pin_style === '') $v->pin_style=$profile['pin_style'] ?: $defaults->pin_style;
			if ($v->pin_color === '') $v->pin_color=$profile['pin_color'] ?: $defaults->pin_color;
		}
		$available=array_filter($available,static fn($item)=>isset($profile['kinds'][$item['kind']]));
		foreach (json_decode($old->equipment ?? '[]',true) ?: [] as $item)
		{
			$available[$item['equipment_id']]=$item;
			if (!isset($profile['kinds'][$item['kind']])) $v->equipment_ids=array_merge((array)($v->equipment_ids ?? []),[$item['equipment_id']]);
		}
		if (!$profile['equipment']) $v->equipment_ids=array_column(json_decode($old->equipment ?? '[]',true) ?: [],'equipment_id');
		if (!isset($v->location_form)) $v->address=$old->address ?? '';
		if ($profile['preset']!=='recording' && Validation::text($v->address ?? '',250)==='') $v->address='위치 ' . Validation::coordinate($v->latitude ?? '',90) . ', ' . Validation::coordinate($v->longitude ?? '',180);
		if (Validation::text($v->address ?? '',250)==='') throw new \InvalidArgumentException('주소를 입력하고 위치를 선택해 주세요.');
		$data = Validation::record($v, $available, (array)\MemberModel::getGroups(), $profile, true);
		$profile['pin_style']=$data['pin_style']; $profile['pin_color']=$data['pin_color'];
		$data['profile_snapshot']=json_encode($profile,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
		$data['member_srl']=$old ? (int)($old->member_srl ?? 0) : (int)(\Context::get('logged_info')->member_srl ?? 0);
		$data['address']=Validation::text($v->address ?? '',250);
		$photos=\Rhymix\Modules\Map_archive\Models\Photos::decode($old->photos ?? '');
		if (isset($v->photo_form)) { $plan=\Rhymix\Modules\Map_archive\Models\Photos::prepare($photos,Validation::ids($v->photo_keep ?? []),$_FILES['photos'] ?? [], (int)$map->module_srl, array_values(array_filter(array_map('strval',(array)($v->photo_order ?? [])), static fn($token)=>preg_match('/^(o:[a-f0-9]{32}|n:[0-9]{1,3})$/D',$token)))); $photos=$plan['rows'];$this->photoCreated=$plan['created'];$this->photoRemoved=$plan['removed']; }
		$data['photos']=json_encode($photos,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
		$saved = Repository::save((int)$map->module_srl, $id, $data, (string)($v->revision ?? ''));
		\Rhymix\Modules\Map_archive\Models\Photos::bind((int)$map->module_srl, $saved, $photos);
		return $saved;
	}

	public function procMap_archiveAdminSaveRecord(): object
	{
		return $this->_write(function () {
			$this->_saveRecord();
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminRecords', (int)$this->_map()->module_srl));
		});
	}

	public function procMap_archiveAdminDeleteRecord(): object
	{
		$this->_requireAdmin(true);
		\Rhymix\Modules\Map_archive\Models\Trash::ensure();
		return $this->_write(function () {
			$map = $this->_map();
			$selected = \Context::get('record_ids');
			if ($selected !== null)
			{
				$ids = Validation::ids($selected);
				if (!is_array($selected) || !$ids || count($selected) > 100 || count($ids) !== count($selected)) throw new \InvalidArgumentException('삭제할 기록을 다시 선택해 주세요.');
				$revisions = (array)\Context::get('record_revisions');
				foreach ($ids as $id)
				{
					$revision = $revisions[$id] ?? '';
					if (!is_string($revision) || !preg_match('/^[a-f0-9]{32}$/D', $revision)) throw new \InvalidArgumentException('기록 버전을 확인하지 못했습니다. 목록을 새로고침해 주세요.');
					\Rhymix\Modules\Map_archive\Models\Trash::move((int)$map->module_srl, $id, $revision, (int)\Context::get('logged_info')->member_srl);
				}
			}
			else \Rhymix\Modules\Map_archive\Models\Trash::move((int)$map->module_srl, (string)\Context::get('record_id'), (string)\Context::get('revision'), (int)\Context::get('logged_info')->member_srl);
			$this->setMessage('기록을 휴지통으로 이동했습니다. 첨부 사진도 보관됩니다.');
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminRecords', (int)$map->module_srl));
		});
	}

	/** Displays retained records without modifying existing active records. */
	public function dispMap_archiveAdminTrash(): void
	{
		\Rhymix\Modules\Map_archive\Models\Trash::ensure();
		$rows = \Rhymix\Modules\Map_archive\Models\Trash::rows((int)$this->_map()->module_srl);
		$key = bin2hex(random_bytes(16));
		$_SESSION['recording_map_trash_confirmations'] = array_filter($_SESSION['recording_map_trash_confirmations'] ?? [], static fn($plan) => $plan['expires'] > time());
		if (count($_SESSION['recording_map_trash_confirmations']) >= 50) array_shift($_SESSION['recording_map_trash_confirmations']);
		$_SESSION['recording_map_trash_confirmations'][$key] = ['map'=>(int)$this->_map()->module_srl, 'member'=>(int)\Context::get('logged_info')->member_srl, 'fingerprint'=>\Rhymix\Modules\Map_archive\Models\Trash::fingerprint($rows), 'expires'=>time()+3600];
		\Context::set('rm_trash_confirmation_key', $key);
		\Context::set('rm_trash_count', count($rows));
		$page = max(1, min(max(1, (int)ceil(count($rows) / 25)), (int)\Context::get('page')));
		\Context::set('rm_trash_page', $page);
		\Context::set('rm_trash_pages', max(1, (int)ceil(count($rows) / 25)));
		$rows = array_slice($rows, ($page - 1) * 25, 25);
		foreach ($rows as $row) $row->record = json_decode($row->snapshot, false, 512, JSON_THROW_ON_ERROR);
		\Context::set('rm_trash_rows', $rows);
		$this->_view('trash');
	}

	/** Restores only a version-checked trashed record. */
	public function procMap_archiveAdminRestoreRecord(): object
	{
		return $this->_write(function () {
			$map = (int)$this->_map()->module_srl;
			\Rhymix\Modules\Map_archive\Models\Trash::restore($map, (string)\Context::get('record_id'), (string)\Context::get('revision'));
			$this->setMessage('기록과 첨부 사진을 복구했습니다.');
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminTrash', $map));
		});
	}

	/** Permanently empties only the trash contents explicitly confirmed on screen. */
	protected function _trashConfirmation(): array
	{
		$key = (string)\Context::get('trash_confirmation_key');
		$plan = $_SESSION['recording_map_trash_confirmations'][$key] ?? null;
		if (!$plan || $plan['expires'] < time() || $plan['map'] !== (int)$this->_map()->module_srl || $plan['member'] !== (int)\Context::get('logged_info')->member_srl) throw new \InvalidArgumentException('확인 정보가 만료되었습니다. 휴지통을 다시 열어 주세요.');
		return $plan;
	}

	/** Checks the displayed trash state without deleting or updating any record. */
	public function dispMap_archiveAdminTrashStatus(): void
	{
		try
		{
			$plan = $this->_trashConfirmation();
			$rows = \Rhymix\Modules\Map_archive\Models\Trash::rows($plan['map']);
			$valid = hash_equals($plan['fingerprint'], \Rhymix\Modules\Map_archive\Models\Trash::fingerprint($rows));
			$this->_json(['valid'=>$valid, 'message'=>$valid ? '현재 휴지통 상태를 확인했습니다.' : '휴지통 내용이 변경되었습니다. 휴지통을 다시 열어 주세요.']);
		}
		catch (\InvalidArgumentException $e) { $this->_json(['valid'=>false, 'message'=>$e->getMessage()]); }
	}

	/** Permanently empties only the trash contents explicitly confirmed on screen. */
	public function procMap_archiveAdminEmptyTrash(): object
	{
		return $this->_write(function () {
			if (\Context::get('empty_confirm') !== '휴지통 비우기' || \Context::get('confirm_empty') !== 'Y') throw new \InvalidArgumentException('영구 삭제 확인 문구와 체크박스를 확인해 주세요.');
			$map = (int)$this->_map()->module_srl;
			$plan = $this->_trashConfirmation();
			$this->trashToPurge = \Rhymix\Modules\Map_archive\Models\Trash::prepareEmpty($map, $plan['fingerprint']);
			unset($_SESSION['recording_map_trash_confirmations'][(string)\Context::get('trash_confirmation_key')]);
			$this->setMessage('휴지통의 기록과 첨부 사진을 영구 삭제했습니다.');
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminTrash', $map));
		});
	}

	public function dispMap_archiveAdminEquipment(): void
	{
		$map = $this->_map();
		$items = Repository::equipment((int)$map->module_srl);
		$edit = (object)['equipment_id' => '', 'kind' => 'recorder', 'name' => '', 'manufacturer' => '', 'model' => '', 'memo' => '', 'active' => 'Y'];
		foreach ($items as $item) if ($item->equipment_id === (string)\Context::get('equipment_id')) $edit = $item;
		\Context::set('rm_equipment', $items);
		\Context::set('rm_edit', $edit);
		$this->_view('equipment');
	}

	public function procMap_archiveAdminSaveEquipment(): object
	{
		return $this->_write(function () {
			$map = $this->_map();
			$v = \Context::getRequestVars();
			$id = (string)($v->equipment_id ?? '');
			$kind = (string)($v->kind ?? '');
			if (!isset(\Rhymix\Modules\Map_archive\Models\Profile::kinds()[$kind])) throw new \InvalidArgumentException('장비 종류를 선택해 주세요.');
			$data = [$kind, Validation::text($v->name ?? '', 150, true), Validation::text($v->manufacturer ?? '', 100), Validation::text($v->model ?? '', 100), Validation::text($v->memo ?? '', 1000), ($v->active ?? 'N') === 'Y' ? 'Y' : 'N'];
			if ($id !== '')
			{
				$found = Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT equipment_id FROM map_archive_equipment WHERE module_srl = ? AND equipment_id = ?'), $map->module_srl, $id)->fetchColumn();
				if (!$found) throw new \InvalidArgumentException('장비를 찾을 수 없습니다.');
				Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('UPDATE map_archive_equipment SET kind = ?, name = ?, manufacturer = ?, model = ?, memo = ?, active = ? WHERE module_srl = ? AND equipment_id = ?'), array_merge($data, [$map->module_srl, $id]));
			}
			else
			{
				Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_equipment (kind, name, manufacturer, model, memo, active, module_srl, equipment_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'), array_merge($data, [$map->module_srl, bin2hex(random_bytes(16))]));
			}
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminEquipment', (int)$map->module_srl));
		});
	}

	public function procMap_archiveAdminDeleteEquipment(): object
	{
		return $this->_write(function () {
			$map = $this->_map();
			Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('DELETE FROM map_archive_equipment WHERE module_srl = ? AND equipment_id = ?'), $map->module_srl, (string)\Context::get('equipment_id'));
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminEquipment', (int)$map->module_srl));
		});
	}

	public function procMap_archiveAdminPrepareExport(): object
	{
		return $this->_write(function () {
			$map = $this->_map();
			if (\Context::get('export_scope') === 'all')
			{
				$ids = Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT record_id FROM map_archive_records WHERE module_srl = ? ORDER BY regdate DESC, record_id DESC'), $map->module_srl)->fetchAll(\PDO::FETCH_COLUMN);
			}
			else
			{
				$ids = Validation::ids(\Context::get('record_ids'));
			}
			if (!$ids) throw new \InvalidArgumentException('출력할 기록을 선택해 주세요.');
			$key = bin2hex(random_bytes(24));
			$_SESSION['map_archive_exports'] = array_filter($_SESSION['map_archive_exports'] ?? [], static fn($plan) => $plan['expires'] > time());
			if (count($_SESSION['map_archive_exports']) >= 5) array_shift($_SESSION['map_archive_exports']);
			$_SESSION['map_archive_exports'][$key] = ['map' => (int)$map->module_srl, 'member' => (int)\Context::get('logged_info')->member_srl, 'ids' => $ids, 'expires' => time() + 3600];
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminExport', (int)$map->module_srl, ['export_key' => $key]));
		});
	}

	public function dispMap_archiveAdminExport(): void
	{
		$map = $this->_map();
		$key = (string)\Context::get('export_key');
		$plan = $_SESSION['map_archive_exports'][$key] ?? null;
		if (!$plan || $plan['expires'] < time() || $plan['member'] !== (int)\Context::get('logged_info')->member_srl || $plan['map'] !== (int)$map->module_srl) throw new \InvalidArgumentException('출력 요청이 만료되었습니다. 다시 선택해 주세요.');
		\Context::set('rm_export_key', $key);
		\Context::set('rm_export_count', count($plan['ids']));
		\Context::set('rm_export_parts', array_chunk($plan['ids'], 10));
		$this->_view('export');
	}

	public function procMap_archiveAdminExportPdf(): object
	{
		return $this->_write(function () {
			$key = (string)\Context::get('export_key');
			$plan = $_SESSION['map_archive_exports'][$key] ?? null;
			if (!$plan || $plan['expires'] < time() || $plan['member'] !== (int)\Context::get('logged_info')->member_srl) throw new \InvalidArgumentException('출력 요청이 만료되었습니다. 다시 선택해 주세요.');
			$map = $this->_map();
			if ((int)$map->module_srl !== $plan['map']) throw new \InvalidArgumentException('지도 정보가 일치하지 않습니다.');
			$part = (int)\Context::get('part');
			$ids = array_chunk($plan['ids'], 10)[$part] ?? [];
			if (!$ids) throw new \InvalidArgumentException('출력 범위가 올바르지 않습니다.');
			$records = [];
			foreach ($ids as $id)
			{
				$row = Repository::record($plan['map'], $id);
				if (!$row) throw new \InvalidArgumentException('선택한 기록이 삭제되었습니다. 다시 선택해 주세요.');
				$records[] = $row;
			}
			$html = PrintDocument::render($records, $this->module_path);
			header('Content-Type: text/html; charset=UTF-8');
			header('Referrer-Policy: no-referrer');
			header('Cache-Control: private, no-store');
			header('X-Content-Type-Options: nosniff');
			echo $html;
			exit;
		}, false);
	}

	public function procRecording_mapAdminSaveCover(): object
	{
		$this->act = 'procMap_archiveAdminSaveCover';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminSaveCover();
	}

	public function dispRecording_mapAdminTrashStatus(): void
	{
		$this->act = 'dispMap_archiveAdminTrashStatus';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAdminTrashStatus();
	}

	public function dispRecording_mapAdminTrash(): void
	{
		$this->act = 'dispMap_archiveAdminTrash';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAdminTrash();
	}

	public function procRecording_mapAdminRestoreRecord(): object
	{
		$this->act = 'procMap_archiveAdminRestoreRecord';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminRestoreRecord();
	}

	public function procRecording_mapAdminEmptyTrash(): object
	{
		$this->act = 'procMap_archiveAdminEmptyTrash';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminEmptyTrash();
	}

	public function dispRecording_mapAdminProfile(): void
	{
		$this->act = 'dispMap_archiveAdminProfile';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAdminProfile();
	}

	public function procRecording_mapAdminSaveRegistration(): object
	{
		$this->act = 'procMap_archiveAdminSaveRegistration';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminSaveRegistration();
	}

	public function procRecording_mapAdminSaveProfile(): object
	{
		$this->act = 'procMap_archiveAdminSaveProfile';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminSaveProfile();
	}

	public function dispRecording_mapAdminApiUsage(): void
	{
		$this->act = 'dispMap_archiveAdminApiUsage';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAdminApiUsage();
	}

	public function dispRecording_mapAdminMaps(): void
	{
		$this->act = 'dispMap_archiveAdminMaps';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAdminMaps();
	}

	public function dispRecording_mapAdminConfig(): void
	{
		$this->act = 'dispMap_archiveAdminConfig';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAdminConfig();
	}

	public function dispRecording_mapAdminRecords(): void
	{
		$this->act = 'dispMap_archiveAdminRecords';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAdminRecords();
	}

	public function dispRecording_mapAdminForm(): void
	{
		$this->act = 'dispMap_archiveAdminForm';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAdminForm();
	}

	public function dispRecording_mapAdminEquipment(): void
	{
		$this->act = 'dispMap_archiveAdminEquipment';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAdminEquipment();
	}

	public function dispRecording_mapAdminExport(): void
	{
		$this->act = 'dispMap_archiveAdminExport';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAdminExport();
	}

	public function procRecording_mapAdminSaveMap(): object
	{
		$this->act = 'procMap_archiveAdminSaveMap';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminSaveMap();
	}

	public function procRecording_mapAdminSaveConfig(): object
	{
		$this->act = 'procMap_archiveAdminSaveConfig';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminSaveConfig();
	}

	public function procRecording_mapAdminSaveRecord(): object
	{
		$this->act = 'procMap_archiveAdminSaveRecord';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminSaveRecord();
	}

	public function procRecording_mapAdminDeleteRecord(): object
	{
		$this->act = 'procMap_archiveAdminDeleteRecord';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminDeleteRecord();
	}

	public function procRecording_mapAdminSaveEquipment(): object
	{
		$this->act = 'procMap_archiveAdminSaveEquipment';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminSaveEquipment();
	}

	public function procRecording_mapAdminDeleteEquipment(): object
	{
		$this->act = 'procMap_archiveAdminDeleteEquipment';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminDeleteEquipment();
	}

	public function procRecording_mapAdminExportPdf(): object
	{
		$this->act = 'procMap_archiveAdminExportPdf';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminExportPdf();
	}

	public function procRecording_mapAdminPrepareExport(): object
	{
		$this->act = 'procMap_archiveAdminPrepareExport';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminPrepareExport();
	}

	public function dispRecording_mapAdminDeleteMap(): void
	{
		$this->act = 'dispMap_archiveAdminDeleteMap';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveAdminDeleteMap();
	}

	public function procRecording_mapAdminDeleteMap(): object
	{
		$this->act = 'procMap_archiveAdminDeleteMap';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveAdminDeleteMap();
	}
}
