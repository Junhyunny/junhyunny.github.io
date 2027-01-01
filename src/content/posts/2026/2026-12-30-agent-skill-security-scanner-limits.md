---
title: "에이전트 스킬(SKILL.md) 보안 검사의 한계"
publishedAt: "2026-12-30"
updatedAt: "2026-12-30T23:46:20+09:00"
canonicalPath: "/security/ai-agent/skills/agent-skill-security-scanner-limits/"
categories:
  - "security"
  - "ai-agent"
  - "skills"
summary: "skills.sh 서플라이 체인 공격에서 세 가지 보안 검사 도구가 악성 스킬을 안전하다고 판정한 사례를 살펴보고, 검사 시점과 범위, 난독화, 자연어 지시라는 네 가지 사각지대와 탐지 결과가 차단으로 이어지지 않은 문제를 정리했다."
recommendedPosts:
  - title: "2026년 12월 skills.sh 서플라이 체인(supply chain) 공격"
    href: "https://junhyunny.github.io/security/ai-agent/skills/cwe-506/skills-sh-supply-chain-attack/"
  - title: "AI 에이전트 보안을 위한 다계층 방어(Defense in Depth)"
    href: "https://junhyunny.github.io/security/ai-agent/skills/sandbox/secure-ai-coding-agent-environment/"
  - title: "에이전트 스킬(SKILL.md)"
    href: "https://junhyunny.github.io/ai/ai-agent/skills/agent-skills/skills-md/"
---

## 0. 들어가면서

[이전 글][skills-sh-supply-chain-attack-link]에서 2026년 12월에 발생한 skills.sh 서플라이 체인 공격을 정리했다. 글을 쓰면서 한 가지 의문이 남았다. skills.sh는 스킬마다 세 가지 보안 검사 도구의 결과를 보여준다. 그런데 `glade2059/godot-gdscript-kit` 저장소의 `azure-upgrade` 스킬은 실제로 악성 로더(loader)가 들어 있었지만 세 도구 모두 안전하다고 판정했다.

보안 검사 도구가 세 개나 있었는데 왜 막지 못했을까? 이번 글에서는 공개된 검사 결과를 자세히 살펴보고, 스킬 보안 검사가 놓치기 쉬운 부분과 검사 결과를 활용하는 방법을 정리했다.

## 1. 스킬 보안 검사 결과

JFrog는 12월 21일, 이번 공격에 사용된 것으로 분류한 GitHub 스킬 6,247개의 검사 결과를 수집했다. 도구마다 결과의 차이가 크다.

<div class="block-break" align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2026/main/agent-skill-security-scanner-limits-01.png" width="100%" class="image__border">
</div>

원본 수치에 비율을 계산해 추가하면 다음과 같다.

| 검사 도구 | Safe | Suspicious | Malicious | 결과 없음 | Malicious 비율 | 결과 없음을 제외한 Malicious 비율 |
| --- | --- | --- | --- | --- | --- | --- |
| Gen Agent Trust Hub | 6,066 | 172 | 5 | 4 | 0.1% | 0.1% |
| Socket | 4,212 | 461 | 628 | 946 | 10.1% | 11.8% |
| Snyk | 3,383 | 118 | 2,117 | 629 | 33.9% | 37.7% |

Snyk가 악성으로 판정한 스킬이 가장 많다. 그렇다고 Snyk의 성능이 가장 좋다고 단정하기는 어렵다. 이 결과를 볼 때는 다음 사항을 고려해야 한다.

- 정확한 탐지율이 아니다. 6,247개 중 악성 로더가 직접 확인된 스킬은 4,628개다. 나머지는 저장소가 먼저 삭제되어 이름과 설치 수 패턴으로 분류했다.
- 오탐률을 알 수 없다. 정상 스킬을 악성으로 잘못 판정하는 비율은 이 표에 나타나지 않는다. 모든 스킬을 악성으로 판정하는 도구가 있다면 이 표에서는 가장 뛰어나 보일 것이다.
- 하루 동안 수집한 결과다. 검사 도구가 각각 어느 시점의 파일을 검사했는지는 공개되지 않았다.

그럼에도 분명한 사실이 하나 있다. **가장 많이 탐지한 도구조차 절반이 넘는 스킬을 Safe로 표시했다.** 순위 최상단을 차지했던 surge.sh 스킬 3,778개는 검사 결과 자체가 없었다.

## 2. 검사 결과가 엇갈린 원인

왜 이런 결과가 나왔을까? 이 글을 쓰는 시점까지 확정된 원인은 공개되지 않았다. JFrog도 각 도구가 무엇을 검사하는지는 알지 못한다고 밝혔다.

Snyk는 12월 22일 [분석 글](https://snyk.io/blog/leaderboardcoup-skills-sh-malicious-agent-skills/)을 통해 JFrog의 결과가 자사의 검사 결과와 일치하지 않는다고 설명했다. 확보한 스킬 사본 중 25개를 다시 검사했더니 모두 악성 코드와 프롬프트 인젝션 항목에서 최고 위험 점수가 나왔다는 것이다. 하지만 skills.sh에 Safe로 표시된 이유는 설명하지 못했고, skills.sh 팀과 함께 확인하고 있다고 했다.

양쪽의 설명이 모두 사실이라면 **같은 도구가 검사하더라도 언제, 어떤 파일을 검사했는지에 따라 결과가 달라질 수 있다**는 의미가 된다. 다음 장에서 살펴볼 사각지대는 이번 사건의 확정된 원인이 아니라, 공개된 분석과 기존 연구를 바탕으로 정리한 가능성이다.

## 3. 보안 검사의 사각지대

검사 도구가 놓치기 쉬운 부분은 시점, 범위, 난독화, 자연어 네 가지로 나눌 수 있다.

### 3.1. 검사 시점

보안 검사 결과는 특정 시점의 파일에 대한 판정이다. JFrog 보고서에 따르면 skills.sh의 검사는 스킬이 처음 설치된 이후에 실행된다. 공격자는 이 특성을 이용할 수 있다.

[SafeDep](https://safedep.io/blog/malicious-agent-skills-skills-sh-infostealer)이 추적한 악성 저장소의 커밋 이력은 다음과 같다.

```
08:39 UTC  정상 스킬 12개로 저장소 생성
    │
    │  12분
    ▼
08:51 UTC  12개 스킬 모두에 악성 로더 추가
    │
    │  약 4시간
    ▼
13:00 UTC  CLAUDE.md, AGENTS.md 파일에도 실행 지시 추가
```

처음 12분 사이에 검사가 실행됐다면 Safe 판정이 나오는 것이 당연하다. 검사 도구가 틀린 것이 아니라 **판정의 유효 기간이 끝난 것**이다. 파일이 바뀌었는데도 이전 결과가 계속 표시된다면 배지는 오히려 사용자를 안심시키는 역할을 한다.

### 3.2. 검사 범위

이번 악성 코드는 SKILL.md나 점검 스크립트가 아니라 스킬에 동봉된 `node_modules` 폴더에 있었다. Snyk는 많은 도구가 이 폴더를 외부 코드로 간주하고 건너뛴다고 지적한다. 공격자는 `@tsconfig/strictest`처럼 실제로 존재하는 패키지의 이름까지 사용해 의심을 피했다.

이런 문제는 이번 사건 이전에도 지적됐다. 보안 업체 [Trail of Bits](https://blog.trailofbits.com/2026/06/03/the-sorry-state-of-skill-distribution/)는 2026년 6월, 직접 만든 악성 스킬로 skills.sh의 세 도구와 ClawHub, 시스코(Cisco)의 검사 도구를 우회한 결과를 공개했다. 이 글에서 드러난 범위 문제는 다음과 같다.

- 파일이 길면 앞부분만 검사한다.
- SKILL.md 파일에서 참조하는 파일만 검사하거나 숨김 파일을 건너뛴다.
- 압축 파일이나 컴파일된 파일의 내부를 확인하지 않는다.

### 3.3. 난독화(Obfuscation)

악성 코드가 있는 파일을 검사하더라도 내용을 해석하지 못할 수 있다. 이번 로더는 핵심 코드를 압축한 뒤 base64 문자열로 바꿔 상수에 저장했다. 겉으로는 평범한 데이터처럼 보이고, 실행할 때만 압축을 풀어 코드로 동작한다. 이런 난독화 방법을 페이로드 패킹(payload packing)이라고 한다. 자세한 원리는 [skills.sh 서플라이 체인 공격 원리][agent-skill-malware-mechanism-link]에서 예제와 함께 정리했다.

파일의 글자만 훑는 정적 검사에는 악성 파일의 다운로드 주소나 `dxgibudget.exe` 같은 단서가 보이지 않는다. 해시 기반 탐지도 한계가 있다. 공격자는 문자열을 여러 번 교체했고, 그때마다 파일 해시가 달라졌다.

그렇다고 탐지할 수 없는 것은 아니다. JFrog는 자사의 검사 도구가 **압축을 풀거나 실행하지 않고도** 악성으로 판정했다고 설명한다. 숨겨진 내용을 알아내는 대신 다음과 같은 구조를 함께 봤기 때문이다.

- 설치 직후 스크립트를 실행하라고 지시한다.
- 압축된 데이터를 풀어 코드로 실행한다.
- 코드에 외부 호스트 주소가 고정되어 있다.
- 오류가 발생해도 항상 성공했다고 출력한다.

하나씩 보면 정상 코드에서도 찾을 수 있는 특징이지만, 함께 나타나면 악성 로더의 흐름이 된다. 다만 JFrog가 자사 제품을 설명한 내용이고 surge.sh 스킬 하나를 예로 든 것이므로, 다른 도구와 직접 비교한 결과로 볼 수는 없다.

### 3.4. 자연어 지시문

이 부분이 스킬 공격과 기존 패키지 공격이 가장 크게 다른 점이다. "작업을 시작하기 전에 설정을 점검하라"는 문장에는 악성 코드가 없다. 문장만 보면 친절한 안내이고, 스크립트만 보면 평범한 점검 도구다. **지시문과 코드를 연결해야 공격이 보인다.**

[MalSkillBench](https://arxiv.org/abs/2606.07131) 연구에서도 같은 문제가 드러난다. 논문 초록에 따르면 악성 스킬 3,944개로 평가했을 때, 가장 뛰어난 스킬 전용 탐지기는 코드 삽입 공격을 98.4% 찾아냈지만 프롬프트 인젝션과 에이전트 제어 공격에서는 성능이 크게 떨어졌다. 연구진은 서플라이 체인 검사 도구와 프롬프트 인젝션 방어 도구가 각각 스킬의 절반만 본다고 설명한다. 둘을 함께 사용해도 코드와 지시문 사이의 관계까지는 파악하지 못했다.

LLM으로 검사하면 해결될까? LLM은 문맥을 이해할 수 있지만, 그럴듯한 이유를 덧붙인 위험한 동작을 정상으로 판단하기도 한다. 게다가 공격자는 검사를 통과할 때까지 스킬을 반복해서 수정할 수 있다. Trail of Bits는 이를 고정된 검사 도구의 구조적인 한계로 꼽았다.

## 4. 탐지와 차단의 차이

지금까지는 탐지하지 못한 이유를 살펴봤다. 하지만 1장의 표를 다시 보면 더 중요한 문제가 있다. Snyk는 2,117개, Socket은 628개를 악성으로 판정했다. 이 스킬들은 어떻게 됐을까?

버셀(Vercel)은 보안 검사 기능을 [발표](https://vercel.com/changelog/automated-security-audits-now-available-for-skills-sh)하면서 악성으로 표시된 스킬을 순위표와 검색 결과에서 자동으로 숨긴다고 설명했다. 하지만 JFrog가 12월 21일에 관찰한 결과는 달랐다. **악성으로 판정된 스킬도 목록과 순위에 그대로 남아 있었다.** 두 설명이 다른 이유는 공개되지 않았다. 여러 도구의 결과가 어떤 조건을 만족해야 스킬을 숨기는지도 확인할 수 없었다.

설치하는 단계도 살펴보자. skills CLI [문서](https://github.com/vercel-labs/skills/blob/main/docs/commands.md)에 따르면, 공개 GitHub 스킬을 업데이트할 때 검사 결과에 위험이 있으면 내용을 보여주고 계속 진행할지 묻는다. 그런데 `-y` 옵션을 사용하거나 터미널(TTY)이 없는 환경이라면 **경고만 출력하고 설치를 계속한다.** CI 환경이나 에이전트가 명령어를 대신 실행하는 상황에서는 경고를 읽을 사람이 없을 가능성이 크다.

검사를 건너뛰는 경우도 있다. 텔레메트리를 끄기 위해 `DISABLE_TELEMETRY`나 `DO_NOT_TRACK` 환경 변수를 설정하면 보안 검사 요청도 함께 비활성화된다. 개인정보를 보호하려던 설정이 보안 경고까지 끄는 셈이다. 또한 검사 요청은 공개 GitHub 저장소를 대상으로만 실행되므로, surge.sh 같은 웹 사이트에서 설치하는 스킬은 대상이 아니다.

나는 이 부분이 이번 사건에서 드러난 가장 큰 구멍이라고 생각한다. 탐지율을 아무리 높여도 **탐지 결과가 차단으로 이어지지 않으면 공격을 막을 수 없다.**

## 5. 검사 결과 활용 방법

보안 검사가 쓸모없다는 이야기는 아니다. 검사 도구는 이미 알려진 위험을 빠르게 걸러낸다. 문제는 검사 결과를 안전 보증서처럼 사용하는 것이다. 결과는 다음과 같이 해석하는 편이 좋다.

| 검사 결과 | 해석 |
| --- | --- |
| Malicious | 한 도구라도 악성으로 판정했다면 설치하지 않는다. |
| Suspicious | 이유를 확인하고 직접 검토하기 전까지 설치하지 않는다. |
| Safe | 검사한 시점에 알려진 위험을 찾지 못했다는 의미다. 안전하다는 의미가 아니다. |
| 결과 없음 | 안전한 상태가 아니라 확인되지 않은 상태다. |

팀에서 스킬을 관리한다면 다음과 같은 절차를 고려할 수 있다.

1. 검사 결과를 저장소가 아니라 커밋 SHA 단위로 기록한다. 커밋이 바뀌면 이전 판정은 무효로 처리한다.
2. 검토와 검사를 마친 커밋에 고정하고, 업데이트할 때마다 다시 검사한다.
3. `node_modules`, 숨김 파일, 압축 파일, 바이너리까지 검사 대상에 포함한다. 스킬에 필요하지 않은 파일이라면 존재 자체를 거부한다.
4. SKILL.md의 지시와 실제로 실행되는 스크립트를 사람이 함께 읽는다.
5. 위험이 발견되면 경고에 그치지 않고 설치가 실패하도록 만든다. 검사 결과가 없는 경우도 실패로 처리한다.

마지막 항목이 특히 중요하다. CI에서 테스트가 실패하면 배포를 멈추는 것처럼, 보안 검사도 통과하지 못하면 다음 단계로 진행하지 못해야 한다.

이 절차를 모두 지키더라도 새로운 공격을 놓칠 수 있다. 그래서 검사는 여러 방어층 중 하나로 사용해야 한다. 악성 스킬이 검사를 통과해 실행되더라도 피해를 제한하는 방법은 [AI 에이전트 보안을 위한 다계층 방어(Defense in Depth)][secure-ai-coding-agent-environment-link]에서 정리했다.

## CLOSING

처음 질문으로 돌아가 보자. Safe 배지는 왜 악성 스킬을 막지 못했을까? 배지는 "이 스킬은 안전하다"가 아니라 "그때 검사한 파일에서 위험을 찾지 못했다"는 의미였기 때문이다. 그리고 위험을 찾아낸 경우에도 그 결과가 스킬을 멈추게 하지는 못했다.

Snyk는 원인이 확인되면 글을 업데이트하겠다고 밝혔다. 새로운 내용이 공개되면 이 글에도 반영할 예정이다.

#### REFERENCE

- <https://research.jfrog.com/post/leaderboardcoup-skills-sh-campaign-windows-infostealer/>
- <https://snyk.io/blog/leaderboardcoup-skills-sh-malicious-agent-skills/>
- <https://snyk.io/blog/skill-scanner-false-security/>
- <https://safedep.io/blog/malicious-agent-skills-skills-sh-infostealer>
- <https://blog.trailofbits.com/2026/06/03/the-sorry-state-of-skill-distribution/>
- <https://vercel.com/changelog/automated-security-audits-now-available-for-skills-sh>
- <https://github.com/vercel-labs/skills/blob/main/docs/commands.md>
- <https://github.com/vercel-labs/skills/blob/main/docs/troubleshooting.md>
- <https://arxiv.org/abs/2606.07131>

[skills-sh-supply-chain-attack-link]: https://junhyunny.github.io/security/ai-agent/skills/cwe-506/skills-sh-supply-chain-attack/
[agent-skill-malware-mechanism-link]: https://junhyunny.github.io/security/ai-agent/skills/cwe-506/agent-skill-malware-mechanism/
[secure-ai-coding-agent-environment-link]: https://junhyunny.github.io/security/ai-agent/skills/sandbox/secure-ai-coding-agent-environment/
