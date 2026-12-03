<?php
namespace Rhymix\Modules\Map_archive\Controllers;

class Effects extends Admin
{
	public function dispMap_archiveAdminEffects(): void
	{
		\Context::set('rm_effects', \Rhymix\Modules\Map_archive\Models\Effects::get((int)$this->_map()->module_srl));
		$this->_view('effects');
	}

	public function procMap_archiveAdminSaveEffects(): object
	{
		return $this->_write(function () {
			$map = (int)$this->_map()->module_srl;
			$output = \Rhymix\Modules\Map_archive\Models\Effects::save($map, \Context::getRequestVars());
			if ($output->toBool())
			{
				$this->setMessage('이 지도의 화면 효과 설정을 저장했습니다.');
				$this->setRedirectUrl($this->_url('dispMap_archiveAdminEffects', $map));
			}
			return $output;
		});
	}
}
