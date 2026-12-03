<?php
namespace Rhymix\Modules\Map_archive\Controllers;

class MapView extends Admin
{
	public function dispMap_archiveAdminMapView(): void
	{
		$map=$this->_map();$config=\Rhymix\Modules\Map_archive\Models\Config::forMap((int)$map->module_srl);
		if(\Context::get('preview_reserve')==='Y'){
			$allowed=false;
			if($config->provider==='naver' && $config->naver_client_id!=='')$allowed=\Rhymix\Modules\Map_archive\Models\NaverUsage::reserve($config);
			if($config->provider==='kakao' && $config->kakao_key!=='')$allowed=\Rhymix\Modules\Map_archive\Models\KakaoUsage::reserve($config);
			if($config->provider==='google' && $config->api_key!=='' && $config->map_id!==''){$allowed=\Rhymix\Modules\Map_archive\Models\Usage::reserve($config);if($allowed)\Rhymix\Modules\Map_archive\Models\ApiUsage::record('google',$config->api_key);}
			$this->_json(['allowed'=>$allowed]);return;
		}
		\Context::set('rm_view_config',$config);\Context::set('rm_view_zoom',$config->provider==='naver'?$config->naver_zoom:($config->provider==='kakao'?19-$config->kakao_level:$config->zoom));
		\Context::set('rm_view_min',$config->provider==='naver'?6:($config->provider==='kakao'?5:2));\Context::set('rm_view_max',$config->provider==='naver'?20:($config->provider==='kakao'?18:21));
		$this->_view('map-view');
	}

	public function procMap_archiveAdminSaveMapView(): object
	{
		return $this->_write(function(){
			$map=(int)$this->_map()->module_srl;$output=\Rhymix\Modules\Map_archive\Models\MapView::save($map,\Context::getRequestVars());
			if($output->toBool()){$this->setMessage('이 지도의 시작 화면을 저장했습니다.');$this->setRedirectUrl($this->_url('dispMap_archiveAdminMapView',$map));}return $output;
		});
	}
}
