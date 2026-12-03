# 사진 및 백업 보호

지도 아카이브 1.26.0 / 2026-11-26

## 기본 동작

사진 원본과 썸네일은 기존 `files/attach/map_archive/`에 저장합니다. 기존 사진이나 DB 경로를 변경하지 않습니다. 사진 제공 액션의 지도·기록 열람 권한 검사는 그대로 유지합니다. 이전 모듈의 저장소 이전 시 생성하는 백업은 `files/map_archive_migration/`를 보호합니다. ZIP 가져오기 임시 파일은 기존처럼 웹 경로 밖의 PHP 임시 폴더를 사용합니다.

보호 폴더가 처음 생성될 때 Apache용 `.htaccess`와 IIS용 `web.config`를 만듭니다. 이미 존재하는 설정 파일은 덮어쓰지 않습니다. 파일이 존재한다는 이유만으로 보호 성공으로 판단하지 않습니다.

관리자 → 지도 설정 → 사진 보호 → 보호 상태 진단을 실행해 주세요. 진단은 로그인 쿠키 없이 사이트의 기본 URL에 접근합니다. 공개 CSS 파일이 실제 내용과 일치하는지 확인한 뒤, 난수 내용의 JPG·PNG·WebP·JSON 파일을 폴더 루트와 임시 하위 폴더에 만들고 HTTP 요청으로 차단을 확인합니다. HTTPS 기본 URL은 같은 호스트의 HTTP도 확인합니다. 동일 경로의 HTTP→HTTPS 이동 한 번만 허용하며, 다른 호스트·페이지로의 이동은 따라가지 않습니다. 진단 파일은 마지막에 정리하며 실제 사진이나 백업 내용은 요청하지 않습니다.

- **보호 확인**: 모든 진단 요청이 401 또는 403으로 차단되었고 진단 내용이 노출되지 않았습니다.
- **차단 설정 필요**: 응답에서 진단 파일 내용이 확인되었습니다.
- **확인 필요**: 미진단, 만료, 자체 접속 실패, 404, 500, 다른 페이지 응답, TLS·cURL 오류 등입니다. 실패를 보호 성공으로 취급하지 않습니다.

보호 확인 결과는 1시간, 그 외 결과는 5분 캐시합니다. 기본 URL 또는 보호 파일 내용이 바뀌면 캐시를 재사용하지 않습니다. 새 사진 저장은 만료 시 자동 재진단하며 보호 확인 상태에서만 허용합니다. 사진이 포함된 가져오기와 구버전 사진 이전도 같은 검사를 거칩니다. 보호를 확인하지 못해도 기존 사진 조회·삭제·백업, 사진 없는 기록 등록은 이 검사로 차단하지 않습니다. 이전 작업 백업은 해당 폴더의 보호를 확인한 후에만 새로 기록합니다.

진단에는 PHP cURL 및 사이트 자체 접속이 필요합니다. TLS 검증을 끄거나 로그인 쿠키를 보내지 않습니다. 임의 URL을 입력받는 진단 기능은 제공하지 않습니다. 모든 폴더당 전체 요청 제한은 약 12초이며 진단 결과는 웹 경로 밖 PHP 임시 폴더에 저장합니다. 별도 프로세스나 시스템 패키지는 필요하지 않습니다.

## Apache / LiteSpeed 호환 공유호스팅

카페24처럼 `.htaccess`가 적용되고 보호 확인이 되는 환경은 그대로 사용합니다. 새 폴더의 기본 규칙은 다음과 같습니다. Apache 2.4 이상에서는 `Require`를, 구버전 호환 환경에서는 `Order`와 `Deny`를 사용합니다.

```apache
<IfModule mod_authz_core.c>
Require all denied
</IfModule>
<IfModule !mod_authz_core.c>
Order allow,deny
Deny from all
</IfModule>
```

`AllowOverride None`이면 `.htaccess`는 적용되지 않습니다. 서버 관리자는 해당 실제 폴더의 `<Directory>` 블록에 `Require all denied`를 적용하거나 적절한 설정 위임을 해야 합니다. 공유호스팅에서는 업체에 문의해 주세요. 기존 정상 규칙을 자동 교체하지 않습니다.

## Nginx / Nginx + Apache

Nginx는 `.htaccess`를 적용하지 않습니다. 해당 가상 호스트의 `server` 블록에 다음을 추가합니다.

```nginx
location ^~ /files/attach/map_archive/ {
    deny all;
}
location ^~ /files/map_archive_migration/ {
    deny all;
}
```

라이믹스를 하위 디렉터리에 설치했다면 `/rhymix/files/…/`처럼 실제 URL 접두어를 붙여야 합니다. `^~`는 일반 이미지 확장자 정규식 location보다 이 차단을 우선하게 합니다. 해당 가상 호스트의 다른 정확 일치·중첩 location, alias, 프록시 규칙도 함께 점검해야 합니다. 설정 검사(`nginx -t`) 후 서버 관리자가 reload하고 모듈에서 다시 진단합니다. Nginx 앞단에서 정적 파일을 제공한다면 뒷단 Apache의 차단만으로 충분하지 않습니다. 모듈은 서버 설정 파일을 자동 수정하거나 서버를 재시작하지 않습니다.

## IIS

보호 폴더에 다음 `web.config`를 생성합니다.

```xml
<configuration>
  <system.webServer>
    <security>
      <authorization>
        <clear />
        <add accessType="Deny" users="*" />
      </authorization>
    </security>
  </system.webServer>
</configuration>
```

IIS의 URL Authorization 기능 설치와 설정 위임이 필요합니다. 해당 설정이 잠겨 500 응답이 나오면 IIS 관리자가 서버 수준에서 폴더 접근을 차단하거나 위임을 조정해야 합니다. 500 응답을 보호 확인으로 인정하지 않습니다. `web.config`가 있어도 서버가 이를 무시하는 환경은 별도 설정이 필요합니다.

## CDN·프록시·별칭 도메인과 제한

CDN과 이미지 프록시, 원본 서버 별도 주소, www 이외의 별칭 도메인도 동일 경로를 차단해야 합니다. 과거 공개 캐시가 있다면 삭제하고 해당 경로를 캐시에서 제외해 주세요. 진단은 설정된 기본 URL 기준이며 모든 별칭 도메인, 중첩 하위 폴더의 별도 설정, DNS 분기, 외부 캐시를 전수 검증하지 않습니다. 서버 이전·도메인 변경 후에는 관리자 진단과 외부 비로그인 요청을 다시 확인해 주세요.

자체 접속을 방화벽이 막거나 PHP cURL이 없는 환경은 보호 확인이 안 될 수 있습니다. 호스팅 업체가 자체 접속을 허용하도록 설정한 뒤 다시 진단해 주세요. 진단 우회용 수동 '보호됨' 선택은 제공하지 않습니다. 업체가 폴더 차단도 지원하지 않는다면 이 저장 방식의 사진 기능을 안전하게 사용하기 어렵습니다. 이 버전은 공개 경로 밖으로 사진을 자동 이전하는 기능은 제공하지 않습니다.

## 참고

- [Apache .htaccess 안내](https://httpd.apache.org/docs/2.4/howto/htaccess.html)
- [Nginx 접근 제한](https://nginx.org/en/docs/http/ngx_http_access_module.html)
- [IIS URL Authorization](https://learn.microsoft.com/en-us/iis/configuration/system.webserver/security/authorization/)

## 1.26.0 수정 파일 안내

2026-11-26 SOTHEB: `models/FileProtection.php`, `controllers/FileProtection.php`, 보호 진단 화면·스타일·본 문서 신규 추가. `models/Photos.php` 보호 설정 생성 공통화와 사진 저장 전 검사, `models/StorageMigration.php` 백업 생성 전 검사, `conf/module.xml` 관리자 액션, `conf/info.xml` 버전, `views/admin/config.blade.php` 진입 링크 수정. GPL-2.0-or-later 적용.
