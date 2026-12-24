---
title: "코틀린 제네릭의 타입 프로젝션(Type Projection)"
publishedAt: "2026-12-24"
updatedAt: "2026-12-24T13:46:58+09:00"
canonicalPath: "/kotlin/kotlin-generic-type-projection/"
categories:
  - "kotlin"
summary: "선언 지점 변성을 쓸 수 없는 Array 같은 타입에서 사용하는 위치에 out, in을 지정하는 타입 프로젝션과, 타입 인자를 모를 때 쓰는 스타 프로젝션을 Java의 와일드카드와 비교해 정리했다."
recommendedPosts:
  - title: "코틀린 제네릭의 선언 지점 변성(Declaration-site Variance)"
    href: "https://junhyunny.github.io/kotlin/kotlin-generic-declaration-site-variance/"
  - title: "자바 제네릭의 공변성(Covariance)과 반공변성(Contravariance)"
    href: "https://junhyunny.github.io/java/java-generic-covariance-and-contravariance/"
---

## 0. 들어가면서

[이전 글][kotlin-generic-declaration-site-variance-link]에서는 클래스나 인터페이스를 선언하는 위치에서 `out`, `in`으로 변성을 지정하는 선언 지점 변성(declaration-site variance)을 살펴봤다. 하지만 모든 제네릭 클래스에 `out`이나 `in`을 선언할 수 있는 것은 아니다. 이번 글에서는 이런 타입을 위해 코틀린이 제공하는 사용 지점 변성, 즉 타입 프로젝션(type projection)과 스타 프로젝션(star projection)을 정리했다.

예제에서는 이전 글과 같은 클래스 관계를 사용한다.

```kotlin
open class Animal

class Dog : Animal()

class Cat : Animal()
```

## 1. 선언 지점 변성을 쓸 수 없는 타입

대표적인 예가 `Array<T>`다. 코틀린의 Array는 개념적으로 다음과 같은 기능을 제공한다. 실제 구현을 생략한 선언이다.

```kotlin
class Array<T> {

    operator fun get(index: Int): T

    operator fun set(index: Int, value: T)
}
```

Array는 T를 반환하기도 하고(`get`), T를 입력받기도 한다(`set`). T가 출력 위치와 입력 위치에 모두 등장하므로 `Array<T>` 자체에는 공변성도 반공변성도 선언할 수 없다.

```
              Input
                │
                ▼
         ┌────────────┐
         │  Array<T>  │
         └────────────┘
                │
                ▼
              Output
```

그래서 Array는 무공변이고, 다음 코드는 컴파일되지 않는다.

```kotlin
val dogs: Array<Dog> = arrayOf(Dog())

val animals: Array<Animal> = dogs // 컴파일 오류
```

참고로 Java의 배열은 공변이다. `Dog[]`를 `Animal[]`에 대입할 수 있고, 여기에 Cat을 저장하면 컴파일은 되지만 런타임에 `ArrayStoreException`이 발생한다. 코틀린은 배열도 무공변으로 만들어 이 문제를 컴파일 시점에 막는다.

```java
Dog[] dogs = new Dog[1];

Animal[] animals = dogs; // OK, Java 배열은 공변

animals[0] = new Cat(); // 런타임에 ArrayStoreException 발생
```

그렇다면 어떤 함수에서 배열을 읽기만 하고 싶다면 어떻게 해야 할까? 코틀린에서는 타입을 사용하는 위치에서도 `out`이나 `in`을 지정할 수 있다. 이를 타입 프로젝션이라고 한다.

## 2. 타입 프로젝션(Type Projection)

### 2.1. out 프로젝션

배열의 요소를 출력하는 다음 함수가 있다고 가정해 보자. 이 함수는 배열을 읽기만 한다.

```kotlin
fun printAnimals(animals: Array<Animal>) {
    for (animal in animals) {
        println(animal)
    }
}
```

하지만 Array는 무공변이므로 `Array<Dog>`를 전달할 수 없다.

```kotlin
val dogs = arrayOf(Dog(), Dog())

printAnimals(dogs) // 컴파일 오류
```

함수 파라미터에 out 프로젝션을 적용해 보자.

```kotlin
fun printAnimals(animals: Array<out Animal>) {
    for (animal in animals) {
        println(animal)
    }
}
```

이제 Dog 배열과 Cat 배열을 모두 전달할 수 있다.

```kotlin
val dogs = arrayOf(Dog(), Dog())
val cats = arrayOf(Cat(), Cat())

printAnimals(dogs)
printAnimals(cats)
```

```
       Array<out Animal>
          ▲          ▲
          │          │
      Array<Dog>  Array<Cat>
```

`Array<out Animal>` 참조로는 배열에 저장된 값을 Animal로 읽을 수 있지만, 새로운 값을 저장할 수는 없다. 실제 배열이 `Array<Dog>`인지 `Array<Cat>`인지 모르기 때문이다.

```kotlin
fun example(animals: Array<out Animal>) {

    val animal: Animal = animals[0] // OK

    animals[0] = Dog() // 컴파일 오류
}
```

이때 Array 자체가 공변 타입으로 바뀌는 것은 아니다. 해당 참조에서 T를 입력받는 메서드를 쓰지 못하게 막아 타입을 "투영(projection)"한 것이다. Java의 `List<? extends Animal>`과 같은 역할이다.

### 2.2. in 프로젝션

반대로 배열에 Dog를 저장하는 함수라면 in 프로젝션을 사용한다.

```kotlin
fun fillDogs(animals: Array<in Dog>) {
    for (index in animals.indices) {
        animals[index] = Dog()
    }
}
```

Dog를 저장할 수 있는 배열이라면 무엇이든 전달할 수 있다.

```kotlin
val dogs: Array<Dog> = arrayOf(Dog())
val animals: Array<Animal> = arrayOf(Animal())
val objects: Array<Any> = arrayOf(Any())

fillDogs(dogs)
fillDogs(animals)
fillDogs(objects)
```

세 배열 모두 Dog를 저장할 수 있으므로 타입 안전성이 유지된다.

```
           Dog
            │
            ▼
      Array<in Dog>
            │
            ├── Array<Dog>
            ├── Array<Animal>
            └── Array<Any>
```

하지만 값을 읽을 때는 구체적인 타입이 보장되지 않는다. `Array<in Dog>`에는 `Array<Any?>`도 전달될 수 있으므로 읽은 값은 `Any?`로 취급된다.

```kotlin
fun example(animals: Array<in Dog>) {

    animals[0] = Dog() // OK

    val dog: Dog = animals[0] // 컴파일 오류

    val value: Any? = animals[0] // OK
}
```

Java의 `List<? super Dog>`와 같은 역할이다.

## 3. 타입 프로젝션을 활용한 데이터 복사

[Java 글][java-generic-covariance-and-contravariance-link]에서는 PECS 원칙을 활용해 다음과 같은 복사 메서드를 작성했다.

```java
public static <T> void copy(List<? extends T> source, List<? super T> destination) {
    for (T item : source) {
        destination.add(item);
    }
}
```

코틀린에서는 같은 메서드를 타입 프로젝션으로 작성할 수 있다. 이번에는 읽기와 쓰기를 모두 지원하는 배열을 사용해 보자.

```kotlin
fun <T> copy(source: Array<out T>, destination: Array<in T>) {
    require(destination.size >= source.size)

    for (index in source.indices) {
        destination[index] = source[index]
    }
}
```

사용하는 코드는 다음과 같다.

```kotlin
val dogs = arrayOf(Dog(), Dog())
val animals = arrayOf(Animal(), Animal())

copy(dogs, animals)
```

source는 데이터를 꺼내기만 하므로 `out`을, destination은 데이터를 넣기만 하므로 `in`을 사용한다. 데이터가 이동하는 방향을 그림으로 표현하면 다음과 같다.

```
┌────────────────────┐
│ Array<out T>       │
│ source (Producer)  │
└─────────┬──────────┘
          │ get()
          ▼
          T
          │ set(T)
          ▼
┌────────────────────┐
│ Array<in T>        │
│ destination        │
│ (Consumer)         │
└────────────────────┘
```

Java에서는 이를 Producer Extends, Consumer Super(PECS)로 설명했다. 코틀린에서는 키워드 이름 자체가 방향을 나타내므로 "Producer는 out, Consumer는 in"으로 기억하면 된다.

그렇다면 `copy(dogs, animals)`를 호출할 때 T는 어떤 타입일까? 컴파일러는 두 인자에서 다음과 같은 조건을 얻는다.

| 인자 | 파라미터 | T의 조건 |
| --- | --- | --- |
| `dogs: Array<Dog>` | `Array<out T>` | Dog 또는 Dog의 상위 타입 |
| `animals: Array<Animal>` | `Array<in T>` | Animal 또는 Animal의 하위 타입 |

두 조건을 합치면 `Dog <: T <: Animal`이므로 Dog와 Animal 모두 T가 될 수 있다. 타입 인자를 생략하면 컴파일러는 이 중 더 구체적인 타입인 Dog로 추론한다. 타입 인자를 직접 지정하면 두 경우 모두 컴파일된다.

```kotlin
copy<Dog>(dogs, animals) // OK
copy<Animal>(dogs, animals) // OK
```

T는 `copy()` 함수를 호출하는 곳마다 정해지며, 함수가 타입별로 따로 만들어지는 것은 아니다. JVM에서는 타입 소거로 인해 T가 런타임에 남지 않고, 컴파일러가 호출이 안전한지 검사할 때만 사용된다. 함수 안에서는 `source[index]`를 T로 읽고 destination에 T를 저장하므로, T가 구체적으로 어떤 타입이든 타입 안전성이 유지된다.

## 4. 스타 프로젝션(Star Projection)

제네릭 타입을 사용하다 보면 구체적인 타입 인자를 알 필요가 없는 경우도 있다. 다음과 같은 `Box<T>` 클래스가 있다고 가정해 보자.

```kotlin
class Box<T>(
    var value: T
)

val stringBox = Box("Hello")
val intBox = Box(100)
```

두 객체의 값을 출력하는 함수가 필요하다. 모든 타입을 받기 위해 `Box<Any?>`를 사용하면 컴파일 오류가 발생한다. `Box<T>`가 무공변이기 때문이다.

```kotlin
fun printBox(box: Box<Any?>) {
    println(box.value)
}

printBox(stringBox) // 컴파일 오류
printBox(intBox) // 컴파일 오류
```

코틀린은 구체적인 타입 인자를 모르더라도 안전하게 사용할 수 있도록 `*`를 제공한다. 이를 스타 프로젝션이라고 한다.

```kotlin
fun printBox(box: Box<*>) {
    println(box.value)
}

printBox(stringBox) // OK
printBox(intBox) // OK
```

Java의 `Box<?>`와 같은 역할이다.

```
              Box<*>
          ▲      ▲      ▲
          │      │      │
   Box<String> Box<Int> Box<Boolean>
```

### 4.1. Box<*>와 Box<Any?>의 차이

`Box<*>`와 `Box<Any?>`는 비슷해 보이지만 다른 타입이다. `Box<Any?>`는 타입 인자가 `Any?`로 결정된 객체이므로 어떤 값이든 저장할 수 있다.

```kotlin
val box: Box<Any?> = Box("Hello")

box.value = 100 // OK
box.value = true // OK
box.value = null // OK
```

반면 `Box<*>`는 타입 인자를 모르는 객체다. 읽은 값은 `Any?`로 다룰 수 있지만, 새로운 값은 저장할 수 없다. 실제 객체가 `Box<String>`일 수도 있으므로 Int나 null을 저장해도 안전하다고 보장할 수 없기 때문이다.

```kotlin
val box: Box<*> = Box("Hello")

val value: Any? = box.value // OK

box.value = 100 // 컴파일 오류
box.value = null // 컴파일 오류
```

상한이 없는 무공변 `Box<T>`를 기준으로 두 타입을 비교하면 다음과 같다.

| 구분 | `Box<Any?>` | `Box<*>` |
| --- | --- | --- |
| 타입 인자 | `Any?`로 결정됨 | 알 수 없음 |
| 읽기 | `Any?` | `Any?` |
| 쓰기 | 모든 값 가능 | 불가능 |
| `Box<String>`, `Box<Int>` 대입 | 불가능 | 가능 |

### 4.2. 타입 상한과 스타 프로젝션

타입 파라미터에 상한(upper bound)이 있으면 스타 프로젝션으로 읽은 값의 타입도 달라진다.

```kotlin
class AnimalBox<T : Animal>(
    var value: T
)

val box: AnimalBox<*> = AnimalBox(Dog())

val animal: Animal = box.value // OK
```

정확한 타입 인자는 모르지만, 적어도 Animal이나 그 하위 타입이라는 사실은 보장되므로 Animal로 읽을 수 있다. 코틀린 공식 문서는 스타 프로젝션을 타입 파라미터의 변성에 따라 다음과 같이 해석한다고 설명한다.

| 선언 | `Foo<*>`의 의미 | 읽기 | 쓰기 |
| --- | --- | --- | --- |
| `Foo<out T : TUpper>` | `Foo<out TUpper>` | `TUpper` | 해당 없음 |
| `Foo<in T>` | `Foo<in Nothing>` | 해당 없음 | 불가능 |
| `Foo<T : TUpper>` | 읽을 때 `Foo<out TUpper>`, 쓸 때 `Foo<in Nothing>` | `TUpper` | 불가능 |

상한을 지정하지 않은 T의 상한은 `Any?`이므로 앞의 `Box<*>`에서 읽은 값이 `Any?`였던 것이다. 즉 스타 프로젝션은 모든 타입을 `Any?`로 바꾸는 기능이 아니라, 타입 인자를 모르는 상황에서도 타입 상한과 변성 규칙을 지키며 안전하게 사용하게 하는 기능이다.

### 4.3. 스타 프로젝션을 사용하는 경우

스타 프로젝션은 타입 인자가 무엇이든 상관없고, 그 타입에 의존하지 않는 작업만 할 때 사용한다. 예를 들어 목록의 크기를 출력하는 함수는 요소의 타입을 알 필요가 없다.

```kotlin
fun printSize(list: List<*>) {
    println(list.size)
}
```

타입 인자를 알 수 없어서 사용하는 경우도 있다. JVM에서는 [타입 소거(type erasure)][java-generic-and-type-erasure-link]로 인해 런타임에 타입 인자가 남지 않으므로, `Any` 타입의 값이 `List<String>`인지는 검사할 수 없고 List인지만 검사할 수 있다.

```kotlin
fun check(value: Any) {

    if (value is List<*>) { // OK
        println(value.size)
    }

    if (value is List<String>) { // 컴파일 오류
        println(value.size)
    }
}
```

반대로 타입 인자가 의미를 갖는다면 스타 프로젝션은 알맞지 않다. 스타 프로젝션으로 읽은 값은 원래 타입 정보를 잃기 때문이다. 읽은 값의 타입을 유지해야 한다면 타입 파라미터를 선언한다.

```kotlin
fun getAny(box: Box<*>): Any? = box.value

fun <T> getValue(box: Box<T>): T = box.value

val any: Any? = getAny(stringBox) // String이라는 정보가 사라진다.
val text: String = getValue(stringBox) // 타입이 유지된다.
```

상황에 따른 선택 기준을 정리하면 다음과 같다.

| 상황 | 선택 |
| --- | --- |
| 타입 인자가 무엇이든 상관없는 경우 | `Box<*>` |
| Animal 계열만 받아 Animal로 읽는 경우 | `Box<out Animal>` |
| 읽은 값의 타입을 유지하거나 다시 저장해야 하는 경우 | `fun <T> f(box: Box<T>)` |

## 5. 선언 지점 변성과 사용 지점 변성

Java는 사용 지점 변성만 지원한다. 인터페이스는 일반적인 제네릭 타입으로 선언하고, 타입을 사용하는 위치마다 와일드카드를 지정한다.

```java
interface Producer<T> {
    T produce();
}

Producer<Dog> dogProducer = () -> new Dog();

Producer<? extends Animal> animalProducer = dogProducer;
```

코틀린은 선언 위치에서 변성을 한 번 지정하면 사용할 때마다 프로젝션을 붙일 필요가 없다.

```kotlin
interface Producer<out T> {
    fun produce(): T
}

val dogProducer: Producer<Dog> = object : Producer<Dog> {
    override fun produce(): Dog = Dog()
}

val animalProducer: Producer<Animal> = dogProducer
```

그리고 Array처럼 선언 지점 변성을 쓸 수 없는 타입에는 이번 글에서 살펴본 타입 프로젝션을 사용한다. 이미 `out`으로 선언된 타입 파라미터에 `out` 프로젝션을 붙이면 불필요한 프로젝션이라는 경고가, `in` 프로젝션을 붙이면 선언된 변성과 충돌한다는 컴파일 오류가 발생한다.

```kotlin
fun a(producer: Producer<out Animal>) {} // 경고: 불필요한 프로젝션

fun b(producer: Producer<in Animal>) {} // 컴파일 오류: 선언된 변성과 충돌
```

지금까지 살펴본 내용을 표로 정리하면 다음과 같다.

| 구분 | Java | 코틀린 |
| --- | --- | --- |
| 선언 지점 변성 | 지원하지 않음 | `out T`, `in T` |
| 사용 지점 변성 | `? extends T`, `? super T` | `out T`, `in T` (타입 프로젝션) |
| 알 수 없는 타입 인자 | `<?>` | `<*>` (스타 프로젝션) |
| 기본 타입 파라미터 | 무공변 | 무공변 |

## 6. 변성을 활용하는 이유

지금까지 변성을 지정하는 방법을 살펴봤다. 그렇다면 변성은 왜 필요할까? 컬렉션에 잘못된 타입이 저장되는 것을 막는 일은 무공변성만으로도 충분하다. 하지만 무공변성은 `Array<Dog>`를 읽기만 하는 함수에도 전달하지 못하게 할 만큼 엄격하다. 변성은 타입 안전성을 유지하면서 이 제약을 풀어 코드를 재사용할 수 있게 한다. `out`과 `in`을 지정했을 때 쓰기나 읽기가 제한되는 것은 그 대가다.

### 6.1. 공변성: 값을 제공하는 타입의 재사용

코틀린의 `List`는 `List<out E>`로 선언되어 있다. 그래서 `List<Animal>`을 받는 함수 하나로 Dog 목록과 Cat 목록을 모두 처리할 수 있다.

```kotlin
fun printAll(animals: List<Animal>) {
    animals.forEach { println(it) }
}

printAll(listOf(Dog(), Dog())) // OK
printAll(listOf(Cat(), Cat())) // OK
```

반면 `MutableList<E>`는 값을 꺼내기도 하고 넣기도 하므로 무공변이다. 읽기만 하는 함수라면 `MutableList<out Animal>`처럼 프로젝션을 적용하거나 `List<Animal>`로 받으면 된다.

### 6.2. 반공변성: 값을 처리하는 타입의 재사용

반공변성은 상위 타입을 처리하도록 만든 객체를 하위 타입에 재사용할 때 활용한다. 정렬에 사용하는 `Comparator`가 대표적인 예다. `sortedWith()` 함수는 파라미터를 `Comparator<in T>`로 선언한다.

```kotlin
val animalComparator: Comparator<Animal> = compareBy { it.toString() }

val dogs: List<Dog> = listOf(Dog(), Dog())

dogs.sortedWith(animalComparator) // OK
```

모든 Animal을 비교할 수 있다면 Dog도 비교할 수 있으므로 `Comparator<Dog>`를 따로 만들 필요가 없다. 이벤트 핸들러나 검증기처럼 값을 입력받아 처리하는 타입에도 같은 방식을 적용할 수 있다.

### 6.3. 컬렉션 이외의 용도

변성은 컬렉션에만 필요한 개념이 아니다. 값을 제공하거나 소비하는 제네릭 타입이라면 모두 활용할 수 있다.

상태나 결과를 표현하는 타입에도 자주 쓰인다. `Nothing`은 모든 타입의 하위 타입이므로, `out T`로 선언하면 값이 없는 상태를 객체 하나로 표현할 수 있다.

```kotlin
sealed interface LoadState<out T> {

    data class Success<T>(val value: T) : LoadState<T>

    data object Loading : LoadState<Nothing>
}

val dogState: LoadState<Dog> = LoadState.Loading // OK
val catState: LoadState<Cat> = LoadState.Loading // OK
```

코루틴의 `Flow<out T>`도 공변으로 선언되어 있어 `Flow<Dog>`를 `Flow<Animal>` 타입의 변수에 대입할 수 있다. Flow는 값을 외부로 내보내기만 하므로, `Flow<Animal>`로 사용하더라도 Cat 같은 다른 타입의 값이 들어갈 수 없다.

```kotlin
val dogFlow: Flow<Dog> = flowOf(Dog(), Dog())

val animalFlow: Flow<Animal> = dogFlow // OK
```

## CLOSING

변성은 제네릭 타입 사이에 안전한 하위 타입 관계를 만들어, 타입 안전성을 컴파일 시점에 보장하면서 API를 더 유연하게 재사용하기 위한 장치다.

클래스가 생산자나 소비자 역할을 일관되게 한다면 선언 지점 변성으로 그 의도를 타입에 드러내는 것이 좋다. Array나 MutableList처럼 읽기와 쓰기를 모두 하는 타입이라면 함수 파라미터 같은 사용 위치에서 필요한 만큼만 타입 프로젝션을 적용한다. 이번 글에서 살펴본 프로젝션을 정리하면 다음과 같다.

| 표현 | 의미 | 예시 |
| --- | --- | --- |
| `out` 프로젝션 | 해당 참조에서 읽기만 허용 | `Array<out Animal>` |
| `in` 프로젝션 | 해당 참조에서 쓰기만 허용, 읽은 값은 `Any?` | `Array<in Dog>` |
| 스타 프로젝션 | 타입 인자를 몰라도 상한 타입으로 읽기 허용 | `Box<*>` |

#### REFERENCE

- [Kotlin — Generics: in, out, where](https://kotlinlang.org/docs/generics.html)
- [Kotlin — Array](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin/-array/)
- [Kotlin Language Specification — Type System](https://kotlinlang.org/spec/type-system.html)

[kotlin-generic-declaration-site-variance-link]: https://junhyunny.github.io/kotlin/kotlin-generic-declaration-site-variance/
[java-generic-covariance-and-contravariance-link]: https://junhyunny.github.io/java/java-generic-covariance-and-contravariance/
[java-generic-and-type-erasure-link]: https://junhyunny.github.io/java/java-generic-and-type-erasure/
