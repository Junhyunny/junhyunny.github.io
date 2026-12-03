---
title: "useEffect 훅 클린업(clean-up) 이벤트 리스너 제거 테스트하기"
publishedAt: "2022-03-27"
updatedAt: "2026-12-03T17:37:18+09:00"
canonicalPath: "/javascript/react/jest/how-to-test-clean-up/"
categories:
  - "javascript"
  - "react"
  - "jest"
summary: "useEffect 훅의 클린업 함수에서 이벤트 리스너가 제거되는지 확인하기 위해 이벤트 등록, 제거 로직을 별도 모듈로 분리하고 테스트 더블로 검증하는 방법을 정리했다."
recommendedPosts:
  - title: "리액트(React) useEffect 훅과 클린업(clean-up) 함수"
    href: "https://junhyunny.github.io/javascript/react/jest/react-use-effect-and-clean-up/"
  - title: "테스트 더블(Test Double)"
    href: "https://junhyunny.github.io/test/test-driven-development/test-double/"
---

## 0. 들어가면서

이 글은 리액트(React) `useEffect` 훅(hook)의 클린업(clean-up) 함수에서 이벤트 리스너(event listener)를 제거하는지 테스트하는 방법을 정리했다.

## 1. 문제 상황

[리액트(React) useEffect 훅과 클린업(clean-up) 함수][react-use-effect-and-clean-up-link] 글에서 다룬 예제를 다시 사용한다. 예시 코드에 대한 설명이 필요하다면 이전 글을 참고하길 바란다. 필자는 `useEffect` 훅에서 등록한 이벤트를 잘 해제했는지 확인하는 단위 테스트를 만들고 싶었다. 클린업 함수에서 등록한 이벤트를 해제하지 않으면 메모리 누수가 발생할 수 있기 때문이다. 예제 코드는 다음 순서로 동작한다.

1. 클릭 이벤트를 등록한다.
2. 클릭 이벤트를 해제한다.

```jsx
import { useEffect, useState } from "react";

function CustomButton(props) {
  const clickHandler = () => {
    console.log(`this click handler is added when count is ${props.count}`);
  };

  useEffect(() => {
    window.addEventListener("click", clickHandler); // 1
    return () => {
      window.removeEventListener("click", clickHandler); // 2
    };
  }, []);

  return <button onClick={props.onClick}>Custom Click me</button>;
}

function App() {
  const [count, setCount] = useState(0);

  const increaseCount = () => {
    setCount(count + 1);
  };

  return (
    <div>
      <p>You clicked {count} times</p>
      {count % 2 === 0 && <button onClick={increaseCount}>Click me</button>}
      {count % 2 === 1 && (
        <CustomButton onClick={increaseCount} count={count} />
      )}
    </div>
  );
}

export default App;
```

새로운 이벤트 리스너를 등록하고 제거하는 일은 `window` 객체의 책임이다. 단위 테스트에서 `window` 객체를 테스트 더블(test double)로 대체하고 싶지만, 쉽지 않다. 어떻게 처리하면 좋을까?

## 2. 문제 해결

테스트 코드를 작성할 때 테스트를 어렵게 만드는 객체(혹은 모듈)는 내가 다룰 수 있는 객체로 바꾸면 된다. 자바(Java)에서 테스트를 어렵게 만드는 요소 중 하나인 시간을 스텁(stub)으로 만들기 위해 제공자(provider) 객체를 만드는 것이 좋은 예다. 나는 이벤트 등록과 제거를 위한 `event-listeners` 모듈을 만들고 이를 테스트 더블로 사용했다. `event-listeners` 모듈은 다음과 같다.

```js
export const addClickEvent = (eventListener) => {
  window.addEventListener("click", eventListener);
};

export const removeClickEvent = (eventListener) => {
  window.removeEventListener("click", eventListener);
};
```

`CustomButton` 컴포넌트를 별도로 분리한 뒤 테스트한다. 테스트 코드는 다음 순서로 작성했다.

1. `event-listeners` 모듈에서 제공하는 이벤트 리스너 등록, 삭제 함수를 테스트 더블로 만든다.
2. 컴포넌트를 언마운트(unmount)한다.
3. 다음 내용을 확인한다.
  - 각 테스트 더블이 예상한 파라미터로 호출됐는지 확인한다.
  - 두 테스트 더블에 전달된 인자가 같은 함수 객체인지 확인한다. 이벤트 리스너를 추가할 때와 삭제할 때 같은 함수 객체가 아니면 제대로 삭제되지 않으므로 이를 확인해야 한다.

```jsx
import { render } from "@testing-library/react";

import * as eventListeners from "../utils/event-listeners";
import CustomButton from "./CustomButton";

describe("CustomButton", () => {
  it("when unmount custom button then remove event listener call", () => {
    const spyAddClickEvent = jest.spyOn(eventListeners, "addClickEvent"); // 1
    const spyRemoveClickEvent = jest.spyOn(eventListeners, "removeClickEvent");
    const { unmount } = render(<CustomButton />);

    unmount(); // 2

    expect(spyAddClickEvent).toHaveBeenNthCalledWith(1, expect.any(Function)); // 3
    expect(spyRemoveClickEvent).toHaveBeenCalledTimes(1, expect.any(Function));
    const addClickEventArg = spyAddClickEvent.mock.calls[0][0];
    const removeClickEventArg = spyRemoveClickEvent.mock.calls[0][0];
    expect(addClickEventArg).toEqual(removeClickEventArg);
  });
});
```

`event-listeners` 모듈로 클릭 이벤트 리스너를 등록, 삭제하도록 `CustomButton` 컴포넌트를 다음과 같이 변경한다.

```jsx
import { useEffect } from "react";
import { addClickEvent, removeClickEvent } from "../utils/event-listeners";

function CustomButton(props) {
  const clickHandler = () => {
    console.log(`this click handler is added when count is ${props.count}`);
  };

  useEffect(() => {
    addClickEvent(clickHandler);
    return () => {
      removeClickEvent(clickHandler);
    };
  }, []);

  return <button onClick={props.onClick}>Custom Click me</button>;
}

export default CustomButton;
```

#### TEST CODE REPOSITORY

- <https://github.com/Junhyunny/blog-in-action/tree/master/2022-03-27-how-to-test-clean-up>

#### REFERENCE

- <https://testing-library.com/docs/react-testing-library/api/#unmount>
- <https://jestjs.io/docs/mock-functions#mock-property>
- <https://stackoverflow.com/questions/41939511/how-can-i-get-the-arguments-called-in-jest-mock-function>
- <https://stackoverflow.com/questions/52337116/loose-match-one-value-in-jest-tohavebeencalledwith>

[react-use-effect-and-clean-up-link]: https://junhyunny.github.io/javascript/react/jest/react-use-effect-and-clean-up/
