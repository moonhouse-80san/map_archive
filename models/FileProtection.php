<?php
namespace Rhymix\Modules\Map_archive\Models;

class FileProtection
{
	private static array $_memo = [];

	public static function prepare(string $directory): void
	{
		if (is_link(rtrim($directory, '/\\')) || (!is_dir($directory) && !@mkdir($directory, 0755, true))) throw new \RuntimeException('사진 보호 폴더를 준비하지 못했습니다.');
		$rules = [
			'.htaccess' => "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nOrder allow,deny\nDeny from all\n</IfModule>\n",
			'web.config' => '<?xml version="1.0" encoding="UTF-8"?><configuration><system.webServer><security><authorization><clear/><add accessType="Deny" users="*"/></authorization></security></system.webServer></configuration>',
		];
		foreach ($rules as $name => $content)
		{
			$path = rtrim($directory, '/\\') . '/' . $name;
			if (is_link($path)) throw new \RuntimeException('사진 보호 설정의 경로를 확인해 주세요.');
			if (file_exists($path)) continue;
			$handle = @fopen($path, 'x');
			if (!$handle)
			{
				if (is_file($path) && !is_link($path)) continue;
				throw new \RuntimeException('사진 보호 설정을 저장하지 못했습니다.');
			}
			try { if (fwrite($handle, $content) !== strlen($content)) throw new \RuntimeException('사진 보호 설정을 저장하지 못했습니다.'); }
			finally { fclose($handle); }
		}
	}

	public static function status(bool $refresh = false): array
	{
		$result = [];
		foreach (static::_targets() as $key => $target) $result[$key] = static::_state($target, $refresh, $refresh);
		return $result;
	}

	public static function requireProtected(string $key = 'photos'): void
	{
		$target = static::_targets()[$key] ?? null;
		if (!$target) throw new \InvalidArgumentException('사진 보호 경로를 확인해 주세요.');
		$state = static::_state($target, false, true);
		if ($state['status'] !== 'protected') throw new \InvalidArgumentException('사진 직접 접근 보호를 확인하지 못해 새 사진 저장을 중단했습니다. 지도 설정의 사진 보호에서 진단과 서버 설정을 확인해 주세요.');
	}

	protected static function _targets(): array
	{
		$result = ['photos' => ['name' => '사진 원본과 썸네일', 'path' => 'files/attach/map_archive/']];
		if (is_dir(\RX_BASEDIR . 'files/map_archive_migration/')) $result['migration'] = ['name' => '이전 작업 백업', 'path' => 'files/map_archive_migration/'];
		return $result;
	}

	protected static function _state(array $target, bool $refresh, bool $run): array
	{
		$base = rtrim((string)\Context::getDefaultUrl(), '/') . '/';
		$dir = \RX_BASEDIR . $target['path'];
		$signature = hash('sha256', '1.26.0:' . $base . ':' . $target['path'] . ':' . (@file_get_contents($dir . '.htaccess') ?: '') . ':' . (@file_get_contents($dir . 'web.config') ?: ''));
		$cached = self::$_memo[$signature] ?? null;
		$cache = rtrim(sys_get_temp_dir(), '/\\') . '/map-archive-protection-' . substr(hash('sha256', \RX_BASEDIR), 0, 24);
		$cacheFile = $cache . '/' . hash('sha256', $target['path']) . '.json';
		if (!$cached && !is_link($cache) && !is_link($cacheFile)) $cached = json_decode((string)@file_get_contents($cacheFile), true);
		$valid = is_array($cached) && ($cached['signature'] ?? '') === $signature && ($cached['expires'] ?? 0) > time();
		if (!$refresh && $valid) return $cached + $target;
		if (!$run) return $target + ['status' => 'unknown', 'checked' => (int)($cached['checked'] ?? 0), 'message' => '미확인 또는 진단 유효기간 만료', 'tests' => []];
		$state = ['signature' => $signature, 'checked' => time(), 'status' => 'unknown', 'message' => '보호 여부를 확인하지 못했습니다.', 'tests' => []];
		try
		{
			static::prepare($dir);
			$state = array_replace($state, static::_probe($base, $target['path']));
			$state['signature'] = hash('sha256', '1.26.0:' . $base . ':' . $target['path'] . ':' . file_get_contents($dir . '.htaccess') . ':' . file_get_contents($dir . 'web.config'));
		}
		catch (\Throwable $e) { $state['message'] = '보호 진단을 완료하지 못했습니다. 폴더 쓰기 권한과 서버 설정을 확인해 주세요.'; }
		$state['expires'] = time() + ($state['status'] === 'protected' ? 3600 : 300);
		self::$_memo[$state['signature']] = $state;
		if (!is_link($cache) && (is_dir($cache) || @mkdir($cache, 0700)) && !is_link($cacheFile))
		{
			$temp = @tempnam($cache, 'state-');
			if ($temp !== false)
			{
				@chmod($temp, 0600);
				if (@file_put_contents($temp, json_encode($state, JSON_UNESCAPED_UNICODE)) !== false) @rename($temp, $cacheFile);
				if (is_file($temp)) @unlink($temp);
			}
		}
		return $state + $target;
	}

	protected static function _probe(string $base, string $relative): array
	{
		$parts = parse_url($base);
		if (!is_array($parts) || !in_array($parts['scheme'] ?? '', ['http', 'https'], true) || empty($parts['host']) || isset($parts['user']) || isset($parts['pass']) || isset($parts['query']) || isset($parts['fragment'])) return ['status' => 'unknown', 'message' => '라이믹스 기본 URL 설정을 확인해 주세요.'];
		$control = 'modules/map_archive/assets/print.css';
		$urls = [$base];
		if ($parts['scheme'] === 'https' && !isset($parts['port'])) $urls[] = 'http://' . $parts['host'] . ($parts['path'] ?? '/');
		$deadline = microtime(true) + 12;
		foreach ($urls as $url)
		{
			$response = static::_request($url . $control, $deadline);
			if ($response['error'] || $response['code'] !== 200 || !hash_equals(hash_file('sha256', \RX_BASEDIR . $control), hash('sha256', $response['body']))) return ['status' => 'unknown', 'message' => '사이트 자체 접속 또는 공개 파일 확인에 실패했습니다. PHP cURL, TLS, 방화벽과 기본 URL을 확인해 주세요.'];
		}
		$dir = \RX_BASEDIR . $relative;
		$name = 'ma-check-' . bin2hex(random_bytes(16));
		$nested = $dir . $name;
		if (!@mkdir($nested, 0755)) throw new \RuntimeException('진단 폴더를 만들지 못했습니다.');
		$paths = [];
		$tests = [];
		$status = 'protected';
		try
		{
			foreach (['jpg', 'png', 'webp', 'json'] as $extension)
			{
				foreach ([$name . '.' . $extension, $name . '/thumb.' . $extension] as $file)
				{
					$token = 'map-archive-probe-' . bin2hex(random_bytes(24));
					$path = $dir . $file;
					$paths[] = $path;
					if (file_put_contents($path, $token, LOCK_EX) !== strlen($token)) throw new \RuntimeException('진단 파일을 만들지 못했습니다.');
					foreach ($urls as $url)
					{
						$response = static::_request($url . $relative . $file, $deadline);
						$exposed = strpos($response['body'], $token) !== false;
						$blocked = !$response['error'] && in_array($response['code'], [401, 403], true) && !$exposed;
						if ($exposed) $status = 'exposed';
						elseif (!$blocked && $status !== 'exposed') $status = 'unknown';
						$tests[] = ['type' => $extension, 'nested' => strpos($file, '/') !== false, 'scheme' => parse_url($url, PHP_URL_SCHEME), 'code' => $response['code'], 'blocked' => $blocked];
					}
				}
			}
		}
		finally
		{
			foreach ($paths as $path) if (is_file($path)) @unlink($path);
			@rmdir($nested);
		}
		return ['status' => $status, 'message' => ['protected' => '직접 접근 차단 확인 / 기존 저장 경로 사용', 'exposed' => '직접 접근 가능 / 서버 차단 설정 필요', 'unknown' => '차단을 확정할 수 없습니다. 연결 오류, 리다이렉트, 404·500 응답은 보호 성공으로 처리하지 않습니다.'][$status], 'tests' => $tests];
	}

	protected static function _request(string $url, float $deadline): array
	{
		$result = ['code' => 0, 'body' => '', 'error' => true];
		if (!function_exists('curl_init') || microtime(true) >= $deadline) return $result;
		for ($attempt = 0; $attempt < 2; $attempt++)
		{
			$remaining = (int)(($deadline - microtime(true)) * 1000);
			if ($remaining < 1) return $result;
			$handle = curl_init($url);
			$body = '';
			curl_setopt_array($handle, [CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS, CURLOPT_CONNECTTIMEOUT_MS => min(1500, $remaining), CURLOPT_TIMEOUT_MS => min(3000, $remaining), CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2, CURLOPT_USERAGENT => 'MapArchive-Protection/1.26.0', CURLOPT_HTTPHEADER => ['Cache-Control: no-cache, no-store', 'Pragma: no-cache'], CURLOPT_WRITEFUNCTION => static function ($handle, string $chunk) use (&$body): int { if (strlen($body) + strlen($chunk) > 65536) return 0; $body .= $chunk; return strlen($chunk); }]);
			$ok = curl_exec($handle);
			$result = ['code' => (int)curl_getinfo($handle, CURLINFO_HTTP_CODE), 'body' => $body, 'error' => $ok === false];
			$redirect = curl_getinfo($handle, CURLINFO_REDIRECT_URL);
			curl_close($handle);
			if ($attempt === 0 && in_array($result['code'], [301, 302, 307, 308], true) && is_string($redirect) && $redirect !== '')
			{
				$from = parse_url($url); $to = parse_url($redirect);
				if (($from['scheme'] ?? '') === 'http' && ($to['scheme'] ?? '') === 'https' && ($from['host'] ?? '') === ($to['host'] ?? '') && ($from['path'] ?? '/') === ($to['path'] ?? '/') && !isset($to['user']) && !isset($to['pass']) && !isset($to['query']) && !isset($to['fragment']) && !isset($to['port'])) { $url = $redirect; continue; }
			}
			return $result;
		}
		return $result;
	}
}
