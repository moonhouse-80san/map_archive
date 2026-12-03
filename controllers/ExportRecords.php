<?php
namespace Rhymix\Modules\Map_archive\Controllers;

use Rhymix\Modules\Map_archive\Models\RecordExport;
use Rhymix\Modules\Map_archive\Models\Repository;
use Rhymix\Modules\Map_archive\Models\Validation;

/** Administrator-only downloads using the existing POST and CSRF checks. */
class ExportRecords extends Admin
{
	public function procMap_archiveAdminDownloadRecords(): object
	{
		return $this->_write(function () {
			$map = (int)$this->_map()->module_srl;
			$format = (string)\Context::get('export_format');
			$scope = (string)\Context::get('export_scope');
			if (!in_array($format, ['gpx','csv'], true) || !in_array($scope, ['all','selected'], true)) throw new \InvalidArgumentException('내보내기 설정을 확인해 주세요.');
			$params = [$map];
			$sql = 'SELECT * FROM map_archive_records WHERE module_srl = ?';
			$ids = [];
			if ($scope === 'selected')
			{
				$ids = Validation::ids(\Context::get('record_ids'));
				if (!$ids) throw new \InvalidArgumentException('내보낼 기록을 선택해 주세요.');
				$sql .= ' AND record_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')';
				$params = array_merge($params, $ids);
			}
			$sql .= ' ORDER BY recorded_at, record_id';
			$stmt = Repository::db()->query($sql, $params);
			$rows = $stmt->fetchAll(\PDO::FETCH_OBJ);
			if ($ids && count($rows) !== count($ids)) throw new \InvalidArgumentException('선택한 기록이 변경되었거나 지도에 속하지 않습니다. 다시 선택해 주세요.');
			$file = tmpfile();
			if (!$file) throw new \RuntimeException('내보내기 파일을 만들지 못했습니다.');
			try
			{
				RecordExport::write($file, $rows, $format, new \DateTimeZone(date_default_timezone_get()));
				$size = ftell($file);
				rewind($file);
				header('Content-Type: ' . ($format === 'gpx' ? 'application/gpx+xml' : 'text/csv') . '; charset=UTF-8');
				header('Content-Disposition: attachment; filename="map-archive-' . $map . '-' . date('Ymd-His') . '.' . $format . '"');
				header('Content-Length: ' . $size);
				header('Cache-Control: private, no-store');
				header('X-Content-Type-Options: nosniff');
				fpassthru($file);
			}
			finally { fclose($file); }
			exit;
		}, false);
	}
}
