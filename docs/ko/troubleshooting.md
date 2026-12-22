# 문제 해결 가이드

`tag-ontology`(CLI 및 라이브러리) 또는 `@tag-ontology/ui`를 사용할 때 자주 발생하는 오류와 해결 방법을 정리했습니다. 정확한 CLI 종료 코드와 JSON 필드는 [CLI 및 사전 규격](../cli.md)을 참고하세요.

## Node.js 버전 또는 ESM Import 오류

- **증상:** `SyntaxError`, 지원되지 않는 엔진(unsupported engine) 경고, 또는 `ERR_REQUIRE_ESM` 발생.
- **원인:** `tag-ontology`와 `@tag-ontology/ui`는 **Node.js `22.18.0` 이상**을 요구하며 순수 ESM(`"type": "module"`)으로 배포됩니다.
- **해결 방법:**
  1. Node.js를 `22.18+`(또는 Node `24`)로 업그레이드하세요.
  2. CommonJS 프로젝트에서는 `require()` 대신 `const core = await import('tag-ontology');`로 패키지를 불러오세요.

## `apply`가 종료 코드 `3`(오래된 기준 해시)으로 실패함

- **증상:** `npx tag-ontology apply … --base sha256:…`가 종료 코드 `3`으로 종료되고 파일을 수정하지 않습니다.
- **원인:** `plan`을 실행한 뒤 `apply`를 실행하기 사이에 디스크의 사전 파일이 변경되었습니다.
- **해결 방법:** `npx tag-ontology plan changes.json --root /path/to/vault --json`을 다시 실행해 갱신된 변경 사항과 최신 SHA-256 해시를 확인한 뒤, 새 `--base` 값으로 `apply`를 다시 실행하세요.

## `check` 또는 `apply --strict`가 종료 코드 `1`로 실패함

- **원인:** 사전에 검증 오류(`broader` 순환 참조, 존재하지 않는 대상 참조, 중복 별칭 등)가 있거나 `--strict` 옵션 사용 시 경고가 발생했습니다.
- **해결 방법:** `npx tag-ontology check --root /path/to/vault --json`을 실행해 각 항목의 `code`, `severity`, `tag` 필드를 확인하세요. 전체 이슈 코드 목록은 [CLI 및 사전 규격](../cli.md)을 참고하세요.

## `--tags-file` 오버레이 키가 누락된 것으로 보고됨

- **원인:** 오버레이 키는 상대 경로의 대소문자를 정확히 구분하여 일치시킵니다. 선행 `./`는 제거되지만 `..` 경로 세그먼트나 대소문자 불일치는 누락으로 표시됩니다.
- **해결 방법:** 오버레이 JSON 키가 디스크의 실제 상대 파일 경로 및 대소문자와 정확히 일치하는지 확인하세요.

## `@tag-ontology/ui` 번들링 시 엄격한 CSP 위반 발생

- **증상:** 브라우저 또는 웹뷰의 CSP가 `force-graph` 또는 `cytoscape` 내부의 인라인 `<style>` 요소를 차단합니다.
- **원인:** `@tag-ontology/ui` 자체는 `<style>` 태그를 주입하거나 `new Function`을 사용하지 않지만, 상위 그래프 의존성에 `styleInject` 헬퍼가 포함되어 있을 수 있습니다.
- **해결 방법:** 번들링 시 런타임 `styleInject` 호출을 제거하고 `@tag-ontology/ui/styles.css`를 정적 스타일시트로 로드하세요([vscode-tag-ontology의 `esbuild.config.mjs`](https://github.com/tag-ontology/vscode-tag-ontology/blob/main/esbuild.config.mjs) 참고).
