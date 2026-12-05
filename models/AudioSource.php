<?php
namespace Rhymix\Modules\Map_archive\Models;

class AudioSource
{
	public static function parse(string $url): array
	{
		if ($url === '') return ['type' => 'none'];
		$parts = parse_url($url);
		if (strlen($url) > 2048 || !$parts || ($parts['scheme'] ?? '') !== 'https' || empty($parts['host']) || isset($parts['user']) || isset($parts['pass']) || isset($parts['port']) || !filter_var($url, FILTER_VALIDATE_URL)) throw new \InvalidArgumentException('유효한 HTTPS 음원 링크를 입력해 주세요.');
		$host = strtolower($parts['host']);
		$path = $parts['path'] ?? '';
		parse_str($parts['query'] ?? '', $query);
		if (in_array($host, ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtube-nocookie.com'], true))
		{
			$id = $host === 'youtu.be' ? trim($path, '/') : ($query['v'] ?? '');
			if (preg_match('~^/(?:embed|shorts|live)/([A-Za-z0-9_-]{11})(?:/|$)~', $path, $match)) $id = $match[1];
			if (!is_string($id) || !preg_match('/^[A-Za-z0-9_-]{11}$/D', $id)) throw new \InvalidArgumentException('유튜브 영상 링크를 확인해 주세요.');
			return ['type' => 'youtube', 'id' => $id];
		}
		if (in_array($host, ['drive.google.com', 'drive.usercontent.google.com'], true))
		{
			$id = $query['id'] ?? '';
			if (preg_match('~/file/d/([A-Za-z0-9_-]+)(?:/|$)~', $path, $match)) $id = $match[1];
			if (!is_string($id) || !preg_match('/^[A-Za-z0-9_-]{10,128}$/D', $id)) throw new \InvalidArgumentException('구글 드라이브 파일 링크를 확인해 주세요.');
			$args = ['id' => $id, 'export' => 'download', 'confirm' => 't'];
			$key = $query['resourcekey'] ?? '';
			if ($key !== '')
			{
				if (!is_string($key) || !preg_match('/^[A-Za-z0-9_-]{1,200}$/D', $key)) throw new \InvalidArgumentException('구글 드라이브 공유 링크를 확인해 주세요.');
				$args['resourcekey'] = $key;
			}
			return ['type' => 'drive', 'preview' => 'https://drive.google.com/file/d/' . $id . '/preview' . ($key !== '' ? '?resourcekey=' . rawurlencode($key) : ''), 'src' => 'https://drive.usercontent.google.com/download?' . http_build_query($args, '', '&', PHP_QUERY_RFC3986)];
		}
        if (in_array($host, ['freesound.org','www.freesound.org'], true))
        {
            if (!preg_match('~^/(?:people/[^/]+/sounds/|s/|embed/sound/iframe/)([1-9][0-9]{0,11})(?:/(?:simple/(?:small|medium|large)/?)?)?$~D', $path, $match)) throw new \InvalidArgumentException('프리사운드 사운드 링크를 확인해 주세요.');
            return ['type'=>'freesound','id'=>$match[1],'src'=>'https://freesound.org/embed/sound/iframe/'.$match[1].'/simple/large/'];
        }
        if (in_array($host,['soundcloud.com','www.soundcloud.com','m.soundcloud.com','api.soundcloud.com'],true))
        {
            $valid=$host==='api.soundcloud.com' ? preg_match('~^/tracks/[1-9][0-9]*/?$~D',$path) : preg_match('~^/[A-Za-z0-9_-]+/(?:sets/)?[A-Za-z0-9_-]+(?:/s-[A-Za-z0-9]+)?/?$~D',$path);
            if(!$valid)throw new \InvalidArgumentException('사운드클라우드 곡 또는 재생목록의 전체 주소를 입력해 주세요.');
            return ['type'=>'soundcloud','src'=>$url];
        }
        if(in_array($host,['on.soundcloud.com','soundcloud.app.goo.gl'],true))throw new \InvalidArgumentException('단축 주소 대신 사운드클라우드 곡 페이지의 전체 주소를 입력해 주세요.');
		return ['type' => 'direct', 'src' => $url];
	}

	public static function forViewer(object $row, bool $admin): array
	{
		$url = (string)($row->media_url ?? '');
		$locked = ($row->media_public ?? 'N') !== 'Y';
		if ($url === '' || ($locked && !$admin)) return ['type' => 'none', 'playable' => false, 'locked' => true];
		try {
            $source=self::parse($url);
            if($source['type']==='freesound')$source['resolve']=getNotEncodedUrl('','module','map_archive','act','dispMap_archiveAudio','map_srl',$row->module_srl,'record_id',$row->record_id);
            return array_merge($source,['playable'=>true,'locked'=>$locked]);
        }
		catch (\InvalidArgumentException $e) { return ['type' => 'none', 'playable' => false, 'locked' => true]; }
	}
}
