<?php
namespace Rhymix\Modules\Map_archive\Controllers;

class EventHandlers extends Base
{
	public function afterMenuList(&$modules): object
	{
		if (is_array($modules) && !in_array('map_archive', $modules, true)) $modules[] = 'map_archive';
		return new \BaseObject();
	}
	public function afterFileAdminList($module): object
	{
		if (in_array(\Context::get('act'), ['dispWidgetGenerateCode', 'dispWidgetGenerateCodeInPage'], true) && \Context::get('selected_widget') === 'map_archive_recent' && is_array($groups = \Context::get('mid_list')))
		{
			$mapMids = array_column(\Rhymix\Modules\Map_archive\Models\Repository::maps(), 'mid');
			foreach ($groups as $key => $group)
			{
				$group->list = array_filter((array)($group->list ?? []), static fn($item, $mid) => in_array((string)$mid, $mapMids, true), ARRAY_FILTER_USE_BOTH);
				if (!$group->list) unset($groups[$key]);
			}
			\Context::set('mid_list', $groups);
			\Context::loadFile(['./modules/map_archive/views/admin/widget-form.js', 'body']);
			return new \BaseObject();
		}

		if (\Context::get('act') !== 'dispFileAdminList' || (\Context::get('logged_info')->is_admin ?? 'N') !== 'Y') return new \BaseObject();
		$files = \Context::get('file_list');
		if (!is_array($files) || !$files) return new \BaseObject();
		$ids = [];
		foreach ($files as $file)
		{
			if (is_object($file) && ($file->upload_target_type ?? '') === 'map_archive' && (int)($file->file_srl ?? 0) > 0) $ids[] = (int)$file->file_srl;
		}
		if (!$ids) return new \BaseObject();
		$marks = implode(',', array_fill(0, count($ids), '?'));
		$rows = \Rhymix\Modules\Map_archive\Models\Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT p.file_srl, p.photo_id, p.record_id, m.mid FROM map_archive_photos AS p INNER JOIN modules AS m ON m.module_srl = p.module_srl AND m.module = ? INNER JOIN map_archive_records AS r ON r.module_srl = p.module_srl AND r.record_id = p.record_id WHERE p.file_srl IN (') . $marks . ')', array_merge(['map_archive'], $ids))->fetchAll(\PDO::FETCH_OBJ);
		$links = [];
		foreach ($rows as $row) $links[(int)$row->file_srl] = $row;
		foreach ($files as $key => $file)
		{
			$row = $links[(int)($file->file_srl ?? 0)] ?? null;
			if (!$row || ($file->upload_target_type ?? '') !== 'map_archive') continue;
			$preview = clone $file;
			$preview->uploaded_filename = htmlspecialchars(getNotEncodedUrl('', 'mid', $row->mid, 'act', 'dispMap_archivePhoto', 'record_id', $row->record_id, 'photo_id', $row->photo_id, 'size', 'thumb'), ENT_QUOTES, 'UTF-8');
			$files[$key] = $preview;
		}
		\Context::set('file_list', $files);
		return new \BaseObject();
	}

	public function afterPhotoDelete(object $file): object
	{
		\Rhymix\Modules\Map_archive\Models\Photos::deleted($file);
		return new \BaseObject();
	}

	public function beforePhotoDownload(object $file): object
	{
		return \Rhymix\Modules\Map_archive\Models\Photos::downloadable($file) ? new \BaseObject() : new \BaseObject(-1, 'msg_not_permitted');
	}
}
