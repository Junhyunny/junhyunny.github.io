---
title: "코틀린 코루틴 중단과 재개 원리 (Kotlin Coroutine Suspension and Resumption)"
publishedAt: "2026-12-03"
updatedAt: "2026-12-03T15:44:47+09:00"
canonicalPath: "/kotlin/coroutine/asynchronous/suspension-and-resumption/"
categories:
  - "kotlin"
  - "coroutine"
  - "asynchronous"
summary: "코틀린 코루틴이 delay() 같은 중단 지점에서 멈췄다가 다른 Worker 스레드에서 재개되는 과정을 Continuation 기반 상태 머신과 변수 스필링(variable spilling)을 중심으로 정리했다."
---

## 0. 들어가면서

[지난 글](https://junhyunny.github.io/kotlin/coroutine/asynchronous/architecture/kotlin-coroutine-architecture/)에서 코틀린 코루틴의 아키텍처를 간략하게 정리했다. 이번 글에서는 코틀린 코루틴이 어떻게 로직을 중간에 중단했다가 재개할 수 있는지 다룬다.

## 1. Recapitulation

코루틴이 생성되어 실행되고, 잠시 멈췄다가(suspend) 다시 시작되는(resume) 과정을 살펴보기 전에 이전 글의 내용을 간단히 되짚어 보자. JVM 코틀린의 Dispatchers.Default 객체를 기준으로 코루틴의 전반적인 아키텍처를 먼저 돌이켜보자.

먼저 최상위에는 CoroutineScope 객체가 있다. CoroutineScope는 코루틴의 생명주기와 실행 범위를 관리한다. 내부에 CoroutineContext를 가지고 있으며, 이 CoroutineContext를 통해 코루틴의 생성, 취소, 완료를 처리한다.

```
CoroutineScope
    │
    └── coroutineContext: CoroutineContext
            │
            ├── SupervisorJob
            │
            └── Dispatchers.Default
```

CoroutineContext는 CoroutineName, SupervisorJob, CoroutineDispatcher(Dispatchers.Default), CoroutineExceptionHandler 등 코루틴 실행에 필요한 요소를 묶어 하나의 실행 환경을 구성한다.

```
CoroutineContext
    │
    ├── Job
    ├── CoroutineDispatcher
    ├── CoroutineName
    └── CoroutineExceptionHandler
```

코루틴 스코프의 launch() 메서드를 호출하면 코루틴 객체를 생성할 수 있다.

```kotlin
val job1 = scope.launch { ... }
val job2 = scope.launch { ... }
```

위 코드가 실행되면 아래 그림처럼 launch() 메서드를 호출할 때마다 새로운 StandaloneCoroutine 객체가 생성된다. StandaloneCoroutine 클래스는 Job 인터페이스의 구현체이기 때문에 그림의 Child Job과 StandaloneCoroutine은 같은 객체다.

```
CoroutineScope
    │
    └── CoroutineContext
            │
            ├── SupervisorJob
            │       │
            │       ├── Child Job #1
            │       │       └─ 구현 ─ StandaloneCoroutine #1
            │       │
            │       └── Child Job #2
            │               └─ 구현 ─ StandaloneCoroutine #2
            │
            └── Dispatchers.Default
```

각 코루틴 객체는 자신만의 컨텍스트를 가지고 있지만, Dispatchers.Default 객체는 공유해서 사용한다. 이를 통해 여러 코루틴이 같은 CoroutineScheduler, Task Queue, Worker Thread Pool을 공유한다. 덕분에 코루틴마다 스레드를 생성하지 않고, 제한된 수의 스레드로 많은 코루틴을 효율적으로 실행할 수 있다.

```
CoroutineScope
    │
    └── CoroutineContext
            ├── Job: SupervisorJob
            └── Dispatcher ────────────────┐
                                           │
StandaloneCoroutine #1                     │
    │                                      │
    └── CoroutineContext                   │
            ├── Job: 자기 자신 (#1)        │
            └── Dispatcher ────────────────┤
                                           │
StandaloneCoroutine #2                     │
    │                                      │
    └── CoroutineContext                   │
            ├── Job: 자기 자신 (#2)        │
            └── Dispatcher ────────────────┤
                                           │
                                           ▼
                                  Dispatchers.Default (Singleton)
                                           │
                                           ▼
                                  CoroutineScheduler
                                           │
                             ┌─────────────┴─────────────┐
                             │                           │
                        Global Queue                  Workers
                             │                           │
                             ├── Task A                  ├── Worker-1
                             ├── Task B                  │   └── Local Queue
                             ├── Task C                  │
                             ├── Task D                  ├── Worker-2
                             └── Task E                  │   └── Local Queue
                                                         │
                                                         └── Worker-3
                                                             └── Local Queue
```

## 2. Coroutine Execution in CoroutineScheduler

이제부터 코루틴이 실행되고, 멈췄다가 다시 실행되는 과정을 다룬다. 먼저 Dispatchers.Default 객체를 공유할 때 코루틴이 어떻게 실행되는지 살펴보자. 아래 코드는 6개의 코루틴을 생성한다.

```kotlin
val scope = CoroutineScope(
    SupervisorJob() + Dispatchers.Default
)

repeat(5) { index ->
    scope.launch {
        calculate(index)
    }
}

scope.launch {
    println("A")
    delay(1000)
    println("B")
}
```

각 코루틴의 실행 요청은 같은 Dispatcher 객체로 전달된다. CoroutineScheduler 내부에는 여러 종류의 큐가 있지만, 예시에서는 Task가 생성되어 글로벌 큐에 들어간다고 가정한다.

```
Coroutine #1 ── 실행 요청 ──┐
Coroutine #2 ── 실행 요청 ──┤
Coroutine #3 ── 실행 요청 ──┤
Coroutine #4 ── 실행 요청 ──┤
Coroutine #5 ── 실행 요청 ──┤
Coroutine #6 ── 실행 요청 ──┘
                            │
                            ▼
                    Dispatchers.Default
                            │
                            ▼
                    CoroutineScheduler
                            │
                            ▼
                    Global CPU Queue
                    ┌───────────────┐
                    │ Task #1       │
                    │ Task #2       │
                    │ Task #3       │
                    │ Task #4       │
                    │ Task #5       │
                    │ Task #6       │
                    └───────────────┘
```

CoroutineScheduler가 관리하는 Worker가 4개라면 각 Worker가 Task를 하나씩 가져가 실행한다.

```
CoroutineScheduler
    │
    ├── Global CPU Queue
    │       ├── Task #5 (대기)
    │       └── Task #6 (대기)
    │
    └── Workers
            ├── Worker-1 ── Task #1 실행 중
            ├── Worker-2 ── Task #2 실행 중
            ├── Worker-3 ── Task #3 실행 중
            └── Worker-4 ── Task #4 실행 중
```

Worker는 JVM의 Thread 클래스를 상속한 실제 스레드 객체다. **Worker 객체는 별도의 호출 스택을 갖고, 스택 프레임을 쌓으면서 실행 흐름**을 만든다.

```kotlin
internal class CoroutineScheduler {

    val workers = ResizableAtomicArray<Worker>(...)

    inner class Worker : Thread() {

        val localQueue = WorkQueue()

        override fun run() {
            runWorker()
        }
    }
}
```

Task는 Worker 스레드가 실행할 수 있도록 만든 작업 단위 객체다. Task 자체는 스레드가 아니기 때문에 스스로 실행할 수 없고, Worker 객체가 Task 내부에 정의된 run() 메서드를 호출해야 한다. Task는 실행할 코드(block)와 스케줄링에 필요한 정보(작업 제출 시간, submissionTime)를 가진 단순한 객체다.

```kotlin
abstract class Task : Runnable {

    var submissionTime: Long = 0

    abstract override fun run()
}

class TaskImpl(
    val block: Runnable
) : Task() {

    override fun run() {
        block.run()
    }
}
```

다만 CoroutineScheduler에 전달된 Runnable 객체가 이미 Task 타입이라면 별도의 TaskImpl 객체를 생성하지 않는다. CoroutineScheduler의 createTask() 메서드를 단순화하면 다음과 같다.

```kotlin
fun createTask(block: Runnable): Task {
    if (block is Task) {
        return block
    }
    return TaskImpl(block)
}
```

DispatchedContinuation과 CancellableContinuationImpl은 DispatchedTask 클래스를 상속하기 때문에 그 자체로 Task가 될 수 있다. 클래스 상속 관계는 다음과 같다.

```
Task (SchedulerTask)
    │
    ├── TaskImpl
    │
    └── DispatchedTask
          ├── DispatchedContinuation
          └── CancellableContinuationImpl
```

Worker 객체의 내부 코드를 단순화하면 다음과 같다.

1. findTask() 메서드로 Queue에서 Task 획득
2. task.run() 메서드로 작업 실행
3. findTask() 메서드로 Queue에서 다음 Task 획득
4. 종료될 때까지 반복 수행

```kotlin
class Worker : Thread() {

    override fun run() {

        while (!isTerminated) {

            val task = findTask()

            if (task != null) {
                task.run()
            } else {
                // 실행할 작업 대기
            }
        }
    }
}
```

Worker-2가 Task #2의 실행을 먼저 끝냈다고 가정해 보자. Worker-2는 findTask() 메서드로 큐에서 Task #5를 가져와 실행하고, 전체 상태는 다음과 같이 바뀐다.

```
CoroutineScheduler
    │
    ├── Global CPU Queue
    │       └── Task #6 (대기)
    │
    └── Workers
            ├── Worker-1 ── Task #1 실행 중
            ├── Worker-2 ── Task #5 실행 중
            ├── Worker-3 ── Task #3 실행 중
            └── Worker-4 ── Task #4 실행 중
```

## 3. Coroutine Suspension and Resumption

Worker-3이 Task #3의 실행을 마치고 대기 중인 Task #6을 가져와 실행하는 상황으로 코루틴의 중단과 재개 과정을 살펴보자. Task #6에 해당하는 코루틴이 delay() 함수에서 중단되었다가 다시 실행되는 과정이다.

앞서 6개의 코루틴을 만든 코드에는 다음 코드가 있었다.

```kotlin
scope.launch {
    println("A")
    delay(1000)
    println("B")
}
```

하나의 코루틴은 여러 실행 구간으로 나뉘어 실행될 수 있다. 그렇다면 컴파일러는 delay(1000) 같은 중단 지점을 기준으로 코루틴의 실행 로직을 여러 Task 객체로 분할하는 것일까? 지금부터 그 과정을 자세히 들여다보자.

위 코드는 다음과 같은 논리적인 실행 흐름을 갖는 코루틴이 된다.

```
Coroutine #6
    │
    ├── println("A")
    │
    ├── delay(1000)
    │       └── Suspend
    │
    └── println("B")
            └── Complete
```

실제 실행 흐름은 다음처럼 나눌 수 있다.

```
Coroutine #6 (전체 생명주기)
    │
    ├── 실행 구간 #1
    │       ├── println("A")
    │       └── delay(1000)
    │               └── Suspend
    │
    ├── 중단 상태 (Worker 점유 없음)
    │
    └── 실행 구간 #2
            └── println("B")
                    └── Complete
```

위 실행 흐름은 코루틴 객체가 생성되는 순간 중단(suspend)되는 로직을 기준으로 쪼개지는 것이 아니다. 코루틴의 일시 중단과 재개는 컴파일러가 생성하는 Continuation 기반 상태 머신으로 이루어진다.

컴파일러가 위 코루틴 코드를 컴파일하면 다음과 같은 상태 머신 로직이 만들어진다. 참고로 아래 코드는 실제 디컴파일 결과의 실행 흐름을 유지하면서 가독성을 위해 단순화한 의사 코드다.

1. 최초 실행 시 label 값은 0이다.
2. println("A")를 실행한 후 label 값을 1로 변경하고 delay() 메서드를 호출한다.
3. 자기 자신(this)을 Continuation 객체로 전달한다.
4. delay() 메서드가 COROUTINE_SUSPENDED를 반환하면 invokeSuspend() 메서드도 즉시 반환한다.

```kotlin
class Coroutine6 extends SuspendLambda {

    int label = 0;

    @Override
    public Object invokeSuspend(Object result) {

        switch (label) {
            case 0:
                throwOnFailure(result);

                println("A");

                label = 1;

                if (delay(1000, this) == COROUTINE_SUSPENDED) {
                    return COROUTINE_SUSPENDED;
                }

                break;

            case 1:
                throwOnFailure(result);
                break;

            default:
                throw new IllegalStateException();
        }

        println("B");

        return Unit.INSTANCE;
    }
}
```

위 코드에서 볼 수 있듯이 `label` 변수로 코루틴의 실행 위치를 관리한다. 코틀린 컴파일러는 label 변수를 활용한 상태 머신 로직을 생성하고, 이 로직은 BaseContinuationImpl 추상 클래스에 선언된 invokeSuspend() 메서드를 오버라이딩해 구현된다.

이후 코루틴이 재개되면 같은 객체의 invokeSuspend() 메서드가 다시 호출된다. label 값이 이미 1이므로 이전에 실행한 로직을 건너뛰고 println("B")를 실행한다. 코루틴의 로직이 생성 시점에 여러 Task 객체로 분할되는 것이 아니라, 하나의 상태 머신 객체가 자신의 실행 위치를 기억하며 여러 번 호출되는 것이다. 컴파일 시점에 만들어지는 것은 상태 머신 클래스이고, Task는 런타임에 코루틴의 실행이나 재개를 Dispatcher에 요청할 때 스케줄링된다. Dispatcher를 거쳐 실행되는 경우를 정리하면 다음과 같다.

```
컴파일 시점
    └── 상태 머신 클래스 생성
          ├── label
          ├── 지역 변수 저장 필드
          └── invokeSuspend()

런타임
    ├── 최초 실행 요청
    │     └── DispatchedContinuation (Task)
    │
    └── delay() 이후 재개 요청
          └── CancellableContinuationImpl (Task)
```

물론 모든 실행과 재개가 Dispatcher에 제출되는 것은 아니다. Dispatcher에 작업을 제출하지 않고 현재 스레드에서 바로 실행하거나, 실제로 중단되지 않고 실행을 이어가는 경우도 있다.

label 값이 0인 상태에서 실행을 시작하면 delay() 함수를 호출하는데, 이때 무슨 일이 일어날까?

delay() 함수는 내부적으로 suspendCancellableCoroutine() 함수를 호출한다. 이 과정에서 별도의 CancellableContinuationImpl 객체가 생성되고, 이 객체는 처음 생성된 상태 머신 객체를 간접적으로 참조한다. 따라서 CancellableContinuationImpl 객체 하나만 참조해도 다음 정보에 접근할 수 있다.

- 코루틴의 실행 위치와 중단 이후 필요한 지역 변수
- 코루틴의 실행 로직인 invokeSuspend()
- 코루틴을 다시 실행할 Dispatcher
- 코루틴의 생명주기를 관리하는 Job

```
CancellableContinuationImpl (신규 생성)
    │
    └── delegate
          └── DispatchedContinuation (기존 객체)
                ├── dispatcher: Dispatchers.Default
                └── continuation
                      └── Coroutine6 (기존 객체)
                            ├── label = 1
                            └── completion
                                  └── StandaloneCoroutine
```

그다음 위에서 생성한 CancellableContinuationImpl 객체를 참조하는 DelayedResumeTask 객체를 DefaultExecutor에 등록한다. DefaultExecutor는 CoroutineScheduler와 별개로 전용 스레드 하나에서 동작하는 이벤트 루프를 가진 싱글톤 객체다. 일반적인 Kotlin/JVM 환경에서 **Dispatchers.Default를 사용하면 DefaultExecutor가 지연 작업을 관리**한다. DefaultExecutor는 DelayedResumeTask 객체를 실행 예정 시간 순으로 정렬하는 지연 작업 큐(DelayedTaskQueue)에 저장한다.

```
Worker-3
    └── Task #6
          └── delay(1000)
                │
                ▼
DefaultExecutor
    └── DelayedTaskQueue
          └── DelayedResumeTask
                ├── nanoTime (실행 예정 시간)
                └── cont
                      └── CancellableContinuationImpl
                            └── DispatchedContinuation
                                  └── Coroutine6
                                        ├── label = 1
                                        └── completion
                                              └── StandaloneCoroutine
```

지연 작업 등록이 끝나고 실제로 중단되면 delay() 함수는 COROUTINE_SUSPENDED를 반환한다. 코루틴 객체의 invokeSuspend() 메서드도 COROUTINE_SUSPENDED 값을 반환한다. 이 값이 반환되면 Worker는 다른 Task를 실행할 수 있다. Coroutine #6이 중단되어 있는 동안 다른 코루틴의 실행 요청이 들어와 Global CPU Queue에 Task #7과 Task #8이 추가되었다고 가정한다.

```
CoroutineScheduler
    ├── Global CPU Queue
    │     ├── Task #7
    │     └── Task #8
    │
    └── Workers
          ├── Worker-1 ── Task #1
          ├── Worker-2 ── Task #5
          ├── Worker-3 ── findTask()
          └── Worker-4 ── Task #4

DefaultExecutor
    └── DelayedTaskQueue
          └── DelayedResumeTask #6 (1000ms)
                └── CancellableContinuationImpl
```

Worker-3이 Task #7을 실행하는 동안 DefaultExecutor에 등록된 지연 작업의 실행 예정 시간이 도래했다고 가정해 보자.

```
CoroutineScheduler
    ├── Global CPU Queue
    │     └── Task #8
    │
    └── Workers
          ├── Worker-1 ── Task #1
          ├── Worker-2 ── Task #5
          ├── Worker-3 ── Task #7
          └── Worker-4 ── Task #4

DefaultExecutor
    └── DelayedTaskQueue
          └── DelayedResumeTask #6 (시간 경과 대기)
                └── CancellableContinuationImpl
```

DefaultExecutor는 DelayedResumeTask를 실행해 Coroutine #6의 Continuation 객체에 재개를 요청한다. 이 과정에서 Dispatcher를 통해 코루틴을 재개하기 위한 Task가 CoroutineScheduler의 Global CPU Queue에 등록된다.

```
DefaultExecutor Thread
    └── DelayedResumeTask #6.run()
          └── CancellableContinuationImpl
                └── 재개 요청
                      │
                      ▼
                Dispatchers.Default
                      │
                      ▼
CoroutineScheduler
    ├── Global CPU Queue
    │     ├── Task #8
    │     └── Task #6'(CancellableContinuationImpl) ◄── 재개 Task 등록
    │
    └── Workers
          ├── Worker-1 ── Task #1
          ├── Worker-2 ── Task #5
          ├── Worker-3 ── Task #7
          └── Worker-4 ── Task #4
```

delay() 함수의 중단(suspend)과 재개(resume)는 DefaultExecutor가 처리하지만, HTTP 통신이나 데이터베이스 처리 같은 다른 비동기 로직은 해당 라이브러리가 관련 작업을 처리한다.

```
┌────────────────────── 작업 관리 계층 ──────────────────────┐

   DefaultExecutor       OkHttp         Reactor       JDBC
          │                 │              │            │
   DelayedResumeTask     Callback      Subscriber    Query
          │                 │              │            │
          │                 │              │            │
└─────────┼─────────────────┼──────────────┼────────────┼────┘
          │                 │              │            │
          ▼                 ▼              ▼            ▼
┌───────────────────── 코루틴 재개 계층 ─────────────────────┐

   Cancellable       Cancellable     Cancellable   withContext
   ContinuationImpl  ContinuationImpl ContinuationImpl  (IO)
          │                 │              │            │
          ▼                 ▼              ▼            ▼
   Dispatched        Dispatched      Dispatched    Dispatched
   Continuation      Continuation    Continuation  Coroutine
          │                 │              │            │
└─────────┼─────────────────┼──────────────┼────────────┼────┘
          │                 │              │            │
          └─────────────────┴──────┬───────┴────────────┘
                                   │
                                   ▼
┌───────────────── 코루틴 실행 및 상태 관리 계층 ─────────────┐

                            SuspendLambda
                            ├── label
                            ├── 지역 변수
                            └── invokeSuspend()

└───────────────────────────────────────────────────────────┘
```

단, JDBC와 같은 블로킹 API는 자체적으로 코루틴의 중단과 재개를 지원하지 않는다. withContext(Dispatchers.IO)를 사용하면 호출한 코루틴의 실행을 중단하고 블로킹 작업을 IO Dispatcher에 위임할 수 있다. 다만 delay()와 달리 데이터베이스의 응답을 기다리는 동안 해당 작업을 실행하는 Worker 스레드는 계속 점유된다.

```
delay() / Retrofit
    └── 작업 결과 대기
          └── Worker 점유하지 않음

JDBC + withContext(IO)
    └── DB 쿼리 결과 대기
          └── IO Worker 점유
```

## 4. Preserving Local Variables Across Suspension

지금까지 봤듯이 코루틴의 실행 로직은 컴파일러에 의해 중단과 재개가 가능한 상태 머신으로 변환된다. 런타임에서는 각 실행 및 재개 요청이 Task 단위로 스케줄링되며, 여러 Worker 스레드에 걸쳐 실행될 수 있다. 일반 객체는 힙(heap) 영역에 저장되므로 참조가 이어질 것 같지만, 스코프 안의 지역 변수는 스레드의 스택에 의존한다. 그렇다면 데이터는 어떻게 다음 Task로 이어질까?

컴파일러는 중단 지점(suspension point) 이후에도 지역 변수의 값이 필요한지 판단한다. 이를 **Liveness Analysis(활성 변수 분석)**라고 한다. 다음 코드를 예로 들어 보자.

```kotlin
launch {
    val a = getA()
    val b = getB()
    val c = getC()

    println(a)

    delay(1000) // 중단 지점 #1

    println(b)

    delay(1000) // 중단 지점 #2

    println(c)
}
```

컴파일러는 각 중단 지점을 기준으로 어떤 변수의 값을 보존해야 하는지 분석한다.

| 지역 변수 | 중단 지점 #1 | 중단 지점 #2 |
| --- | --- | --- |
| a | 보존 불필요 | 보존 불필요 |
| b | 보존 필요 | 보존 불필요 |
| c | 보존 필요 | 보존 필요 |

위 판단을 기준으로 컴파일한 결과를 단순화하면 다음과 같다. 실제 디컴파일 결과가 아닌 설명을 위한 의사 코드이며, 필드의 이름과 재사용 방식은 컴파일러의 최적화에 따라 달라질 수 있다. getA(), getB(), getC()는 Int 타입을 반환한다고 가정한다.

- 첫 번째 중단 지점에서는 이후 실행에 필요한 b, c 변수의 값을 객체의 멤버 변수에 저장한다.
- 두 번째 중단 지점에서는 b가 더 이상 필요하지 않으므로 c의 값만 보존한다.
- 이 과정에서 기존 멤버 변수인 I$0을 재사용할 수도 있다.

```
class Coroutine6 extends SuspendLambda {

    int label = 0;

    int I$0; // b 저장
    int I$1; // c 저장

    Object invokeSuspend(Object result) {
        switch (label) {
            case 0:
                int a = getA();
                int b = getB();
                int c = getC();

                println(a);

                I$0 = b;
                I$1 = c;
                label = 1;

                if (delay(1000, this) == COROUTINE_SUSPENDED)
                    return COROUTINE_SUSPENDED;

            case 1:
                int restoredB = I$0;
                int restoredC = I$1;

                println(restoredB);

                I$0 = restoredC;
                label = 2;

                if (delay(1000, this) == COROUTINE_SUSPENDED)
                    return COROUTINE_SUSPENDED;

            case 2:
                int finalC = I$0;

                println(finalC);

                return Unit.INSTANCE;

            default:
                throw new IllegalStateException();
        }
    }
}
```

이처럼 중단 이후에도 필요한 지역 변수의 값을 상태 머신 객체의 필드에 저장하는 것을 `변수 스필링(Variable Spilling)`이라고 한다. 이제 중단과 재개 시점의 메모리 구조를 들여다보자. a = 10, b = 20, c = 30이고, 재개할 때마다 다른 Worker가 코루틴을 실행한다고 가정한다.

첫 번째 중단 직전(label = 1)의 메모리 구조는 다음과 같다.

```
 Worker-3 Stack                 Heap
┌───────────────────┐       ┌───────────────────┐
│ invokeSuspend()   │       │ Coroutine6        │
│                   │       │                   │
│ a = 10            │       │ label = 1         │
│ b = 20 ───────────┼──────►│ I$0 = 20          │
│ c = 30 ───────────┼──────►│ I$1 = 30          │
└───────────────────┘       └───────────────────┘
```

첫 번째 중단 이후 Worker-3의 스택 메모리는 다른 Task를 실행하는 데 사용되고, 코루틴의 진행 상태는 코루틴 객체 내부에 저장된다.

```
 Worker-3 Stack                 Heap
┌───────────────────┐       ┌───────────────────┐
│                   │       │ Coroutine6        │
│ (other Task)      │       │                   │
│                   │       │ label = 1         │
│                   │       │ I$0 = 20          │
│                   │       │ I$1 = 30          │
└───────────────────┘       └───────────────────┘
```

첫 번째 재개(label = 1)가 시작되면 코루틴 객체의 멤버 변수에서 값을 읽어 사용한다.

```
 Worker-1 Stack                 Heap
┌───────────────────┐       ┌───────────────────┐
│ invokeSuspend()   │       │ Coroutine6        │
│                   │       │                   │
│ b = 20 ◄──────────┼───────│ I$0 = 20          │
│ c = 30 ◄──────────┼───────│ I$1 = 30          │
│                   │       │ label = 1         │
│ println(b)        │       │                   │
└───────────────────┘       └───────────────────┘
```

두 번째 중단 직전(label = 2)에는 c 변수의 값을 다시 코루틴 객체의 멤버 변수에 저장한다.

```
 Worker-1 Stack                 Heap
┌───────────────────┐       ┌───────────────────┐
│ invokeSuspend()   │       │ Coroutine6        │
│                   │       │                   │
│ c = 30 ───────────┼──────►│ I$0 = 30          │
│                   │       │ I$1 = 30 (unused) │
│                   │       │ label = 2         │
└───────────────────┘       └───────────────────┘
```

두 번째로 중단되면 Worker-1의 스택 메모리는 다른 Task를 실행하는 데 사용되고, 코루틴의 진행 상태는 여전히 코루틴 객체 내부에 남아 있다.

```
 Worker-1 Stack                 Heap
┌───────────────────┐       ┌───────────────────┐
│                   │       │ Coroutine6        │
│ (other Task)      │       │                   │
│                   │       │ I$0 = 30          │
│                   │       │ I$1 = 30 (unused) │
│                   │       │ label = 2         │
└───────────────────┘       └───────────────────┘
```

두 번째 재개(label = 2)가 시작되면 Worker-4 스레드의 스택 메모리에 필요한 값이 올라가고, 코루틴의 작업이 이어서 진행된다.

```
 Worker-4 Stack                 Heap
┌───────────────────┐       ┌───────────────────┐
│ invokeSuspend()   │       │ Coroutine6        │
│                   │       │                   │
│ c = 30 ◄──────────┼───────│ I$0 = 30          │
│                   │       │ I$1 = 30 (unused) │
│ println(c)        │       │ label = 2         │
└───────────────────┘       └───────────────────┘
```

이처럼 코루틴은 중단될 때마다 이후 실행에 필요한 지역 변수의 값을 힙 메모리에 존재하는 상태 머신 객체에 저장한다. 이후 어떤 Worker에서 재개되더라도 동일한 객체에 접근하여 지역 변수의 값을 복원할 수 있다.

#### REFERENCE

- <https://kotlinlang.org/docs/coroutines-guide.html>
- <https://kotlinlang.org/spec/asynchronous-programming-with-coroutines.html>
- <https://github.com/Kotlin/kotlinx.coroutines/blob/master/kotlinx-coroutines-core/common/src/Builders.common.kt>
- <https://github.com/Kotlin/kotlinx.coroutines/blob/master/kotlinx-coroutines-core/jvm/src/scheduling/CoroutineScheduler.kt>
- <https://github.com/Kotlin/kotlinx.coroutines/blob/master/kotlinx-coroutines-core/jvm/src/scheduling/Tasks.kt>
- <https://github.com/Kotlin/kotlinx.coroutines/blob/master/kotlinx-coroutines-core/jvm/src/scheduling/Dispatcher.kt>
- <https://github.com/Kotlin/kotlinx.coroutines/blob/master/kotlinx-coroutines-core/common/src/CancellableContinuation.kt>
- <https://github.com/Kotlin/kotlinx.coroutines/blob/master/kotlinx-coroutines-core/common/src/CancellableContinuationImpl.kt>
- <https://github.com/Kotlin/kotlinx.coroutines/blob/master/kotlinx-coroutines-core/common/src/Delay.kt>
- <https://github.com/Kotlin/kotlinx.coroutines/blob/master/kotlinx-coroutines-core/common/src/internal/DispatchedContinuation.kt>
- <https://github.com/Kotlin/kotlinx.coroutines/blob/master/kotlinx-coroutines-core/common/src/internal/DispatchedTask.kt>
- <https://github.com/Kotlin/kotlinx.coroutines/blob/master/kotlinx-coroutines-core/common/src/EventLoop.common.kt>
- <https://github.com/Kotlin/kotlinx.coroutines/blob/master/kotlinx-coroutines-core/jvm/src/DefaultExecutor.kt>
- <https://github.com/JetBrains/kotlin/blob/master/libraries/stdlib/jvm/src/kotlin/coroutines/jvm/internal/ContinuationImpl.kt>
- <https://github.com/JetBrains/kotlin/blob/master/compiler/backend/src/org/jetbrains/kotlin/codegen/coroutines/CoroutineTransformerMethodVisitor.kt>
- <https://github.com/square/retrofit/blob/trunk/retrofit/src/main/java/retrofit2/KotlinExtensions.kt>