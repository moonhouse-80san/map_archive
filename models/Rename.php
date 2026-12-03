<?php
namespace Rhymix\Modules\Map_archive\Models;

class Rename
{
	public static function pending(): int
	{
		return (int)Repository::db()->query('SELECT COUNT(*) FROM modules WHERE module = ?', 'recording_map')->fetchColumn();
	}

	public static function migrate(): int
	{
		$db = Repository::db();
		$db->begin();
		try
		{
			$rows = $db->query('SELECT module_srl FROM modules WHERE module IN (?, ?) ORDER BY module_srl FOR UPDATE', 'recording_map', 'map_archive')->fetchAll(\PDO::FETCH_OBJ);
			$count = self::pending();
			$current = (object)(array)\ModuleModel::getModuleConfig('map_archive');
			if ($count && empty($current->renamed_from))
			{
				if (count((array)$current)) throw new \RuntimeException('새 모듈 설정이 이미 존재합니다. 이전 상태를 확인해 주세요.');
				$old = (object)(array)\ModuleModel::getModuleConfig('recording_map');
				$old->renamed_from = 'recording_map';
				$output = \ModuleController::getInstance()->insertModuleConfig('map_archive', $old);
				if (!$output->toBool()) throw new \RuntimeException('기존 지도 설정을 이전하지 못했습니다.');
			}
			if ($count)
			{
				$db->query('UPDATE modules SET module = ? WHERE module = ?', 'map_archive', 'recording_map');
				$db->query('UPDATE files SET upload_target_type = ? WHERE upload_target_type = ? AND module_srl IN (SELECT module_srl FROM modules WHERE module = ?)', 'map_archive', 'recording_map', 'map_archive');
			}
			foreach ([['menu.getModuleListInSitemap','afterMenuList','after'],['file.deleteFile','afterPhotoDelete','after'],['file.downloadFile','beforePhotoDownload','before'],['moduleHandler.proc','afterFileAdminList','after']] as [$event,$method,$position])
			{
				if (!\ModuleModel::getTrigger($event,'map_archive','Controllers\\EventHandlers',$method,$position))
				{
					$output = \ModuleController::getInstance()->insertTrigger($event,'map_archive','Controllers\\EventHandlers',$method,$position);
					if (!$output->toBool()) throw new \RuntimeException('지도 아카이브 이벤트를 등록하지 못했습니다.');
				}
				$output = \ModuleController::getInstance()->deleteTrigger($event,'recording_map','Controllers\\EventHandlers',$method,$position);
				if (!$output->toBool()) throw new \RuntimeException('이전 모듈 이벤트를 정리하지 못했습니다.');
			}
			$db->commit();
		}
		catch (\Throwable $e) { $db->rollback(); throw $e; }
		unset($GLOBALS['__ModuleConfig__']['map_archive']);
		\Rhymix\Framework\Cache::clearGroup('site_and_module');
		\ModuleModel::$_mid_map = \ModuleModel::$_module_srl_map = [];
		return $count;
	}
}
