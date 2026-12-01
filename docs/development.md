# NARU 개발 기준

팀 공유에 필요한 코드, 문서, 디자인 원본을 PR에 포함합니다. 공유할 항목에서 제외가 필요하면 이유와 영향을 먼저 설명하고 팀의 동의를 받습니다. 비밀정보는 환경변수 등 승인된 공유 수단을 사용합니다.

## 저장소 구조

- `frontend/src/app/`은 페이지 구성과 공통 스타일을 담당합니다.
- `frontend/src/scenes/`은 3D 장면, 조명, 카메라 조작을 담당합니다.
- `frontend/public/models/`은 팀이 추가하는 GLB 파일을 제공합니다.
- `backend/src/main/java/kr/naru/`의 `api`는 HTTP 요청과 응답을 처리하고, `config`는 애플리케이션 설정을 관리합니다.
- `.github/`에는 팀 PR 템플릿을 둡니다.

공용 UI, 기능, 훅, 서비스 디렉터리는 해당 코드가 생길 때 추가합니다.

## 팀 개발

- 작업 브랜치에서 기능별로 변경하고 PR에 검증 명령과 실행 결과를 남깁니다. `main` 대상 PR과 `main` 업데이트에서는 GitHub Actions가 프론트 설치·빌드·린트·포맷 검사와 백엔드 Gradle 테스트·빌드를 수행합니다.
- 프론트엔드는 TypeScript strict 모드와 함수형 컴포넌트를 사용합니다. 컴포넌트는 PascalCase, 변수와 함수는 camelCase, 고정 상수는 UPPER_SNAKE_CASE를 사용합니다. 포맷은 `npm run format`으로 맞춥니다.
- 팀원은 `npm ci`로 `frontend/package-lock.json`에 고정된 의존성 트리를 설치합니다. 의존성을 변경할 때는 `package.json`과 잠금 파일을 함께 커밋합니다.
- 비밀값은 IntelliJ 실행 구성 또는 셸 환경변수로 주입합니다. 브라우저에 노출되는 `VITE_*` 변수에는 공개 값만 넣습니다.
- 현재 Health API는 로그인과 DB 연결 없이 사용할 수 있습니다. MySQL 개발 연결은 선택형으로 구성합니다. 공개 소원패 목록 알림은 Spring WebSocket을 사용합니다. 공간별 개발 WebSocket은 입장·이동 이벤트를 처리합니다.

## 서비스 범위

초기 목표는 동일한 맵을 사용하는 독립 공간 2개를 운영하고, 공간당 최대 30명이 참여하는 것입니다. 확장 목표는 공간 10개와 동시 접속 300명입니다. 체험은 종울리기, 소원패, 운세뽑기와 온천이며 무료 이용과 선택형 자율 후원을 계획합니다.

## 소원 목록

`GET /api/wishes/page?author=<브라우저 작성자 키>`는 다른 방문자의 공개 소원을 최신순 30건까지 반환합니다. 응답의 `items`가 목록이고, 이전 소원이 더 있으면 `nextCursor`가 문자열로 주어집니다. 다음 요청에는 같은 `author`와 `cursor=<nextCursor>`를 보냅니다. 마지막 페이지의 커서는 `null`이며, 유효하지 않은 커서는 HTTP 400을 반환합니다. `GET /api/wishes`는 기존 배열 응답을 유지합니다.

최신 목록은 같은 출처의 `/api/wishes/ws`에 연결합니다. 새 소원이 등록되면 서버가 본문이나 작성자 정보 없이 `wish-created` 신호를 보내고, 브라우저가 기존 REST 페이지를 다시 조회합니다. 연결이 끊기면 재연결을 시도하며 연결 전에만 8초 간격으로 조회합니다. 재연결 직후 최신 페이지를 받아 끊긴 동안의 소원을 확인합니다. REST 조회가 일시 실패하면 8초 후 다시 시도합니다.

‘더 보기’를 누르면 실시간 구독을 잠시 중지하고 읽던 목록에 이전 항목을 추가합니다. ‘최신 소원’을 누르거나 팝업을 다시 열면 최신 페이지 조회와 구독을 재개합니다. 정적 빌드를 제공하는 환경에서는 같은 출처의 `/api`를 Spring Boot에 전달하고 `/api/wishes/ws`의 WebSocket 업그레이드를 허용합니다.

## Docker 개발 환경

`compose.yaml`은 Vite와 Spring Boot를 실행합니다. Vite는 컨테이너 내부에서 `http://backend:8080`으로 API를 전달합니다. 프론트엔드 소스 수정은 Vite가 반영합니다. npm 의존성, Vite 설정, Java 코드를 변경한 뒤에는 `docker compose up --build -d --wait`로 반영합니다.

### 휴대폰에서 열기

Git 루트에서 `cp .env.example .env`로 로컬 설정을 준비하고, 휴대폰과 개발 PC를 같은 Wi‑Fi에 연결합니다. `.env`의 `FRONTEND_BIND_ADDRESS`를 `0.0.0.0`으로 바꾸고 `docker compose up -d --wait`를 실행합니다. 휴대폰에서 `http://<개발-PC의-LAN-IP>:5173`을 엽니다. 호스트 포트를 바꿨다면 해당 포트를 사용합니다.

### MySQL을 함께 실행하기

루트 `.env`에 `DB_PASSWORD`와 `MYSQL_ROOT_PASSWORD`를 각각 설정한 뒤 실행합니다.

```sh
docker compose -f compose.yaml -f compose.mysql.yaml up --build -d --wait
docker compose -f compose.yaml -f compose.mysql.yaml ps
```

MySQL은 사용자 계정으로 `SELECT 1`을 실행할 수 있을 때 준비 상태가 됩니다. 백엔드는 그 이후 시작하며, `mysql` Spring 프로필에서 JDBC로 `SELECT 1`을 실행합니다. 성공하면 백엔드 로그에 `MySQL JDBC connection verified`가 표시됩니다. DB는 Compose 내부 네트워크에서 접근하고 데이터는 `mysql-data` 볼륨에 저장합니다. MySQL 이미지는 새 데이터 볼륨을 처음 초기화할 때 계정과 비밀번호를 적용합니다. MySQL 연결만 켠 경우 소원 API는 기본 메모리 저장소를 사용합니다. 영속 저장은 다음 절의 별도 프로필로 켭니다.

중지할 때 구성 파일을 동일하게 지정합니다.

```sh
docker compose -f compose.yaml -f compose.mysql.yaml down
```


## 소원패 MySQL 저장

기본 Compose와 `mysql` 프로필은 기존 개발 환경처럼 메모리 소원 저장소를 사용합니다. MySQL에 소원을 저장하려면 적용이 승인된 빈 개발 DB에 [초기 스키마](../backend/db/migrations/V001__lantern_persistence.sql)를 한 번 적용한 뒤, 루트 `.env`에서 `NARU_MYSQL_PROFILES=mysql,wish-persistence`로 설정하고 MySQL Compose를 실행합니다. 애플리케이션은 SQL을 자동 실행하지 않습니다.

```sh
docker compose -f compose.yaml -f compose.mysql.yaml up --build -d --wait
```

공간에 입장한 사용자의 소원은 배정 공간에 기록됩니다. 연결이 없는 경우 기본 1번 공간에 기록됩니다. 목록은 전체 공개 소원 중 본인의 글을 제외하고, 페이지당 최대 30건을 반환합니다. 화면과 API 모두 유니코드 코드 포인트 기준 200자를 허용합니다. 등록·조회 응답의 `id`는 문자열이고, `createdAt`은 UTC 시각입니다.

MySQL에는 현재 브라우저 작성자 키의 SHA-256 해시를 저장합니다. 이 값은 목록에서 자신의 글을 제외하기 위한 임시 연결 키입니다. 세션 행의 만료 시각은 작성 후 기본 24시간으로 기록하며, 인증이나 자동 삭제에 사용하지 않습니다. 소원 기록의 기본 만료 시각은 비어 있습니다. 메모리 저장에 남아 있던 소원은 새 DB로 이전하지 않습니다.

## 후원 UI

메인 화면 우측 상단에는 벚꽃 꽃잎 한 장 모양의 버튼만 표시합니다. 엽전 명칭과 아이콘은 사용하지 않습니다. 버튼을 클릭하거나 터치하면 모바일 세로 화면에도 맞는 후원 팝업이 열립니다. 팝업에는 교체 가능한 빈 QR 영역과 닫기 버튼을 둡니다. 제목, 설명, 하단 안내 문구는 확정 후 추가합니다.

후원은 자율이며 모든 방문자에게 동일한 기능을 제공합니다. 공식 이용 조건과 계약 여부를 확인한 뒤에 실제 QR 이미지와 제공 방식을 결정합니다. 임시 QR, 결제 API, 송금 기능은 추가하지 않습니다.

[서비스 요구사항](NARU_REQUIREMENTS.md) · [아키텍처](NARU_ARCHITECTURE.md) · [개발 계획](NARU_DEVELOPMENT_PLAN.md)


## 운세 및 멀티플레이어 확인

- 운세보기에서 8개 카테고리 중 하나를 고르고 접힌 한지를 누릅니다. 펼침이 끝나면 한 장의 한지 안에 문구가 표시되며, 닫을 때까지 읽을 수 있습니다. 모션 감소 설정에서는 바로 표시됩니다. 짧은 종이 소리는 클릭에서 한 번 합성되며 오디오가 차단돼도 운세는 열립니다. 개정 문구 검수 대상은 `backend/src/main/resources/fortunes/messages-v2.json`입니다.
- 일반 창과 시크릿 창에서 같은 개발 주소를 열고 공간 번호와 두 방문자 캐릭터를 확인합니다. 바닥을 클릭하거나 터치하면 해당 캐릭터가 이동합니다.
- 한 창에서 소원패를 걸고, 별도 브라우저에서 공개 소원패 목록이 갱신되는지 확인합니다. 공개 소원패는 공간을 가로질러 볼 수 있습니다.
- 공간 상한은 `NARU_WORLD_MAX_ROOMS`를 사용하며 기본값은 2입니다. 배포 프록시에서 `/api/world/ws`와 `/api/wishes/ws`의 WebSocket 업그레이드를 모두 전달합니다.

## 서울 날짜 기준 일일 운세

운세는 브라우저 UUID와 서버의 서울 날짜, 카테고리, 릴리스 비밀키를 사용해 결정합니다. 사용자별 결과와 UUID를 서버에 저장하지 않습니다. 브라우저는 UUID만 로컬 저장소에 보관합니다. 로컬 저장소가 차단된 환경에서는 현재 페이지가 열려 있는 동안에만 동일한 UUID를 유지합니다.

- `GET /api/fortunes/categories`는 8개 카테고리를 반환합니다.
- `GET /api/fortunes/daily?category=LOVE`는 `X-Visitor-Id`에 UUID v4를 요구하고, `category`, 서울 날짜 `date`, 등급 `grade`(`hanja`와 `name`), 한지에 표시할 `content`를 반환합니다. 잘못된 카테고리·UUID는 400, 서버 요청 상한 초과는 429, 활성 릴리스나 키가 없으면 503입니다. 일일 응답은 공유 캐시에 저장하지 않습니다.
- 운세 키는 비밀 관리 환경에서 32바이트 난수를 64자리 16진수로 표현한 `NARU_FORTUNE_KEY_V1`을 백엔드에 주입합니다. 키 없이도 기존 기능과 카테고리 목록은 실행되고 일일 조회만 503을 반환합니다. Docker는 기존 Compose에 로컬 환경 전달용 오버라이드를 추가하거나 배포 플랫폼의 비밀 주입 기능을 사용합니다.

개정판 `messages-v2.json`은 기존 8종과 유형별 수량을 유지하며 일상 장면과 실천할 행동을 담습니다. 개발용 카탈로그에는 v2만 포함됩니다. 이전 테스트에서 v1을 등록한 MySQL DB는 기존 상태가 보존되므로, DB 등록 테스트에는 별도의 개발용 DB를 사용합니다. 릴리스별 적용일·키 ID·5종 가중치와 파일 체크섬은 같은 폴더의 `releases.json`으로 관리합니다. 메시지는 ID로 정렬하고 유형과 문구는 입력을 구분해 결정합니다. 배포 인스턴스에는 같은 릴리스 목록과 같은 키를 제공해야 합니다. 게시한 릴리스의 메시지·비율·키를 수정하지 말고 서울 날짜가 바뀐 뒤 적용되도록 새 버전과 키 ID를 예약합니다.

현재 카탈로그의 등급 확률은 대길 10%, 길 20%, 중길 30%, 소길 20%, 말길 15%, 흉 5%입니다. 기존 다섯 문구 유형의 가중치를 활용하며 희망 유형만 별도의 결정적 값으로 대길과 길을 1대 2로 나눕니다. 흉은 신중함을 권하는 문구에 대응합니다. 같은 브라우저에서 같은 서울 날짜와 카테고리의 등급·본문이 유지됩니다.

MySQL 콘텐츠 등록은 승인된 DB에 [V003](../backend/db/migrations/V003__fortune_catalog.sql)을 먼저 적용하고, 기존 프로필에 `fortune-catalog`를 추가하면 백엔드 시작 시 수행합니다. 기본 실행은 번들 카탈로그를 사용합니다. 등록 프로필은 같은 버전의 데이터가 바뀌거나 누락되면 시작을 중단합니다. 조회마다 DB를 읽지 않으며 개인별 운세 테이블을 생성하지 않습니다.

### 로컬 공간 WebSocket 부하 테스트

Java와 Node.js 24가 설치된 개발 환경에서 실행합니다.

```sh
cd backend
./gradlew bootJar
cd ..
node scripts/world-load.mjs
```

스크립트는 단계마다 임의의 루프백 포트에 Spring Boot를 띄웁니다. 10개 공간을 허용하고 60명, 150명, 300명을 차례로 접속시킵니다. 각 단계에서 20초 동안 접속자당 초당 최대 두 번의 이동 요청을 보내고, 마지막 단계에서는 301번째 접속자의 대기 순번도 확인합니다. 단계가 끝나면 해당 테스트 서버를 종료합니다.

출력의 `joinMs`는 WebSocket 생성부터 입장 응답까지입니다. `movementPeerMs`는 이동 요청 전송부터 같은 공간의 다른 접속자가 캐릭터 위치 변화를 처음 관측할 때까지입니다. CPU는 논리 코어 하나를 100%로 환산한 JVM 평균 사용률이고 RSS는 1초 간격으로 표본을 뽑은 JVM 최대 상주 메모리입니다. 이 테스트는 로컬 WebSocket과 서버의 공간 관리 경로를 측정합니다. 실제 기기 렌더링, MySQL, 프록시, 외부 네트워크, 장시간 운영 성능은 각각 별도 검증이 필요합니다.

### 서버 배포용 Compose

저장소 루트의 `compose.production.yaml`은 운영용 독립 구성입니다. 프론트엔드 빌드 결과는 Caddy가 제공하며 REST API와 두 WebSocket 경로는 같은 주소에서 Spring Boot로 전달합니다. 백엔드와 MySQL은 Docker 내부 네트워크에서 연결합니다.

1. Git에서 제외되는 `.env.production`에 `NARU_SITE_ADDRESS`, `DB_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `NARU_FORTUNE_KEY_V1`을 설정합니다. DB 암호는 각각 다른 값을 사용하고, 운세 키는 `openssl rand -hex 32`로 생성해 백엔드 재시작 후에도 유지합니다.
2. 실제 도메인을 쓸 때는 사이트 주소에 도메인만 입력하고 `NARU_BIND_ADDRESS=0.0.0.0`으로 설정합니다. DNS를 서버에 연결하고 Caddy가 사용하는 TCP 80·443 포트를 허용합니다. 로컬 검증에서는 `NARU_SITE_ADDRESS=http://localhost`와 `NARU_HTTP_PORT=8088`, `NARU_HTTPS_PORT=8443`을 사용합니다.
3. `docker compose --env-file .env.production -f compose.production.yaml up -d mysql`로 DB를 준비합니다. 신규 환경에서는 적용이 승인된 빈 DB에 [소원 저장 스키마](../backend/db/migrations/V001__lantern_persistence.sql)를 먼저 적용합니다. 이 구성은 SQL을 자동 실행하지 않습니다.
4. `docker compose --env-file .env.production -f compose.production.yaml up -d --build --wait`를 실행합니다. 팀원용 주소에서 화면, 운세, 소원패 저장과 다른 브라우저의 실시간 갱신, 같은 공간의 이동을 확인합니다. `/api/health`의 응답은 API 프로세스 상태 확인에 사용합니다.
5. 공개 전에 MySQL 백업을 서버 밖에 보관하고 복원을 검증합니다. 첫 검증은 기본 2개 공간에서 진행하며, 실제 동시접속 상한은 HTTPS·WSS 경로를 쓴 별도 부하 측정으로 결정합니다.
