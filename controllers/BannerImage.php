<?php
namespace Rhymix\Modules\Map_archive\Controllers;

class BannerImage extends Base
{
	public function dispMap_archiveBannerImage(): void
	{
		$map=$this->_map();$user=\Context::get('logged_info');
		if(empty(\ModuleModel::getGrant($map,$user ?: null)->access))throw new \Rhymix\Framework\Exceptions\NotPermitted;
		$value=\Rhymix\Modules\Map_archive\Models\Banner::get((int)$map->module_srl);$kind=\Context::get('banner_kind');
		if(!in_array($kind,['image','poster'],true) || (!$value['enabled'] && ($user->is_admin ?? 'N')!=='Y') || !preg_match('/^[a-f0-9]{32}\.png$/D',$value[$kind] ?? '')){http_response_code(404);exit;}
		$path=\Rhymix\Modules\Map_archive\Models\Banner::directory((int)$map->module_srl).$value[$kind];
		if(!is_file($path)){http_response_code(404);exit;}
		header('Content-Type: image/png');header('X-Content-Type-Options: nosniff');header('Cache-Control: private, no-store');header('Content-Length: '.filesize($path));readfile($path);exit;
	}
}
