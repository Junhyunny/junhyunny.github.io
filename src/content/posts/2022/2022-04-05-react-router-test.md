---
title: "React Router 테스트"
publishedAt: "2022-04-05"
updatedAt: "2026-12-03T18:27:43+09:00"
canonicalPath: "/javascript/react/jest/react-router-test/"
categories:
  - "javascript"
  - "react"
  - "jest"
summary: "화면 전환을 검증하는 React Router 테스트 방법으로 실제 화면 컴포넌트, 화면 컴포넌트 스텁, useNavigate 스파이를 사용하는 방식을 비교해 정리했다."
---

## 0. 들어가면서

화면이 정상적으로 바뀌었는지 확인하는 테스트 방법을 몇 가지 정리했다. 상황에 맞고 팀원이나 페어(pair)가 동의하는 방법으로 테스트를 작성하면 좋을 것 같다.

테스트 코드를 이해하는 데 도움이 되도록 구현 코드를 먼저 살펴보자. `React Router V6`를 사용했고, 버튼을 누르면 다음 화면으로 넘어가는 간단한 기능이다.

```jsx
import './App.css'

import { useNavigate } from 'react-router-dom'

function App() {
    const navigate = useNavigate()

    const routeHandler = () => {
        navigate('/first')
    }

    return (
        <div>
            <button onClick={routeHandler}>submit</button>
        </div>
    )
}

export default App
```

## 1. 개발된 화면 컴포넌트 사용

이미 개발된 화면이 있다면 그 화면을 사용한다. 화면 전환 후 개발된 화면을 특정할 수 있는 문구가 화면에 있는지 확인한다. 이 방법은 다음과 같은 특징이 있다.

- 테스트를 위한 `MemoryRouter`가 필요하다. 없으면 다음 에러가 발생한다.
  - `Error: useNavigate() may be used only in the context of a <Router> component.`
- `FirstPage` 화면 컴포넌트의 문구가 바뀌면 테스트가 깨진다.
- 실제로 구현된 화면 컴포넌트가 없으면 테스트할 수 없다.

테스트 코드는 다음과 같다.

```jsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MemoryRouter, Route, Routes } from 'react-router-dom'
import App from './App'
import FirstPage from './FirstPage'

it('route FirstPage', () => {
    render(
        <MemoryRouter>
            <Routes>
                <Route path={'/'} element={<App />}></Route>
                <Route path={'/first'} element={<FirstPage />}></Route>
            </Routes>
        </MemoryRouter>
    )

    userEvent.click(screen.getByText('submit'))

    expect(screen.getByText('This is First Page')).toBeInTheDocument()
})
```

## 2. 화면 컴포넌트 스텁 사용

개발된 화면이 없다면 테스트를 위한 화면 컴포넌트를 스터빙(stubbing)한다. 이 방법은 다음과 같은 특징이 있다.

- 테스트를 위한 `MemoryRouter`가 필요하다. 없으면 다음 에러가 발생한다.
  - `Error: useNavigate() may be used only in the context of a <Router> component.`
- 아직 개발되지 않은 화면으로 전환하는 기능을 테스트할 때 유용하다.

테스트 코드는 다음과 같다.

```jsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MemoryRouter, Route, Routes } from 'react-router-dom'
import App from './App'

it('route FirstPage - 2', () => {
    const StubPage = jest.fn().mockImplementation(() => <div>This is stubbing page</div>)
    render(
        <MemoryRouter>
            <Routes>
                <Route path={'/'} element={<App />} />
                <Route path={'/first'} element={<StubPage />} />
            </Routes>
        </MemoryRouter>
    )

    userEvent.click(screen.getByText('submit'))

    expect(screen.getByText('This is stubbing page')).toBeInTheDocument()
})
```

## 3. navigate 스파이 사용

`react-router-dom` 모듈의 다른 기능은 모두 실제 기능을 사용하고, `useNavigate` 훅(hook)만 재정의한다. `useNavigate` 훅이 반환하는 `navigate` 함수를 `jest`가 만든 스파이로 바꾸고, 화면 전환 이벤트가 발생했을 때 `navigate` 스파이가 적절한 횟수와 경로로 호출됐는지 확인한다. 이 방법은 다음과 같은 특징이 있다.

- `useNavigate` 훅을 재정의했기 때문에 `MemoryRouter`가 필요 없다.
- 아직 개발되지 않은 화면으로 전환하는 기능을 테스트할 때 유용하다.

테스트 코드는 다음과 같다.

```jsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import App from './App'

const mockNavigate = jest.fn()
jest.mock('react-router-dom', () => ({
    ...jest.requireActual('react-router-dom'),
    useNavigate: () => mockNavigate,
}))

it('route FirstPage - 3', () => {
    render(<App />)

    userEvent.click(screen.getByText('submit'))

    expect(mockNavigate).toHaveBeenNthCalledWith(1, '/first')
})
```

#### TEST CODE REPOSITORY

- <https://github.com/Junhyunny/blog-in-action/tree/master/2022-04-05-react-router-test>
