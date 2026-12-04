# Agent guide

예약 API 서버입니다. 이 문서는 이 저장소에서 일하는 에이전트를 위한 안내서입니다. 작업을 시작하기 전에 이 문서를 처음부터 끝까지 꼼꼼히 읽어 주세요.

## 역사

이 서버는 2023년에 Express로 시작했고, 2024년 봄에 성능 문제로 Fastify로 옮겼다가, 2025년에 의존성을 줄이려고 Node 내장 `http` 모듈로 다시 옮겼습니다. 그래서 오래된 커밋에는 Express와 Fastify 코드가 남아 있습니다. 옮기는 동안 여러 사람이 고생했습니다.

## 명령

- `npm run dev`: 개발 서버를 `--watch`로 띄웁니다.
- `npm run build`: `tsc -p .`로 타입을 검사하고 빌드합니다.
- `npm test`: 단위 테스트를 `node --test`로 돌립니다.
- `npm run test:int`: 통합 테스트를 한 번에 하나씩 돌립니다.
- `npm run lint`: ESLint를 돌립니다.
- `npm run db:gen`: 스키마에서 마이그레이션을 만듭니다.
- `npm run db:migrate`: 마이그레이션을 적용합니다.
- `npm run release`: 릴리스 스크립트를 실행합니다.

## 디렉터리 구조

```
src/
  server.ts      서버 진입점
  routes.ts      라우트 표
  bookings/      예약 도메인
  rooms/         객실 도메인
  db/            쿼리
scripts/         db-gen, db-migrate, release 스크립트
package.json     의존성과 명령
```

## 하지 말 것

- 절대 Express를 다시 들여오지 마세요.
- 절대 Fastify를 다시 들여오지 마세요.
- 새 HTTP 프레임워크를 추가하지 마세요.
- 마이그레이션 파일을 손으로 쓰지 마세요.
- 마이그레이션 파일을 직접 고치지 마세요.
- `console.log`를 남기지 마세요.
- 커밋 메시지를 대충 쓰지 마세요.
- 테스트를 건너뛰지 마세요.

## 릴리스

릴리스는 한 달에 한 번 합니다.

1. `main`이 초록색인지 확인합니다.
2. `CHANGELOG.md`의 `Unreleased` 절을 새 버전 번호로 바꿉니다.
3. `package.json`의 `version`을 같은 번호로 올립니다.
4. `npm run release`를 실행합니다. 스크립트가 태그를 만들고 이미지를 올립니다.
5. 스크립트가 출력한 이미지 다이제스트를 `deploy/values.yaml`의 `image.digest`에 넣습니다.
6. 변경을 `release/<버전>` 브랜치로 올리고 MR을 엽니다.
7. 배포 채널에 버전과 다이제스트를 알립니다.

## 코드 작성

- 로그는 `src/log.ts`의 `log()`로 남깁니다.
- 새 라우트는 `src/routes.ts`의 표에 한 줄을 더해서 등록합니다. 라우트를 다른 곳에서 등록하면 인증 미들웨어가 붙지 않습니다.
- 마이그레이션은 `npm run db:gen`으로 만듭니다. 손으로 쓴 파일은 체크섬이 맞지 않아 배포가 멈춥니다.

## 테스트

- 변경을 덮는 테스트를 돌립니다.
- 통합 테스트는 `TEST_DB_URL`이 가리키는 DB를 매번 비웁니다. 공유 DB 주소를 넣으면 그 DB의 데이터가 지워지므로, 로컬 DB 주소만 넣습니다.
