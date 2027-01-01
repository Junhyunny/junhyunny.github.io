---
title: "코틀린의 Nothing과 바텀 타입(Bottom Type)"
publishedAt: "2026-12-30"
updatedAt: "2026-12-30T23:46:20+09:00"
canonicalPath: "/kotlin/kotlin-nothing-bottom-type/"
categories:
  - "kotlin"
summary: "코틀린의 Nothing이 모든 타입의 하위 타입인 이유를 탑 타입, 바텀 타입 개념으로 살펴보고, 공변성과 함께 emptyList()와 API 응답 결과 타입 설계에 어떻게 활용되는지 정리했다."
recommendedPosts:
  - title: "코틀린 제네릭의 타입 프로젝션(Type Projection)"
    href: "https://junhyunny.github.io/kotlin/kotlin-generic-type-projection/"
  - title: "코틀린 제네릭의 선언 지점 변성(Declaration-site Variance)"
    href: "https://junhyunny.github.io/kotlin/kotlin-generic-declaration-site-variance/"
  - title: "자바 제네릭의 공변성(Covariance)과 반공변성(Contravariance)"
    href: "https://junhyunny.github.io/java/java-generic-covariance-and-contravariance/"
---

## 0. 들어가면서

[이전 글][kotlin-generic-type-projection-link]에서 값이 없는 상태를 `LoadState<Nothing>`으로 표현하는 예제와, 스타 프로젝션의 쓰기 타입이 `in Nothing`으로 해석된다는 내용을 다뤘다. 두 곳 모두 "Nothing은 모든 타입의 하위 타입"이라는 사실을 전제로 했지만, 왜 그런지는 설명하지 않았다.

이번 글에서는 타입 시스템의 탑 타입(top type)과 바텀 타입(bottom type) 개념으로 `Nothing`을 살펴보고, `Nothing`이 공변성과 만나면 어떤 설계가 가능한지 정리했다. Java 제네릭에서 시작한 변성 시리즈의 마지막 글이다.

예제에서는 이전 글과 같은 클래스 관계를 사용한다.

```kotlin
open class Animal

class Dog : Animal()

class Cat : Animal()
```

## 1. 탑 타입과 바텀 타입

### 1.1. 값의 집합으로 바라본 타입

Dog가 Animal의 하위 타입이라는 관계는 `Dog <: Animal`로 표기한다. 이 관계는 타입을 "그 타입이 가질 수 있는 값의 집합"으로 생각하면 이해하기 쉽다. 모든 Dog 객체는 Animal로 취급할 수 있으므로, Dog의 값 집합은 Animal의 값 집합에 포함된다.

```
┌───────────── Animal ─────────────┐
│                                  │
│   ┌─────────┐      ┌─────────┐   │
│   │   Dog   │      │   Cat   │   │
│   └─────────┘      └─────────┘   │
│                                  │
└──────────────────────────────────┘
```

이 관점을 양쪽 끝까지 밀고 가면 두 가지 특별한 타입을 떠올릴 수 있다. 하나는 모든 값을 포함하는 타입이고, 다른 하나는 아무 값도 포함하지 않는 타입이다. 타입 이론에서는 전자를 탑 타입(⊤), 후자를 바텀 타입(⊥)이라고 한다.

### 1.2. 탑 타입: Any?

탑 타입은 모든 타입의 상위 타입이다. 코틀린의 탑 타입은 `Any`가 아니라 `Any?`다. `Any`는 null을 허용하지 않는 타입들의 상위 타입이므로 null을 담을 수 없다.

```kotlin
val text: Any? = "Hello"
val animal: Any? = Dog()
val empty: Any? = null // OK

val notNull: Any = null // 컴파일 오류
```

### 1.3. 바텀 타입: Nothing

바텀 타입은 반대로 모든 타입의 하위 타입이다. 코틀린에서는 `Nothing`이 바텀 타입이다. 값이 하나도 없는 타입이 어떻게 모든 타입의 하위 타입이 될 수 있을까?

값의 집합으로 표현하면 `Nothing`은 공집합이다. 공집합은 모든 집합의 부분집합이므로, `Nothing`의 값 집합은 String, Int, Animal 등 어떤 타입의 값 집합에도 포함된다.

```
∅ ⊆ String의 값 집합    →    Nothing <: String
∅ ⊆ Int의 값 집합       →    Nothing <: Int
∅ ⊆ Animal의 값 집합    →    Nothing <: Animal
```

타입 안전성 관점에서도 자연스럽다. 하위 타입 관계가 안전하려면 하위 타입의 모든 값을 상위 타입으로 사용해도 문제가 없어야 한다. `Nothing`에는 값이 없으니 이 조건을 어길 값도 없다. `Nothing`이 String이나 Animal을 실제로 상속하는 클래스라는 의미는 아니다.

null을 허용하는 타입까지 포함해 타입 계층의 일부를 그리면 다음과 같다. `Any?`와 `Nothing`이 타입 시스템의 양쪽 끝을 이룬다.

```
           Any?
          ▲    ▲
          │    │
        Any   String?
          ▲   ▲    ▲
          │   │    │
         String   Nothing?
            ▲      ▲
            │      │
            Nothing
```

## 2. Nothing, Nothing?, Unit의 차이

`Nothing`은 `Nothing?`, `Unit`과 혼동하기 쉽다. 세 타입은 가질 수 있는 값의 개수로 구분할 수 있다.

| 구분 | `Nothing` | `Nothing?` | `Unit` |
| --- | --- | --- | --- |
| 가질 수 있는 값 | 없음 | `null` | `Unit` |
| 값의 개수 | 0개 | 1개 | 1개 |
| 반환 타입으로 사용한 함수 | 정상적으로 반환하지 않음 | null을 반환 | `Unit`을 반환 |

`Nothing`은 값이 없으므로 이 타입을 반환하는 함수는 정상적으로 끝날 수 없다. 예외를 던지거나 무한히 실행되는 함수의 반환 타입으로 사용한다. 함수가 끝까지 실행될 수 있다면 컴파일 오류가 발생한다.

```kotlin
fun fail(message: String): Nothing {
    throw IllegalArgumentException(message)
}

fun runForever(): Nothing {
    while (true) {
        // 계속 실행
    }
}

fun printMessage(): Nothing {
    println("Hello")
} // 컴파일 오류
```

`Nothing?`가 가질 수 있는 값은 null 하나다. 코틀린에서 `null` 리터럴의 타입이 바로 `Nothing?`다. `Nothing?`는 null을 허용하는 모든 타입의 하위 타입이므로 `String?`, `Int?`, `Animal?` 어디에나 null을 대입할 수 있다. 반면 `String`의 하위 타입은 아니므로 `String` 변수에는 null을 대입할 수 없다.

```kotlin
val empty: Nothing? = null

val text: String? = empty // OK
val number: Int? = empty // OK
val animal: Animal? = empty // OK
```

`Unit`은 의미 있는 결과가 없는 함수의 반환 타입이다. "반환할 데이터가 없다"는 점에서 `Nothing`과 비슷해 보이지만, `Unit`이라는 값이 존재하고 함수도 정상적으로 끝난다. 즉, `Unit`은 "끝났지만 알려줄 것이 없다"는 뜻이고 `Nothing`은 "끝나서 돌아오는 일이 없다"는 뜻이다.

## 3. 제어 흐름을 표현하는 Nothing

### 3.1. throw 표현식

코틀린에서 `throw`는 문장(statement)이 아니라 표현식(expression)이고, 그 타입은 `Nothing`이다. 그래서 엘비스(Elvis) 연산자의 오른쪽에 `throw`를 쓸 수 있다.

```kotlin
fun getUsername(username: String?): String {
    return username ?: throw IllegalArgumentException("Username is required")
}
```

username이 null이 아니면 결과는 String이고, null이면 `Nothing`이다. `Nothing`은 String의 하위 타입이므로 두 결과를 모두 포함하는 전체 표현식의 타입은 String이 된다.

```
            username
                │
         ┌──────┴──────┐
         │             │
      non-null        null
         │             │
         ▼             ▼
       String       throw (Nothing)
         │             │
         ▼             X
     정상 반환      반환값 없음
```

`when`이나 `if` 표현식도 마찬가지다. 한 분기에서 `Nothing`을 반환하는 함수를 호출해도 전체 타입에 영향을 주지 않는다.

```kotlin
fun describe(animal: Animal): String = when (animal) {
    is Dog -> "dog"
    is Cat -> "cat"
    else -> fail("Unknown animal")
}
```

### 3.2. 스마트 캐스트

`Nothing`은 컴파일러의 제어 흐름 분석에도 쓰인다. 다음 코드에서 `text`는 `String?` 타입이지만 `length`에 바로 접근할 수 있다.

```kotlin
fun printLength(text: String?) {
    if (text == null) {
        fail("Text is required")
    }

    println(text.length) // OK, String으로 스마트 캐스트
}
```

`fail()` 함수의 반환 타입이 `Nothing`이므로 컴파일러는 text가 null이면 다음 줄에 도달하지 못한다는 사실을 안다. 따라서 `println()`을 실행하는 시점의 text는 null이 아니다. 표준 라이브러리의 `error()` 함수도 반환 타입이 `Nothing`이므로 같은 방식으로 동작한다.

주의할 점은 반환 타입을 직접 명시해야 한다는 것이다. 블록 본문을 가진 함수에서 반환 타입을 생략하면 항상 예외를 던지더라도 `Unit`을 반환하는 함수가 된다. 이때는 스마트 캐스트가 되지 않는다.

```kotlin
fun fail(message: String) { // 반환 타입은 Unit
    throw IllegalArgumentException(message)
}

fun printLength(text: String?) {
    if (text == null) {
        fail("Text is required")
    }

    println(text.length) // 컴파일 오류
}
```

## 4. Nothing과 공변성

### 4.1. 모든 타입으로 사용할 수 있는 `Producer<Nothing>`

이제 `Nothing`을 제네릭 타입 인자로 사용해 보자. [선언 지점 변성을 다룬 글][kotlin-generic-declaration-site-variance-link]에서 살펴본 Producer 인터페이스다.

```kotlin
interface Producer<out T> {
    fun produce(): T
}
```

`out T`로 선언했으므로 타입 인자 사이의 하위 타입 관계가 제네릭 타입에서도 유지된다. `Nothing`은 모든 타입의 하위 타입이므로 `Producer<Nothing>`은 모든 `Producer<T>`의 하위 타입이 된다.

```
 String    Int            Producer<String>   Producer<Int>
    ▲       ▲                      ▲           ▲
    │       │       out T          │           │
    └───┬───┘    ──────────>       └─────┬─────┘
        │                                │
     Nothing                     Producer<Nothing>
```

```kotlin
class FailingProducer : Producer<Nothing> {

    override fun produce(): Nothing {
        error("Cannot produce a value")
    }
}

val producer: Producer<Nothing> = FailingProducer()

val stringProducer: Producer<String> = producer // OK
val intProducer: Producer<Int> = producer // OK
```

`Nothing`의 값은 존재하지 않지만 `Producer<Nothing>` 타입의 객체는 존재할 수 있다. "T를 제공하는 객체"가 있다는 것과 "T의 값"이 있다는 것은 다른 이야기이기 때문이다.

`Nothing`이 모든 타입의 하위 타입이라는 사실만으로는 이런 대입이 가능하지 않다. Producer를 `out` 없이 무공변으로 선언하면 `Producer<Nothing>`과 `Producer<String>`은 아무 관계가 없으므로 컴파일 오류가 발생한다. `Nothing`이 하위 타입 관계를 제공하고, 공변성이 그 관계를 제네릭 타입으로 확장한다.

### 4.2. emptyList()

이 조합을 활용하는 대표적인 예가 표준 라이브러리의 `emptyList()` 함수다. 빈 리스트는 요소가 없으므로 요소 타입이 무엇이든 상관없다. 표준 라이브러리는 빈 리스트를 `List<Nothing>`을 구현한 싱글톤 객체로 만들어 두었다. 일부 멤버를 생략한 코드는 다음과 같다.

```kotlin
internal object EmptyList : List<Nothing>, Serializable, RandomAccess {

    override val size: Int get() = 0

    override fun isEmpty(): Boolean = true

    override fun get(index: Int): Nothing =
        throw IndexOutOfBoundsException("Empty list doesn't contain element at index $index.")

    // 나머지 멤버 생략
}

public fun <T> emptyList(): List<T> = EmptyList
```

코틀린의 `List`는 `List<out E>`로 선언된 공변 타입이다. 그래서 `List<Nothing>`인 `EmptyList`를 `List<T>`로 반환할 수 있다. 타입 캐스팅도 필요 없고, 타입마다 빈 리스트를 새로 만들 필요도 없다. 요소 타입이 다른 빈 리스트를 비교하면 같은 객체임을 확인할 수 있다.

```kotlin
val names: List<String> = emptyList()
val animals: List<Animal> = emptyList()

println((names as Any) === (animals as Any)) // true
```

### 4.3. 스타 프로젝션의 in Nothing

[이전 글][kotlin-generic-type-projection-link]에서 `Foo<in T>`의 스타 프로젝션은 `Foo<in Nothing>`으로 해석된다고 정리했다. 이제 그 이유를 설명할 수 있다. 반공변 인터페이스인 Consumer를 예로 들어 보자.

```kotlin
interface Consumer<in T> {
    fun consume(value: T)
}

fun example(consumer: Consumer<*>) {
    consumer.consume("Hello") // 컴파일 오류
    consumer.consume(null) // 컴파일 오류
}
```

반공변성은 하위 타입 관계를 뒤집는다. `Nothing`이 모든 타입의 하위 타입이므로 `Consumer<Nothing>`은 반대로 모든 `Consumer<T>`의 상위 타입이 된다. 따라서 `Consumer<String>`이든 `Consumer<Animal>`이든 받을 수 있지만, `consume()`에 전달할 수 있는 값은 없다. 입력 타입이 `Nothing`이기 때문이다.

즉, 스타 프로젝션은 타입 인자를 모를 때 읽기는 가장 넓은 타입인 `Any?`(상한이 있으면 그 상한)로, 쓰기는 가장 좁은 타입인 `Nothing`으로 제한한다. 타입 시스템의 양쪽 끝을 이용해 타입 안전성을 지키는 것이다.

## 5. Nothing을 활용한 API 응답 결과 타입

지금까지 살펴본 내용을 API 호출 결과를 표현하는 타입에 적용해 보자. 성공하면 응답 데이터를, 실패하면 에러 정보를 담는다.

```kotlin
data class ApiError(val message: String)

sealed interface ApiResult<out T> {

    data class Success<T>(val response: T) : ApiResult<T>

    data class Failure(val error: ApiError) : ApiResult<Nothing>
}
```

실패한 결과에는 응답 데이터가 없다. `Failure`가 `ApiResult<Nothing>`을 구현하는 것은 이 사실을 타입으로 표현한 것이다. `ApiResult`가 공변이므로 `Failure` 객체는 응답 타입과 상관없이 사용할 수 있다.

```kotlin
val failure = ApiResult.Failure(ApiError("Network error"))

val authResult: ApiResult<AuthResponse> = failure // OK
val userResult: ApiResult<UserResponse> = failure // OK
```

```
 ApiResult<AuthResponse>    ApiResult<UserResponse>
            ▲                          ▲
            │                          │
            └────────────┬─────────────┘
                         │
                 ApiResult<Nothing>
                         ▲
                         │
                      Failure
```

이 설계에는 `out T`와 `Nothing`이 모두 필요하다. 하나씩 빼면 어떤 문제가 생기는지 살펴보자.

### 5.1. out T가 없는 경우

`ApiResult`를 무공변으로 선언하면 `ApiResult<Nothing>`은 `ApiResult<UserResponse>`의 하위 타입이 아니므로, `Failure`를 어떤 응답 타입의 결과로도 반환할 수 없다.

```kotlin
sealed interface ApiResult<T> {

    data class Success<T>(val response: T) : ApiResult<T>

    data class Failure(val error: ApiError) : ApiResult<Nothing>
}

val userResult: ApiResult<UserResponse> =
    ApiResult.Failure(ApiError("Network error")) // 컴파일 오류
```

### 5.2. Nothing이 없는 경우

`Nothing`을 사용하지 않으려면 `Failure`에도 타입 파라미터를 선언해야 한다.

```kotlin
sealed interface ApiResult<out T> {

    data class Success<T>(val response: T) : ApiResult<T>

    data class Failure<T>(val error: ApiError) : ApiResult<T>
}
```

T는 `Failure` 안에서 전혀 사용되지 않지만, 객체를 만들 때마다 정해야 한다. 이 불편함은 결과를 변환하는 함수를 작성할 때 드러난다.

```kotlin
fun <T, R> ApiResult<T>.map(transform: (T) -> R): ApiResult<R> = when (this) {
    is ApiResult.Success -> ApiResult.Success(transform(response))
    is ApiResult.Failure -> this // 컴파일 오류
}
```

실패한 결과는 변환할 데이터가 없으니 그대로 반환하면 될 것 같지만, `ApiResult<T>`를 `ApiResult<R>`로 반환할 수 없어 컴파일 오류가 발생한다. 내용이 같은 `Failure` 객체를 R 타입으로 다시 만들어야 한다.

반면 `Failure`가 `ApiResult<Nothing>`이면 같은 함수가 문제없이 컴파일된다. `Failure`는 어떤 R에 대해서도 `ApiResult<R>`의 하위 타입이기 때문이다. 이처럼 실패한 결과를 호출한 쪽으로 전달할 때 객체를 다시 만들거나 캐스팅할 필요가 없다.

## 6. Java와 코틀린의 바텀 타입

Java에는 `Nothing`처럼 개발자가 이름으로 선언할 수 있는 바텀 타입이 없다. 비슷해 보이는 개념은 세 가지가 있다.

- `void`는 값을 반환하지 않는 메서드를 나타낸다. 메서드가 정상적으로 끝나므로 `Nothing`보다 `Unit`에 가깝다. 다만 타입 인자로는 사용할 수 없다.
- `java.lang.Void`는 `CompletableFuture<Void>`처럼 결과가 없는 제네릭 타입에 쓰인다. 하지만 평범한 클래스이므로 String이나 Integer의 하위 타입이 아니다.
- null 타입(null type)은 `null` 리터럴의 타입이다. [Java 언어 명세][jls-types-link]에 따르면 모든 참조 타입의 하위 타입이지만, 이름이 없어서 변수나 타입 인자로 선언할 수 없다. null을 값으로 가지므로 `Nothing`보다 `Nothing?`에 가깝다.

그래서 Java에서는 메서드가 항상 예외를 던진다는 사실을 반환 타입으로 표현할 수 없다. 코틀린에서 `Nothing`을 반환하는 함수도 JVM 바이트코드에서는 `java.lang.Void`를 반환하는 메서드로 컴파일된다. `Nothing`의 의미는 코틀린 컴파일러가 타입을 검사할 때 활용된다.

| 개념 | Java | 코틀린 |
| --- | --- | --- |
| 탑 타입 | 없음 (참조 타입의 최상위는 `Object`) | `Any?` |
| 의미 있는 반환값 없음 | `void`, `Void` | `Unit` |
| null만 가지는 타입 | null 타입 (이름 없음) | `Nothing?` |
| 이름으로 선언할 수 있는 바텀 타입 | 없음 | `Nothing` |

## CLOSING

`Nothing`은 단순히 "반환값이 없다"는 표시가 아니다. 값이 존재하지 않는다는 사실을 타입으로 표현한 것이고, 그 덕분에 모든 타입의 하위 타입이 될 수 있다. 이 성질은 `throw`와 스마트 캐스트 같은 제어 흐름 분석에도, `emptyList()`와 `ApiResult` 같은 제네릭 타입 설계에도 활용된다.

변성 시리즈에서 다룬 내용을 정리하면 다음과 같다.

| 글 | 핵심 내용 |
| --- | --- |
| [자바 제네릭의 공변성과 반공변성][java-generic-covariance-and-contravariance-link] | 와일드카드로 지정하는 사용 지점 변성과 PECS 원칙 |
| [코틀린 제네릭의 선언 지점 변성][kotlin-generic-declaration-site-variance-link] | 타입을 선언하는 위치에서 지정하는 `out T`, `in T` |
| [코틀린 제네릭의 타입 프로젝션][kotlin-generic-type-projection-link] | 타입을 사용하는 위치에서 지정하는 `out`, `in`, `*` |
| 코틀린의 Nothing과 바텀 타입 | 공변성과 함께 "값이 없는 경우"를 표현하는 `Nothing` |

변성은 처음 보면 컴파일러를 통과하기 위한 문법처럼 느껴진다. 하지만 `ApiResult<out T>`와 `ApiResult<Nothing>`처럼 타입 사이의 관계를 설계하는 도구로 바라보면, 캐스팅이나 불필요한 타입 파라미터 없이 의도를 드러내는 코드를 작성할 수 있다.

#### TEST CODE REPOSITORY

- <https://github.com/Junhyunny/blog-in-action/tree/master/2026-12-30-kotlin-nothing-bottom-type>

#### REFERENCE

- [Kotlin Language Specification — Type System](https://kotlinlang.org/spec/type-system.html)
- [Kotlin Language Specification — Expressions](https://kotlinlang.org/spec/expressions.html)
- [Kotlin — Nothing](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin/-nothing/)
- [Kotlin — Unit](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin/-unit/)
- [Kotlin — Any](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin/-any/)
- [Kotlin — Generics: in, out, where](https://kotlinlang.org/docs/generics.html)
- [Kotlin — Exceptions](https://kotlinlang.org/docs/exceptions.html)
- [Kotlin — Null Safety](https://kotlinlang.org/docs/null-safety.html)
- [Kotlin — emptyList](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin.collections/empty-list.html)
- [Kotlin — error](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin/error.html)
- [Kotlin — Collections Source Code](https://github.com/JetBrains/kotlin/blob/master/libraries/stdlib/src/kotlin/collections/Collections.kt)
- [Java Language Specification — Types, Values, and Variables](https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html)
- [Java API — Void](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Void.html)

[java-generic-covariance-and-contravariance-link]: https://junhyunny.github.io/java/java-generic-covariance-and-contravariance/
[kotlin-generic-declaration-site-variance-link]: https://junhyunny.github.io/kotlin/kotlin-generic-declaration-site-variance/
[kotlin-generic-type-projection-link]: https://junhyunny.github.io/kotlin/kotlin-generic-type-projection/
[jls-types-link]: https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html
