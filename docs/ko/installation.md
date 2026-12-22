# 설치 가이드

이 가이드에서는 `tag-ontology` 코어 라이브러리 및 CLI와 공유 브라우저 그래프 엔진인 `@tag-ontology/ui`를 설치하는 방법을 안내합니다.

## 요구 사항

- **Node.js:** `22.18.0` 이상
- **모듈 형식:** 순수 ESM (`"type": "module"`). CommonJS 프로젝트에서는 동적 `import('tag-ontology')`를 통해 라이브러리를 불러올 수 있습니다.
- **출처 증명(Provenance):** 두 패키지 모두 [npm provenance](https://docs.npmjs.com/generating-provenance-statements)와 함께 npm에 배포됩니다.

## 1. 설치 없이 CLI 실행하기 (`npx`)

일회성 볼트 검사나 조회는 `npx`로 바로 실행할 수 있습니다.

```sh
npx tag-ontology check --root /path/to/vault --json
```

CI나 에이전트 스크립트에서 정확한 버전을 고정하려면 다음과 같이 실행하세요.

```sh
npx --yes tag-ontology@0.7.0 check --root /path/to/vault --json
```

## 2. 프로젝트 의존성으로 설치하기

### 코어 라이브러리 및 CLI (`tag-ontology`)

```sh
npm install tag-ontology
```

### 공유 브라우저 그래프 엔진 (`@tag-ontology/ui`)

웹 앱, Obsidian 플러그인 또는 VS Code 웹뷰에 2D, 트리, 마인드맵, 3D, 온톨로지 탐색기 보기를 임베드할 때 `@tag-ontology/ui`를 설치합니다(DOM 환경 필요).

```sh
npm install @tag-ontology/ui
```

## 3. 전역 CLI 설치

```sh
npm install -g tag-ontology
tag-ontology --version
```

## 업데이트

```sh
# Local project dependencies
npm install tag-ontology@latest @tag-ontology/ui@latest

# Global CLI
npm install -g tag-ontology@latest
```

## 설치 확인

Node 버전과 CLI 출력을 확인하세요.

```sh
node --version
npx tag-ontology --version
npx tag-ontology check --root /path/to/vault --json
```

라이브러리, UI, CLI 워크플로는 [사용 가이드](usage.md)를, 정확한 명령어와 종료 코드 규격은 [CLI 및 사전 규격](../cli.md)을 참고하세요.
