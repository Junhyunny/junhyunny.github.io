---
title: "클라우드플레어 터널(Cloudflare Tunnel) 아키텍처와 보안"
publishedAt: "2026-12-30"
updatedAt: "2026-12-30T18:18:24+09:00"
canonicalPath: "/information/security/cloudflare/cloudflare-tunnel-architecture/"
categories:
  - "information"
  - "security"
  - "cloudflare"
summary: "cloudflared 명령어 한 줄로 로컬 서버를 외부에 공유할 수 있는 이유를 Cloudflare 공식 문서의 아키텍처로 살펴보고, 터널링 방법, 구간별 공격과 방어 조치, 직접 막아야 하는 보안 위험을 정리했다."
recommendedPosts:
  - title: "포워드/리버스 프록시(Forward/Reverse Proxy)"
    href: "https://junhyunny.github.io/information/forward-reverse-proxy/"
  - title: "HTTPS(HyperText Transfer Protocol over Secure Socket Layer)"
    href: "https://junhyunny.github.io/information/https/"
  - title: "2026년 12월 skills.sh 서플라이 체인(supply chain) 공격"
    href: "https://junhyunny.github.io/security/ai-agent/skills/cwe-506/skills-sh-supply-chain-attack/"
---

## 0. 들어가면서

로컬에서 실행 중인 샘플 애플리케이션을 팀원에게 잠시 공유할 일이 있었다. AI 에이전트가 추천한 `cloudflared tunnel` 명령어를 실행하니 외부에서 접속할 수 있는 주소가 바로 만들어졌다. 공유기 포트 포워딩도, 방화벽 설정도, 회원 가입도 필요 없었다.

편리했지만 궁금한 점이 생겼다. 공인 IP도 없는 내 컴퓨터에 어떻게 외부 요청이 도달할까? 이렇게 열어 둬도 안전할까? Cloudflare 공식 문서를 중심으로 아키텍처와 보안에 관해 공부한 내용을 정리했다. 2장의 아키텍처 그림은 공식 문서의 원본이고, 4장의 구간별 그림은 공식 문서를 바탕으로 직접 그렸다. 설명에는 출처를 함께 적었다.

## 1. Cloudflare Tunnel

Cloudflare Tunnel은 공인 IP 주소 없이 내 서버나 서비스를 Cloudflare 네트워크에 연결하는 방법이다. 서버에 `cloudflared`라는 가벼운 데몬(daemon)을 설치하면, 이 데몬이 Cloudflare 네트워크로 향하는 아웃바운드(outbound) 연결을 만든다. ([출처: Cloudflare Tunnel][tunnel-overview-link])

터널은 두 종류로 나눌 수 있다. 내가 사용한 것은 퀵 터널이다.

| 구분 | 퀵 터널(Quick Tunnel) | 일반 터널(Named Tunnel) |
| --- | --- | --- |
| 용도 | 테스트, 개발 | 운영 |
| Cloudflare 계정 | 필요 없음 | 필요 |
| 주소 | 실행할 때마다 바뀌는 `trycloudflare.com` 임의 주소 | 내 도메인의 고정 주소 |
| 수명 | `cloudflared` 프로세스가 실행되는 동안 | 삭제할 때까지 계정에 유지 |
| 가용성 보장 | 없음 | 여러 연결과 레플리카(replica)로 이중화 |

표의 내용은 [Quick Tunnels][quick-tunnels-link]와 [Tunnel fundamentals][tunnel-fundamentals-link] 문서를 참고했다.

## 2. Architecture

### 2.1. 요청이 로컬 서버에 도달하는 과정

공식 문서는 HTTP 요청이 터널을 거쳐 서버에 도달하는 과정을 다음과 같이 그린다.

<div class="block-break">
  <div align="center">
    <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2026/main/cloudflare-tunnel-architecture-01.jpg" width="100%" class="image__border">
  </div>
  <center>https://developers.cloudflare.com/tunnel/</center>
</div>

1. 사용자의 브라우저가 공개 주소로 요청을 보낸다. 이 요청은 내 컴퓨터가 아니라 Cloudflare 엣지(edge) 서버에 도착한다.
2. 엣지 서버는 설정을 확인해 호스트 이름에 연결된 터널을 찾는다.
3. 요청이 터널을 통해 내 컴퓨터에서 실행 중인 `cloudflared` 프로세스로 전달된다.
4. `cloudflared` 프로세스가 `localhost:8080` 같은 로컬 서비스로 요청을 전달한다.

그림의 `example.com`은 퀵 터널에서 `https://<임의의 이름>.trycloudflare.com` 주소에 해당한다. Cloudflare가 임의의 주소를 할당하고, 이 주소로 들어온 요청을 터널을 거쳐 로컬 서비스로 보낸다. ([출처: Tunnel fundamentals][tunnel-fundamentals-link])

### 2.2. 아웃바운드 연결

핵심은 연결을 시작하는 방향이다. **Cloudflare가 내 컴퓨터에 접속하는 것이 아니라, 내 컴퓨터의 `cloudflared` 프로세스가 먼저 Cloudflare에 접속한다.** Cloudflare는 이미 맺어진 연결을 이용해 요청을 전달한다. ([출처: Tunnel fundamentals][tunnel-fundamentals-link])

대부분의 방화벽은 아웃바운드 트래픽을 기본적으로 허용한다. 한 번 연결이 맺어지면 그 안에서 양방향으로 트래픽이 흐르기 때문에 인바운드(inbound) 포트를 열지 않아도 외부 요청을 받을 수 있다. ([출처: Outbound-only connections][outbound-only-link])

연결에 사용하는 포트와 프로토콜은 다음과 같다.

- `cloudflared`는 Cloudflare 네트워크의 `7844` 포트로 접속한다. QUIC 프로토콜이면 UDP, HTTP/2 프로토콜이면 TCP를 사용한다. ([출처: Tunnel with firewall][tunnel-firewall-link])
- 기본값은 QUIC이고, UDP 연결을 만들 수 없으면 HTTP/2로 전환한다. ([출처: Run parameters][run-parameters-link])

회사 네트워크처럼 아웃바운드 트래픽도 제한하는 환경에서 터널이 연결되지 않는다면 `7844` 포트가 막혀 있는지 확인해야 한다.

### 2.3. 연결 이중화

아래 그림은 Cloudflare 레퍼런스 아키텍처 문서에 있는 전체 구조다. 왼쪽 사용자의 요청이 가운데 Cloudflare 네트워크를 거쳐 오른쪽 `cloudflared`가 설치된 환경으로 전달된다.

<div class="block-break">
  <div align="center">
    <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2026/main/cloudflare-tunnel-architecture-02.svg" width="100%" class="image__border">
  </div>
  <center>https://developers.cloudflare.com/reference-architecture/architectures/sase/</center>
</div>

`cloudflared` 하나에서 여러 개의 선이 나온다. 터널을 실행하면 `cloudflared`는 최소 두 곳의 데이터 센터에 있는 서로 다른 서버 네 대와 연결을 맺는다. 연결이나 서버, 데이터 센터 하나에 문제가 생겨도 서비스를 유지하기 위한 구조다. ([출처: Tunnel availability and failover][tunnel-availability-link])

다만 **퀵 터널은 연결을 하나만 사용한다.** `cloudflared` 소스 코드를 보면 퀵 터널을 실행할 때 연결 개수를 1로 덮어쓴다. ([출처: quick_tunnel.go][quick-tunnel-source-link])

```go
// Override the number of connections used. Quick tunnels shouldn't be used for production usage,
// so, use a single connection instead.
_ = sc.c.Set(flags.HaConnections, "1")
```

## 3. How to use

### 3.1. 퀵 터널 실행

macOS 환경이라면 Homebrew로 설치한다. ([출처: Downloads][downloads-link])

```
brew install cloudflared
```

로컬 서버를 실행한 상태에서 다른 터미널을 열고 아래 명령어를 실행한다.

```
cloudflared tunnel --url http://localhost:3000
```

터미널에 출력된 `https://....trycloudflare.com` 주소를 공유하면 된다. `Ctrl+C`로 프로세스를 종료하면 주소도 더 이상 동작하지 않는다.

### 3.2. 이메일 인증 추가

위 명령어로 만든 주소는 **아는 사람이라면 누구나 접속할 수 있다.** 팀원에게만 공유한다면 `--allowed-mail` 옵션으로 접속할 수 있는 사람을 제한하는 것이 좋다. ([출처: Quick Tunnels][quick-tunnels-link])

```
cloudflared tunnel --url http://localhost:3000 \
  --allowed-mail alice@example.com \
  --allowed-mail bob@example.com
```

`'*@example.com'`처럼 도메인 전체를 허용할 수도 있다. 접속한 사람은 이메일 주소를 입력하고, 메일로 받은 일회용 PIN을 입력해야 한다. 양쪽 모두 Cloudflare 계정은 필요 없다.

이 기능은 2026년에 추가됐다. 필요한 최소 버전을 사용 문서는 `2026.9.2`로, 블로그 글은 `2026.9.3`으로 다르게 안내한다. 최신 버전으로 업데이트해서 사용하는 편이 안전하다.

[Cloudflare 블로그][protected-quick-tunnels-link]에서 설명하는 인증 과정은 다음과 같다.

1. 세션이 없는 요청이 들어오면 `cloudflared`가 브라우저를 `login.trycloudflare.com`으로 리다이렉트한다.
2. Cloudflare Access가 일회용 PIN을 메일로 보내고, 입력한 값을 검증한다.
3. 검증을 마치면 서명된 단기 인증 정보가 브라우저를 거쳐 `cloudflared`에 전달된다.
4. `cloudflared`는 서명을 검증하고, 이메일이 허용 목록에 있는지 확인한다.
5. 허용된 사용자라면 최대 4시간 동안 유지되는 세션을 만든다. 허용되지 않은 요청은 로컬 서비스에 전달하지 않는다.

이메일 주소를 확인하는 일은 Cloudflare가, 접속을 허용할지 결정하는 일은 내 컴퓨터의 `cloudflared`가 맡는다. 덕분에 허용 목록은 내 컴퓨터 밖으로 나가지 않는다.

### 3.3. 403 응답이 발생하는 경우

내가 공유하려던 애플리케이션은 `localhost`로 들어온 요청만 받도록 `Host` 헤더를 검사하고 있었다. 이런 애플리케이션은 터널로 접속하면 403 응답을 반환할 수 있다. `Host` 헤더에 `localhost:3000`이 아니라 `trycloudflare.com` 주소가 들어 있기 때문이다.

이때는 `--http-host-header` 옵션으로 로컬 서비스에 전달하는 `Host` 헤더를 바꾼다. ([출처: Origin parameters][origin-parameters-link])

```
cloudflared tunnel --url http://localhost:3000 \
  --http-host-header localhost:3000 \
  --allowed-mail alice@example.com
```

원래 호스트 이름은 `X-Forwarded-Host` 헤더에 담겨 전달된다. ([출처: origin_proxy.go][origin-proxy-source-link]) 이 옵션은 애플리케이션의 보호 장치를 우회하는 설정이기도 하다. 자세한 내용은 5.2절에서 다룬다.

### 3.4. 퀵 터널의 제약 사항

[공식 문서][quick-tunnels-link]에서 안내하는 제약 사항은 다음과 같다.

- 가용성을 보장하지 않는다.
- 동시에 처리 중인 요청은 200개까지 가능하다. 초과한 요청은 `429` 응답을 받는다.
- SSE(Server-Sent Events)를 지원하지 않는다. LLM 응답을 SSE로 스트리밍하는 애플리케이션이라면 정상적으로 동작하지 않을 수 있다.
- 이메일 인증은 브라우저가 필요하다. API 클라이언트나 웹훅(webhook)처럼 사람이 조작하지 않는 클라이언트는 지원하지 않는다.

## 4. Security by section

요청이 지나가는 구간마다 노릴 수 있는 공격이 다르고, 이를 막는 방법도 다르다. 2.1절에서 살펴본 요청의 흐름을 네 구간으로 나눠 살펴보자. 구간을 나눈 기준과 이 장의 그림은 이해를 돕기 위해 필자가 공식 문서의 내용을 바탕으로 직접 만든 것이다.

그림에서 빨간색은 공격, 초록색은 방어 조치, 노란색은 방어 조치만으로 막을 수 없는 남은 위험이다. A, B, C 구간의 방어 조치는 기본으로 적용된다. **D 구간의 이메일 인증만 내가 직접 켜야 한다.**

### 4.1. A 구간: 브라우저에서 엣지 서버까지

<div class="block-break">
  <div align="center">
    <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2026/main/cloudflare-tunnel-architecture-03.png" width="100%" class="image__border">
  </div>
</div>

카페 와이파이처럼 신뢰할 수 없는 네트워크에서는 공격자가 중간에서 통신 내용을 훔쳐보거나 바꿀 수 있다. `https://`로 시작하는 주소로 접속하면 이 구간은 TLS로 암호화된다. 엣지 서버가 방문자에게 제시하는 인증서가 방문자와 Cloudflare 사이의 연결을 보호한다. ([출처: Edge certificates][edge-certificates-link])

HTTPS가 보호하는 것은 전송 중인 데이터다. 주소를 알아낸 사람이 정상적으로 접속하는 것은 막지 못한다. 이 위험은 5.1절에서 다룬다.

### 4.2. B 구간: Cloudflare 네트워크

<div class="block-break">
  <div align="center">
    <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2026/main/cloudflare-tunnel-architecture-04.png" width="100%" class="image__border">
  </div>
</div>

공개된 주소에는 누구나 요청을 보낼 수 있다. 공격자가 대량의 요청을 보내 서비스를 마비시키는 디도스(DDoS) 공격을 시도하면, 그 트래픽을 먼저 받는 곳은 내 컴퓨터가 아니라 엣지 서버다. Cloudflare는 모든 요금제와 서비스에 L3, L4, L7 계층의 디도스 방어를 제공한다고 설명한다. ([출처: DDoS Protection][ddos-protection-link])

공격자가 Cloudflare를 우회해 서버를 직접 공격하려면 서버의 IP 주소를 알아야 한다. 하지만 사용자는 Cloudflare의 주소로 접속하므로 원본 서버의 IP가 드러나지 않는다. ([출처: How Cloudflare works][how-cloudflare-works-link])

대신 Cloudflare는 트래픽의 내용을 볼 수 있는 위치에 있다. 이 위험은 5.4절에서 다룬다.

### 4.3. C 구간: 엣지 서버에서 cloudflared까지

<div class="block-break">
  <div align="center">
    <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2026/main/cloudflare-tunnel-architecture-05.png" width="100%" class="image__border">
  </div>
</div>

이 구간이 터널이다. 그림처럼 **`cloudflared`가 엣지 서버로 먼저 연결을 맺고(①), 엣지 서버는 그 연결을 통해 요청을 전달한다(②).** 연결을 맺는 방향과 요청이 흐르는 방향이 반대다. 이 구간의 방어 조치는 다음과 같다.

- **포트 스캔과 직접 침입**: 포트 포워딩은 공인 IP와 포트를 인터넷에 노출하므로 포트 스캔의 대상이 된다. 터널은 아웃바운드 연결만 사용하므로 방화벽에서 모든 인바운드 트래픽을 차단해도 동작한다. ([출처: Outbound-only connections][outbound-only-link])
- **도청**: 모든 터널 연결은 TLS 1.3을 사용한다. ([출처: Configuration][tunnel-configuration-link])
- **선수집 후해독(harvest now, decrypt later)**: 암호화된 트래픽을 지금 모아 두었다가 나중에 양자 컴퓨터로 해독하려는 공격이다. 이를 막기 위해 양자 내성 암호(post-quantum cryptography)가 결합된 X25519MLKEM768 키 합의를 우선 사용한다. 다만 연결에 문제가 있으면 기존 암호화 방식으로 전환한다. ([출처: Configuration][tunnel-configuration-link])
- **엣지 서버 사칭**: 공격자가 가짜 엣지 서버로 연결을 유도할 수 있다. `cloudflared`는 접속할 서버의 이름을 지정하고, 신뢰하는 루트 인증서로 상대방의 인증서를 검증한다. ([출처: origin_ca.go][tls-config-source-link])
- **원본 서버 사칭**: 반대로 다른 사람이 내 서버인 척 터널에 연결할 수도 있다. 터널은 커넥터의 자격 증명(credentials)으로 원본 서버를 인증한다. ([출처: Outbound-only connections][outbound-only-link]) 퀵 터널도 생성할 때 발급받은 비밀 값을 자격 증명으로 사용한다. ([출처: quick_tunnel.go][quick-tunnel-source-link])

터널을 만드는 `cloudflared` 프로그램 자체의 취약점은 5.6절에서 다룬다.

### 4.4. D 구간: cloudflared에서 로컬 서비스까지

<div class="block-break">
  <div align="center">
    <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2026/main/cloudflare-tunnel-architecture-06.png" width="100%" class="image__border">
  </div>
</div>

앞의 세 구간을 통과한 요청은 내 컴퓨터 안으로 들어온다. 여기서는 누가 접속했는지, 어디까지 접근할 수 있는지가 중요하다.

- **허용하지 않은 사용자의 접속**: `--allowed-mail` 옵션을 사용하면 `cloudflared`가 이메일을 허용 목록과 비교한다. 검사에 실패한 요청은 로컬 서비스에 전달하지 않는다. ([출처: Protected Quick Tunnels][protected-quick-tunnels-link]) 요청이 내 컴퓨터의 `cloudflared`까지는 도달하지만, 그 뒤의 로컬 서비스로는 넘어가지 못한다.
- **다른 서비스 접근**: 터널 설정에 명시한 서비스만 외부에 노출된다. ([출처: Tunnel with firewall][tunnel-firewall-link]) `--url http://localhost:3000` 옵션으로 실행했다면 `5432` 포트에서 실행 중인 데이터베이스가 함께 공개되지는 않는다.

`--url` 옵션에 `http://` 주소를 지정하면 이 구간은 암호화되지 않는다. 그래도 `localhost`로 향하는 트래픽은 내 컴퓨터를 벗어나지 않으므로 외부 네트워크에서 도청할 수 없다. 만약 `cloudflared`와 서비스를 서로 다른 컴퓨터에서 실행한다면 이 구간도 HTTPS로 연결하는 것이 좋다.

정리하면 **A, B, C 구간의 방어 조치가 보호하는 것은 "연결 경로"다.** 공식 문서도 터널은 연결을 제공할 뿐, 각 리소스에 대한 접근은 별도로 제어한다고 설명한다. ([출처: Tunnel fundamentals][tunnel-fundamentals-link]) 공격자가 보낸 요청이라도 주소가 맞고 형식이 정상이라면 로컬 서비스까지 안전하게 배달된다. 그래서 D 구간의 인증과 애플리케이션 자체의 보안이 중요하다. 애플리케이션의 위험은 5.2절과 5.3절에서 다룬다.

## 5. Security risks

구간별 방어 조치만으로는 막을 수 없는 위험을 살펴보자.

### 5.1. 인증 없는 공개 주소

가장 큰 위험은 기본 퀵 터널에 인증이 없다는 점이다. Cloudflare는 퀵 터널에서 호스트 이름 자체가 접근 제어 수단이며, 주소를 아는 사람은 누구나 서비스에 접근할 수 있다고 설명한다. 민감한 서비스라면 애플리케이션 수준의 인증을 추가하라고 안내한다. ([출처: Sandbox security model][sandbox-security-link])

주소를 추측하기는 어렵지만, 메신저에 붙여 넣은 링크는 다른 채널로 전달되거나 브라우저 기록에 남을 수 있다. LLM API를 호출하는 애플리케이션이라면 데이터 유출뿐만 아니라 비용 문제로도 이어진다. 주소를 얻은 사람이 요청을 보낼 때마다 요금은 내 계정에 청구된다.

### 5.2. localhost를 신뢰하는 애플리케이션

개발용 애플리케이션은 "로컬에서만 접속한다"고 가정하고 만든 경우가 많다. 터널은 이 가정을 깨뜨린다. 이 절의 내용은 앞서 살펴본 동작 방식을 바탕으로 필자가 정리한 것이다.

- `cloudflared`는 같은 컴퓨터에서 로컬 서비스에 접속한다. 애플리케이션이 보기에는 외부 사용자의 요청도 `127.0.0.1`에서 온 것처럼 보인다. IP 주소로 관리자 기능을 보호하고 있다면 우회된다.
- `--http-host-header localhost:3000` 옵션을 사용하면 `Host` 헤더 검사도 통과한다. 이 검사가 유일한 보호 장치였다면 외부에 그대로 공개된다.

따라서 `--http-host-header` 옵션을 사용할 때는 `--allowed-mail` 옵션을 함께 사용하는 것이 좋다.

### 5.3. 애플리케이션 자체의 취약점

터널은 암호화된 통로일 뿐 애플리케이션의 취약점을 고쳐 주지 않는다. 애플리케이션에 원격 코드 실행(RCE)이나 경로 탐색(path traversal) 취약점이 있다면 공격자는 터널을 통해 내 컴퓨터까지 접근할 수 있다. 특히 개발 서버는 상세한 에러 메시지나 소스 맵, 디버그 엔드포인트를 노출하기 쉽다.

Cloudflare 문서는 터널을 지나는 트래픽에 WAF와 디도스 방어가 적용된다고 설명한다. ([출처: Cloudflare Tunnel][tunnel-overview-link]) 하지만 계정이 없는 퀵 터널에는 WAF 규칙을 직접 관리할 화면이 없고, 어떤 규칙이 적용되는지 설명하는 내용도 찾지 못했다. 퀵 터널에서는 WAF가 막아 줄 것이라고 기대하지 않는 편이 좋다.

### 5.4. Cloudflare가 볼 수 있는 평문

브라우저와 내 컴퓨터 사이의 통신이 종단 간 암호화(end-to-end encryption)되는 것은 아니다. Cloudflare를 거치는 HTTPS 연결은 방문자와 Cloudflare, Cloudflare와 원본 서버 사이의 두 연결로 나뉜다. ([출처: Encryption modes][ssl-modes-link]) Cloudflare는 TLS 종료(TLS termination) 지점에서 트래픽을 복호화해 검사하고 보안 규칙을 적용한다. ([출처: Regional Services][regional-services-link])

즉, **구간마다 암호화되지만 Cloudflare는 내용을 볼 수 있는 위치에 있다.** 고객 정보나 회사 기밀을 다룬다면 Cloudflare를 신뢰할 수 있는지, 회사의 보안 정책이 허용하는지 먼저 확인해야 한다.

### 5.5. 공격자의 터널 악용

계정 없이 쓸 수 있다는 장점은 공격자에게도 똑같이 적용된다. 보안 기업 Proofpoint는 2024년에 공격자들이 퀵 터널을 이용해 원격 제어 악성코드(RAT)를 유포하는 사례가 늘고 있다고 발표했다. 주소가 임시로 만들어지고 금방 사라져 차단 목록으로 막기 어렵다는 점을 노린 것이다. ([출처: Proofpoint][proofpoint-link])

이는 터널을 사용하는 내 컴퓨터의 취약점은 아니다. 하지만 회사 보안 장비가 `trycloudflare.com` 도메인이나 `cloudflared` 실행을 의심스러운 행위로 탐지할 수 있다. 출처를 모르는 `trycloudflare.com` 링크도 열지 않는 것이 좋다.

### 5.6. cloudflared의 취약점

`cloudflared` 저장소에 공개된 보안 권고는 글을 쓰는 시점에 두 건이다. 둘 다 터널을 통한 원격 침입이 아니라, 이미 윈도우 컴퓨터에 접근할 수 있는 사용자가 권한을 높이는 로컬 권한 상승 취약점이다.

| CVE | 영향 | 패치 버전 |
| --- | --- | --- |
| [CVE-2023-1314][cve-2023-1314-link] | 윈도우 32비트용 설치 프로그램 | `2023.3.1` |
| [CVE-2020-24356][cve-2020-24356-link] | 윈도우에서 `C:\etc\` 경로의 설정 파일을 읽는 경우 | `2020.8.1` |

지금 새로 설치하는 버전은 두 취약점이 모두 해결된 상태다. 그래도 내 컴퓨터와 외부를 연결하는 프로그램인 만큼 최신 버전을 유지하는 것이 좋다.

## 6. Checklist

로컬 서버를 잠시 공유할 때 확인할 내용을 정리하면 다음과 같다.

- `--allowed-mail` 옵션으로 접속할 수 있는 사람을 제한한다.
- 운영 데이터베이스나 실제 고객 데이터가 연결되어 있지 않은지 확인한다.
- LLM API처럼 비용이 발생하는 기능에는 사용량 한도와 알림을 설정한다.
- 디버그 모드와 관리자 기능을 끈다.
- 사용이 끝나면 `Ctrl+C`로 터널을 종료한다.
- 회사 컴퓨터라면 터널 사용이 보안 정책에 어긋나지 않는지 확인한다.
- 계속 운영할 서비스라면 퀵 터널 대신 [일반 터널][get-started-link]에 Cloudflare Access를 연결해 사용한다.

## CLOSING

처음에는 명령어 한 줄로 방화벽을 통과하는 것이 위험해 보였다. 구조를 살펴보니 방화벽을 뚫는 것이 아니라, 안에서 밖으로 맺은 연결을 되돌아오는 통로로 활용하는 방식이었다. 연결 경로는 생각보다 안전했고, 정작 신경 써야 할 부분은 누구에게 무엇을 공개하는지였다.

#### REFERENCE

- <https://developers.cloudflare.com/tunnel/>
- <https://developers.cloudflare.com/tunnel/concepts/>
- <https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/>
- <https://developers.cloudflare.com/tunnel/configuration/>
- <https://developers.cloudflare.com/tunnel/downloads/>
- <https://developers.cloudflare.com/tunnel/reference/run-parameters/>
- <https://developers.cloudflare.com/tunnel/reference/origin-parameters/>
- <https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/>
- <https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-availability/>
- <https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-with-firewall/>
- <https://developers.cloudflare.com/reference-architecture/architectures/sase/>
- <https://developers.cloudflare.com/fundamentals/concepts/how-cloudflare-works/>
- <https://developers.cloudflare.com/ddos-protection/about/>
- <https://developers.cloudflare.com/ssl/edge-certificates/>
- <https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/>
- <https://developers.cloudflare.com/data-localization/regional-services/>
- <https://developers.cloudflare.com/sandbox/sdk/concepts/security/>
- <https://blog.cloudflare.com/protected-quick-tunnels/>
- <https://github.com/cloudflare/cloudflared>
- <https://github.com/cloudflare/cloudflared/security/advisories>
- <https://www.proofpoint.com/us/blog/threat-insight/threat-actor-abuses-cloudflare-tunnels-deliver-rats>
- [Cloudflare Docs 라이선스 (CC BY 4.0)](https://github.com/cloudflare/cloudflare-docs#license-and-legal-notices)

[tunnel-overview-link]: https://developers.cloudflare.com/tunnel/
[tunnel-fundamentals-link]: https://developers.cloudflare.com/tunnel/concepts/
[quick-tunnels-link]: https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/
[get-started-link]: https://developers.cloudflare.com/tunnel/get-started/
[tunnel-configuration-link]: https://developers.cloudflare.com/tunnel/configuration/
[downloads-link]: https://developers.cloudflare.com/tunnel/downloads/
[run-parameters-link]: https://developers.cloudflare.com/tunnel/reference/run-parameters/#protocol
[origin-parameters-link]: https://developers.cloudflare.com/tunnel/reference/origin-parameters/#httphostheader
[outbound-only-link]: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/#outbound-only-connections
[tunnel-availability-link]: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-availability/
[tunnel-firewall-link]: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-with-firewall/
[how-cloudflare-works-link]: https://developers.cloudflare.com/fundamentals/concepts/how-cloudflare-works/
[ddos-protection-link]: https://developers.cloudflare.com/ddos-protection/about/
[edge-certificates-link]: https://developers.cloudflare.com/ssl/edge-certificates/
[ssl-modes-link]: https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/
[regional-services-link]: https://developers.cloudflare.com/data-localization/regional-services/
[sandbox-security-link]: https://developers.cloudflare.com/sandbox/sdk/concepts/security/
[protected-quick-tunnels-link]: https://blog.cloudflare.com/protected-quick-tunnels/
[quick-tunnel-source-link]: https://github.com/cloudflare/cloudflared/blob/master/cmd/cloudflared/tunnel/quick_tunnel.go
[tls-config-source-link]: https://github.com/cloudflare/cloudflared/blob/master/tlsconfig/origin_ca.go
[origin-proxy-source-link]: https://github.com/cloudflare/cloudflared/blob/master/ingress/origin_proxy.go
[proofpoint-link]: https://www.proofpoint.com/us/blog/threat-insight/threat-actor-abuses-cloudflare-tunnels-deliver-rats
[cve-2023-1314-link]: https://github.com/cloudflare/cloudflared/security/advisories/GHSA-7mjv-x3jf-545x
[cve-2020-24356-link]: https://github.com/cloudflare/cloudflared/security/advisories/GHSA-hgwp-4vp4-qmm2
