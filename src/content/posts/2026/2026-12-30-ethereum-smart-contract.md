---
title: "이더리움 스마트 컨트랙트(Ethereum Smart Contract)"
publishedAt: "2026-12-30"
updatedAt: "2026-12-30T23:46:20+09:00"
canonicalPath: "/blockchain/ethereum/ethereum-smart-contract/"
categories:
  - "blockchain"
  - "ethereum"
summary: "악성코드는 왜 서버 주소를 이더리움 스마트 컨트랙트에 저장했을까? 블록체인을 처음 접하는 개발자의 눈높이에서 스마트 컨트랙트의 개념을 정리하고, 로컬 블록체인에 간단한 컨트랙트를 배포해 값을 읽고 바꿔 본다."
recommendedPosts:
  - title: "skills.sh 서플라이 체인(supply chain) 공격 원리"
    href: "https://junhyunny.github.io/security/ai-agent/skills/cwe-506/agent-skill-malware-mechanism/"
---

## 0. 들어가면서

[skills.sh 서플라이 체인 공격 원리][agent-skill-malware-mechanism-link]를 정리하다가 낯선 용어를 만났다. 정보 탈취 코드가 데이터를 보낼 서버 주소를 `이더리움 스마트 컨트랙트`에서 읽어 온다는 내용이었다. 스마트 컨트랙트가 무엇이기에 서버 주소를 저장할 수 있을까? 이번 글에서는 스마트 컨트랙트의 개념을 정리하고, 간단한 예제를 실행했다.

## 1. 블록체인과 이더리움

일반적인 웹 서비스는 회사가 운영하는 서버와 데이터베이스에 데이터를 저장한다. 데이터를 고치거나 지울 권한도 그 회사에 있다.

블록체인은 네트워크에 참여한 여러 컴퓨터(노드, node)가 같은 데이터를 나눠 보관하는 방식이다. 변경 내역은 블록이라는 단위로 묶이고, 새 블록은 이전 블록 뒤에 차례로 이어진다. 노드들은 정해진 규칙에 따라 어떤 블록을 이어 붙일지 합의한다. 한 노드가 자기 데이터를 마음대로 바꾸더라도 다른 노드는 이를 받아들이지 않는다.

이더리움(Ethereum)은 이런 블록체인 중 하나다. 암호화폐인 이더(ETH)를 주고받은 내역뿐만 아니라 **프로그램도 블록체인에 올려 실행할 수 있다**는 점이 특징이다. 이 프로그램이 스마트 컨트랙트다.

## 2. 스마트 컨트랙트(Smart Contract)

이더리움 공식 문서는 스마트 컨트랙트를 이더리움 블록체인에서 실행되는 프로그램이라고 설명한다. 코드(함수)와 데이터(상태)로 이뤄지며, 블록체인의 특정 주소에 놓인다.

이름은 "계약"이지만 법적인 계약서와는 다르다. 개발자에게 익숙한 개념에 빗대면 **작은 데이터베이스가 딸린 백엔드 API**에 가깝다. 둘을 비교하면 다음과 같다.

| | 일반 백엔드 API | 스마트 컨트랙트 |
| --- | --- | --- |
| 실행 위치 | 회사가 운영하는 서버 | 이더리움 네트워크의 노드 |
| 호출 대상 | URL | 컨트랙트 주소와 함수 |
| 데이터 저장 | 데이터베이스 | 블록체인 |
| 데이터 조회 | 운영자가 허용한 범위 | 누구나 가능 |
| 데이터 변경 | 서버 코드가 정한 권한 | 컨트랙트 코드가 정한 권한 |
| 코드 수정 | 다시 배포해 교체 | 배포한 코드는 수정할 수 없음 |
| 실행 비용 | 서버 운영자가 부담 | 트랜잭션을 보낸 사람이 부담 |

여기서 헷갈리기 쉬운 부분이 있다. 배포한 코드는 바꿀 수 없지만, **컨트랙트에 저장된 데이터는 코드에 정해 둔 방법으로 바꿀 수 있다.** 값을 바꾸는 함수를 만들어 두었다면 그 함수를 호출하면 된다.

## 3. 읽기(Call)와 쓰기(Transaction)

스마트 컨트랙트를 사용할 때는 값을 읽는 일과 바꾸는 일을 구분해야 한다.

값을 바꾸려면 트랜잭션(transaction)을 보내야 한다. 트랜잭션은 계정의 개인 키로 서명한 요청이고, 블록에 포함되면 기록으로 남는다. 요청을 처리하는 데 든 연산량만큼 수수료도 내야 하는데, 이를 가스비(gas fee)라고 한다. 컨트랙트를 배포하는 일도 트랜잭션이므로 가스비가 든다.

값을 읽을 때는 트랜잭션이 필요 없다. 노드 하나에 `eth_call`이라는 요청을 보내면 노드가 자신이 가진 데이터로 결과를 계산해 돌려준다. 블록체인에 새로 기록되는 내용이 없고 가스비도 들지 않는다.

다음 절에서 만들 공지 게시판을 예로 들어 두 과정을 비교하면 다음과 같다.

<div align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2026/main/ethereum-smart-contract-01.png" width="100%" class="image__border">
</div>

## 4. 공지 게시판 컨트랙트

글로만 보면 잘 와닿지 않으니 간단한 공지 게시판을 만들어 보자. 메시지는 누구나 읽을 수 있지만 게시판 주인만 바꿀 수 있다. 스마트 컨트랙트는 주로 솔리디티(Solidity)라는 언어로 작성한다.

```solidity
// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0;

contract NoticeBoard {
    address public owner;   // 게시판 주인의 계정 주소
    string public message;  // 블록체인에 저장되는 값

    // 배포할 때 한 번 실행된다. 배포한 계정이 주인이 된다.
    constructor(string memory initialMessage) {
        owner = msg.sender;
        message = initialMessage;
    }

    // 주인만 메시지를 바꿀 수 있다.
    function setMessage(string memory newMessage) public {
        require(msg.sender == owner, "only owner");
        message = newMessage;
    }
}
```

`contract`는 클래스와 비슷하다. `owner`와 `message`는 블록체인에 저장되는 상태 변수다. `public`을 붙이면 외부에서 값을 읽는 함수가 자동으로 만들어진다.

`msg.sender`는 함수를 호출한 계정의 주소다. 생성자는 컨트랙트를 배포할 때 한 번 실행되므로 배포한 계정이 `owner`가 된다. `setMessage` 함수는 `require`로 호출한 계정이 주인인지 확인하고, 주인이 아니면 실행을 취소한다.

## 5. 로컬 블록체인에서 실행하기

실제 이더리움에 배포하려면 이더가 필요하다. 여기서는 내 컴퓨터에서 테스트용 블록체인을 실행해 주는 하드햇(Hardhat)을 사용한다. 지갑을 만들거나 돈을 쓸 필요가 없다.

예제 코드를 내려받은 폴더에서 패키지를 설치하고 로컬 블록체인을 실행한다.

```
$ npm install
$ npx hardhat node
```

다음은 컨트랙트를 배포하고 값을 읽고 쓰는 코드다. 컴파일에는 `solc`, 블록체인과 통신하는 데는 `ethers` 라이브러리를 사용했다.

```js
// run.mjs
import { readFileSync } from "node:fs";
import solc from "solc";
import { ContractFactory, JsonRpcProvider } from "ethers";

// (1) 솔리디티 코드를 컴파일한다.
const input = {
  language: "Solidity",
  sources: { "NoticeBoard.sol": { content: readFileSync("NoticeBoard.sol", "utf8") } },
  settings: { outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } } },
};
const output = JSON.parse(solc.compile(JSON.stringify(input)));
const { abi, evm } = output.contracts["NoticeBoard.sol"].NoticeBoard;

// (2) 로컬 블록체인에 연결하고, 테스트 계정 두 개를 준비한다.
const provider = new JsonRpcProvider("http://127.0.0.1:8545", undefined, { cacheTimeout: -1 });
const owner = await provider.getSigner(0);
const stranger = await provider.getSigner(1);

// (3) 주인 계정으로 컨트랙트를 배포한다.
const board = await new ContractFactory(abi, evm.bytecode.object, owner).deploy("첫 번째 공지");
await board.waitForDeployment();
console.log("컨트랙트 주소:", await board.getAddress());

// (4) 값 읽기: 계정 없이 조회한다. 블록이 늘어나지 않는다.
const reader = board.connect(provider);
console.log("읽기:", await reader.message(), "/ 블록 번호:", await provider.getBlockNumber());

// (5) 값 쓰기: 주인이 트랜잭션을 보낸다. 가스비가 들고 블록이 늘어난다.
const receipt = await (await board.setMessage("두 번째 공지")).wait();
console.log("쓰기: 사용한 가스", receipt.gasUsed.toString(), "/ 블록 번호:", receipt.blockNumber);
console.log("읽기:", await reader.message(), "/ 블록 번호:", await provider.getBlockNumber());

// (6) 주인이 아닌 계정이 값을 바꾸려고 하면 거절된다.
try {
  await board.connect(stranger).setMessage("가짜 공지");
} catch (error) {
  console.log("다른 계정의 쓰기 실패:", error.reason);
}

// (7) 값을 바꾼 뒤에도 이전 블록 시점의 값을 조회할 수 있다.
console.log("1번 블록 시점의 값:", await reader.message({ blockTag: 1 }));
```

다른 터미널에서 실행한 결과는 다음과 같다.

```
$ node run.mjs
컨트랙트 주소: 0x5FbDB2315678afecb367f032d93F642f64180aa3
읽기: 첫 번째 공지 / 블록 번호: 1
쓰기: 사용한 가스 30367 / 블록 번호: 2
읽기: 두 번째 공지 / 블록 번호: 2
다른 계정의 쓰기 실패: only owner
1번 블록 시점의 값: 첫 번째 공지
```

실행 결과에서 앞서 정리한 특징을 확인할 수 있다.

- 값을 읽을 때는 블록 번호가 그대로지만, 값을 바꾸면 블록이 하나 늘고 가스를 사용한다.
- 주인이 아닌 계정이 메시지를 바꾸려고 하면 `only owner` 오류가 발생한다.
- 메시지를 바꾼 뒤에도 1번 블록을 기준으로 조회하면 이전 메시지가 나온다. 현재 값은 바뀌어도 변경 이력은 블록체인에 남기 때문이다.

이런 특징 때문에 비밀번호나 개인 정보를 컨트랙트에 저장해서는 안 된다. 상태 변수에 `private`을 붙여도 다른 컨트랙트의 접근을 막을 뿐, 블록체인에 저장된 값 자체가 암호화되지는 않는다.

## 6. EtherHiding

다시 처음의 궁금증으로 돌아가 보자. 예제의 `message`에 공지 대신 서버 주소가 들어 있다면 어떨까? 악성코드는 컨트랙트에서 주소를 읽어 공격자의 서버에 접속할 수 있다. 이처럼 블록체인에 악성 코드나 서버 주소를 숨겨 두는 기법을 EtherHiding이라고 한다. 공격자가 얻는 이점은 앞에서 살펴본 특징과 이어진다.

- 컨트랙트는 기본적으로 삭제할 수 없다. 일반 서버처럼 호스팅 업체에 신고해 내리기 어렵다.
- 서버가 차단되면 컨트랙트에 저장된 주소만 바꾸면 된다. 이미 배포한 악성코드를 수정할 필요가 없다.
- 값을 읽는 데 가스비가 들지 않고, 조회 기록이 블록체인에 남지 않는다.

그렇다고 막을 방법이 없는 건 아니다. 악성코드도 컨트랙트를 조회하려면 이더리움 노드에 요청을 보내야 한다. 블록체인을 사용할 일이 없는 개발 환경이라면 이런 요청 자체가 의심할 만한 단서다. 공격자가 주소를 바꾼 이력도 블록체인에 공개되므로 조사하는 쪽에서 추적할 수 있다.

## CLOSING

스마트 컨트랙트라는 이름 때문에 어렵게 느껴졌지만, 블록체인에 올려 둔 프로그램이라고 생각하니 이해하기 쉬웠다. 누구나 값을 읽을 수 있고, 배포한 코드는 바꿀 수 없으며, 변경 이력이 남는다. 투명한 서비스를 만드는 데 유용한 특징이지만, 공격자에게는 쉽게 내려가지 않는 주소록이 되기도 한다.

#### TEST CODE REPOSITORY

- <https://github.com/Junhyunny/blog-in-action/tree/master/2026-12-30-ethereum-smart-contract>

#### REFERENCE

- <https://ethereum.org/en/developers/docs/smart-contracts/>
- <https://ethereum.org/en/developers/docs/accounts/>
- <https://ethereum.org/en/developers/docs/gas/>
- <https://ethereum.org/en/developers/docs/apis/json-rpc/>
- <https://docs.soliditylang.org/en/latest/introduction-to-smart-contracts.html>
- <https://research.jfrog.com/post/leaderboardcoup-skills-sh-campaign-windows-infostealer/>

[agent-skill-malware-mechanism-link]: https://junhyunny.github.io/security/ai-agent/skills/cwe-506/agent-skill-malware-mechanism/
