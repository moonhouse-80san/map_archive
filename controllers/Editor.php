<?php
namespace Rhymix\Modules\Map_archive\Controllers;

class Editor extends Admin
{
	public function init(): void
	{
		$this->_requireRegistration();
	}

	protected function _requireWriteAccess(): void
	{
		$this->_requireRegistration(true);
	}

	public function procMap_archiveAddressReserve(): void
	{
		$this->_requireRegistration(true);
		$config = \Rhymix\Modules\Map_archive\Models\Config::forMap((int)$this->_map()->module_srl);
		$provider = (string)\Context::get('address_provider');
		$service = (string)\Context::get('address_service');
		if ($provider !== $config->provider || !in_array($service,['geo','rev'],true)) { $this->_json(['allowed'=>false,'message'=>'지도 제공자가 변경되었습니다. 화면을 새로고침해 주세요.']); return; }
		$key = $provider === 'naver' ? $config->naver_client_id : ($provider === 'google' ? $config->api_key : $config->kakao_key);
		$enabled = $provider === 'kakao' || ($config->{$provider . '_address_enabled'} ?? 'N') === 'Y';
		if (!$enabled || $key === '') { $this->_json(['allowed'=>false,'message'=>'주소 API의 등록과 사용 설정을 확인해 주세요.']); return; }
		try { $allowed = \Rhymix\Modules\Map_archive\Models\AddressUsage::reserve($config,$service); }
		catch (\Throwable $e) { $this->_json(['allowed'=>false,'message'=>'주소 API 사용량을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.']); return; }
		$this->_json(['allowed'=>$allowed,'message'=>$allowed ? '' : '이 주소 API의 하루 또는 월 제한량에 도달했습니다.']);
	}

	public function dispMap_archiveEditorData(): void
	{
		$this->_requireRegistration();
		$data = $this->_formData();
		if ($data['rm_record']->record_id) foreach (\Rhymix\Modules\Map_archive\Models\Profile::recordPin($data['rm_record']) as $key=>$value) $data['rm_record']->{$key}=$value;
		$data['rm_equipment'] = array_map(static fn($item) => (object)['equipment_id' => $item->equipment_id, 'kind' => $item->kind, 'name' => $item->name, 'active' => $item->active], $data['rm_equipment']);
		$groups = [];
		foreach ($data['rm_groups'] as $group) $groups[] = ['id' => (int)$group->group_srl, 'name' => $group->title];
		$this->_json(['can_delete'=>\Rhymix\Modules\Map_archive\Models\Registration::editable($this->_map(),\Context::get('logged_info') ?: null,$data['rm_record']), 'photos'=>$data['rm_photos'], 'profile'=>$data['rm_profile'], 'record' => $data['rm_record'], 'equipment' => $data['rm_equipment'], 'selected_equipment' => $data['rm_selected_equipment'], 'groups' => $groups]);
	}

	public function procMap_archiveEditorSave(): object
	{
		$token = (string)(\Context::get('photo_batch_token') ?? '');
		$saved = null;
		$key = '';
		$result = $this->_write(function () use ($token, &$saved, &$key) {
			if ($token !== '')
			{
				if (!preg_match('/^[a-f0-9]{32}$/D', $token) || \Context::get('record_id') || \Context::get('record_preset') !== 'photo') throw new \InvalidArgumentException('사진별 등록 요청을 확인해 주세요.');
				$key = (int)\Context::get('logged_info')->member_srl . ':' . (int)$this->_map()->module_srl . ':' . $token;
				$_SESSION['map_archive_photo_batches'] = array_filter($_SESSION['map_archive_photo_batches'] ?? [], static fn($row) => $row['expires'] > time());
				$previous = $_SESSION['map_archive_photo_batches'][$key] ?? null;
				if ($previous && \Rhymix\Modules\Map_archive\Models\Repository::record((int)$this->_map()->module_srl, $previous['id'])) $saved = $previous['id'];
			}
			$created = $saved === null && !(string)\Context::get('record_id');
			$id = $saved ?? $this->_saveRecord();
			$saved = $id;
			$this->add('record_id', $id);
			$this->add('created', $created);
			$output = new \BaseObject();
			$output->add('record_id', $id);
			$output->add('created', $created);
			return $output;
		});
		if ($key !== '' && $saved && $result->toBool())
		{
			if (count($_SESSION['map_archive_photo_batches'] ?? []) >= 400) array_shift($_SESSION['map_archive_photo_batches']);
			$_SESSION['map_archive_photo_batches'][$key] = ['id'=>$saved, 'expires'=>time()+86400];
		}
		return $result;
	}

	public function procMap_archiveEditorDelete(): object
	{
		$this->_requireRegistration(true);
		\Rhymix\Modules\Map_archive\Models\Trash::ensure();
		return $this->_write(function () {
			$map=$this->_map();$id=(string)\Context::get('record_id');$revision=(string)\Context::get('revision');
			if (!preg_match('/^[a-f0-9]{32}$/D',$id) || !preg_match('/^[a-f0-9]{32}$/D',$revision)) throw new \InvalidArgumentException('삭제할 기록과 버전을 확인해 주세요.');
			if (!\Rhymix\Modules\Map_archive\Models\Registration::editable($map,\Context::get('logged_info') ?: null,\Rhymix\Modules\Map_archive\Models\Repository::record((int)$map->module_srl,$id))) throw new \Rhymix\Framework\Exceptions\NotPermitted;
			\Rhymix\Modules\Map_archive\Models\Trash::move((int)$map->module_srl,$id,$revision,(int)\Context::get('logged_info')->member_srl);
			return new \BaseObject();
		});
	}

	public function procMap_archiveEditorMove(): object
	{
		$this->_requireRegistration(true);
		return $this->_write(function () {
			$map = $this->_map();
			$id = (string)\Context::get('record_id');
			$revision = (string)\Context::get('revision');
			$target = (int)\Context::get('target_srl');
			if ((\Context::get('logged_info')->is_admin ?? 'N') !== 'Y') throw new \InvalidArgumentException('관리자만 기록을 다른 지도로 옮길 수 있습니다.');
			if (!preg_match('/^[a-f0-9]{32}$/D', $id) || !preg_match('/^[a-f0-9]{32}$/D', $revision)) throw new \InvalidArgumentException('이동할 기록과 버전을 확인해 주세요.');
			$source = (int)$map->module_srl;
			$destination = \ModuleModel::getModuleInfoByModuleSrl($target);
			if ($target === $source || !$destination || $destination->module !== 'map_archive') throw new \InvalidArgumentException('이동할 지도를 확인해 주세요.');
			$db = \Rhymix\Modules\Map_archive\Models\Repository::db();
			$db->query('SELECT module_srl FROM modules WHERE module_srl = ? FOR UPDATE', $target)->fetchAll();
			$files = $db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT file_srl FROM map_archive_photos WHERE module_srl = ? AND record_id = ?'), $source, $id)->fetchAll(\PDO::FETCH_COLUMN);
			$moved = $db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('UPDATE map_archive_records SET module_srl = ?, equipment = ?, revision = ?, updated_at = ? WHERE module_srl = ? AND record_id = ? AND revision = ?'), $target, '[]', bin2hex(random_bytes(16)), date('YmdHis'), $source, $id, $revision);
			if ($moved->rowCount() !== 1) throw new \InvalidArgumentException('기록이 변경되었거나 삭제되었습니다. 화면을 다시 열어 주세요.');
			$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('UPDATE map_archive_photos SET module_srl = ? WHERE module_srl = ? AND record_id = ?'), $target, $source, $id);
			if ($files) $db->query("UPDATE files SET module_srl = ? WHERE module_srl = ? AND upload_target_type = 'map_archive' AND file_srl IN (" . implode(',', array_fill(0, count($files), '?')) . ')', array_merge([$target, $source], array_map('intval', $files)));
			return new \BaseObject();
		});
	}

	public function procRecording_mapAddressReserve(): void
	{
		$this->act = 'procMap_archiveAddressReserve';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->procMap_archiveAddressReserve();
	}

	public function dispRecording_mapEditorData(): void
	{
		$this->act = 'dispMap_archiveEditorData';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		$this->dispMap_archiveEditorData();
	}

	public function procRecording_mapEditorSave(): object
	{
		$this->act = 'procMap_archiveEditorSave';
		\Context::set('act', $this->act);
		\Context::set('rm_current_act', $this->act);
		return $this->procMap_archiveEditorSave();
	}
}
