# 개발 가이드

이 가이드에서는 `tag-ontology` 모노레포를 로컬에서 빌드, 테스트 및 개발하는 방법을 안내합니다. PR 규칙과 npm OIDC 배포 절차는 [CONTRIBUTING.md](../../CONTRIBUTING.md)를 참고하세요.

## 사전 요구 사항

- **Node.js:** `22.18.0` 이상 (단위 테스트에서 네이티브 TypeScript 타입 스트리핑 사용)
- **npm:** `10` 이상

## 워크스페이스 구조 및 계층 경계

이 저장소는 두 개의 배포 패키지로 구성된 npm 워크스페이스입니다.

| 패키지 | 경로 | 계층 규칙 |
| --- | --- | --- |
| `tag-ontology` | `packages/tag-ontology` | `cli → vault → core` 및 `view → core`. `src/core`와 `src/view`에는 Node, Obsidian, VS Code, DOM import가 전혀 없어야 합니다. |
| `@tag-ontology/ui` | `packages/ui` | `tag-ontology/view`와 DOM API에만 의존하며, Node, Obsidian, VS Code import가 없어야 합니다. |

`npm run lint`가 모든 계층 경계를 강제하며, `npm run typecheck`가 `tag-ontology`에서 DOM 타입을 차단합니다.

## 환경 설정 및 검증

```sh
git clone https://github.com/tag-ontology/tag-ontology.git
cd tag-ontology
npm ci
npm run build
```

전체 검증 스위트를 실행하세요(Node 22.18.0 및 24의 CI 구성과 동일합니다).

```sh
npm run lint            # ESLint + layer boundary rules (0 errors)
npm run typecheck       # TypeScript checks across both packages
npm test                # Native Node unit tests across both packages
npm run build           # Compile dist/ and copy UI styles
npm run check:package   # Pack & verify real npm tarballs (publint + attw)
```

로컬 CLI를 임의의 볼트에 직접 실행하려면 다음과 같이 입력합니다.

```sh
node packages/tag-ontology/dist/cli/main.js check --root /path/to/vault --json
```

## 형제 에디터 저장소에서 미배포 변경 사항 테스트하기

코어 규칙, 뷰 모델, UI 렌더러 변경 사항은 항상 `tag-ontology`에 먼저 반영됩니다. 배포 전 로컬 체크아웃을 형제 에디터 저장소(`obsidian-tag-ontology` 또는 `vscode-tag-ontology`)에서 시험하려면 다음 명령을 실행하세요.

```sh
npm run build
cd ../obsidian-tag-ontology
npm link ../tag-ontology/packages/tag-ontology ../tag-ontology/packages/ui --no-save
```

테스트가 끝나면 에디터 저장소에서 `npm ci`를 실행해 고정된 배포 버전으로 되돌리세요. 로컬 링크를 가리키는 lockfile은 절대 커밋하지 마세요.

## 규격 문서 동기화 유지

- CLI 명령어, 플래그, JSON 출력 필드, 종료 코드를 변경할 때는 같은 PR에서 [`docs/cli.md`](../cli.md)도 함께 업데이트해야 합니다.
- 사용자에게 보이는 변경 사항은 해당 패키지의 변경 이력(`packages/tag-ontology/CHANGELOG.md` 또는 `packages/ui/CHANGELOG.md`)의 `## Unreleased` 아래에 기록하세요.
- 릴리스 태깅(`tag-ontology-X.Y.Z`, `tag-ontology-ui-X.Y.Z`)과 npm Trusted Publishing 절차는 [CONTRIBUTING.md](../../CONTRIBUTING.md#releasing-to-npm)를 따르세요.
