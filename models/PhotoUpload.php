<?php
namespace Rhymix\Modules\Map_archive\Models;

class PhotoUpload extends \FileController
{
	public static function stack(string $path): bool
	{
		return class_exists('Rhymix\\Modules\\Stack_image\\Controllers\\Events') && \Rhymix\Modules\Stack_image\Controllers\Events::enabled() && \Rhymix\Modules\Stack_image\Models\Processor::supports($path);
	}

	public function adjustUploadedImage($file_info, $config)
	{
		$config = clone $config;
		$config->image_quality_adjustment = 75;
		$config->image_autoconv = ['jpg'=>'webp', 'jpeg'=>'webp', 'png'=>'webp', 'webp'=>'webp'];
		$config->max_image_size_same_format = 'webp';
		if (self::stack($file_info['tmp_name']))
		{
			return \Rhymix\Modules\Stack_image\Models\UploadImage::adjust($file_info, $config, $this->user->isAdmin());
		}
		return parent::adjustUploadedImage($file_info, $config);
	}

	public static function getStoragePath($file_type, $file_srl, $module_srl = 0, $upload_target_srl = 0, $regdate = '', $absolute_path = true)
	{
		Photos::protect();
		$path = str_replace(RX_BASEDIR, '', Photos::directory()) . (int)$module_srl . '/' . (int)$file_srl . '/';
		return ($absolute_path ? RX_BASEDIR : './') . $path;
	}
}
