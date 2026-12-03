---
title: "스프링 API 요청 날짜 포맷 처리"
publishedAt: "2022-04-10"
updatedAt: "2026-12-03T22:11:58+09:00"
canonicalPath: "/spring-boot/spring-request-date-format/"
categories:
  - "spring-boot"
summary: "스프링 API 엔드포인트에서 날짜 문자열을 시간 클래스로 변환하기 위해 @JsonFormat 애너테이션과 @DateTimeFormat 애너테이션을 사용하는 방법을 정리했다."
recommendedPosts:
  - title: "Content-Type 헤더와 스프링 부트 애너테이션"
    href: "https://junhyunny.github.io/information/spring-boot/javascript/content-type-and-spring-annotation/"
---

## 0. 들어가면서

스프링 프레임워크를 사용하는 레거시 시스템을 돌이켜 보면 날짜를 문자열로 넘겨받는 경우가 종종 있었다. 전달받은 문자열을 `SimpleDateFormat` 클래스로 `Date` 객체로 바꾸거나 문자열 그대로 데이터베이스에 저장하는 시스템도 있었다. 이번 글에선 스프링 프레임워크의 API 엔드포인트(endpoint)에서 시간 문자열을 시간 관련 클래스로 쉽게 변환하는 방법을 정리했다.

## 1. @JsonFormat 애너테이션 사용

스프링 프레임워크는 `application/json` 타입의 요청, 응답 메시지를 처리할 때 기본적으로 `jackson` 라이브러리를 사용한다. `@JsonFormat` 애너테이션은 `jackson` 라이브러리의 기능이며, 이 애너테이션을 사용하면 날짜 데이터를 특정 포맷으로 변경할 수 있다. 다음과 같은 상황에 적용할 수 있다.

- `Content-type`이 `application/json`이며 요청 메시지 클래스 앞에 `@RequestBody` 애너테이션이 붙은 경우
- `@RestController` 애너테이션이 붙은 컨트롤러의 응답을 처리하는 경우

스프링 프레임워크는 기본적으로 `json` 타입을 처리하기 위해 `AbstractJackson2HttpMessageConverter` 클래스를 사용한다. `AbstractJackson2HttpMessageConverter` 클래스는 내부에서 다음과 같은 기능을 수행한다.

- `readJavaType` 메서드 - `json` 문자열을 `ObjectMapper` 객체를 이용해 특정 클래스로 변경
- `writeInternal` 메서드 - 특정 클래스를 `ObjectMapper` 객체를 이용해 `json` 문자열로 변경

<div class="block-break" align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/spring-request-date-format-01.png" width="100%" class="image__border image__background_white">
</div>

구현 코드를 살펴보자. 먼저 요청 바디로 사용하는 JacksonRequest 클래스는 다음과 같다.

- `"yyyy-MM-dd HH:mm:ss.SSS"` 문자열 날짜 포맷을 `java.util.Date` 클래스로 전달받는다.
- `"yyyy-MM-dd HH:mm:ss.SSS"` 문자열 날짜 포맷을 `java.sql.Timestamp` 클래스로 전달받는다.
- `"yyyy-MM-dd HH:mm:ss.SSS"` 문자열 날짜 포맷을 `java.time.LocalDateTime` 클래스로 전달받는다.

```java
@RestController
public class JacksonController {

    private static final String datePattern = "yyyy-MM-dd HH:mm:ss.SSS";

    @Getter
    @Setter
    @NoArgsConstructor
    public static class JacksonRequest {
        @JsonFormat(pattern = datePattern)
        private Date date;
        @JsonFormat(pattern = datePattern)
        private Timestamp timestamp;
        @JsonFormat(pattern = datePattern)
        private LocalDateTime localDateTime;
    }
    
    @PostMapping("/jackson")
    public JacksonResponse getJacksonDto(@RequestBody JacksonRequest request) {
        return JacksonResponse.builder()
                .date(request.getDate())
                .timestamp(request.getTimestamp())
                .localDateTime(request.getLocalDateTime())
                .build();
    }
}
```

응답으로 사용하는 JacksonResponse 클래스는 다음과 같다.

- `java.util.Date` 객체를 `"yyyy-MM-dd HH:mm:ss.SSS"` 문자열 날짜 포맷으로 응답한다.
  - 미지정 시 `long`
- `java.sql.Timestamp` 객체를 `"yyyy-MM-dd HH:mm:ss.SSS"` 문자열 날짜 포맷으로 응답한다.
  - 미지정 시 `long`
- `java.time.LocalDateTime` 객체를 `"yyyy-MM-dd HH:mm:ss.SSS"` 문자열 날짜 포맷으로 응답한다.
  - 미지정 시 `"yyyy-MM-dd'T'HH:mm:ss.SSS"`

```java
@RestController
public class JacksonController {

    private static final String datePattern = "yyyy-MM-dd HH:mm:ss.SSS";

    @Getter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class JacksonResponse {
        @JsonFormat(pattern = datePattern)
        private Date date;
        @JsonFormat(pattern = datePattern)
        private Timestamp timestamp;
        @JsonFormat(pattern = datePattern)
        private LocalDateTime localDateTime;
    }

    @PostMapping("/jackson")
    public JacksonResponse getJacksonDto(@RequestBody JacksonRequest request) {
        return JacksonResponse.builder()
                .date(request.getDate())
                .timestamp(request.getTimestamp())
                .localDateTime(request.getLocalDateTime())
                .build();
    }
}
```

앞서 살펴본 클래스들을 사용하는 `/jackson` 엔드포인트는 다음과 같다.

- `@RequestBody` 애너테이션이 붙어 있으므로 요청 메시지를 `JacksonRequest` 객체로 전달받는다.
- `@RestController` 애너테이션이 붙은 컨트롤러 클래스의 반환 값이므로 `json` 형태로 응답한다.

```java

@RestController
public class JacksonController {

    ...

    @PostMapping("/jackson")
    public JacksonResponse getJacksonDto(@RequestBody JacksonRequest request) {
        return JacksonResponse.builder()
                .date(request.getDate())
                .timestamp(request.getTimestamp())
                .localDateTime(request.getLocalDateTime())
                .build();
    }
}
```

테스트 코드로 동작을 검증해 보자. 테스트는 다음 순서로 진행한다.

1. `Content-Type`을 `application/json`으로 지정한다.
2. 요청 메시지 데이터를 `ObjectMapper` 객체를 이용해 `json` 문자열 값으로 변경한다.
  - 날짜, 시간을 `"yyyy-MM-dd HH:mm:ss.SSS"` 형태의 문자열로 전달한다.
3. 응답 메시지에 `"yyyy-MM-dd HH:mm:ss.SSS"` 형태의 문자열로 전달했던 데이터가 그대로 반환되었는지 확인한다.

```java
package action.in.blog.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.HashMap;
import java.util.Map;

import static org.hamcrest.Matchers.equalTo;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

public class JacksonControllerTests {

    @Test
    void givenStringDateFormat_whenGetJacksonDto_thenReturnJacksonResponse() throws Exception {

        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("date", "2022-04-10 10:25:00.000");
        requestBody.put("timestamp", "2022-04-10 10:25:00.000");
        requestBody.put("localDateTime", "2022-04-10 10:25:00.000");

        ObjectMapper objectMapper = new ObjectMapper();

        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new JacksonController()).build();

        mockMvc.perform(
                        post("/jackson")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(requestBody))
                )
                .andExpect(jsonPath("$.date", equalTo("2022-04-10 10:25:00.000")))
                .andExpect(jsonPath("$.timestamp", equalTo("2022-04-10 10:25:00.000")))
                .andExpect(jsonPath("$.localDateTime", equalTo("2022-04-10 10:25:00.000")));
    }
}
```

애플리케이션을 실행하고 `curl` 명령어로 요청을 보내면 다음과 같은 응답을 받는다.

```
% curl -X POST --header "Content-type: application/json" --header "X-USER-HEADER: NORMAL" --data "{\"date\": \"2022-04-10 10:25:00.000\", \"timestamp\": \"2022-04-10 10:25:00.000\", \"localDateTime\": \"2022-04-10 10:25:00.000\"}" http://localhost:8080/jackson | jq .

  % Total    % Received % Xferd  Average Speed   Time    Time     Time  Current
                                 Dload  Upload   Total   Spent    Left  Speed
100   233    0   114  100   119   9186   9589 --:--:-- --:--:-- --:--:--  113k
{
  "date": "2022-04-10 10:25:00.000",
  "timestamp": "2022-04-10 10:25:00.000",
  "localDateTime": "2022-04-10 10:25:00.000"
}
```

## 2. @DateTimeFormat 애너테이션 사용

`@DateTimeFormat` 애너테이션은 스프링 프레임워크가 제공하며, 이 애너테이션을 사용하면 날짜, 시간 형태를 쉽게 변경할 수 있다. 다음과 같은 상황에 적용할 수 있다.

- URL 뒤에 붙는 질의(query)에 날짜 형태의 문자열을 전달받는 경우
- 요청 메시지 클래스에 `@ModelAttribute` 애너테이션이 붙은 경우
  - 컨트롤러에서 별도 애너테이션 없이 클래스로 요청 메시지를 받으면 `@ModelAttribute` 애너테이션이 붙은 것과 같다.
  - `Content-Type: application/x-www-form-urlencoded`인 경우 요청 메시지에 `@ModelAttribute` 애너테이션을 붙여 처리한다.

스프링 프레임워크에서 `URL`에 붙는 key-value 형태의 질의는 `AbstractNamedValueMethodArgumentResolver` 클래스의 `resolveArgument` 메서드가 처리한다. `@ModelAttribute` 애너테이션이 붙은 요청 메시지는 `ModelAttributeMethodProcessor` 클래스의 `resolveArgument` 메서드가 처리한다.

<div class="block-break" align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/spring-request-date-format-02.png" width="85%" class="image__border image__background_white">
</div>

구현 코드를 살펴보자. `@DateTimeFormat` 애너테이션은 문자열을 `java.sql.Timestamp` 타입으로 변환할 때 에러가 발생하므로 `Date`, `LocalDateTime` 타입만 사용했다. 각 메서드는 다음과 같은 요청을 처리한다.

- `requestParam` 메서드
  - URL 뒤에 붙은 key-value 형태의 질의로 전달받는 데이터를 처리한다.
- `modelAttribute` 메서드
  - URL 뒤에 붙은 key-value 형태의 질의로 전달받는 데이터를 처리한다.
  - `form` 태그로 전달받는 요청 메시지를 처리한다.

```java
package action.in.blog.controller;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.*;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.Date;

@RestController
public class DateTimeFormatController {

    private static final String datePattern = "yyyy-MM-dd HH:mm:ss.SSS";

    @Getter
    @Setter
    public static class ModelAttributeDto {
        @DateTimeFormat(pattern = datePattern)
        private Date date;
        @DateTimeFormat(pattern = datePattern)
        private LocalDateTime localDateTime;
    }

    @Getter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class JacksonResponse {
        @JsonFormat(pattern = datePattern, timezone = "Asia/Seoul")
        private Date date;
        @JsonFormat(pattern = datePattern, timezone = "Asia/Seoul")
        private LocalDateTime localDateTime;
    }

    @GetMapping("/request-param")
    public JacksonResponse requestParam(
            @DateTimeFormat(pattern = datePattern)
            @RequestParam("date") Date date,
            @DateTimeFormat(pattern = datePattern)
            @RequestParam("localDateTime") LocalDateTime localDateTime) {
        return JacksonResponse.builder()
                .date(date)
                .localDateTime(localDateTime)
                .build();
    }

    @PostMapping("/model-attribute")
    public JacksonResponse modelAttribute(@ModelAttribute ModelAttributeDto modelAttributeDto) {
        return JacksonResponse.builder()
                .date(modelAttributeDto.getDate())
                .localDateTime(modelAttributeDto.getLocalDateTime())
                .build();
    }
}
```

테스트 코드는 다음과 같다.

- `requestParam` 메서드 테스트
  - 날짜 형태 문자열을 요청 파라미터로 추가한다.
  - 전달한 날짜를 그대로 응답하는지 확인한다.
- `modelAttribute` 메서드 테스트
  - `Content-type`을 `application/x-www-form-urlencoded`로 지정한다.
  - 날짜 형태 문자열을 요청 파라미터로 추가한다.
  - 전달한 날짜를 그대로 응답하는지 확인한다.

```java
package action.in.blog.controller;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.hamcrest.Matchers.equalTo;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

public class DateTimeFormatControllerTests {

    @Test
    void givenStringDateFormat_whenRequestParam_thenReturnJacksonResponse() throws Exception {

        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new DateTimeFormatController()).build();

        mockMvc.perform(
                        get("/request-param")
                                .param("date", "2022-04-10 10:25:00.000")
                                .param("localDateTime", "2022-04-10 10:25:00.000")
                )
                .andExpect(jsonPath("$.date", equalTo("2022-04-10 10:25:00.000")))
                .andExpect(jsonPath("$.localDateTime", equalTo("2022-04-10 10:25:00.000")));
    }

    @Test
    void givenStringDateFormat_whenModelAttribute_thenReturnJacksonResponse() throws Exception {

        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new DateTimeFormatController()).build();

        mockMvc.perform(
                        post("/model-attribute")
                                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                                .param("date", "2022-04-10 10:25:00.000")
                                .param("localDateTime", "2022-04-10 10:25:00.000")
                )
                .andExpect(jsonPath("$.date", equalTo("2022-04-10 10:25:00.000")))
                .andExpect(jsonPath("$.localDateTime", equalTo("2022-04-10 10:25:00.000")));
    }
}
```

애플리케이션을 실행하고 `curl` 명령어로 응답 결과를 확인해 보자. 먼저 `/request-param` 경로로 요청을 보내면서 URL 뒤에 요청 파라미터를 전달한다.

```
% curl "http://localhost:8080/request-param?date=2020-04-10%2010:25:00.000&localDateTime=2020-04-10%2010:25:00.000" | jq .
  % Total    % Received % Xferd  Average Speed   Time    Time     Time  Current
                                 Dload  Upload   Total   Spent    Left  Speed
100    76    0    76    0     0   5713      0 --:--:-- --:--:-- --:--:-- 38000
{
  "date": "2020-04-10 10:25:00.000",
  "localDateTime": "2020-04-10 10:25:00.000"
}
```

`/model-attribute` 경로에도 같은 방식으로 URL 뒤에 요청 파라미터를 전달해 보자.

```
curl -X POST "http://localhost:8080/model-attribute?date=2020-04-10%2010:25:00.000&localDateTime=2020-04-10%2010:25:00.000" | jq . 
  % Total    % Received % Xferd  Average Speed   Time    Time     Time  Current
                                 Dload  Upload   Total   Spent    Left  Speed
100    76    0    76    0     0   5748      0 --:--:-- --:--:-- --:--:-- 38000
{
  "date": "2020-04-10 10:25:00.000",
  "localDateTime": "2020-04-10 10:25:00.000"
}
```

`/model-attribute` 경로로 요청을 보낼 때 `Content-type: x-www-form-urlencoded`를 지정하고 요청 메시지를 key-value 형태로 전달할 수도 있다.

```
curl -X POST -H "Content-type: application/x-www-form-urlencoded" -d "date=2022-04-10+10:25:00.000&localDateTime=2022-04-10+10:25:00.000"  "http://localhost:8080/model-attribute" | jq .
  % Total    % Received % Xferd  Average Speed   Time    Time     Time  Current
                                 Dload  Upload   Total   Spent    Left  Speed
100   142    0    76  100    66   5937   5156 --:--:-- --:--:-- --:--:-- 71000
{
  "date": "2022-04-10 10:25:00.000",
  "localDateTime": "2022-04-10 10:25:00.000"
}
```

#### TEST CODE REPOSITORY

- <https://github.com/Junhyunny/blog-in-action/tree/master/2022-04-10-spring-request-data-format>

#### REFERENCE

- <https://jojoldu.tistory.com/361>
- <https://stackoverflow.com/questions/37871033/spring-datetimeformat-configuration-for-java-time>
