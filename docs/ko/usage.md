# 사용 가이드

이 가이드에서는 `tag-ontology` CLI, JavaScript/TypeScript 라이브러리, `@tag-ontology/ui` 브라우저 그래프 보기의 주요 워크플로를 다룹니다.

설치 방법은 [설치 가이드](installation.md), 전체 패키지 내보내기(export) 목록은 [레퍼런스](reference.md), 정확한 CLI 플래그·JSON 스키마·종료 코드는 [CLI 및 사전 규격](../cli.md)을 참고하세요.

## 1. CLI 워크플로

### 볼트 검증 및 태그 사용량 조회

```sh
# Validate dictionary syntax, relations, and note tag usage
npx tag-ontology check --root /path/to/vault --json

# Count direct and rolled-up note usage per tag
npx tag-ontology usage --root /path/to/vault --json

# Inspect a concept and all notes matching it (including descendants)
npx tag-ontology show machine-learning --notes --root /path/to/vault --json

# Find candidate tags for a query or note
npx tag-ontology suggest "neural networks" --root /path/to/vault --json
```

### 안전한 2단계 사전 편집 (`plan` → `apply`)

편집 시 낙관적 동시성 제어(optimistic concurrency)를 사용하므로 외부 변경 사항을 덮어쓰지 않으며, Markdown 노트 파일도 절대 수정하지 않습니다.

```sh
# 1. Preview changes and capture the current dictionary hash
npx tag-ontology plan changes.json --root /path/to/vault --json

# 2. Apply only if the file hash still matches
npx tag-ontology apply changes.json --root /path/to/vault --base sha256:... --json
```

## 2. 코어 라이브러리 (`tag-ontology` 및 `tag-ontology/vault`)

### 순수 인메모리 온톨로지 모델 (Node / DOM 의존성 없음)

```ts
import { Ontology, validate } from 'tag-ontology';

const dictionary = {
  ai: { description: 'Artificial intelligence', broader: [] },
  'machine-learning': { description: 'Learning from data', broader: ['ai'] },
  dropout: { description: 'Regularization by randomly zeroing activations', broader: ['machine-learning'] },
};

const issues = validate(dictionary, { names: 'kebab' });
const model = new Ontology(dictionary, [
  { path: 'Notes/Dropout.md', tags: ['dropout'] },
]);

console.log(issues); // []
console.log(model.notesFor('ai', true)); // ['Notes/Dropout.md'] (includes descendants)
```

### 로컬 볼트 읽기 및 스캔 (Node.js)

```ts
import { readDictionary, scan } from 'tag-ontology/vault';

const { dictionary } = await readDictionary('/path/to/vault');
const snapshot = await scan('/path/to/vault');
console.log(Object.keys(dictionary).length, snapshot.notes.length);
```

## 3. 공유 그래프 보기 임베드 (`@tag-ontology/ui`)

`@tag-ontology/ui`는 `tag-ontology/view`가 생성한 뷰 모델을 렌더링합니다. 호스트별 상호작용(노트 열기, 툴팁, 컨텍스트 메뉴, 아이콘, CSS 테마 변수 등)을 위해 `GraphHostAdapter`를 전달하세요.

```ts
import { ForceGraph2DCanvas } from '@tag-ontology/ui/graph2d';
import '@tag-ontology/ui/styles.css';

const graph = new ForceGraph2DCanvas(container, adapter, {
  onClickTag: (tag, double) => { /* select or expand/collapse */ },
  onOpenNote: path => { /* open the note in your host */ },
});

graph.update({ model, base, settings, state });
// When unmounting:
graph.destroy();
```

### 엄격한 CSP 환경 (예: VS Code 웹뷰)

`@tag-ontology/ui` 자체 코드는 `<style>` 태그를 주입하거나 `new Function`을 사용하지 않으며, 모든 색상은 CSS 변수에서 가져옵니다. 엄격한 콘텐츠 보안 정책(CSP) 환경용으로 번들링할 때는 빌드 시점에 `force-graph`와 `cytoscape`의 런타임 `styleInject` 호출을 제거하세요(예시는 [vscode-tag-ontology의 `esbuild.config.mjs`](https://github.com/tag-ontology/vscode-tag-ontology/blob/main/esbuild.config.mjs) 참고).
