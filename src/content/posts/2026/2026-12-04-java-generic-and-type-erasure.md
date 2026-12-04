---
title: "자바 제네릭(Generic)과 타입 소거(Type Erasure)"
publishedAt: "2026-12-04"
updatedAt: "2026-12-04T17:39:28+09:00"
canonicalPath: "/java/java-generic-and-type-erasure/"
categories:
  - "java"
summary: "제네릭이 없던 시절 Object로 코드를 재사용할 때 생기던 캐스팅과 런타임 타입 오류 문제를 살펴보고, 제네릭의 기본 개념과 타입 파라미터, 타입 추론, 타입 소거가 동작하는 방식을 정리했다."
---

## 0. 들어가면서

안드로이드 애플리케이션 개발을 공부하면서 코틀린을 더 깊숙이 파고들게 되는 것 같다. 공통 로직을 제네릭 타입(generic type) 함수로 리팩토링하는 과정에서 배운 공변성(covariance)을 글로 정리하려고 한다. 공변성을 다루려면 먼저 제네릭 타입의 개념까지 거슬러 올라가야 한다. 이번 글에서는 공변성을 이해하기 위한 준비로 자바 제네릭을 먼저 다룬다.

## 1. Java 제네릭(Generic)이 없던 시절

Java에서 `List<T>`, `Map<K, V>`, `Optional<T>` 같은 제네릭을 사용하는 코드가 자주 보인다. 제네릭은 코드의 재사용성을 높이고, 컴파일 시점에 타입 안전성(type safety)을 확보하기 위한 기능이다.

제네릭이란 개념이 없던 시절에 문자열을 저장하는 Box 클래스를 작성한다고 가정해보자.

```java
class StringBox {

    private String value;

    public StringBox(String value) {
        this.value = value;
    }

    public String get() {
        return value;
    }
}
```

만약 정수를 저장하는 Box 클래스를 만들고 싶다면 어떻게 해야 할까? 저장하는 데이터 타입만 다를 뿐 내부 동작이 똑같은 클래스를 만들어야 했다.

```java
class IntegerBox {

    private Integer value;

    public IntegerBox(Integer value) {
        this.value = value;
    }

    public Integer get() {
        return value;
    }
}
```

새로운 타입을 지원할 때마다 클래스를 작성하면 같은 코드가 계속 중복된다. 이 문제를 어떻게 해결하면 좋을까? 제네릭이 없던 시절에는 Object 타입을 사용하는 클래스를 만들어 코드를 재사용할 수 있었다. Object는 모든 클래스의 최상위 클래스다. 따라서 Object 타입을 사용하면 하나의 클래스로 다양한 객체를 저장할 수 있다.

```java
class Box {

    private Object value;

    public Box(Object value) {
        this.value = value;
    }

    public Object get() {
        return value;
    }
}

void main() {
    Box stringBox = new Box("Hello");
    Box integerBox = new Box(100);
}
```

코드 재사용 문제는 해결됐지만, 새로운 문제가 생긴다. Box 객체에서 데이터를 꺼낼 때 반환 타입은 항상 Object다. 그래서 꺼낼 때마다 명시적인 타입 변환(캐스팅, casting)이 필요했다.

```java
    String value = (String) stringBox.get();
    System.out.println(value);
```

Box 객체에 어떤 값을 저장했는지 개발자는 코드를 보고 알 수 있지만, 컴파일러는 이를 보장할 수 없다. 개발자의 실수나 협업 과정에서 값을 잘못된 타입으로 꺼내면 런타임에 오류가 발생한다.

```java
    Integer number = (Integer) stringBox.get(); // Exception in thread "main" java.lang.ClassCastException
    System.out.println(number);
```

컴파일 시점에는 문제가 드러나지 않고, 애플리케이션이 실행되는 도중에 ClassCastException 에러가 발생한다.

```
Exception in thread "main" java.lang.ClassCastException: class java.lang.String cannot be cast to class java.lang.Integer (java.lang.String and java.lang.Integer are in module java.base of loader 'bootstrap')
	at Main.main(Main.java:47)
```

정리하자면, Object를 사용하면 코드의 재사용성은 확보할 수 있지만 저장하고 반환하는 데이터의 구체적인 타입을 컴파일 시점에 보장하기 어려웠다. 이 문제를 해결하기 위해 Java 5에서 제네릭이 도입됐다.

## 2. Java 제네릭이란?

제네릭은 클래스, 인터페이스, 메서드에서 사용할 타입을 파라미터로 표현하는 기능이다. 앞서 작성한 Box 클래스를 제네릭으로 바꿔보자. 기존 코드에서 Object를 사용했던 부분이 T로 바뀐다.

```java
class Box<T> {

    private T value;

    public Box(T value) {
        this.value = value;
    }

    public T get() {
        return value;
    }
}
```

T는 특정 클래스가 아니라 사용할 타입을 나타내는 타입 파라미터(type parameter)다. Java 7부터는 다이아몬드 연산자(diamond operator)를 사용해 생성자를 호출할 때 타입 인자를 생략할 수 있다.

```java
    Box<String> stringBox = new Box<>("Hello");
    Box<Integer> integerBox = new Box<>(100);
```

컴파일러는 각 Box를 다음과 같은 타입으로 취급한다. 이는 컴파일 시점의 개념적인 타입 구조이며, 실제로 별도의 클래스 두 개가 생성되는 것은 아니다.

```
Box<T>
  │
  ├── Box<String>
  │      ├── String value
  │      └── String get()
  │
  └── Box<Integer>
         ├── Integer value
         └── Integer get()
```

제네릭을 이해할 때 구분해야 하는 용어가 두 가지 있다. 먼저 아래 코드에서 `T`는 타입을 전달받기 위한 `타입 파라미터(type parameter)`를 의미한다.

```java
class Box<T> { }
```

실제로 지정한 타입은 `타입 인자(type argument)`라고 한다. 아래 코드에서는 `String` 타입이 타입 인자다.

```java
Box<String> box = new Box<>("Hello");
```

대표적인 타입 파라미터의 이름 관례는 다음과 같다.

| 이름 | 의미 |
| --- | --- |
| T | Type |
| E | Element |
| K | Key |
| V | Value |
| N | Number |
| R | Result 또는 Return Type |

Box 클래스를 제네릭 타입으로 바꾸면 앞서 발생했던 문제를 해결할 수 있다. 먼저 명시적인 타입 캐스팅이 필요 없어진다.

```java
void main() {
    Box<String> stringBox = new Box<>("Hello");

    String value = stringBox.get();
    System.out.println(value);
}
```

다음으로 런타임이 아닌 컴파일 시점에 에러를 감지할 수 있다.

```java
void main() {
    Box<String> stringBox = new Box<>("Hello");

    Integer number = stringBox.get(); // 컴파일 에러 발생
    System.out.println(number);
}
```

위 코드를 컴파일하면 다음과 같은 에러가 발생한다.

```
변환할 수 없는 타입입니다. 'java.lang.String'을(를) 'java.lang.Integer'(으)로 형 변환할 수 없습니다
```

타입 때문에 발생할 수 있는 에러를 런타임에서 컴파일 타임으로 앞당기는 것은 엄청난 장점이다.

제네릭은 클래스뿐만 아니라 메서드에도 사용할 수 있다. 컴파일러는 메서드에 전달되는 인자와 호출 문맥을 바탕으로 T의 타입을 추론할 수 있다. 이를 타입 추론(type inference)이라고 한다. 메서드 선언에서 반환 타입 앞에 있는 `<T>`는 해당 메서드가 독립적인 타입 파라미터를 가진다는 뜻이다.

```java
class Utils {
    public static <T> T identity(T value) {
        return value;
    }
}

void main() {
    String text = Utils.identity("Hello");
    Integer number = Utils.identity(100);
    Boolean enabled = Utils.identity(true);
}
```

제네릭에 타입 파라미터를 하나만 사용해야 하는 것은 아니다. `< >` 괄호 안에 타입 파라미터를 여러 개 선언하면 된다.

```java
class Pair<K, V> {

    private final K key;
    private final V value;

    public Pair(K key, V value) {
        this.key = key;
        this.value = value;
    }

    public K getKey() {
        return key;
    }

    public V getValue() {
        return value;
    }
}
```

각 타입 파라미터는 독립적으로 결정된다.

```java
void main() {
    Pair<String, Integer> pair = new Pair<>("age", 30);

    String key = pair.getKey();
    Integer value = pair.getValue();
}
```

## 3. 타입 소거(Type Erasure)

Java는 `Box<String>`과 `Box<Integer>`에 대해 각각 별도의 클래스를 생성할까? 그렇지 않다. Java는 제네릭을 구현하기 위해 `타입 소거`라는 방식을 사용한다. 컴파일 과정에서 타입 파라미터는 자신의 상한 타입으로 대체된다. 별도의 상한이 없으면 Object로 대체된다.

```java
class Box<T> {

    private T value;

    public Box(T value) {
        this.value = value;
    }

    public T get() {
        return value;
    }
}
```

타입 소거 이후의 구조를 Java 코드로 단순화하면 다음과 같다.

```java
class Box {

    private Object value;

    public Box(Object value) {
        this.value = value;
    }

    public Object get() {
        return value;
    }
}
```

그리고 필요한 위치에는 컴파일러가 타입 캐스팅을 삽입한다. 다음과 같은 코드가 있다고 가정해보자.

```java
Box<String> box = new Box<>("Hello");

String value = box.get();
```

위 코드는 타입 소거 관점에서 개념적으로 다음과 같다.

```java
Box box = new Box("Hello");

String value = (String) box.get();
```

제네릭 타입으로 정의한 `Box<String>`, `Box<Integer>` 타입은 결국 다음과 같은 과정을 거쳐 같은 Box 클래스를 사용하게 된다.

```
[Java Source Code]
Box<String>
Box<Integer>
      │
      ▼
[Java Compiler]
타입 안전성 검사
타입 소거
필요한 타입 캐스팅 삽입
      │
      ▼
[Bytecode]
Box.class
      │
      ▼
[JVM Runtime]
```

실제로 아래 코드를 실행하면 `Box<String>`, `Box<Integer>`의 클래스가 같다는 결과(`true`)를 얻을 수 있다.

```java
    Box<String> stringBox = new Box<>("Hello");
    Box<Integer> integerBox = new Box<>(100);

    System.out.println(
            stringBox.getClass() == integerBox.getClass()
    );
```

두 객체는 컴파일 시점에는 서로 다른 매개변수화 타입(parameterized type)으로 취급되지만, 런타임에는 같은 Box 클래스를 사용한다.

다만 타입 소거가 모든 제네릭 정보를 삭제한다는 뜻은 아니다. **클래스나 메서드의 제네릭 선언 정보 일부는 클래스 파일의 메타데이터에 남으며, 리플렉션(reflection)을 통해 확인할 수 있다.**

## CLOSING

지금까지 살펴본 세 가지 구현 방식을 비교해보자.

| 구분 | 타입별 클래스 | Object | Generic |
| --- | --- | --- | --- |
| 코드 재사용 | 제한적 | 가능 | 가능 |
| 코드 중복 | 많음 | 적음 | 적음 |
| 명시적 캐스팅 | 불필요 | 일반적으로 필요 | 일반적으로 불필요 |
| 컴파일 시점 타입 안전성 | 보장 | 구체적인 저장 타입 보장 어려움 | 보장 |
| 다양한 타입 지원 | 클래스 추가 필요 | 가능 | 가능 |

제네릭은 Object가 제공하는 코드 재사용성을 유지하면서 컴파일 시점의 타입 안전성을 확보할 수 있게 해준다.

#### REFERENCE

- [Oracle — Why Use Generics?](https://docs.oracle.com/javase/tutorial/java/generics/why.html)
- [Oracle — Generic Types](https://docs.oracle.com/javase/tutorial/java/generics/types.html)
- [Oracle — Generic Methods](https://docs.oracle.com/javase/tutorial/java/generics/methods.html)
- [Oracle — Type Inference](https://docs.oracle.com/javase/tutorial/java/generics/genTypeInference.html)
- [Oracle — Type Erasure](https://docs.oracle.com/javase/tutorial/java/generics/erasure.html)
- [Java Language Specification — Types, Values, and Variables](https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html)
