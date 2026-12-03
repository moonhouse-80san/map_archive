<?php
namespace Rhymix\Modules\Map_archive\Controllers;

class Base extends \ModuleObject
{
	protected function _requireAdmin(bool $write = false): void
	{
		if ((\Context::get('logged_info')->is_admin ?? 'N') !== 'Y')
		{
			throw new \Rhymix\Framework\Exceptions\NotPermitted;
		}
		if ($write && (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || !\Rhymix\Framework\Security::checkCSRF()))
		{
			throw new \Rhymix\Framework\Exceptions\NotPermitted;
		}
	}

	protected function _requireRegistration(bool $write = false): void
	{
		$user = \Context::get('logged_info');
		$map=$this->_map();
		$id=(string)\Context::get('record_id');
		$allowed=$id==='' ? \Rhymix\Modules\Map_archive\Models\Registration::allowed($map,$user ?: null) : \Rhymix\Modules\Map_archive\Models\Registration::editable($map,$user ?: null,\Rhymix\Modules\Map_archive\Models\Repository::record((int)$map->module_srl,$id));
		if (!$allowed)
		{
			throw new \Rhymix\Framework\Exceptions\NotPermitted;
		}
		if ($write && (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || !\Rhymix\Framework\Security::checkCSRF()))
		{
			throw new \Rhymix\Framework\Exceptions\NotPermitted;
		}
	}

	protected function _map(): object
	{
		$id = (int)(\Context::get('map_srl') ?: $this->module_srl);
		$map = \ModuleModel::getModuleInfoByModuleSrl($id);
		if (!$map || $map->module !== 'map_archive')
		{
			throw new \InvalidArgumentException('지도를 선택해 주세요.');
		}
		return $map;
	}

	protected function _json(array $data): void
	{
		header('Content-Type: application/json; charset=UTF-8');
		header('Cache-Control: private, no-store');
		header('X-Content-Type-Options: nosniff');
		echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
		exit;
	}

	protected function _url(string $act, int $map = 0, array $extra = []): string
	{
		$args = ['', 'module', 'admin', 'act', $act, 'map_srl', $map];
		foreach ($extra as $key => $value)
		{
			$args[] = $key;
			$args[] = $value;
		}
		return getNotEncodedUrl(...$args);
	}
}
