<?php
namespace Rhymix\Modules\Map_archive\Controllers;

class Install extends Base
{
	public function moduleInstall(): object
	{
		return $this->moduleUpdate();
	}

	public function checkUpdate(): bool
	{
		if (\Rhymix\Modules\Map_archive\Models\StorageMigration::pending()) return true;
		foreach (['map_archive_records', 'map_archive_equipment', 'map_archive_usage', 'map_archive_api_usage', 'map_archive_photos', 'map_archive_trash'] as $table)
		{
			if (!\Rhymix\Modules\Map_archive\Models\StorageMigration::exists($table)) return true;
		}
		foreach (['member_srl', 'media_url', 'media_public', 'pin_style', 'pin_color', 'address', 'photos', 'profile_snapshot'] as $column) if (!\Rhymix\Modules\Map_archive\Models\Repository::db()->isColumnExists('map_archive_records', $column)) return true;
		foreach (self::events() as [$event, $method, $position]) if (!\ModuleModel::getTrigger($event, 'map_archive', 'Controllers\\EventHandlers', $method, $position)) return true;
		if (!is_file(\Rhymix\Modules\Map_archive\Models\Photos::directory() . '.htaccess')) return true;
		if (\Rhymix\Modules\Map_archive\Models\Repository::db()->query("SELECT r.record_id FROM map_archive_records AS r INNER JOIN modules AS m ON m.module_srl = r.module_srl AND m.module = ? WHERE r.profile_snapshot = ? LIMIT 1", 'map_archive', '')->fetchColumn()) return true;
		return (bool)\Rhymix\Modules\Map_archive\Models\Repository::db()->query("SELECT record_id FROM map_archive_records WHERE photos <> '' AND photos <> '[]' AND photos NOT LIKE ? LIMIT 1", '%"file_srl"%')->fetchColumn();
	}

	public function moduleUpdate(): object
	{
		try { \Rhymix\Modules\Map_archive\Models\Rename::migrate(); if (\Rhymix\Modules\Map_archive\Models\StorageMigration::pending()) \Rhymix\Modules\Map_archive\Models\StorageMigration::migrate(); }
		catch (\Throwable $e) { return new \BaseObject(-1, $e->getMessage()); }
		foreach (['map_archive_records', 'map_archive_equipment', 'map_archive_usage', 'map_archive_api_usage', 'map_archive_photos', 'map_archive_trash'] as $table)
		{
			if (!\Rhymix\Modules\Map_archive\Models\StorageMigration::exists($table) && !\DB::getInstance()->createTableByXmlFile($this->module_path . 'schemas/' . $table . '.xml'))
			{
				return new \BaseObject(-1, '지도 기록 테이블을 생성하지 못했습니다.');
			}
		}
		$db = \Rhymix\Modules\Map_archive\Models\Repository::db();
		foreach (['member_srl'=>['number',11,0], 'profile_snapshot'=>['text',0,''], 'address'=>['varchar',250,''], 'photos'=>['text',0,''], 'pin_style' => ['varchar', 20, ''], 'pin_color' => ['varchar', 12, ''], 'media_url' => ['varchar', 2048, ''], 'media_public' => ['char', 1, 'N']] as $column => [$type, $size, $default])
		{
			if (!$db->isColumnExists('map_archive_records', $column))
			{
				$output = $db->addColumn('map_archive_records', $column, $type, $size, $default, true);
				if (!$output->toBool()) return $output;
			}
		}
		foreach (self::events() as [$event, $method, $position])
		{
			if (!\ModuleModel::getTrigger($event, 'map_archive', 'Controllers\\EventHandlers', $method, $position))
			{
				$output=\ModuleController::getInstance()->insertTrigger($event, 'map_archive', 'Controllers\\EventHandlers', $method, $position);
				if (!$output->toBool()) return $output;
			}
		}
		try { \Rhymix\Modules\Map_archive\Models\Photos::protect(); \Rhymix\Modules\Map_archive\Models\Photos::migrate(); \Rhymix\Modules\Map_archive\Models\Profile::migrate(); }
		catch (\Throwable $e) { return new \BaseObject(-1, $e->getMessage()); }
		return new \BaseObject();
	}

	protected static function events(): array
	{
		return [['menu.getModuleListInSitemap','afterMenuList','after'],['file.deleteFile','afterPhotoDelete','after'],['file.downloadFile','beforePhotoDownload','before'],['moduleHandler.proc','afterFileAdminList','after']];
	}

	public function moduleUninstall(): object
	{
		foreach (self::events() as [$event, $method, $position]) \ModuleController::getInstance()->deleteTrigger($event, 'map_archive', 'Controllers\\EventHandlers', $method, $position);
		return new \BaseObject();
	}

	public function recompileCache(): void
	{
	}
}
