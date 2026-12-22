---
title: "데코레이터 패턴(Decorator Pattern)"
publishedAt: "2026-12-19"
updatedAt: "2026-12-19T22:19:57+09:00"
canonicalPath: "/java/design-pattern/decorator-pattern/"
categories:
  - "java"
  - "design-pattern"
summary: "객체를 같은 인터페이스의 객체로 감싸 기능을 덧붙이는 데코레이터 패턴의 구조를 클래스 다이어그램과 예제 코드로 살펴보고, 서블릿 응답 래퍼에 적용된 사례와 주의할 점을 정리했다."
recommendedPosts:
  - title: "프록시 패턴(proxy pattern)"
    href: "https://junhyunny.github.io/information/design-pattern/proxy-pattern/"
  - title: "디자인 패턴에서의 위임(Delegation)"
    href: "https://junhyunny.github.io/java/spring-boot/design-pattern/delegation-in-desgin-pattern/"
---

## 0. 들어가면서

[CVE-2026-22732 취약점을 정리한 글](https://junhyunny.github.io/security/cve-2026-22732/cwe-425/spring-security/cve-2026-22732-spring-security-missing-http-headers/)에서 스프링 시큐리티(Spring Security)가 톰캣(Tomcat)의 응답 객체를 래퍼(wrapper) 객체로 감싸는 코드를 살펴봤다. 이처럼 같은 인터페이스를 구현한 객체로 실제 객체를 감싸 기능을 덧붙이는 방식을 데코레이터 패턴이라고 한다. 이번 글에서는 데코레이터 패턴의 개념과 구조, 실제로 적용된 사례를 정리했다.

## 1. Decorator Pattern

> Design Patterns: Elements of Reusable Object-Oriented Software<br/>
> Attach additional responsibilities to an object dynamically.

데코레이터 패턴은 객체에 새로운 책임을 동적으로 추가하는 구조 패턴(structural pattern)이다. 상속으로 서브 클래스를 만드는 대신, 객체를 다른 객체로 감싸서 기능을 확장한다. 래퍼(wrapper)라는 이름으로도 불린다. 이 패턴이 어떤 문제를 해결하는지 살펴보자.

### 1.1. In Gangs of Four (GoF) Design Patterns

[Gangs of Four (GoF) Design Patterns](https://product.kyobobook.co.kr/detail/S000000676784)에서는 GUI 컴포넌트를 예로 든다. 텍스트를 보여주는 TextView 객체에 필요에 따라 스크롤바나 테두리를 추가하고 싶은 상황이다.

상속으로 해결하면 테두리가 있는 클래스, 스크롤바가 있는 클래스, 둘 다 있는 클래스를 각각 만들어야 한다. 어떤 기능을 붙일지도 컴파일 시점에 정해지므로 클라이언트가 실행 중에 바꿀 수 없다.

책에서는 TextView 객체를 ScrollDecorator 객체로 감싸고, 이를 다시 BorderDecorator 객체로 감싸는 방법을 제시한다.

1. 데코레이터는 감싼 컴포넌트와 같은 인터페이스를 따르므로 클라이언트는 감싸져 있다는 사실을 몰라도 된다.
2. 데코레이터는 요청을 감싼 컴포넌트에 전달하고, 그 전후에 테두리를 그리는 것 같은 추가 작업을 수행한다.
3. 데코레이터도 컴포넌트이므로 다른 데코레이터로 다시 감쌀 수 있다.

### 1.2. In Refactoring Guru

[Refactoring Guru](https://refactoring.guru/ko/design-patterns/decorator)에서는 알림 라이브러리를 예로 든다. 처음에는 이메일만 보냈지만 SMS, 페이스북, 슬랙 알림을 추가해 달라는 요구가 생긴다. 알림마다 서브 클래스를 만들면 여러 채널로 동시에 보내고 싶을 때 조합마다 클래스가 필요해진다.

기능을 조합하는 순서를 고려하지 않더라도, 독립적인 기능이 `n`개면 필요한 서브 클래스는 최대 `2^n - 1`개다. 기능이 3개면 7개, 5개면 31개의 클래스가 필요하다. 데코레이터 패턴을 적용하면 기능마다 클래스를 하나씩만 만들고, 실행 시점에 필요한 것만 골라 감싸면 된다.

옷을 겹쳐 입는 것에 빗댄 설명도 이해하기 쉽다. 추우면 스웨터를 입고, 더 추우면 그 위에 재킷을 걸치고, 비가 오면 우비를 덧입는다. 옷은 나를 바꾸지 않으면서 기능을 더해 주고, 필요 없으면 벗을 수 있다.

## 2. Structure

데코레이터 패턴은 다음과 같은 구조를 갖는다.

- 컴포넌트(Component)
  - 실제 객체와 데코레이터가 함께 따르는 공통 인터페이스다.
- 구체적 컴포넌트(ConcreteComponent)
  - 기본 기능을 수행하는 실제 객체다. 데코레이터로 감쌀 대상이다.
- 데코레이터(Decorator)
  - 컴포넌트 인터페이스를 구현하면서, 동시에 컴포넌트 객체에 대한 참조를 갖는다.
  - 전달받은 요청을 감싼 객체에 그대로 [위임](https://junhyunny.github.io/java/spring-boot/design-pattern/delegation-in-desgin-pattern/)한다.
- 구체적 데코레이터(ConcreteDecorator)
  - 요청을 위임하기 전이나 후에 새로운 기능을 수행한다.
- 클라이언트(Client)
  - 컴포넌트 인터페이스를 통해 객체를 사용한다.

클래스 다이어그램으로 살펴보면 다음과 같다.

<div class="block-break" align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2026/main/decorator-pattern-01.png" width="100%" class="image__border">
</div>

**이 구조의 핵심은 데코레이터가 컴포넌트를 구현하면서 컴포넌트를 참조한다는 점이다.** 컴포넌트를 구현하기 때문에 실제 객체가 필요한 자리에 대신 들어갈 수 있다. 참조하는 타입도 구체적인 클래스가 아닌 컴포넌트이기 때문에 실제 객체뿐만 아니라 다른 데코레이터도 감쌀 수 있다.

## 3. Practice

외부 API에서 환율을 조회하는 클라이언트에 로그와 재시도 기능을 추가해보자. 상황은 다음과 같다.

- 환율을 조회하는 API는 가끔 타임아웃이 발생한다.
- 요청과 응답을 로그로 남기고, 실패하면 다시 시도하고 싶다.
- 환율을 조회하는 코드에 로그와 재시도 로직을 섞고 싶지 않다.

### 3.1. 컴포넌트와 데코레이터 만들기

ExchangeRateClient 인터페이스는 컴포넌트 역할을 한다.

```java
package action.in.blog;

import java.math.BigDecimal;

public interface ExchangeRateClient {

    BigDecimal getRate(String currency);
}
```

RemoteExchangeRateClient 클래스는 실제로 환율을 조회하는 구체적 컴포넌트다. 예제에서는 외부 API를 호출하는 대신, 생성자로 전달받은 횟수만큼 예외를 던진 다음 고정된 환율을 반환한다.

```java
package action.in.blog;

import java.math.BigDecimal;

public class RemoteExchangeRateClient implements ExchangeRateClient {

    private int remainingFailures;

    public RemoteExchangeRateClient(int failures) {
        this.remainingFailures = failures;
    }

    @Override
    public BigDecimal getRate(String currency) {
        if (remainingFailures > 0) {
            remainingFailures--;
            throw new IllegalStateException("connection timeout");
        }
        return new BigDecimal("1400.50");
    }
}
```

ExchangeRateClientDecorator 클래스는 모든 데코레이터의 부모 클래스다. 감싼 객체에 요청을 전달하는 일만 한다.

```java
package action.in.blog;

import java.math.BigDecimal;

public abstract class ExchangeRateClientDecorator implements ExchangeRateClient {

    private final ExchangeRateClient delegate;

    protected ExchangeRateClientDecorator(ExchangeRateClient delegate) {
        this.delegate = delegate;
    }

    @Override
    public BigDecimal getRate(String currency) {
        return delegate.getRate(currency);
    }
}
```

LoggingExchangeRateClient 클래스는 요청을 전달하기 전과 후에 로그를 남긴다.

```java
package action.in.blog;

import java.math.BigDecimal;

public class LoggingExchangeRateClient extends ExchangeRateClientDecorator {

    public LoggingExchangeRateClient(ExchangeRateClient delegate) {
        super(delegate);
    }

    @Override
    public BigDecimal getRate(String currency) {
        System.out.println("request: " + currency);
        try {
            BigDecimal rate = super.getRate(currency);
            System.out.println("response: " + rate);
            return rate;
        } catch (RuntimeException e) {
            System.out.println("error: " + e.getMessage());
            throw e;
        }
    }
}
```

RetryExchangeRateClient 클래스는 예외가 발생하면 최대 시도 횟수에 도달할 때까지 요청을 다시 전달한다.

```java
package action.in.blog;

import java.math.BigDecimal;

public class RetryExchangeRateClient extends ExchangeRateClientDecorator {

    private final int maxAttempts;

    public RetryExchangeRateClient(ExchangeRateClient delegate, int maxAttempts) {
        super(delegate);
        this.maxAttempts = maxAttempts;
    }

    @Override
    public BigDecimal getRate(String currency) {
        for (int attempt = 1; ; attempt++) {
            try {
                return super.getRate(currency);
            } catch (RuntimeException e) {
                if (attempt >= maxAttempts) {
                    throw e;
                }
            }
        }
    }
}
```

지금까지 만든 클래스들의 관계는 다음과 같다. 로그와 재시도 클래스는 서로의 존재를 모른다.

<div class="block-break" align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2026/main/decorator-pattern-02.png" width="100%" class="image__border">
</div>

### 3.2. 감싸는 순서에 따른 차이

이제 데코레이터를 조합해보자. 환율 조회가 두 번 실패하고 세 번째에 성공하는 상황이다. 같은 데코레이터를 사용하지만 감싸는 순서만 다르다.

1. 재시도를 로그로 감싼다.
2. 로그를 재시도로 감싼다.

```java
package action.in.blog;

public class ActionInBlogApplication {

    public static void main(String[] args) {
        System.out.println("=== logging(retry(remote)) ===");
        // [1] 로그가 바깥쪽
        ExchangeRateClient loggingOutside = new LoggingExchangeRateClient(
                new RetryExchangeRateClient(new RemoteExchangeRateClient(2), 3)
        );
        loggingOutside.getRate("USD");

        System.out.println("=== retry(logging(remote)) ===");
        // [2] 재시도가 바깥쪽
        ExchangeRateClient retryOutside = new RetryExchangeRateClient(
                new LoggingExchangeRateClient(new RemoteExchangeRateClient(2)), 3
        );
        retryOutside.getRate("USD");
    }
}
```

실행 결과는 다음과 같다.

```text
=== logging(retry(remote)) ===
request: USD
response: 1400.50
=== retry(logging(remote)) ===
request: USD
error: connection timeout
request: USD
error: connection timeout
request: USD
response: 1400.50
```

로그가 바깥쪽에 있으면 재시도 과정은 가려지고 최종 결과만 남는다. 재시도가 바깥쪽에 있으면 시도할 때마다 로그가 남는다. 둘 중 정답은 없지만, **데코레이터를 감싸는 순서도 동작을 결정하는 요소**라는 점은 기억해야 한다.

## 4. Decorator Pattern in Java

데코레이터 패턴은 자바 표준 라이브러리와 서블릿 API에서도 찾아볼 수 있다.

### 4.1. 자바 입출력 스트림

대표적인 사례는 `java.io` 패키지의 스트림이다. GoF 책에서도 파일 스트림을 압축하는 스트림과 7비트 아스키(ASCII)로 변환하는 스트림으로 감싸는 예시를 소개한다. 자바에서는 다음과 같이 스트림을 겹쳐서 사용한다.

```java
InputStream inputStream = new GZIPInputStream(
        new BufferedInputStream(
                new FileInputStream("data.gz")
        )
);
```

InputStream 클래스가 컴포넌트, FileInputStream 클래스가 구체적 컴포넌트다. 데코레이터 역할을 하는 FilterInputStream 클래스는 요청을 감싼 스트림에 전달한다. BufferedInputStream, GZIPInputStream 클래스는 FilterInputStream 클래스를 상속받아 각각 버퍼링과 압축 해제 기능을 추가한다.

### 4.2. 서블릿 응답 래퍼

서블릿 API의 [HttpServletResponseWrapper 클래스](https://github.com/jakartaee/servlet/blob/6.0.0-RELEASE/api/src/main/java/jakarta/servlet/http/HttpServletResponseWrapper.java)는 주석에서 래퍼 또는 데코레이터 패턴을 구현했다고 직접 밝히고 있다. 모든 메서드는 기본적으로 감싼 응답 객체에 요청을 그대로 전달한다. 개발자는 이 클래스를 상속받아 필요한 메서드만 재정의(override)하면 된다.

스프링 시큐리티의 HeaderWriterResponse 클래스는 이 구조를 이용해 응답이 커밋되기 직전에 보안 헤더를 작성하는 기능을 추가한다. 클래스 다이어그램으로 살펴보면 다음과 같다. 이해를 돕기 위해 상위 타입인 ServletResponse 인터페이스와 ServletResponseWrapper 클래스는 생략했다.

<div class="block-break" align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2026/main/decorator-pattern-03.png" width="100%" class="image__border">
</div>

컨트롤러는 HttpServletResponse 인터페이스만 알고 있으므로, 전달받은 응답 객체가 래퍼로 감싸져 있다는 사실을 모른 채 사용한다.

**다만 재정의하지 않은 메서드는 덧붙인 기능을 거치지 않고 감싼 객체로 그대로 전달된다.** 스프링 시큐리티 6.5.8 버전의 OnCommittedResponseWrapper 클래스는 `Content-Length` 값을 추적하지만, 이 값을 지정하는 setIntHeader 같은 일부 메서드는 재정의하지 않았다. 이 메서드로 길이를 지정하면 컴파일 에러나 예외 없이 추적 기능만 빠지고, 결국 보안 헤더가 누락되는 취약점으로 이어졌다. 같은 일을 하는 메서드가 여러 개인 인터페이스를 감쌀 때는 빠뜨린 메서드가 없는지 확인해야 한다.

## 5. Considerations

다음과 같은 상황에 데코레이터 패턴을 적용한다.

- 다른 객체에 영향을 주지 않고 특정 객체에만 기능을 추가하고 싶다.
- 덧붙인 기능을 쉽게 뺄 수 있어야 한다. 데코레이터로 감싸지 않은 객체를 사용하면 된다.
- 기능의 조합이 많아 상속으로 확장하면 서브 클래스가 지나치게 늘어난다.
- `final` 클래스처럼 상속할 수 없는 클래스의 기능을 확장해야 한다. 이때 감쌀 대상이 공통 인터페이스를 구현하고 있어야 한다.

다음과 같은 장점이 있다.

- 상속보다 유연하다. 실행 시점에 기능을 조합할 수 있다.
- 단일 책임 원칙을 따른다. 여러 기능을 가진 큰 클래스를 작은 클래스로 나눌 수 있다.
- 개방-폐쇄 원칙을 따른다. 기존 코드를 수정하지 않고 새로운 데코레이터를 추가할 수 있다.

다음과 같은 단점이 있다.

- 비슷하게 생긴 작은 객체가 많아진다. 구조를 모르는 사람은 코드를 이해하거나 디버깅하기 어렵다.
- 데코레이터 객체와 실제 객체는 서로 다른 객체다. `==` 연산자로 비교하거나 `instanceof` 연산자로 구체적인 클래스를 확인하는 코드는 의도대로 동작하지 않을 수 있다.
- 여러 겹으로 감싼 상태에서 중간에 있는 데코레이터만 제거하기 어렵다.
- 실제 객체는 자신이 감싸져 있다는 사실을 모른다. 이펙티브 자바(Effective Java)에서는 실제 객체가 콜백(callback) 프레임워크에 자기 자신(`this`)을 등록하면, 나중에 호출되는 콜백이 래퍼를 거치지 않는 문제를 SELF 문제라고 소개한다.

### 5.1. 비슷한 패턴과의 차이

데코레이터 패턴처럼 다른 객체를 감싸거나 동작을 바꾸는 패턴들이 있다. 구조보다는 의도로 구분하는 것이 좋다.

| 패턴 | 의도 | 클라이언트에 제공하는 인터페이스 |
| --- | --- | --- |
| 데코레이터 | 객체에 기능을 추가한다. | 유지한다. |
| [프록시](https://junhyunny.github.io/information/design-pattern/proxy-pattern/) | 객체에 대한 접근을 제어한다. | 유지한다. |
| [어댑터](https://junhyunny.github.io/information/design-pattern/adapter-pattern/) | 호환되지 않는 인터페이스를 연결한다. | 변경한다. |
| [전략](https://junhyunny.github.io/information/design-pattern/strategy-pattern/) | 객체 내부의 알고리즘을 교체한다. | 해당 없음(감싸지 않는다.) |

특히 프록시 패턴은 구조가 거의 같아 헷갈리기 쉽다. Refactoring Guru에서는 프록시가 보통 실제 객체의 생명 주기를 스스로 관리하는 반면, 데코레이터의 조합은 클라이언트가 결정한다고 설명한다.

#### TEST CODE REPOSITORY

- <https://github.com/Junhyunny/blog-in-action/tree/master/2026-12-19-decorator-pattern>

#### REFERENCE

- [Gangs of Four (GoF) Design Patterns](https://product.kyobobook.co.kr/detail/S000000676784)
- Effective Java 3rd Edition, Item 18. Favor composition over inheritance
- <https://refactoring.guru/ko/design-patterns/decorator>
- <https://en.wikipedia.org/wiki/Decorator_pattern>
- <https://github.com/jakartaee/servlet/blob/6.0.0-RELEASE/api/src/main/java/jakarta/servlet/http/HttpServletResponseWrapper.java>
- <https://github.com/spring-projects/spring-security/blob/6.5.8/web/src/main/java/org/springframework/security/web/util/OnCommittedResponseWrapper.java>
