<?php
namespace Rhymix\Modules\Map_archive\Controllers;

use Rhymix\Modules\Map_archive\Models\Repository;
use Rhymix\Modules\Map_archive\Models\Validation;
use Rhymix\Modules\Map_archive\Models\Config;

class Batch extends Admin
{
	/** Applies explicitly chosen fields atomically, rejecting stale or foreign records. */
	public function procMap_archiveAdminBatchSettings(): object
	{
		$this->_requireAdmin(true);
		return $this->_write(function () {
			$map=$this->_map(); $selected=\Context::get('record_ids'); $ids=Validation::ids($selected);
			if (!is_array($selected) || !$ids || count($selected)>100 || count($ids)!==count($selected)) throw new \InvalidArgumentException('변경할 기록을 다시 선택해 주세요.');
			$changes=[];
			foreach (['pin_style'=>'style','pin_color'=>'color'] as $key=>$kind) {
				$value=\Context::get('batch_'.$key) ?? 'keep';
				if ($value!=='keep') $changes[$key]=Validation::pin($value,$kind);
			}
			$size=\Context::get('batch_pin_size') ?? 'keep';
			if ($size!=='keep') { if (!is_string($size) || ($size!=='' && !isset(Config::markerSizes()[$size]))) throw new \InvalidArgumentException('핀 크기를 확인해 주세요.'); $changes['pin_size']=$size; }
			$visibility=\Context::get('batch_visibility') ?? 'keep'; $groups='';
			if ($visibility!=='keep') {
				if (!in_array($visibility,['public','member','group','admin','private'],true)) throw new \InvalidArgumentException('공개 범위를 확인해 주세요.');
				if ($visibility==='group') {
					$chosen=array_values(array_unique(array_map('intval',(array)\Context::get('batch_group_ids'))));
					$allowed=array_map('intval',array_keys(\MemberModel::getGroups()));
					if (!$chosen || array_diff($chosen,$allowed)) throw new \InvalidArgumentException('공개할 회원 그룹을 선택해 주세요.');
					$groups='|'.implode('|',$chosen).'|';
				}
				$changes['visibility']=$visibility;
			}
			if (!$changes) throw new \InvalidArgumentException('변경할 설정을 하나 이상 선택해 주세요.');
			$revisions=(array)\Context::get('record_revisions');$db=Repository::db();
			foreach ($ids as $id) {
				$revision=$revisions[$id] ?? '';
				if (!is_string($revision) || !preg_match('/^[a-f0-9]{32}$/D',$revision)) throw new \InvalidArgumentException('목록을 새로고침한 뒤 다시 선택해 주세요.');
				$row=$db->query('SELECT * FROM map_archive_records WHERE module_srl = ? AND record_id = ? AND revision = ? FOR UPDATE',(int)$map->module_srl,$id,$revision)->fetch(\PDO::FETCH_OBJ);
				if (!$row) throw new \InvalidArgumentException('선택 기록이 변경되었습니다. 목록을 새로고침해 주세요.');
				$sets=[];$params=[];
				foreach (['pin_style','pin_color','visibility'] as $key) if (array_key_exists($key,$changes)) {$sets[]=$key.' = ?';$params[]=$changes[$key];}
				if (isset($changes['visibility'])) {$sets[]='group_ids = ?';$params[]=$groups;}
				if (array_key_exists('pin_size',$changes)) {
					$profile=json_decode($row->profile_snapshot ?: '{}',true,512,JSON_THROW_ON_ERROR);
					if (!$profile) $profile=\Rhymix\Modules\Map_archive\Models\Profile::forRecord($row);
					$profile['pin_size']=$changes['pin_size'];$sets[]='profile_snapshot = ?';$params[]=json_encode($profile,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
				}
				$sets[]='revision = ?';$params[]=bin2hex(random_bytes(16));$sets[]='updated_at = ?';$params[]=date('YmdHis');
				$params[]=(int)$map->module_srl;$params[]=$id;
				$db->query('UPDATE map_archive_records SET '.implode(', ',$sets).' WHERE module_srl = ? AND record_id = ?',$params);
			}
			$this->setMessage('선택한 기록 '.count($ids).'건의 설정을 변경했습니다.');
			$this->setRedirectUrl($this->_url('dispMap_archiveAdminRecords',(int)$map->module_srl));
		});
	}
}
