---
title: "@types 패키지와 타입 선언 파일(Declaration File)"
publishedAt: "2026-12-30"
updatedAt: "2026-12-30T21:15:53+09:00"
canonicalPath: "/typescript/npm/typescript-types-package/"
categories:
  - "typescript"
  - "npm"
summary: "@types 패키지와 일반 스코프 패키지의 차이를 살펴보고, 타입 선언 파일이 컴파일과 런타임에서 각각 어떻게 다뤄지는지, 왜 타입을 별도 패키지로 나누는지 정리했다."
recommendedPosts:
  - title: "NPM 버전과 관리"
    href: "https://junhyunny.github.io/npm/react/dependency-version/npm-version/"
---

## 0. 들어가면서

타입스크립트 프로젝트의 `package.json`을 보면 `@types/react`, `@types/node`처럼 `@`로 시작하는 패키지가 많다. 이런 패키지에는 타입만 들어 있는 걸까? 타입만 있다면 실제로 실행되는 코드는 언제 연결되는 걸까? 애초에 왜 타입을 따로 나눠 둔 걸까? 이 글은 세 가지 질문에 대한 답을 정리한 것이다.

## 1. @로 시작하면 모두 타입 패키지일까?

그렇지 않다. `@`는 타입과 관련된 기호가 아니라 npm의 스코프(scope)를 나타낸다. 스코프는 관련 있는 패키지를 하나의 이름 아래 묶는 네임스페이스다. npm 사용자와 조직은 각자 자신의 스코프를 가지며, 권한이 있는 구성원만 그 스코프에 패키지를 추가할 수 있다.

`@types`도 수많은 스코프 중 하나다. 다만 타입 선언만 모아 두는 용도로 쓰인다는 점이 다르다.

| 구분 | `@types/패키지` | `@조직/패키지` |
| --- | --- | --- |
| 내용 | 타입 선언 파일(`.d.ts`) | 대부분 실행 코드를 포함한 일반 라이브러리 |
| 배포 주체 | DefinitelyTyped 프로젝트 | 해당 조직이나 개인 |
| 예시 | `@types/react`, `@types/node` | `@tanstack/react-query`, `@nestjs/common` |

스코프 이름만으로 타입 전용 여부를 완벽하게 구분할 수는 없다. `type-fest`나 `csstype`처럼 `@types` 스코프 밖에도 타입만 제공하는 패키지가 있다.

## 2. 타입 선언 파일

`@types` 패키지에는 어떤 코드가 들어 있을까? 시간 문자열을 밀리초로 바꾸는 `ms` 라이브러리를 예로 들어 보자. `ms` 2.1.3 버전은 자바스크립트로 작성됐고 타입 정보가 없다. 타입은 `@types/ms` 패키지가 제공한다.

```
node_modules
├── ms
│   ├── index.js       <- 실행 코드
│   └── package.json
└── @types
    └── ms
        ├── index.d.ts <- 타입 선언
        └── package.json
```

`@types/ms`의 `index.d.ts` 파일에서 주요 부분만 옮기면 다음과 같다.

```ts
declare function ms(value: number, options?: { long: boolean }): string;

declare function ms(value: ms.StringValue): number;

declare namespace ms {
    // StringValue 등 타입 선언 생략
}

export = ms;
```

함수의 매개변수와 반환 타입은 있지만 본문이 없다. `declare`는 "이런 함수가 어딘가에 존재한다"고 컴파일러에 알려 주는 키워드다. 이처럼 구현 없이 모양만 설명하는 파일을 타입 선언 파일(declaration file)이라고 한다.

## 3. 실행 코드는 언제 연결될까?

코드에서는 `@types/ms`가 아니라 `ms`를 임포트한다. 같은 이름을 두고 컴파일러와 런타임이 서로 다른 파일을 찾는다.

```
                 import ms from 'ms'
                         │
           ┌─────────────┴─────────────┐
           │                           │
     컴파일러 (tsc)              런타임 (Node.js)
           │                           │
           ▼                           ▼
 @types/ms/index.d.ts             ms/index.js
     타입 검사                     코드 실행
```

다음 코드로 직접 확인해 보자. 타입스크립트 6.0.3, Node.js 24.14.0 버전을 사용했다.

```ts
import ms from 'ms'
import type { StringValue } from 'ms'

const timeout: StringValue = '2 days'
const result: number = ms(timeout)

console.log(result)
```

### 3.1. 컴파일러가 타입을 찾는 과정

`tsc --traceResolution` 명령어를 실행하면 컴파일러가 모듈을 찾는 과정을 볼 수 있다. 일부 로그를 생략하고 경로를 줄이면 다음과 같다.

```
======== Resolving module 'ms' from './src/index.ts'. ========
...
File './node_modules/ms/index.ts' does not exist.
File './node_modules/ms/index.tsx' does not exist.
File './node_modules/ms/index.d.ts' does not exist.
Found 'package.json' at './node_modules/@types/ms/package.json'.
'package.json' has 'types' field 'index.d.ts' that references './node_modules/@types/ms/index.d.ts'.
File './node_modules/@types/ms/index.d.ts' exists - use it as a name resolution result.
```

컴파일러는 먼저 `ms` 패키지 안에서 타입을 찾는다. 타입이 없으면 같은 이름의 `@types/ms` 패키지를 확인한다. 라이브러리가 타입을 직접 제공한다면 첫 번째 단계에서 탐색이 끝나므로 `@types` 패키지가 필요 없다.

### 3.2. 컴파일 결과

컴파일된 `dist/index.js` 파일은 다음과 같다.

```js
import ms from 'ms';
const timeout = '2 days';
const result = ms(timeout);
console.log(result);
```

타입 표기와 `import type` 문은 사라지고 `import ms from 'ms'`는 그대로 남았다. 결과물 어디에도 `@types/ms`를 가리키는 코드는 없다. 이 파일을 실행하면 Node.js가 `node_modules/ms/index.js`를 불러와 `172800000`을 출력한다.

### 3.3. 패키지를 하나씩 지워 보기

두 패키지를 번갈아 지우면 역할이 더 분명하게 드러난다.

| 상태 | 컴파일 | 컴파일된 파일 실행 |
| --- | --- | --- |
| 둘 다 있음 | 성공 | 성공 |
| `@types/ms`만 삭제 | 실패 (`TS7016`) | 성공 |
| `ms`만 삭제 | 성공 | 실패 (`ERR_MODULE_NOT_FOUND`) |

`@types/ms`가 없으면 `strict` 모드에서 다음과 같은 컴파일 오류가 발생한다. 이미 컴파일된 파일을 실행하는 데는 문제가 없다.

```
error TS7016: Could not find a declaration file for module 'ms'. '.../node_modules/ms/index.js' implicitly has an 'any' type.
  Try `npm i --save-dev @types/ms` if it exists or add a new declaration (.d.ts) file containing `declare module 'ms';`
```

반대로 `ms`가 없어도 컴파일은 성공한다. 컴파일러는 타입 선언만 보고 실행 코드가 있다고 믿기 때문이다. 문제는 실행할 때 드러난다.

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'ms' imported from .../dist/index.js
```

타입 선언은 구현을 보장하지 않는다. 선언이 실제 코드와 다르면 컴파일을 통과한 코드도 런타임에 실패할 수 있다.

## 4. 왜 타입을 별도로 나눌까?

타입스크립트가 등장했을 때 npm에는 이미 자바스크립트로 작성된 라이브러리가 많았다. 모든 라이브러리를 타입스크립트로 다시 작성할 수는 없으니, 원본은 그대로 두고 타입 선언만 덧붙이는 방법이 필요했다. 이 방식에는 다음과 같은 장점이 있다.

- 라이브러리 제작자가 타입스크립트를 쓰지 않아도 다른 개발자가 타입을 작성할 수 있다. 이런 타입을 모아 관리하는 저장소가 [DefinitelyTyped][definitely-typed-link]이고, 이곳에 병합된 타입이 `@types` 스코프로 자동 배포된다.
- 타입 선언에 오류가 있을 때 원본 라이브러리를 새로 배포하지 않고 타입만 고칠 수 있다.
- 타입이 필요 없는 자바스크립트 사용자는 타입 패키지를 설치하지 않아도 된다.

단점도 있다. 원본과 타입을 관리하는 사람이 다를 수 있어 둘 사이에 차이가 생기기 쉽다. DefinitelyTyped는 `@types` 패키지의 주 버전과 부 버전을 원본 라이브러리에 맞추고, 수 버전은 독립적으로 올린다. 따라서 `@types` 패키지를 설치할 때는 원본과 주 버전, 부 버전이 맞는지 확인하는 것이 좋다.

최근에는 타입스크립트로 작성되어 타입 선언을 함께 배포하는 라이브러리도 많다. [타입스크립트 공식 문서][publishing-link]도 소스 코드에서 타입 선언을 생성한다면 패키지에 함께 넣어 배포하라고 안내한다. 라이브러리가 자체 타입을 제공하기 시작하면 DefinitelyTyped에서는 해당 타입을 제거한다.

## 5. 사용할 때 알아 둘 점

### 5.1. dependencies와 devDependencies

애플리케이션에서는 원본 라이브러리를 `dependencies`에, 타입 패키지를 `devDependencies`에 설치한다.

```bash
npm install ms
npm install --save-dev @types/ms
```

타입은 빌드할 때만 필요하므로, 빌드를 마친 뒤 운영 환경에서는 `npm ci --omit=dev` 명령어로 개발 의존성을 제외하고 설치할 수 있다. 운영 환경에서 타입스크립트 빌드까지 수행한다면 타입 패키지도 필요하다.

라이브러리를 배포할 때는 예외가 있다. 내가 배포하는 `.d.ts` 파일이 `@types/ms`의 타입을 참조한다면, 라이브러리 사용자에게도 그 타입이 필요하다. 이 경우 `@types/ms`를 `dependencies`에 넣어야 한다.

### 5.2. 스코프 패키지의 타입 이름

원본 라이브러리에 스코프가 있으면 `@types/@babel/core`처럼 스코프를 겹쳐 쓸 수 없다. 대신 `@`를 지우고 스코프와 이름을 밑줄 두 개로 잇는다. `@babel/core`의 타입 패키지는 `@types/babel__core`다.

### 5.3. 타입스크립트 6.0의 types 기본값

`@types/node`나 `@types/jest`처럼 `process`, `describe` 같은 전역 타입을 제공하는 패키지는 `tsconfig.json`의 `types` 옵션에 영향을 받는다. 5.9 버전까지는 이 옵션을 생략하면 컴파일러가 찾을 수 있는 모든 `@types` 패키지를 자동으로 포함했다. [6.0 버전][typescript-6-link]부터는 기본값이 빈 배열(`[]`)이므로 필요한 패키지를 직접 적어야 한다.

```json
{
  "compilerOptions": {
    "types": ["node", "jest"]
  }
}
```

`import ms from 'ms'`처럼 직접 임포트하는 모듈의 타입은 이 옵션과 상관없이 찾는다. 앞선 예제도 `types` 옵션 없이 컴파일했다.

## CLOSING

처음에 던진 세 가지 질문의 답을 정리하면 다음과 같다.

- `@`는 npm 스코프를 나타낸다. 그중 `@types`가 타입 선언을 모아 둔 스코프다.
- 타입 선언은 컴파일러만 사용한다. 런타임에는 원본 패키지의 자바스크립트 코드가 실행된다.
- 자바스크립트로 작성된 기존 라이브러리를 고치지 않고 타입을 제공하기 위해 별도 패키지로 나눴다.

#### TEST CODE REPOSITORY

- <https://github.com/Junhyunny/blog-in-action/tree/master/2026-12-30-typescript-types-package>

#### REFERENCE

- [TypeScript — Publishing](https://www.typescriptlang.org/docs/handbook/declaration-files/publishing.html)
- [TypeScript — Modules Reference](https://www.typescriptlang.org/docs/handbook/modules/reference.html)
- [TypeScript — TSConfig types](https://www.typescriptlang.org/tsconfig/types.html)
- [TypeScript 6.0 Release Notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-6-0.html)
- [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped)
- [npm Docs — scope](https://docs.npmjs.com/cli/v11/using-npm/scope)

[definitely-typed-link]: https://github.com/DefinitelyTyped/DefinitelyTyped
[publishing-link]: https://www.typescriptlang.org/docs/handbook/declaration-files/publishing.html
[typescript-6-link]: https://www.typescriptlang.org/docs/handbook/release-notes/typescript-6-0.html
