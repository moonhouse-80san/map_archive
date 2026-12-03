<?php
namespace Rhymix\Modules\Map_archive\Controllers;

class FileProtection extends Admin
{
	public function dispMap_archiveAdminFileProtection(): void
	{
		\Context::set('rm_protection', \Rhymix\Modules\Map_archive\Models\FileProtection::status());
		\Context::set('rm_current_act', 'dispMap_archiveAdminConfig');
		$this->_view('file-protection', false);
	}

	public function procMap_archiveAdminCheckFileProtection(): object
	{
		$this->_requireAdmin(true);
		$states = \Rhymix\Modules\Map_archive\Models\FileProtection::status(true);
		$ok = !array_filter($states, static fn($state) => $state['status'] !== 'protected');
		$this->setMessage($ok ? '사진과 백업 폴더의 직접 접근 차단을 확인했습니다.' : '보호를 확인하지 못한 폴더가 있습니다. 서버 설정 안내를 확인해 주세요.');
		$this->setRedirectUrl($this->_url('dispMap_archiveAdminFileProtection'));
		return new \BaseObject();
	}
}
