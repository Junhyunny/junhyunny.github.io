---
title: "OncePerRequestFilter 클래스"
publishedAt: "2022-02-11"
updatedAt: "2026-12-03T17:17:13+09:00"
canonicalPath: "/spring-boot/once-per-request-filter/"
categories:
  - "spring-boot"
summary: "포워딩으로 필터 체인이 다시 동작하는 상황에서 일반 필터와 OncePerRequestFilter 클래스의 실행 횟수를 비교하며 그 특징을 정리했다."
recommendedPosts:
  - title: "스프링 필터(Filter), 인터셉터(Interceptor) 그리고 AOP"
    href: "https://junhyunny.github.io/spring-boot/filter-interceptor-and-aop/"
  - title: "Redirect and Forwarding"
    href: "https://junhyunny.github.io/information/redirect-and-forwarding/"
---

## 0. 들어가면서

인증 필터(authentication filter)를 구현한 예시들을 찾아보면 `OncePerRequestFilter` 클래스를 상속받은 경우를 많이 볼 수 있다. 처음 사용해 보는 클래스이고 성격이 특수해서 관련 내용을 정리했다.

## 1. 필터(Filter)

우선 필터 기능부터 간단히 알아보자. 필터는 웹 애플리케이션(Web Application) 영역에서 동작하는 컴포넌트다. 요청이 서블릿 컨테이너(servlet container)에 전달되기 전에 수행된다.

<div class="block-break">
  <div align="center">
    <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/once-per-request-filter-01.png" width="100%" class="image__border">
  </div>
  <center>https://justforchangesake.wordpress.com/2014/05/07/spring-mvc-request-life-cycle/</center>
</div>

필터는 사용자의 요청 정보를 검증하고, 필요하다면 데이터를 추가하거나 변경할 수 있다. 응답 정보도 변경할 수 있다. 주로 인코딩, 보안처럼 전역적으로 처리해야 하는 일을 수행한다. 필터를 활용하는 사례는 다음과 같다.

- 오류 처리 기능
- 인코딩 처리 기능
- 웹 보안 관련 기능 처리
- 데이터 압축이나 변환 기능
- 요청이나 응답에 대한 로그
- 로그인 여부, 권한 검사 같은 인증 기능

## 2. OncePerRequestFilter 클래스

`OncePerRequestFilter` 클래스는 이름에서 유추할 수 있듯이 한 요청에 대해 한 번만 실행되는 필터이다. 포워딩(forwarding)이 발생하면 필터 체인이 다시 동작하기 때문에, 일반 필터는 인증처럼 한 번만 필요한 처리를 불필요하게 여러 번 수행하게 된다.

<div class="block-break" align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/once-per-request-filter-02.png" width="100%" class="image__border image__background_white">
</div>

`OncePerRequestFilter` 클래스의 `doFilter()` 메서드를 열어 보면 어떻게 동작하는지 쉽게 알 수 있다. 동작 순서는 다음과 같다.

1. 처음 실행될 때 `ServletRequest` 객체에 자신의 이름으로 만든 속성(attribute)과 수행 여부를 나타내는 `true` 값을 저장한다.
2. `doFilterInternal()` 메서드로 자신의 기능을 수행한다.
3. 포워딩 등으로 다시 실행되면 요청 객체에 담아 둔 수행 여부를 확인한다. 이미 수행했다면 자신의 동작은 건너뛰고 다음 필터를 실행한다.

```java
public abstract class OncePerRequestFilter extends GenericFilterBean {

    public final void doFilter(ServletRequest request, ServletResponse response, FilterChain filterChain) throws ServletException, IOException {
        if (request instanceof HttpServletRequest && response instanceof HttpServletResponse) {
            HttpServletRequest httpRequest = (HttpServletRequest)request;
            HttpServletResponse httpResponse = (HttpServletResponse)response;
            String alreadyFilteredAttributeName = this.getAlreadyFilteredAttributeName();
            boolean hasAlreadyFilteredAttribute = request.getAttribute(alreadyFilteredAttributeName) != null;
            if (!this.skipDispatch(httpRequest) && !this.shouldNotFilter(httpRequest)) {
                if (hasAlreadyFilteredAttribute) {
                    if (DispatcherType.ERROR.equals(request.getDispatcherType())) {
                        this.doFilterNestedErrorDispatch(httpRequest, httpResponse, filterChain);
                        return;
                    }
                    filterChain.doFilter(request, response);
                } else {
                    request.setAttribute(alreadyFilteredAttributeName, Boolean.TRUE);
                    try {
                        this.doFilterInternal(httpRequest, httpResponse, filterChain);
                    } finally {
                        request.removeAttribute(alreadyFilteredAttributeName);
                    }
                }
            } else {
                filterChain.doFilter(request, response);
            }
        } else {
            throw new ServletException("OncePerRequestFilter just supports HTTP requests");
        }
    }
}
```

## 3. OncePerRequestFilter 클래스 테스트

일반 필터와 `OncePerRequestFilter` 클래스를 상속받은 필터를 만들고, 특정 요청을 포워딩해 두 필터의 수행 횟수를 로그로 비교해 보자.

### 3.1. 테스트용 필터와 컨트롤러 구현

먼저 `Filter` 인터페이스를 구현한 `CustomFilter` 클래스를 살펴보자. `CustomFilter` 클래스는 빈(bean)으로 만들지 않고 일반 클래스로 만들었다. 일반 필터이므로 포워딩할 때 2회 수행될 것으로 예상한다.

```java
package action.in.blog.filters;

import lombok.extern.log4j.Log4j2;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import javax.servlet.*;
import java.io.IOException;

@Log4j2
public class CustomFilter implements Filter {

    @Override
    public void doFilter(ServletRequest servletRequest, ServletResponse servletResponse, FilterChain filterChain) throws IOException, ServletException {
        log.info("doFilter in CustomFilter");
        filterChain.doFilter(servletRequest, servletResponse);
    }
}
```

다음으로 `OncePerRequestFilter` 클래스를 상속받은 `CustomOncePerRequestFilter` 클래스를 살펴보자. 이 클래스는 `@Component` 애너테이션으로 빈을 만든다. `OncePerRequestFilter` 클래스를 상속받았으므로 1회 수행될 것으로 예상한다.

```java
package action.in.blog.filters;

import lombok.extern.log4j.Log4j2;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import javax.servlet.FilterChain;
import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;

@Log4j2
@Component
public class CustomOncePerRequestFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws ServletException, IOException {
        log.info("doFilter in CustomOncePerRequestFilter");
        filterChain.doFilter(request, response);
    }
}
```

마지막으로 웹 애플리케이션 설정을 추가한 `WebConfig` 클래스를 살펴보자. `WebConfig` 클래스는 `CustomFilter` 객체를 필터 체인에 등록한다. `CustomFilter` 클래스를 빈으로 만들지 않은 이유는 등록 과정에서 디스패치(dispatch) 타입을 지정해야 하기 때문이다. 일반적인 필터는 생성할 때 디스패치 타입으로 `REQUEST`만 지정된다. 여기서는 설정을 통해 `REQUEST`, `FORWARD`를 처리할 때 모두 필터가 사용되도록 지정한다. 반면 `OncePerRequestFilter` 필터는 `FORWARD`, `INCLUDE`, `REQUEST`, `ASYNC`, `ERROR` 등 모든 종류의 디스패치에 적용된다.

```java
package action.in.blog.config;

import action.in.blog.filters.CustomFilter;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import javax.servlet.DispatcherType;
import javax.servlet.Filter;
import java.util.EnumSet;

@Configuration
public class WebConfig {

    @Bean
    public FilterRegistrationBean<Filter> filterRegistrationBean() {
        FilterRegistrationBean<Filter> registrationBean = new FilterRegistrationBean();
        registrationBean.setFilter(new CustomFilter());
        registrationBean.addUrlPatterns("/*");
        registrationBean.setDispatcherTypes(EnumSet.of(DispatcherType.REQUEST, DispatcherType.FORWARD));
        return registrationBean;
    }
}
```

테스트를 위해 요청을 포워딩하는 엔드포인트와 리다이렉트하는 엔드포인트를 만든다.

```java
package action.in.blog.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;

@RestController
public class TestController {

    @GetMapping("/will-redirect")
    public void willRedirect(HttpServletResponse response) throws IOException {
        response.sendRedirect("/redirected");
    }

    @GetMapping("/redirected")
    public String redirected() {
        return "redirected";
    }

    @GetMapping("/will-forward")
    public void willForward(
        HttpServletRequest request, 
        HttpServletResponse response
    ) throws IOException, ServletException {
        request.getRequestDispatcher("/forwarded").forward(request, response);
    }

    @GetMapping("/forwarded")
    public String forwarded() {
        return "forwarded";
    }
}
```

### 3.2. 필터 수행 횟수 확인

브라우저로 `/will-forward` 경로에 접근한 뒤 각 필터의 로그가 몇 번 출력되는지 살펴보자. 아래 로그처럼 `doFilter in CustomFilter` 로그는 2회, `doFilter in CustomOncePerRequestFilter` 로그는 1회 출력된다.

```
2022-02-12 06:20:06.727  INFO 94294 --- [nio-8080-exec-1] action.in.blog.filters.CustomFilter      : doFilter in CustomFilter
2022-02-12 06:20:06.728  INFO 94294 --- [nio-8080-exec-1] a.i.b.f.CustomOncePerRequestFilter       : doFilter in CustomOncePerRequestFilter
2022-02-12 06:20:06.744  INFO 94294 --- [nio-8080-exec-1] action.in.blog.filters.CustomFilter      : doFilter in CustomFilter
```

## CLOSING

참고한 글 중에는 리다이렉트(redirect)로 `OncePerRequestFilter` 클래스를 테스트한 경우가 있었는데, 잘 이해되지 않았다. 일반적인 리다이렉트는 브라우저가 서버로부터 리다이렉트하라는 302 응답을 받은 뒤 전달받은 `Location` 주소로 다시 요청하는 과정이다.

<div class="block-break" align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/once-per-request-filter-03.png" width="100%" class="image__border">
</div>

이 경우 서버 입장에서는 요청이 2번 들어온 것이므로 `OncePerRequestFilter` 필터라도 똑같이 2회 수행될 것으로 예상된다. 직접 테스트했을 때도 2회 수행됐는데, 리다이렉트로 `OncePerRequestFilter` 테스트에 성공한 사람은 어떤 설정을 사용했는지 궁금하다.

`MockMvc`를 이용한 포워딩 테스트도 진행하고 싶었지만, 관련 기능은 제공되지 않는 것 같다. 찾아보니 스프링 진영에서도 이에 관한 의견을 나누고 있는 것 같다.

<div align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/once-per-request-filter-04.png" width="100%" class="image__border">
</div>
<center>https://github.com/spring-attic/spring-mvc-showcase/issues/42</center>

#### TEST CODE REPOSITORY

- <https://github.com/Junhyunny/blog-in-action/tree/master/2022-02-11-once-per-request-filter>

#### REFERENCE

- <https://dev-racoon.tistory.com/34>
- <https://dololak.tistory.com/607>
