<?php
namespace Rhymix\Modules\Map_archive\Controllers;

class Banner extends Admin
{
	public function dispMap_archiveAdminBanner(): void
	{
		$this->_requireAdmin();$map=$this->_map();
		if(\Context::get('banner_records')==='Y')$this->_json(['records'=>\Rhymix\Modules\Map_archive\Models\Banner::candidates((int)$map->module_srl,\Rhymix\Modules\Map_archive\Models\Validation::text(\Context::get('keyword') ?? '',100),null,['1=1',[]],\Context::get('banner_all')==='Y'?101:50)]);
		$value=\Rhymix\Modules\Map_archive\Models\Banner::display($map,true);
		$selected=\Rhymix\Modules\Map_archive\Models\Banner::candidates((int)$map->module_srl,'',$value['list_ids']);
		$value['list_ids']=array_column($selected,'record_id');
		\Context::set('rm_banner_selected',$selected);\Context::set('rm_banner',$value);
		$this->_view('banner');
	}

	public function procMap_archiveAdminSaveBanner(): object
	{
		$previous=[];
		$result=$this->_write(function() use (&$previous){
			$map=(int)$this->_map()->module_srl;
			$stored=\Rhymix\Modules\Map_archive\Models\Banner::get($map);$previous=[$stored['image'],$stored['poster']];
			$output=\Rhymix\Modules\Map_archive\Models\Banner::save($map,\Context::getRequestVars(),$_FILES);
			$this->setMessage('행사 배너를 저장했습니다.');$this->setRedirectUrl($this->_url('dispMap_archiveAdminBanner',$map));return $output;
		});
		if($result->toBool())\Rhymix\Modules\Map_archive\Models\Banner::cleanup((int)$this->_map()->module_srl,$previous);
		return $result;
	}
}
