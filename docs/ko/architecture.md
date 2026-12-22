# 아키텍처

`tag-ontology`는 엄격한 단방향 의존성을 중심으로 설계된 2개 패키지 구성의 npm 워크스페이스입니다. 이를 통해 핵심 사전 규칙이 Node.js, 브라우저, Obsidian, VS Code, AI 에이전트 호스트 어디에서나 동일하게 동작합니다.

## 생태계 의존성 방향

```text
obsidian-tag-ontology   vscode-tag-ontology   tag-ontology-wiki (TOW)
         │                       │                      │
         ├──────────┬────────────┘                      │ (CLI --json)
         ▼          ▼                                   ▼
   @tag-ontology/ui (DOM)                         tag-ontology (CLI)
         │                                              │
         ▼                                              ▼
   tag-ontology/view ────────────────────────────► tag-ontology (core)
```

- 이 모노레포 내부의 어떤 코드도 에디터나 에이전트 호스트에 의존하지 않습니다.
- 에디터와 스킬은 배포된 `tag-ontology` 및 `@tag-ontology/ui`의 정확한 버전에 의존합니다.

## 모노레포 내부 계층

### `packages/tag-ontology` (`tag-ontology`)

```text
src/cli/*    →  src/vault/*  →  src/core/*
src/view/*   ─────────────────► src/core/*
```

- **`src/core/*` (`tag-ontology`):** 순수 온톨로지 모델(`Ontology`), SKOS 스타일 관계(`broader`, `related`, `aliases`, `facet`), 검증, 사용량 집계, 낙관적 동시성 계획(`planChanges`). Node나 DOM import가 전혀 없습니다.
- **`src/vault/*` (`tag-ontology/vault`):** Node.js 파일시스템 계층으로, 사전 파일을 읽고 Markdown 프론트매터/본문 태그/위키링크를 스캔하며 `.tow/` 오버레이 파일을 병합하고 해시 검증이 포함된 원자적 쓰기를 수행합니다.
- **`src/view/*` (`tag-ontology/view`):** 2D Force/트리, 마인드맵, 3D WebGL, 온톨로지 탐색기, 깊이별 색상 팔레트, 노드 크기 계산, 6가지 포커스 모드, 사전 검사 섹션, 11개 언어 다국어 지원(i18n)을 제공하는 순수 에디터 비종속 뷰 모델입니다.
- **`src/cli/*` (`tag-ontology` bin):** [`docs/cli.md`](../cli.md)에 문서화된 인자 파싱과 안정적인 JSON 표준 출력 및 종료 코드를 담당합니다.

### `packages/ui` (`@tag-ontology/ui`)

- `tag-ontology/view` 모델을 `./graph2d`, `./mindmap`, `./explorer`, `./graph3d`, `./controls` 전반에 걸쳐 DOM에 렌더링하며, `./adapter`(`GraphHostAdapter`)를 통해 호스트와 연결되고 CSS 사용자 지정 속성(`./styles.css`)으로 스타일을 적용합니다.
- ESLint가 모든 계층 import 규칙을 강제하며, `tsc`가 `packages/tag-ontology`에 DOM 타입이 섞이지 않도록 엄격히 차단합니다.

아키텍처 트레이드오프와 배경은 [설계 결정](../decisions.md)을 참고하세요.
