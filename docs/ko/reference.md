# 레퍼런스: 패키지 진입점, 뷰 모델 및 CLI

이 모노레포에 포함된 두 npm 패키지(`tag-ontology` 및 `@tag-ontology/ui`)의 개요 레퍼런스입니다. 버전이 지정된 전체 CLI 명세, JSON 출력 스키마, 노트 파싱 규칙, 종료 코드는 공식 기준 문서인 [CLI 및 사전 규격](../cli.md)을 참고하세요.

## `tag-ontology` 패키지 진입점

| Import | 실행 환경 | 주요 내보내기 및 역할 |
| --- | --- | --- |
| `tag-ontology` | 순수 JS (Node, 브라우저, Workers) | `Ontology`, 사전 정규화 및 조회, `validate`, `usage`, `planChanges`, 사전 경로 탐색(`locations`), kebab-case 검사. 파일시스템 및 DOM 의존성이 없습니다. |
| `tag-ontology/vault` | Node.js `>=22.18` | `readDictionary`, `scan`, 프론트매터/본문 태그 추출, 링크 해석, `.tow/` 오버레이 읽기, 안전한 태그 재작성 헬퍼. |
| `tag-ontology/view` | 순수 JS (에디터 / 브라우저 호스트) | 계층 깊이 계산, 깊이별 색상 팔레트, 2D/3D/마인드맵/탐색기 뷰 모델 빌더, 포커스 모드 강조, 노드 크기 계산, 검색 필터, 사전 검사 섹션, 11개 언어 다국어 지원(`en`, `ko`, `ja`, `zh-CN`, `zh-TW`, `es`, `fr`, `de`, `pt-BR`, `ru`, `it`). |
| `tag-ontology` (CLI bin) | Node.js `>=22.18` | 명령어: `check`, `scan`, `usage`, `show`, `suggest`, `subset`, `plan`, `apply`. |

## `@tag-ontology/ui` 패키지 진입점

브라우저 DOM이 필요하며, `tag-ontology/view`의 모델을 렌더링합니다.

| Import | 주요 내보내기 및 역할 |
| --- | --- |
| `@tag-ontology/ui/graph2d` | `ForceGraph2DCanvas` — 모바일 터치·핀치·롱프레스를 지원하는 배칭 Canvas 2D Force, 세로 트리, 가로 트리 렌더러 |
| `@tag-ontology/ui/mindmap` | `MindMapCanvas` — 뷰포트 컬링(viewport culling)을 지원하는 대화형 가지형 마인드맵 |
| `@tag-ontology/ui/explorer` | `ExplorerGraphCanvas` — 점진적 카드 기반 온톨로지 탐색기 |
| `@tag-ontology/ui/graph3d` | `ForceGraph3DCanvas` — 깊이 안개(depth fog)와 카메라 비행 효과를 지원하는 인스턴싱 Three.js WebGL 3D Force 그래프 |
| `@tag-ontology/ui/controls` | 3개 섹션(**필터**, **표시**, **장력**)으로 구성된 `GraphControls` 설정 패널, `GraphLegend`, 태그 검색 자동 완성 |
| `@tag-ontology/ui/adapter` | `GraphHostAdapter` 인터페이스 및 공유 호스트 상태 타입 |
| `@tag-ontology/ui/styles.css` | 모든 보기와 컨트롤이 공유하는 CSS 사용자 지정 속성 스타일시트 |

## 사전 파일 자동 탐색 순서

`--dictionary`를 명시적으로 지정하지 않으면 `tag-ontology`는 루트 디렉터리 안에서 다음 순서로 사전 파일을 찾습니다.

1. `tow/tag-dictionary.json` (Obsidian 볼트; 동기화에 안전한 일반 폴더)
2. `.tow/tag-dictionary.json` (코드 저장소; 프로젝트 문서 폴더를 깔끔하게 유지)
3. `Tag-Dictionary.json` (레거시 루트 경로 폴백)

## 공식 규격 및 설계 문서

- **[CLI 및 사전 규격](../cli.md)** — 모든 CLI 하위 명령어, 플래그, JSON 출력 스키마, 검증 규칙, 노트 파싱 규칙, 종료 코드.
- **[철학](../philosophy.md)** — 핵심 철학 "텍스트가 아닌 지도를 인덱싱한다(Index the map, not the text)"와 다섯 가지 설계 원칙.
- **[설계 결정](../decisions.md)** — 아키텍처 결정, 저장소 경계, 트레이드오프.
