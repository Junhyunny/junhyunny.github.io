---
title: "가위바위보(RPS) 게임 리팩토링"
publishedAt: "2022-03-14"
updatedAt: "2026-12-03T17:27:29+09:00"
canonicalPath: "/java/design-pattern/test-driven-development/refactoring-rps-game/"
categories:
  - "java"
  - "design-pattern"
  - "test-driven-development"
summary: "TDD 예제로 만든 가위바위보 게임을 도마뱀과 스팍 규칙 추가에 대비해 함수형 인터페이스로 enum을 추상화하고 전략 패턴을 적용하며 리팩토링한 과정을 정리했다."
recommendedPosts:
  - title: "전략 패턴(Strategy Pattern)"
    href: "https://junhyunny.github.io/information/design-pattern/strategy-pattern/"
---

## 0. 들어가면서

최근 TDD(Test Driven Development)를 설명하는 시간을 가지면서 간단한 예시로 가위, 바위, 보 게임을 만들었다. 게임 구현 자체는 매우 쉽다. 테스트 코드를 작성해 가는 과정을 소개하기에는 좋은 예제였지만, 리팩토링을 보여 주기에는 애매한 부분이 있었다.

코드를 리팩토링하거나 변경할 때 놓칠 수 있는 버그를 잡아 주는 것이 `TDD` 개발 방식의 가장 큰 장점이라고 생각한다. 그런 관점에서 코드를 크게 리팩토링해 보고 싶었는데, 생각보다 쉽지 않았다. 많은 고민 끝에 함수형 인터페이스로 `enum` 객체를 추상화했는데, 누군가에게 좋은 인사이트가 될 수 있을 것 같아서 글로 정리했다.

## 1. RPS 게임 소개

모두가 아는 가위, 바위, 보 게임이다.

- 가위는 바위에게 지고, 보에게 이긴다.
- 바위는 보에게 지고, 가위에게 이긴다.
- 보는 가위에게 지고, 바위에게 이긴다.

두 명의 플레이어가 가위, 바위, 보 게임을 한다면 총 9가지 경우의 수가 나온다. 간단한 테스트 코드와 구현 코드를 살펴보자.

<div class="block-break">
  <div align="center">
    <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/refactoring-rps-game-01.png" width="50%" class="image__border image__background_white">
  </div>
  <center>https://en.wikipedia.org/wiki/Rock_paper_scissors</center>
</div>

먼저 가위, 바위, 보 게임의 로직이 작성된 `RpsGame` 클래스를 살펴보자.

```java
package action.in.blog.rps;

public class RpsGame {

    public static String play(Hand player1, Hand player2) {
        if (player1.equals(Hand.ROCK)) {
            if (player2.equals(Hand.SCISSORS)) {
                return "PLAYER1";
            } else if (player2.equals(Hand.PAPER)) {
                return "PLAYER2";
            }
        } else if (player1.equals(Hand.PAPER)) {
            if (player2.equals(Hand.ROCK)) {
                return "PLAYER1";
            } else if (player2.equals(Hand.SCISSORS)) {
                return "PLAYER2";
            }
        } else if (player1.equals(Hand.SCISSORS)) {
            if (player2.equals(Hand.PAPER)) {
                return "PLAYER1";
            } else if (player2.equals(Hand.ROCK)) {
                return "PLAYER2";
            }
        }
        return "DRAW";
    }
}
```

`Hand` enum 클래스에는 가위, 바위, 보 객체가 정의되어 있다.

```java
package action.in.blog.rps;

public enum Hand {
    
    SCISSORS, PAPER, ROCK
}
```

지금까지의 코드를 클래스 다이어그램으로 보면 아래와 같다.

<div class="block-break" align="left">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/refactoring-rps-game-02.png" width="35%" class="image__border">
</div>

위에서 살펴본 가위, 바위, 보 로직의 테스트 코드를 살펴보자. 테스트 코드는 상당히 단순하다.

```java
package action.in.blog.rps;

import org.junit.jupiter.api.Test;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;

public class RpsGameTests {

    @Test
    public void rockVsScissors_play_winnerIsPlayer1() {
        String winner = RpsGame.play(Hand.ROCK, Hand.SCISSORS);
        assertThat(winner, equalTo("PLAYER1"));
    }

    @Test
    public void rockVsPaper_play_winnerPlayer2() {
        String winner = RpsGame.play(Hand.ROCK, Hand.PAPER);
        assertThat(winner, equalTo("PLAYER2"));
    }

    @Test
    public void rockVsRock_play_draw() {
        String winner = RpsGame.play(Hand.ROCK, Hand.ROCK);
        assertThat(winner, equalTo("DRAW"));
    }

    @Test
    public void paperVsRock_play_winnerIsPlayer1() {
        String winner = RpsGame.play(Hand.PAPER, Hand.ROCK);
        assertThat(winner, equalTo("PLAYER1"));
    }

    @Test
    public void paperVsScissors_play_winnerPlayer2() {
        String winner = RpsGame.play(Hand.PAPER, Hand.SCISSORS);
        assertThat(winner, equalTo("PLAYER2"));
    }

    @Test
    public void paperVsPaper_play_draw() {
        String winner = RpsGame.play(Hand.PAPER, Hand.PAPER);
        assertThat(winner, equalTo("DRAW"));
    }

    @Test
    public void scissorsVsPaper_play_winnerIsPlayer1() {
        String winner = RpsGame.play(Hand.SCISSORS, Hand.PAPER);
        assertThat(winner, equalTo("PLAYER1"));
    }

    @Test
    public void scissorVsRock_play_winnerPlayer2() {
        String winner = RpsGame.play(Hand.SCISSORS, Hand.ROCK);
        assertThat(winner, equalTo("PLAYER2"));
    }

    @Test
    public void scissorVsScissors_play_draw() {
        String winner = RpsGame.play(Hand.SCISSORS, Hand.SCISSORS);
        assertThat(winner, equalTo("DRAW"));
    }
}
```

## 2. RPS 게임 확장을 위한 리팩토링

사용자들은 오랜 시간 가위, 바위, 보 게임을 즐겼다. 슬슬 인기가 식어 가기 시작하자 개발 팀은 몇 가지 규칙을 더해 게임을 확장하기로 했다. 이번에는 도마뱀(lizard)과 스팍(spock)을 추가하려고 한다.

개발 팀은 게임이 앞으로도 계속 확장될 수 있다고 생각했기 때문에 `RpsGame` 클래스의 `play` 메서드를 계속 변경하는 것은 매우 위험하다고 판단했다. 경우의 수와 코드 줄 수가 늘어나면 코드를 읽고 이해하기 어려워진다. 그래서 `play` 메서드를 사용하는 곳에 영향을 주지 않으면서 이 메서드를 리팩토링하려고 한다.

<div class="block-break">
  <div align="center">
    <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/refactoring-rps-game-03.png" width="50%" class="image__border">
  </div>
  <center>https://m.post.naver.com/viewer/postView.naver?volumeNo=23912903&memberNo=39735121</center>
</div>

함수형 인터페이스를 이용해 `Hand` enum 클래스의 기능을 확장한다. 가위, 바위, 보 게임의 로직을 분리해 각 enum 객체에 위임한다. 각 객체는 상대방과 대결했을 때 다음과 같은 결과를 반환한다.

- 자신이 이기면 1을 반환한다.
- 자신이 지면 -1을 반환한다.
- 비기면 0을 반환한다.

```java
package action.in.blog.rps;

import java.util.function.Function;

public enum Hand {

    SCISSORS("SCISSORS", (otherHand) -> {
        if (otherHand.value.equals("PAPER")) {
            return 1;
        } else if (otherHand.value.equals("ROCK")) {
            return -1;
        }
        return 0;
    }),
    PAPER("PAPER", (otherHand) -> {
        if (otherHand.value.equals("ROCK")) {
            return 1;
        } else if (otherHand.value.equals("SCISSORS")) {
            return -1;
        }
        return 0;
    }),
    ROCK("ROCK", (otherHand) -> {
        if (otherHand.value.equals("SCISSORS")) {
            return 1;
        } else if (otherHand.value.equals("PAPER")) {
            return -1;
        }
        return 0;
    });

    private final String value;
    private final Function<Hand, Integer> versus;

    Hand(String value, Function<Hand, Integer> versus) {
        this.value = value;
        this.versus = versus;
    }

    public int versus(Hand otherHand) {
        return this.versus.apply(otherHand);
    }
}
```

나중에 도마뱀과 스팍을 추가할 때는 각각 대결해서 나올 수 있는 경우의 수를 함께 추가한다. 물론 이때 가위, 바위, 보 객체의 판정 함수도 변경해야 한다.

`RpsGame` 클래스의 로직을 변경해 보자. 승패를 판단하는 책임을 각 객체에 넘겼으니 `RpsGame` 클래스는 플레이어끼리 겨룬 결과만 확인한다. 아래처럼 리팩토링하면 앞으로 `Hand` 객체에 도마뱀과 스팍이 추가되어도 핵심 로직인 `play` 메서드는 바뀌지 않는다. 결과에 따른 승패는 다음과 같다.

- 결과가 1인 경우 `PLAYER1`이 승리자이다.
- 결과가 -1인 경우 `PLAYER2`가 승리자이다.
- 결과가 0인 경우 무승부이다.

```java
package action.in.blog.rps;

public class RpsGame {
    public static String play(Hand player1, Hand player2) {
        int result = player1.versus(player2);
        if (result == 1) {
            return "PLAYER1";
        } else if (result == -1) {
            return "PLAYER2";
        }
        return "DRAW";
    }
}
```

변경된 클래스 다이어그램은 다음과 같다.

<div align="left">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/refactoring-rps-game-04.png" width="35%" class="image__border">
</div>

## 3. 더 나아가 전략 패턴 적용하기

코드는 변경하지 않는 것이 가장 안전하다. 리팩토링으로 `RpsGame` 클래스의 `play` 메서드를 변경할 위험은 줄였다. 그런데 이번에는 `Hand` enum 클래스가 문제다. 앞으로 객체가 추가되거나 삭제되면 `Hand` enum 클래스에 많은 변경이 생길 것 같다. 게임을 더 안정적으로 확장하고 싶은 개발자는 [전략 패턴(strategy pattern)][strategy-pattern-link]을 적용하기로 했다. 다음과 같이 가위, 바위, 보 게임 전략 인터페이스를 정의한다. `versus` 메서드는 다른 플레이어와 대결한 결과를 반환한다.

```java
package action.in.blog.rps.strategy;

import action.in.blog.rps.Hand;

public interface RpsStrategy {

    int versus(Hand otherHand);
}
```

각 전략 클래스를 살펴보자. 먼저 `NormalPaperStrategy` 클래스는 자신이 보일 때의 경우의 수를 결정한다.

```java
package action.in.blog.rps.strategy.impl;

import action.in.blog.rps.Hand;
import action.in.blog.rps.strategy.RpsStrategy;

public class NormalPaperStrategy implements RpsStrategy {

    @Override
    public int versus(Hand otherHand) {
        if (otherHand.equals(Hand.ROCK)) {
            return 1;
        } else if (otherHand.equals(Hand.SCISSORS)) {
            return -1;
        }
        return 0;
    }
}
```

`NormalRockStrategy` 클래스는 자신이 바위일 때의 경우의 수를 결정한다.

```java
package action.in.blog.rps.strategy.impl;

import action.in.blog.rps.Hand;
import action.in.blog.rps.strategy.RpsStrategy;

public class NormalRockStrategy implements RpsStrategy {

    @Override
    public int versus(Hand otherHand) {
        if (otherHand.equals(Hand.SCISSORS)) {
            return 1;
        } else if (otherHand.equals(Hand.PAPER)) {
            return -1;
        }
        return 0;
    }
}
```

`NormalScissorsStrategy` 클래스는 자신이 가위일 때의 경우의 수를 결정한다.

```java
package action.in.blog.rps.strategy.impl;

import action.in.blog.rps.Hand;
import action.in.blog.rps.strategy.RpsStrategy;

public class NormalScissorsStrategy implements RpsStrategy {

    @Override
    public int versus(Hand otherHand) {
        if (otherHand.equals(Hand.PAPER)) {
            return 1;
        } else if (otherHand.equals(Hand.ROCK)) {
            return -1;
        }
        return 0;
    }
}
```

`Hand` enum 클래스 코드를 변경한다. 각 객체에 알맞은 전략 클래스를 연결한다. 도마뱀과 스팍이 추가되더라도 알맞은 전략 클래스를 만들어 기능을 확장하면 된다.

```java
package action.in.blog.rps;

import action.in.blog.rps.strategy.RpsStrategy;
import action.in.blog.rps.strategy.impl.NormalPaperStrategy;
import action.in.blog.rps.strategy.impl.NormalRockStrategy;
import action.in.blog.rps.strategy.impl.NormalScissorsStrategy;

public enum Hand {

    SCISSORS(new NormalScissorsStrategy()),
    PAPER(new NormalPaperStrategy()),
    ROCK(new NormalRockStrategy());

//    SCISSORS(new ExtendedScissorsStrategy()),
//    PAPER(new ExtendedPaperStrategy()),
//    ROCK(new ExtendedRockStrategy()),
//    LIZARD(new ExtendedLizardStrategy()),
//    SPOCK(new ExtendedSpockStrategy());

    private final RpsStrategy strategy;

    Hand(RpsStrategy strategy) {
        this.strategy = strategy;
    }

    public int versus(Hand otherHand) {
        return strategy.versus(otherHand);
    }
}
```

최종 클래스 다이어그램은 다음과 같다.

<div align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/refactoring-rps-game-05.png" width="100%" class="image__border">
</div>

## CLOSING

추가될 기능을 고려하고, 개방-폐쇄 원칙(OCP, Open-Closed Principle)을 만족하기 위해 많은 리팩토링 작업을 했다. 그럼에도 개발자는 변경을 두려워하지 않는다. 이미 기본 시나리오가 정상적으로 동작하는지 확인할 수 있는 테스트 코드가 있기 때문이다.

<div align="left">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/refactoring-rps-game-06.png" width="100%" class="image__border">
</div>

#### TEST CODE REPOSITORY

- <https://github.com/Junhyunny/blog-in-action/tree/master/2022-03-14-refactoring-rps-game>

[strategy-pattern-link]: https://junhyunny.github.io/information/design-pattern/strategy-pattern/
