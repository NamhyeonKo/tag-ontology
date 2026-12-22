# 자주 묻는 질문 (FAQ)

## Tag Ontology는 벡터 RAG와 어떻게 다른가요?

벡터 RAG는 문서를 청크로 분할하고 텍스트를 임베딩해 유사도 검색을 수행하므로, 문서 단위 구조와 개념 계층이 손실됩니다. 반면 Tag Ontology는 원본 Markdown 파일을 그대로 둔 채 일반 JSON 파일에 **지도**(개념 태그, 별칭, 설명, `broader` / `related` 계층)만 인덱싱합니다. 자세한 내용은 [철학](../philosophy.md)을 참고하세요.

## Node.js 없이 브라우저나 엣지 런타임에서도 `tag-ontology`를 사용할 수 있나요?

네. 기본 진입점(`tag-ontology`)과 뷰 모델 진입점(`tag-ontology/view`)은 Node.js, 파일시스템, Obsidian, DOM 의존성이 **전혀** 없습니다. `tag-ontology/vault`와 CLI만 Node.js가 필요하며, `@tag-ontology/ui`만 브라우저 DOM을 필요로 합니다.

## `tag-ontology`가 Node.js 22.18+를 요구하는 이유는 무엇인가요?

Node 22.18+는 안정적인 ESM 상호 운용성과 워크스페이스 및 테스트 전반에서 사용하는 네이티브 TypeScript 타입 스트리핑(type stripping)을 제공하여, 런타임 의존성을 최소화할 수 있기 때문입니다(`tag-ontology`의 런타임 의존성은 프론트매터 파싱용 `yaml` 하나뿐입니다).

## `plan`과 `apply`가 직접 수정 대신 2단계 해시 검사를 사용하는 이유는 무엇인가요?

사람(Obsidian, VS Code)과 AI 에이전트(TOW, 스크립트)가 같은 사전 파일을 함께 사용하기 때문입니다. `--base sha256:...`를 요구함으로써 동시 편집 시 서로의 변경 사항을 모른 채 덮어쓰는 일을 방지합니다.

## `@tag-ontology/ui`에 `GraphHostAdapter`가 필요한 이유는 무엇인가요?

호스트(Obsidian 데스크톱/모바일, VS Code 웹뷰, 독립 웹 앱)마다 파일 열기, 툴팁·컨텍스트 메뉴 표시, 아이콘 렌더링, 테마 색상 읽기 API가 다릅니다. 호스트 바인딩을 `GraphHostAdapter` 뒤로 분리함으로써 하나의 공유 그래프 엔진이 모든 에디터에서 동일하게 동작할 수 있습니다.

## 에디터들이 `tag-ontology`와 `@tag-ontology/ui`의 정확한 버전을 고정하는 이유는 무엇인가요?

정확한 `X.Y.Z` 버전을 고정하면 결정적(deterministic) 빌드가 보장되며, 모든 규칙·뷰 모델·UI 변경 사항이 에디터에 반영되기 전에 `tag-ontology`에서 먼저 검토되고 테스트되도록 보장할 수 있습니다.
