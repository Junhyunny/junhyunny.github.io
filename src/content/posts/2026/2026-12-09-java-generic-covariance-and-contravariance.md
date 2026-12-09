---
title: "자바 제네릭의 공변성(Covariance)과 반공변성(Contravariance)"
publishedAt: "2026-12-09"
updatedAt: "2026-12-09T20:59:21+09:00"
canonicalPath: "/java/java-generic-covariance-and-contravariance/"
categories:
  - "java"
summary: "Java 제네릭이 기본적으로 무공변인 이유를 타입 안전성 관점에서 살펴보고, ? extends T와 ? super T 와일드카드로 공변성과 반공변성을 표현하는 방법과 PECS 원칙을 정리했다."
---

## 0. 들어가면서

[이전 글][java-generic-and-type-erasure-link]에서는 Java에서 제네릭이 등장한 이유와 제네릭을 통해 컴파일 시점에 타입 안전성을 확보하는 방법을 살펴봤다. 이번 글에서는 제네릭의 무공변성(Invariance), 공변성(Covariance), 반공변성(Contravariance)을 다룬다.

## 1. 상속(Inheritance)과 하위 타입(Subtyping)

먼저 다음과 같은 클래스가 있다고 가정해 보자.

```java
class Animal {
}

class Dog extends Animal {
}

class Cat extends Animal {
}
```

Dog와 Cat은 Animal을 상속한다. 클래스 간의 관계를 그림으로 표현하면 다음과 같다.

```
 Object
    ▲
    │
 Animal
 ▲    ▲
 │    │
Dog  Cat
```

따라서 다음 코드처럼 Animal 타입이 필요한 변수에 Dog 또는 Cat 객체를 대입할 수 있다.

```java
Animal animal1 = new Dog();
Animal animal2 = new Cat();
```

이러한 타입 간의 관계를 하위 타입 관계(subtyping relationship)라고 한다. 타입 시스템에서는 다음과 같이 `<:` 기호로 표현하기도 한다. `<:`는 왼쪽 타입이 오른쪽 타입의 하위 타입이라는 뜻이다.

```
Dog <: Animal
Cat <: Animal
Animal <: Object
```

상속과 하위 타입은 밀접하게 관련되어 있지만 같은 개념은 아니다.

| 구분 | 의미 |
| --- | --- |
| 상속(Inheritance) | 클래스나 인터페이스의 멤버와 구조를 물려받는 관계 |
| 하위 타입(Subtyping) | 특정 타입이 필요한 위치에 다른 타입을 타입 안전하게 사용할 수 있는 관계 |

예를 들어 인터페이스를 구현하는 경우에도 하위 타입 관계가 성립한다.

```java
interface Runnable {
    void run();
}

class Task implements Runnable {

    @Override
    public void run() {
        System.out.println("Running");
    }
}
```

## 2. 일반 타입과 제네릭 타입의 관계

앞서 살펴본 것처럼 Dog는 Animal의 하위 타입이다.

```java
Dog dog = new Dog();

Animal animal = dog; // OK
```

그렇다면 제네릭에서도 같은 관계가 성립할까? 그렇지 않다.

```java
List<Dog> dogs = new ArrayList<>();

List<Animal> animals = dogs; // 컴파일 오류
```

일반 타입의 하위 타입 관계는 제네릭 타입에 그대로 적용되지 않는다. Dog가 Animal의 하위 타입이라고 해서 `List<Dog>`가 자동으로 `List<Animal>`의 하위 타입이 되는 것은 아니다. 타입 관계를 그림으로 표현하면 다음과 같다.

```
[일반 타입] - 서로 하위 타입 관계

Animal
   ▲
   │
  Dog


[제네릭 타입] - 서로 하위 타입 관계가 아님

List<Animal>      List<Dog>
```

다만 제네릭 타입 자체의 상속과 구현 관계는 유지된다.

```java
ArrayList<Dog> dogs = new ArrayList<>();

List<Dog> dogList = dogs; // OK
```

```
Collection<Dog>
       ▲
       │
   List<Dog>
       ▲
       │
 ArrayList<Dog>
```

제네릭 클래스 간의 상속 관계와 타입 인자 간의 하위 타입 관계를 구분해야 한다.

## 3. 무공변성(Invariance)이란?

무공변성은 타입 인자 간의 하위 타입 관계가 제네릭 타입으로 그대로 확장되지 않는 성질이다. Java의 제네릭은 기본적으로 무공변이다. 다음과 같은 `Box<T>` 클래스가 있다고 가정해 보자.

```java
class Box<T> {

    private T value;

    public Box(T value) {
        this.value = value;
    }

    public T get() {
        return value;
    }

    public void set(T value) {
        this.value = value;
    }
}
```

이 클래스로 데이터를 읽고 쓸 수 있다.

```java
Box<Dog> dogBox = new Box<>(new Dog());

Dog dog = dogBox.get();

dogBox.set(new Dog());
```

하지만 다음 코드는 허용되지 않는다.

```java
Box<Animal> animalBox = dogBox; // 컴파일 오류
```

반대 방향도 마찬가지다.

```java
Box<Animal> animalBox = new Box<>(new Animal());

Box<Dog> dogBox = animalBox; // 컴파일 오류
```

양방향 모두 하위 타입 관계가 성립하지 않는다. 이러한 성질을 무공변성이라고 한다.

## 4. 왜 무공변성이 필요할까?

Java가 이러한 타입 관계를 허용하지 않는 이유는 타입 안전성 때문이다. 만약 `List<Dog>`를 `List<Animal>`로 사용할 수 있다고 가정해 보자.

```java
List<Dog> dogs = new ArrayList<>();

dogs.add(new Dog());

// 허용된다고 가정
List<Animal> animals = dogs;

animals.add(new Cat());
```

여기서 dogs와 animals는 서로 다른 리스트가 아니라 동일한 리스트 객체를 참조한다. animals의 타입은 `List<Animal>`이므로 Cat을 추가할 수 있어야 한다. 하지만 실제로 참조하는 객체는 `List<Dog>`다. 두 변수와 리스트 객체의 관계는 다음과 같다.

```
dogs: List<Dog>
       │
       │
       ▼
  ┌───────────────┐
  │ ArrayList 객체 │
  │               │
  │ [0] Dog       │
  │ [1] Cat       │
  └───────────────┘
       ▲
       │
       │
animals: List<Animal>
```

이 상태에서 다음 코드를 실행한다고 가정해 보자.

```java
Dog dog = dogs.get(1);
```

개발자와 컴파일러는 dogs에서 반환되는 객체가 Dog라고 기대하지만, 실제로 저장된 객체는 Cat이다.

```
List<Dog>
    │
    │ get(1)
    ▼
   Cat
    │
    │ Dog로 취급
    ▼
타입 안전성 위반
```

이러한 상황이 허용된다면 제네릭이 보장하려는 타입 안전성이 깨진다. 따라서 Java 컴파일러는 문제가 발생하기 전에 다음 대입 자체를 금지한다.

```java
List<Animal> animals = dogs; // 컴파일 오류
```

무공변성은 불필요한 제약이 아니라 타입 안전성을 유지하기 위한 규칙이다. 하지만 데이터를 읽기만 하거나 쓰기만 하는 상황이라면 이러한 제약을 완화할 수 있지 않을까? 이를 해결하기 위해 Java는 와일드카드(wildcard)를 제공한다.

## 5. 공변성(Covariance)과 ? extends T

공변성은 타입 간의 하위 타입 관계를 제네릭 타입에서도 같은 방향으로 유지하는 성질이다. Java에서는 `? extends T` 형태의 상한 와일드카드(upper bounded wildcard)로 공변적인 타입 관계를 표현한다.

```java
List<Dog> dogs = new ArrayList<>();

List<? extends Animal> animals = dogs; // OK
```

일반 타입의 하위 타입 관계와 같은 방향으로 제네릭 타입 간의 관계가 형성된다. 타입 관계를 표현하면 다음과 같다.

```
[일반 타입]

Animal
   ▲
   │
  Dog


[공변적인 제네릭 타입]

List<? extends Animal>
           ▲
           │
List<? extends Dog>
           ▲
           │
       List<Dog>
```

단, `List<Dog>`가 `List<Animal>`의 하위 타입이 된 것은 아니다. 와일드카드를 사용한 `List<? extends Animal>`과 새로운 하위 타입 관계가 성립한 것이다. `?`는 무슨 의미일까? `?`는 구체적으로 알 수 없는 타입을 나타내는 와일드카드다. 아래 타입은 Animal 또는 Animal의 하위 타입 중 어떤 하나를 타입 인자로 가지는 리스트를 의미한다.

```java
List<? extends Animal>
```

따라서 다음 코드가 모두 가능하다.

```java
List<? extends Animal> animals1 = new ArrayList<Animal>();

List<? extends Animal> animals2 = new ArrayList<Dog>();

List<? extends Animal> animals3 = new ArrayList<Cat>();
```

컴파일러는 정확한 타입 인자는 알 수 없지만, 최소한 Animal 또는 그 하위 타입이라는 사실은 보장할 수 있다.

```
List<? extends Animal>
     ▲      ▲      ▲
     │      │      │
     │      │      └── List<Cat>
     │      └───────── List<Dog>
     └──────────────── List<Animal>
```

이 타입으로 데이터를 읽을 수 있다. 실제 타입이 Dog인지 Cat인지 알 수 없더라도, 반환되는 객체를 Animal로 취급하는 것은 안전하다.

```java
List<Dog> dogs = new ArrayList<>();

dogs.add(new Dog());

List<? extends Animal> animals = dogs;

Animal animal = animals.get(0); // OK
```

반면 데이터를 쓰는 것은 제한된다. Dog를 추가하는 것조차 허용되지 않는다.

```java
List<? extends Animal> animals = new ArrayList<Dog>();

animals.add(new Animal()); // 컴파일 오류
animals.add(new Dog());    // 컴파일 오류
animals.add(new Cat());    // 컴파일 오류
```

왜 그럴까? `List<? extends Animal>`이라는 선언만으로 정확한 타입 인자를 알 수 없기 때문이다.

```
List<? extends Animal>
          │
          ├── List<Animal>일 수도 있음
          ├── List<Dog>일 수도 있음
          └── List<Cat>일 수도 있음
```

만약 실제 타입이 `List<Cat>`이라면 Dog를 추가하는 것은 안전하지 않다. 따라서 컴파일러는 일반적으로 객체를 추가하는 것을 제한한다. 다만 null은 타입 검사상 추가할 수 있으며, `clear()`나 `remove()` 같은 연산도 가능하다. 실제 연산의 성공 여부는 리스트 구현에 따라 달라진다.

즉, `? extends T`는 객체를 불변으로 만드는 것이 아니라 타입 안전하지 않은 쓰기 작업을 제한한다.

## 6. 반공변성(Contravariance)과 ? super T

반공변성은 타입 간의 하위 타입 관계를 제네릭 타입에서 반대 방향으로 유지하는 성질이다. Java에서는 `? super T` 형태의 하한 와일드카드(lower bounded wildcard)를 사용한다.

```java
List<Animal> animals = new ArrayList<>();

List<? super Dog> dogs = animals; // OK
```

일반 타입의 하위 타입 관계와 반대 방향으로 제네릭 타입 간의 관계가 형성된다. 타입 관계를 표현하면 다음과 같다.

```
[일반 타입]

Animal
   ▲
   │
  Dog


[반공변적인 제네릭 타입]

List<? super Dog>
         ▲
         │
List<? super Animal>
         ▲
         │
    List<Animal>
```

`List<? super Dog>`는 Dog 또는 Dog의 상위 타입 중 어떤 하나를 타입 인자로 가지는 리스트를 의미한다. 따라서 다음 코드가 모두 가능하다.

```java
    List<? super Dog> dogs1 = new ArrayList<Dog>();

    List<? super Dog> dogs2 = new ArrayList<Animal>();

    List<? super Dog> dogs3 = new ArrayList<Object>();
```

이 타입들은 다음과 같은 관계를 갖는다.

```
List<? super Dog>
    ▲     ▲     ▲
    │     │     │
    │     │     └── List<Object>
    │     └──────── List<Animal>
    └────────────── List<Dog>
```

공변성의 경우와 반대로 데이터를 쓸 수 있다.

```java
List<? super Dog> dogs = new ArrayList<Animal>();

dogs.add(new Dog()); // OK
```

정확한 타입 인자를 알 수는 없지만, 가능한 모든 타입이 Dog를 저장할 수 있다는 사실은 보장된다. 따라서 Dog 또는 Dog의 하위 타입 객체를 추가하는 것은 안전하다.

```
   new Dog()
       │
       ▼
List<? super Dog>
       │
       ├── List<Dog>     저장 가능
       ├── List<Animal>  저장 가능
       └── List<Object>  저장 가능
```

반면 다음 코드는 허용되지 않는다. dogs 변수가 가리키는 객체의 실제 타입이 `List<Dog>`일 수도 있기 때문이다.

```java
dogs.add(new Animal()); // 컴파일 오류
dogs.add(new Cat());    // 컴파일 오류
```

그렇다면 리스트에서 데이터를 꺼낼 수 있을까? 꺼낼 수는 있지만 반환 타입이 제한된다. dogs라는 참조를 통해 Dog를 추가할 수 있지만, 기존에 저장된 모든 객체가 Dog라는 보장은 없다. 실제 타입이 `List<Object>`일 수도 있으므로 컴파일러는 반환값이 Animal이라고도 보장할 수 없다.

```java
List<Animal> animals = new ArrayList<>();
animals.add(new Cat());

List<? super Dog> dogs = animals;
dogs.add(new Dog()); // OK

Dog dog = dogs.get(0);       // 컴파일 오류

Animal animal = dogs.get(0); // 컴파일 오류

Object object = dogs.get(0); // OK
```

따라서 `List<? super Dog>`에서 꺼낸 데이터는 Object로만 받을 수 있고, 타입 캐스팅 없이 Dog나 Animal로 취급할 수 없다.

## 7. 생산자(Producer)와 소비자(Consumer)

공변성과 반공변성을 이해할 때 중요한 것은 데이터가 어떤 방향으로 이동하는지다. 생산자(Producer)는 데이터를 외부로 제공하는 객체다.

```java
interface Producer<T> {

    T produce();
}

Producer<Dog> dogProducer = () -> new Dog();

Producer<? extends Animal> animalProducer = dogProducer;

Animal animal = animalProducer.produce();
```

Dog를 제공하는 객체는 Animal을 제공하는 객체로 사용할 수 있다.

```
┌─────────────────┐
│ Producer<Dog>   │
│                 │
│ Dog produce()   │
└────────┬────────┘
         │
         │ Output
         ▼
        Dog
         │
         ▼
      Animal
```

따라서 Producer에는 `공변성(? extends T)`을 사용하는 것이 적합하다. Java 표준 라이브러리의 `Supplier<T>`도 이러한 역할을 한다.

```java
Supplier<? extends Animal> supplier = Dog::new;

Animal animal = supplier.get();
```

소비자(Consumer)는 데이터를 입력받아 처리하는 객체다.

```java
interface Consumer<T> {

    void consume(T value);
}

Consumer<Animal> animalConsumer = animal -> System.out.println(animal);

Consumer<? super Dog> dogConsumer = animalConsumer;

dogConsumer.consume(new Dog());
```

Animal을 처리할 수 있는 객체라면 Dog도 처리할 수 있다.

```
        Dog
         │
         │ Input
         ▼
┌───────────────────────┐
│ Consumer<Animal>      │
│                       │
│ void consume(Animal)  │
└───────────────────────┘
```

따라서 Consumer에는 `반공변성(? super T)`을 사용하는 것이 적합하다. Java 표준 라이브러리도 이러한 역할을 하는 `Consumer<T>` 인터페이스를 제공한다.

## 8. PECS 원칙

Java에서는 와일드카드를 언제 사용해야 하는지 판단하는 기준으로 PECS 원칙을 사용한다.

> PECS: Producer Extends, Consumer Super

데이터를 제공하는 역할이라면 `extends`, 데이터를 소비하는 역할이라면 `super`를 사용한다는 뜻이다. Java 표준 라이브러리의 `Collections.copy()` 메서드도 이 원칙을 따른다. 메서드 선언은 다음과 같다.

```java
public static <T> void copy(
    List<? super T> dest,
    List<? extends T> src
)
```

복사할 데이터를 제공하는 src는 `? extends T`, 데이터를 받아 저장하는 dest는 `? super T`를 사용한다.

#### REFERENCE

- [Oracle — Generics, Inheritance, and Subtypes](https://docs.oracle.com/javase/tutorial/java/generics/inheritance.html)
- [Oracle — Wildcards](https://docs.oracle.com/javase/tutorial/java/generics/wildcards.html)
- [Oracle — Upper Bounded Wildcards](https://docs.oracle.com/javase/tutorial/java/generics/upperBounded.html)
- [Oracle — Lower Bounded Wildcards](https://docs.oracle.com/javase/tutorial/java/generics/lowerBounded.html)
- [Oracle — Wildcards and Subtyping](https://docs.oracle.com/javase/tutorial/java/generics/subtyping.html)
- [Oracle — Guidelines for Wildcard Use](https://docs.oracle.com/javase/tutorial/java/generics/wildcardGuidelines.html)
- [Java Language Specification — 4.5.1. Type Arguments of Parameterized Types](https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html#jls-4.5.1)
- [Java Language Specification — 4.10. Subtyping](https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html#jls-4.10)
- [Java API — Collections](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Collections.html)

[java-generic-and-type-erasure-link]: https://junhyunny.github.io/java/java-generic-and-type-erasure/