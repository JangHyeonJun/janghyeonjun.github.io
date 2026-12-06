---
title: "Memory Allocator - 게임서버 스터디 발표(2)"
categories: [CS]
tags: [cs, memory, allocation] # 소문자 작성 필요
pin: false # 홈화면 고정
image: # 홈 화면 카드·링크 공유 미리보기용 썸네일
  path: /assets/img/posts/game-server-study-02-memory-allocator.png
  alt: Memory Allocator 발표 표지
  hide_in_post: true # 본문 상단에는 표시하지 않음 (아래 슬라이드 첫 장과 중복)
math: false # 수식
mermaid: false # 표생성 지원도구
---


## Memory Allocator - 게임서버 스터디 발표(2)

{% include embed/pdf.html src='/assets/pdf/game-server-study-02-memory-allocator.pdf' title='Memory Allocator' %}

게임서버 스터디에서 발표했던 두 번째 PPT.
[지난 발표(태초마을로 돌아가자)](/posts/Back-To-Taecho/)에서 다룬 메모리 계층, 캐시 지역성, 분기 예측을 바탕으로
`new` 한 줄 뒤에서 일어나는 일을 [mimalloc 논문(Free List Sharding in Action)](https://www.microsoft.com/en-us/research/uploads/prod/2019/06/mimalloc-tr-v1.pdf)을 따라가며 살펴보는 발표.

#### 주제 선정
1. 지난 발표에서 "빠를수록 비싸고 작다", "같이 쓰는 건 붙여 둔다"를 이야기했는데, 이게 실제로 어떻게 쓰이는지 보여줄 좋은 예시가 메모리 할당기라고 생각했음
2. 예전에 [mimalloc 논문을 요약](/posts/Mi-Malloc/)해 둔 적이 있어서, 이번 기회에 앞뒤 맥락(왜 이런 구조가 나왔는지)까지 붙여서 다시 정리해 보고 싶었음
3. 할당기 자체를 직접 만들 일은 드물지만, 경합 범위를 나누고 / 흔한 경로를 가볍게 하고 / 비용을 더 싼 곳으로 옮기는 방법은 서버 코드 어디에나 통하기 때문
