---
title: "이벤트 캡처와 버블링(Event Capture and Bubbling)"
publishedAt: "2022-03-20"
updatedAt: "2026-12-03T17:49:05+09:00"
canonicalPath: "/information/javascript/event-bubbling-capturing/"
categories:
  - "information"
  - "javascript"
summary: "표준 DOM 이벤트 흐름의 세 단계와 이벤트 버블링, 캡처 동작을 event.target, currentTarget, stopPropagation 예제와 함께 정리했다."
---

## 0. 들어가면서

프론트엔드로 커리어를 시작한 개발자에게는 기본적인 개념이다. 최근 웹 프론트엔드를 공부하면서 배운 이벤트 캡처(capture)와 버블링(bubbling)을 정리했다.

## 1. 이벤트 흐름 단계

표준 DOM 이벤트 흐름은 3가지 단계로 이뤄진다.

1. 캡처 단계(capture phase) - 이벤트가 하위 엘리먼트(element)로 전파되는 단계
2. 타겟 단계(target phase) - 이벤트가 실제 타겟 엘리먼트에 전달되는 단계
3. 버블링 단계(bubbling phase) - 이벤트가 상위 엘리먼트로 전파되는 단계

<div align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/event-bubbling-capturing-01.png" width="100%" class="image__border">
</div>
<center>https://www.w3.org/TR/DOM-Level-3-Events/</center>

## 2. 이벤트 버블링

일반적으로 등록된 이벤트는 버블링 단계에서 실행된다. 버블링은 이벤트가 발생한 가장 아래 엘리먼트에서 시작해 부모 엘리먼트로 거슬러 올라간다. 최상단 `window` 객체를 만날 때까지 이 과정이 반복된다. 과정을 정리하면 다음과 같다.

- 어떤 엘리먼트에서 이벤트가 발생한다.
  - 캡처 단계를 거쳐 이벤트가 발생한 엘리먼트까지 탐색한다.
  - 이벤트가 발생한 엘리먼트에 등록된 핸들러(handler)가 동작한다.
- 이어서 부모 엘리먼트의 핸들러가 동작한다.
- 가장 최상단의 엘리먼트를 만날 때까지 이 과정이 반복된다.

간단한 예시로 확인해 보자.

- `a` 블록을 클릭한다.
  - `a` > `paragraph` > `div` 순으로 클릭 이벤트 핸들러가 동작한다.
- `paragraph` 블록을 클릭한다.
  - `paragraph` > `div` 순으로 클릭 이벤트 핸들러가 동작한다.

<iframe class="codepen" src="https://codepen.io/Junhyunny/embed/BaJKgKM?default-tab=html,result" title="Event Bubbling" loading="lazy" allowfullscreen></iframe>
<p><a href="https://codepen.io/Junhyunny/pen/BaJKgKM/">CodePen에서 예제 열기</a></p>

### 2.1. event.target과 event.currentTarget

이벤트 버블링이 발생할 때 부모 엘리먼트의 이벤트 핸들러는 `event` 객체로 이벤트가 어디서 발생했는지 알 수 있다. 이벤트를 시작한 엘리먼트를 타겟(target)이라고 하며, `event.target` 참조로 접근할 수 있다. 현재 이벤트를 처리하는 엘리먼트는 `event.currentTarget` 참조로 접근할 수 있다. 정리하면 다음과 같다.

- `event.target`은 이벤트가 발생한 엘리먼트다.
- `event.currentTarget`은 현재 이벤트를 처리하고 있는 엘리먼트다.
  - `event.currentTarget`은 이벤트 핸들러 안에서 `this` 키워드와 같다.

간단한 이벤트 핸들러로 확인해 보자.

- `div` 엘리먼트에 이벤트를 등록한다.
- 각 엘리먼트를 클릭한다.
- 알럿(alert) 창으로 `target` 객체와 `currentTarget` 객체를 확인할 수 있다.

<iframe class="codepen" src="https://codepen.io/Junhyunny/embed/bGapPPV?default-tab=js,result" title="target and currentTarget" loading="lazy" allowfullscreen></iframe>
<p><a href="https://codepen.io/Junhyunny/pen/bGapPPV/">CodePen에서 예제 열기</a></p>

### 2.2. stopPropagation 함수

`stopPropagation` 함수를 사용하면 버블링으로 이벤트가 부모 엘리먼트에 전달되는 것을 막을 수 있다. 현재 단계에서 이벤트 버블링을 중단하는 것과 같다. 버블링 차단은 유용하지만, 다음 사항을 주의해야 한다.

- 반드시 멈춰야 하는 상황이 아니라면 버블링을 차단하지 않는 것이 좋다.
- `stopPropagation` 함수로 이벤트 버블링이 중단된 구역은 죽은 영역(dead zone)이 된다.

간단한 예시 코드로 `stopPropagation` 함수의 동작을 살펴보자.

- `paragraph` 엘리먼트의 클릭 이벤트 핸들러에서 `stopPropagation` 함수를 호출한다.
- `a` 엘리먼트에서 발생한 클릭 이벤트가 `div` 엘리먼트까지 전달되지 않는다.

<iframe class="codepen" src="https://codepen.io/Junhyunny/embed/jOYqgLw?default-tab=html,result" title="stopPropagation function" loading="lazy" allowfullscreen></iframe>
<p><a href="https://codepen.io/Junhyunny/pen/jOYqgLw/">CodePen에서 예제 열기</a></p>

## 3. 이벤트 캡처

캡처 단계는 이벤트 버블링과 반대로 부모에서 이벤트가 발생한 타겟까지 내려가며 탐색하는 방식이다. 캡처 단계에서 핸들러를 실행하려면 이벤트를 등록할 때 별도 인자를 함께 전달해야 한다.

```js
// capture 옵션을 true로 설정
element.addEventListener('click', eventHandler, {capture: true})

// 단순 true 전달
element.addEventListener('click', eventHandler, true)
```

예시 코드로 부모 엘리먼트에서 자식 엘리먼트까지 이벤트가 전파되는 과정을 살펴보자.

- 자식 엘리먼트를 클릭하면 부모 엘리먼트의 이벤트 핸들러부터 실행된다.
  - `a` 엘리먼트를 클릭하면 `div` > `paragraph` > `a` 순으로 클릭 이벤트 핸들러가 동작한다.
  - `paragraph` 엘리먼트를 클릭하면 `div` > `paragraph` 순으로 클릭 이벤트 핸들러가 동작한다.

<iframe class="codepen" src="https://codepen.io/Junhyunny/embed/MWryNrV?default-tab=js,result" title="Event Capturing" loading="lazy" allowfullscreen></iframe>
<p><a href="https://codepen.io/Junhyunny/pen/MWryNrV/">CodePen에서 예제 열기</a></p>

#### REFERENCE

- <https://www.w3.org/TR/DOM-Level-3-Events/>
- <https://ko.javascript.info/bubbling-and-capturing>
- <https://joshua1988.github.io/web-development/javascript/event-propagation-delegation/>
