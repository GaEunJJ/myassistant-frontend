# 💬 myassistant-frontend — 내 문서 기반 AI 채팅 화면

> 문서를 업로드하면 그 문서를 근거로 AI가 실시간 스트리밍으로 답변하고, 대화별로 이전 맥락을 이어서 질문할 수 있는 채팅 서비스의 프론트엔드

[![CI](https://github.com/GaEunJJ/myassistant-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/GaEunJJ/myassistant-frontend/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss)
![Zustand](https://img.shields.io/badge/Zustand-5-orange?style=flat-square)

> 백엔드 저장소: [my-assistant](https://github.com/GaEunJJ/my-assistant) (Spring Boot 3.5 / WebFlux / Spring AI / PgVector)

### 📚 상세 문서

| 문서 | 내용 |
|---|---|
| [🏗 아키텍처](docs/ARCHITECTURE.md) | 페이지·채팅 흐름, 상태 관리(스토어 4개), 프로젝트 구조, 기술 스택 상세 |
| [📡 API 연동](docs/API.md) | 사용하는 백엔드 엔드포인트, 인증·오류 처리, 업로드 사전 검사 |

---

## ✨ 핵심 기능

| 기능 | 설명 |
|---|---|
| 로그인 | 일반 로그인/회원가입 + 카카오 · 네이버 · Google 소셜 로그인, 새로고침 시 인증 상태 복원 |
| AI 스트리밍 채팅 | SSE로 답변을 토큰 단위 실시간 표시, 답변 아래에 출처(파일명 · 페이지 · 청크) 표시 |
| 대화 이력 | 대화 목록에서 전환 · 새 대화 · 삭제, 이전 질문을 이어서 질문, 새로고침 후 마지막 대화 복원 |
| 문서 관리 | PDF/DOCX/TXT(최대 50MB) 업로드, 인덱싱 상태 · 실패 사유 확인, 2단계 확인 삭제 |
| 오류 처리 | 서버 · 네트워크 오류 시 빈 답변 대신 안내 문구, 입력창이 "응답 중..."에 멈추지 않음 |
| 반응형 | 데스크톱은 사이드바 레이아웃, 모바일은 대화 목록을 다이얼로그로 표시 |

---

## 🛠 기술 스택

| 분류 | 기술 |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui (Radix UI) |
| 상태 · 폼 | Zustand, React Hook Form + Zod |
| 통신 | Axios (REST), Fetch API (SSE 스트리밍) |

---

## 🧩 핵심 구현 포인트

| 구현 | 방법 | 이유 |
|---|---|---|
| SSE 스트리밍 | `EventSource` 대신 **fetch + ReadableStream**으로 직접 파싱 | `EventSource`는 `Authorization` 헤더를 보낼 수 없음 |
| 토큰 단위 렌더링 | 토큰마다 `flushSync`로 즉시 렌더링 | React 일괄 업데이트로 토큰이 몰려서 보이는 현상 방지 |
| 대화 이어가기 | SSE `conversation` 이벤트로 받은 대화 ID를 다음 질문에 전달 | 첫 질문에서 서버가 대화를 만들고 ID를 알려줌 |
| 인덱싱 상태 확인 | 인덱싱 중인 문서가 있을 때만 3초 polling | 불필요한 요청 없이 완료 시점 반영 |
| 업로드 사전 검사 | 백엔드와 같은 형식 · 크기 기준으로 전송 전 검사 | 큰 파일을 보낸 뒤에야 거절되는 낭비 방지 |
| 사용자 전환 | 로그아웃 시 스토어 4개 모두 초기화 | 다른 사용자에게 이전 화면 데이터 노출 방지 |

→ 흐름도와 스토어별 역할은 [아키텍처 문서](docs/ARCHITECTURE.md) 참고

---

## 🚀 실행 방법

### 사전 준비

- Node.js 20.9 이상 (Next.js 16 요구 사항)
- 실행 중인 백엔드 서버 ([실행 방법](https://github.com/GaEunJJ/my-assistant#-로컬-실행-방법))

### 환경 변수

`.env.local` 파일을 생성하고 아래 변수를 설정합니다.

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
```

### 실행

```bash
# 의존성 설치
npm install

# 개발 서버 실행
npm run dev

# 프로덕션 빌드
npm run build
npm run start
```

개발 서버는 기본적으로 [http://localhost:3000](http://localhost:3000)에서 실행됩니다.

---

## 📡 백엔드 연동 요약

- 인증 · 문서 · 대화 · 채팅 API 10개를 사용합니다. 모든 요청에 JWT를 자동으로 붙이고, 401이면 로그인 페이지로 이동합니다.
- 채팅은 `GET /api/chat/stream`의 SSE 이벤트(`conversation` → `sources` → `token` [→ `error`])를 받아 화면에 반영합니다.
- 소셜 로그인은 백엔드가 OAuth2 인증 완료 후 `/auth/callback?token=<JWT>` 로 리다이렉트합니다.

→ 엔드포인트 목록과 오류 처리 방식은 [API 연동 문서](docs/API.md) 참고
