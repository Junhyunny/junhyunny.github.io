---
title: "코틀린 제네릭의 선언 지점 변성(Declaration-site Variance)"
publishedAt: "2026-12-23"
updatedAt: "2026-12-23T13:04:43+09:00"
canonicalPath: "/kotlin/kotlin-generic-declaration-site-variance/"
categories:
  - "kotlin"
summary: "코틀린 제네릭이 기본적으로 무공변인 이유를 살펴보고, 타입을 선언하는 위치에서 out 키워드로 공변성을 지정하는 선언 지점 변성을 Java의 와일드카드 방식과 비교해 정리했다."
---

## 0. 들어가면서

[이전 글][java-generic-covariance-and-contravariance-link]에서 Java 제네릭의 무공변성(Invariance), 공변성(Covariance), 반공변성(Contravariance)을 살펴봤다.

Java에서는 `? extends T`와 `? super T`라는 와일드카드(wildcard)를 사용해 타입 안전성을 유지하면서 제네릭 타입 사이의 하위 타입 관계를 표현할 수 있었다.

코틀린(Kotlin)에도 같은 개념이 있다. 하지만 변성을 선언하는 방식은 Java와 다르다. 이번 글에서는 코틀린이 변성을 지정하는 방식이 Java의 와일드카드 방식과 어떻게 다른지 정리했다.

## 1. Java 와일드카드 방식 복습

먼저 이전 글에서 사용했던 클래스 관계를 살펴보자.

```java
class Animal {
}

class Dog extends Animal {
}

class Cat extends Animal {
}
```

타입 관계는 다음과 같다.

```
  Animal
  ▲    ▲
  │    │
 Dog  Cat
```

Dog와 Cat은 Animal의 하위 타입이다. Java에서는 제네릭 타입이 기본적으로 무공변이므로 다음 코드가 허용되지 않는다.

```java
List<Dog> dogs = new ArrayList<>();

List<Animal> animals = dogs; // 컴파일 오류
```

이를 해결하기 위해 와일드카드를 사용한다. 리스트에서 데이터를 꺼내 Animal로 다룰 때는 `? extends Animal` 와일드카드를 사용한다.

```java
List<? extends Animal> animals = dogs;
```

반대로 Dog를 입력받는 컬렉션이 필요하면 다음과 같이 `? super Dog` 와일드카드를 사용한다.

```java
List<Animal> animals = new ArrayList<>();

List<? super Dog> dogs = animals;
```

Java에서는 제네릭 클래스를 선언하는 위치가 아니라 해당 타입을 사용하는 위치에서 와일드카드를 지정한다. 이를 사용 지점 변성(use-site variance)이라고 한다. 그런데 클래스가 데이터를 제공하는 역할만 한다면 클래스를 선언하는 시점에 공변성을 지정할 수는 없을까? 코틀린은 이런 방식을 지원한다.

## 2. 코틀린 제네릭의 기본 동작: 무공변성

코틀린에서도 별도의 변성을 지정하지 않은 제네릭 타입 파라미터는 기본적으로 무공변이다.

```kotlin
class Box<T>(
    var value: T
)
```

다음 코드는 허용되지 않는다.

```kotlin
val dogBox: Box<Dog> = Box(Dog())

val animalBox: Box<Animal> = dogBox // 컴파일 오류
```

Dog가 Animal의 하위 타입이라고 해서 `Box<Dog>`가 자동으로 `Box<Animal>`의 하위 타입이 되는 것은 아니다.

```
[일반 타입]

 Animal
    ▲
    │
   Dog


[제네릭 타입]

 Box<Animal>      Box<Dog>
```

만약 이러한 대입을 허용한다면 다음과 같은 문제가 발생할 수 있다.

```kotlin
val dogBox: Box<Dog> = Box(Dog())

// 허용된다고 가정
val animalBox: Box<Animal> = dogBox

animalBox.value = Cat()

val dog: Dog = dogBox.value
```

두 참조가 동일한 객체를 가리키므로 Dog만 저장해야 하는 `Box<Dog>`에 Cat이 저장될 수 있다. 따라서 코틀린도 Java와 마찬가지로 이러한 타입 관계를 기본적으로 허용하지 않는다.

```
dogBox: Box<Dog>
        │
        ▼
    ┌────────────┐
    │ Box 객체   │
    │ value: Cat │
    └────────────┘
        ▲
        │
animalBox: Box<Animal>
```

## 3. 선언 지점 변성(Declaration-site Variance)

이번에는 데이터를 외부로 제공하는 역할만 수행하는 인터페이스를 작성해보자.

```kotlin
interface Producer<T> {
    fun produce(): T
}
```

이 인터페이스는 T를 반환할 뿐, 외부에서 T를 입력받지 않는다.

```kotlin
class DogProducer : Producer<Dog> {

    override fun produce(): Dog {
        return Dog()
    }
}
```

하지만 현재 상태에서는 다음 코드가 허용되지 않는다. `Producer<T>`가 무공변이기 때문이다.

```kotlin
val dogProducer: Producer<Dog> = DogProducer()

val animalProducer: Producer<Animal> = dogProducer // 컴파일 오류
```

그런데 Dog를 반환하는 객체를 Animal을 반환하는 객체로 사용해도 안전하지 않을까? Producer에는 외부에서 T를 입력받는 기능이 없으므로 앞에서 본 타입 안전성 문제가 생기지 않는다. 코틀린에서는 이러한 의도를 클래스나 인터페이스를 선언하는 위치에서 표현할 수 있다.

```kotlin
interface Producer<out T> {
    fun produce(): T
}
```

위처럼 선언하면 다음 코드가 가능하다.

```kotlin
val dogProducer: Producer<Dog> = DogProducer()

val animalProducer: Producer<Animal> = dogProducer
```

Producer 인터페이스에 공변성을 지정하면 제네릭 타입 사이에도 하위 타입 관계가 생긴다.

```
[선언]

Producer<out T>
         │
         │ 공변성 지정
         ▼

[사용]

Producer<Animal>
       ▲
       │
Producer<Dog>
```

이처럼 제네릭 타입 파라미터를 선언하는 위치에서 변성을 지정하는 방식을 선언 지점 변성(Declaration-site Variance)이라고 한다.

## 4. 공변성(Covariance)과 out T

코틀린에서는 타입 파라미터에 out을 지정하여 공변성을 선언한다.

```kotlin
interface Producer<out T> {
    fun produce(): T
}
```

공변성은 타입 인자 간의 하위 타입 관계를 제네릭 타입에서도 같은 방향으로 유지하는 것이다.

```
 Animal               Producer<Animal>
    ▲                         ▲
    │          out T          │
   Dog       ──────────> Producer<Dog>
```

왜 `out`이라는 이름을 사용할까? out은 해당 타입 파라미터가 데이터를 외부로 내보내는 위치에서만 사용된다는 의미다.

```kotlin
interface Producer<out T> {
    fun produce(): T
}
```

[이전 글][java-generic-covariance-and-contravariance-link]에서 데이터를 외부로 제공하는 생산자(Producer)에는 `? extends T`를 사용한다고 정리했다. PECS 원칙의 Producer Extends에 해당하는 내용이다. Java에서는 `Producer<Dog>`를 Animal의 생산자로 사용하려면 다음과 같이 사용하는 위치에 와일드카드를 지정해야 한다.

```java
Producer<? extends Animal> animalProducer = dogProducer;
```

코틀린의 `out`도 생산자에 공변성을 지정한다는 점에서 같은 역할을 한다. Java의 `extends`가 타입의 상한이 Animal이라는 관계를 나타내는 이름이라면, 코틀린의 `out`은 데이터가 이동하는 방향을 나타내는 이름이다. 생산자 입장에서 T는 `produce()` 메서드의 반환 타입, 즉 밖으로 나가는 출력(output) 위치에만 등장한다. 이를 그림으로 표현하면 다음과 같다.

```
┌────────────────────┐
│ Producer<out T>    │
│                    │
│ fun produce(): T   │
└─────────┬──────────┘
          │
          │ Output
          ▼
          T
```

T를 반환하는 것은 가능하지만, 일반적인 공개 메서드의 입력 파라미터로 사용할 수는 없다. 아래 코드를 작성하면 컴파일 오류가 발생한다.

```kotlin
interface Producer<out T> {

    fun produce(): T // OK

    fun consume(value: T) // 컴파일 오류
}
```

공변성을 선언하면 프로퍼티에도 영향을 준다. 다음 코드는 정상적으로 컴파일된다.

```kotlin
class Box<out T>(
    val value: T
)
```

val 프로퍼티는 외부에서 값을 읽을 수 있지만 변경할 수는 없다. 개념적으로 다음과 같은 역할을 한다.

```kotlin
fun getValue(): T
```

반면 var를 사용하면 컴파일 오류가 발생한다.

```kotlin
class Box<out T>(
    var value: T // 컴파일 오류
)
```

var는 getter와 setter를 모두 제공하기 때문이다.

```
val value: T
    getValue(): T
                 └── Output


var value: T
    getValue(): T
                 └── Output
    setValue(T)
             └── Input
```

`out T`로 선언한 타입 파라미터를 공개 setter의 입력 타입으로 사용하면 공변성이 보장하는 타입 안전성이 깨질 수 있다. 그래서 컴파일러는 이를 허용하지 않는다. 다만 생성자 파라미터, 비공개(private) 멤버, 중첩된 제네릭 타입 등에는 별도의 변성 규칙이 적용되므로 `out T`가 코드의 모든 입력 위치에서 금지되는 것은 아니다.

## 5. 반공변성(Contravariance)과 in T

이번에는 데이터를 외부에서 입력받아 처리하는 인터페이스를 작성해 보자. `in T`는 반공변성을 나타낸다.

```kotlin
interface Consumer<in T> {
    fun consume(value: T)
}
```

반공변성은 타입 인자 간의 하위 타입 관계를 제네릭 타입에서 반대 방향으로 뒤집는다.

```
 Animal               Consumer<Dog>
    ▲                       ▲
    │       in T            │
   Dog ─────────────> Consumer<Animal>
```

다음과 같은 구현체가 있다고 가정해보자.

```kotlin
class AnimalConsumer : Consumer<Animal> {

    override fun consume(value: Animal) {
        println(value)
    }
}
```

그러면 다음과 같은 코드가 가능하다.

```kotlin
val animalConsumer: Consumer<Animal> = AnimalConsumer()

val dogConsumer: Consumer<Dog> = animalConsumer

dogConsumer.consume(Dog())
```

AnimalConsumer는 모든 Animal 타입의 객체를 처리할 수 있다. 따라서 Animal의 하위 타입인 Dog를 처리하는 역할도 수행할 수 있다.

```
           Dog
            │
            │ Input
            ▼
┌────────────────────────────┐
│ Consumer<Animal>           │
│                            │
│ fun consume(value: Animal) │
└────────────────────────────┘
```

`in T`는 일반적인 공개 메서드의 입력 타입으로 사용할 수 있지만, 반환 타입으로 직접 사용할 수는 없다. Consumer에 T를 반환하는 `produce()` 메서드를 선언할 수 있다고 가정해 보자.

```kotlin
interface Consumer<in T> {

    fun consume(value: T) // OK

    fun produce(): T // 컴파일 오류가 발생하지만, 만약 이를 허용한다면?
}

val animalConsumer: Consumer<Animal> = AnimalConsumer()

val dogConsumer: Consumer<Dog> = animalConsumer // 반공변이므로 OK

val dog: Dog = dogConsumer.produce() // Cat이 반환될 수도 있다.
```

실제 객체는 Animal을 다루는 `Consumer<Animal>`이므로 `produce()`가 반환하는 객체가 Dog라는 보장이 없다. Cat을 반환하면 Dog 타입 변수에 Cat이 담긴다. 그래서 코틀린은 `in T`로 선언한 T를 반환 타입으로 사용하지 못하게 막는다.

반공변성은 코틀린 표준 라이브러리에서도 사용된다. 대표적인 예가 Comparable이다.

```kotlin
interface Comparable<in T> {
    operator fun compareTo(other: T): Int
}
```

Comparable은 비교할 대상을 입력받는다.

```kotlin
fun compareNumbers(
    comparable: Comparable<Number>
) {
    val intComparable: Comparable<Int> = comparable

    intComparable.compareTo(100)
}
```

Number 타입을 비교할 수 있다면 Number의 하위 타입인 Int도 비교할 수 있다. 따라서 반공변성을 적용하는 것이 자연스럽다.

## 6. Java의 상한 제한과 코틀린 out T의 차이

인터페이스를 선언할 때 Java의 `T extends Animal`을 사용하면 코틀린의 `out T`와 같지 않냐는 의문이 들 수 있다. 둘은 비슷해 보이지만 다른 개념이다.

Java의 `T extends Animal`은 T에 올 수 있는 타입을 Animal과 그 하위 타입으로 제한하는 상한 제한(upper bound)이다. 변성을 지정하는 문법이 아니므로 T를 입력 파라미터로 사용해도 컴파일 오류가 발생하지 않는다.

```java
interface Producer<T extends Animal> {

    T produce(); // OK

    void consume(T value); // OK
}
```

대신 `Producer<T>`는 여전히 무공변이다. `Producer<Dog>`를 `Producer<Animal>`에 대입할 수 없으므로 `consume()` 메서드에 잘못된 타입이 전달될 경로도 없다.

```java
Producer<String> stringProducer; // 컴파일 오류, String은 Animal의 하위 타입이 아님

Producer<Animal> animalProducer = dogProducer; // 컴파일 오류, 무공변
```

Java에서 공변성이 필요하면 타입을 사용하는 위치에 와일드카드를 지정해야 한다. 이때는 `consume()` 메서드를 선언하는 시점이 아니라 호출하는 시점에 컴파일 오류가 발생한다.

```java
Producer<? extends Animal> animalProducer = dogProducer; // OK

animalProducer.consume(new Dog()); // 컴파일 오류
```

반면 코틀린의 `out T`는 `Producer<Dog>`를 언제나 `Producer<Animal>`로 사용할 수 있게 만든다. 만약 `out T`를 지정한 인터페이스에 `consume()` 메서드를 선언할 수 있다면 다음과 같은 문제가 발생한다.

```kotlin
interface Producer<out T> {

    fun produce(): T // OK

    fun consume(value: T) // 컴파일 오류가 발생하지만, 만약 이를 허용한다면?
}

val dogProducer: Producer<Dog> = DogProducer()

val animalProducer: Producer<Animal> = dogProducer // 공변이므로 OK

animalProducer.consume(Cat()) // Dog만 받아야 하는 객체에 Cat이 전달된다.
```

코틀린은 이러한 문제를 막기 위해 T를 입력 위치에 사용하는 메서드 선언 자체를 허용하지 않는다. Java의 `T extends Animal`에 대응하는 코틀린 문법은 `out T`가 아니라 `T : Animal`이다. 지금까지 살펴본 내용을 표로 정리하면 다음과 같다.

| 구분 | 의미 | `Producer<Dog>`를 Animal의 생산자로 사용 | `consume(T)` 메서드 |
| --- | --- | --- | --- |
| Java `interface Producer<T extends Animal>` | 상한 제한 | 불가능 | 선언, 호출 가능 |
| Java `Producer<? extends Animal>` | 사용 지점 변성 | 가능 | 호출 시 컴파일 오류 |
| Kotlin `interface Producer<T : Animal>` | 상한 제한 | 불가능 | 선언, 호출 가능 |
| Kotlin `interface Producer<out T>` | 선언 지점 변성 | 가능 | 선언 시 컴파일 오류 |

#### REFERENCE

- [Kotlin — Generics: in, out, where](https://kotlinlang.org/docs/generics.html)
- [Kotlin — Collections Overview](https://kotlinlang.org/docs/collections-overview.html)
- [Kotlin — Collections in Java and Kotlin](https://kotlinlang.org/docs/java-to-kotlin-collections-guide.html)
- [Kotlin — List](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin.collections/-list/)
- [Kotlin — MutableList](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin.collections/-mutable-list/)
- [Kotlin — Comparable](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin/-comparable/)
- [Kotlin — Higher-order Functions and Lambdas](https://kotlinlang.org/docs/lambdas.html)
- [Kotlin Language Specification — Type System](https://kotlinlang.org/spec/type-system.html)

[java-generic-covariance-and-contravariance-link]: https://junhyunny.github.io/java/java-generic-covariance-and-contravariance/