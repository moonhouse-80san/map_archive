<?php
namespace Rhymix\Modules\Map_archive\Controllers;

class Manual extends Admin
{
	public function dispMap_archiveAdminManual(): void
	{
		$this->_requireAdmin();
		$this->_view('manual',false);
	}
}
