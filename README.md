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
| AI 스트리밍 채팅 | SSE로 답변을 토큰 단위 실시간 표시, 답변을 마크다운(목록 · 표 · 코드)으로 렌더링, 답변 아래에 출처(파일명 · 페이지 · 청크) 표시 |
| 답변 중지 | 답변 도중 중지 버튼으로 스트림 중단, 받은 데까지의 답변은 "(답변이 중단되었습니다)" 표시와 함께 이력에 남음 |
| 대화 이력 | 대화 목록에서 전환 · 새 대화 · 삭제, 이전 질문을 이어서 질문, 새로고침 후 마지막 대화 복원 |
| 문서 관리 | PDF/DOCX/TXT(최대 50MB) 업로드, 인덱싱 상태 · 실패 사유 확인, 2단계 확인 삭제 |
| 오류 처리 | 서버 · 네트워크 오류 시 빈 답변 대신 안내 문구, 입력창이 응답 중 상태에 멈추지 않음 |
| 반응형 | 데스크톱은 사이드바 레이아웃, 모바일은 대화 목록을 다이얼로그로 표시 |

---

## 🛠 기술 스택

| 분류 | 기술 |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui (Radix UI) |
| 상태 · 폼 | Zustand, React Hook Form + Zod |
| 통신 | Axios (REST), Fetch API (SSE 스트리밍) |
| 렌더링 | react-markdown + remark-gfm (AI 답변 마크다운) |

---

## 🧩 핵심 구현 포인트

| 구현 | 방법 | 이유 |
|---|---|---|
| SSE 스트리밍 | `EventSource` 대신 **fetch + ReadableStream**으로 직접 파싱 | `EventSource`는 `Authorization` 헤더를 보낼 수 없음 |
| 토큰 단위 렌더링 | 토큰마다 `flushSync`로 즉시 렌더링 | React 일괄 업데이트로 토큰이 몰려서 보이는 현상 방지 |
| 민감 정보 URL 미노출 | 질문은 POST 본문으로 보내고, 소셜 로그인은 URL로 받은 1회용 코드를 POST로 JWT와 교환 | 질문 내용과 로그인 토큰이 접속 로그 · 방문 기록에 남지 않음 |
| 답변 마크다운 | `react-markdown`으로 렌더링하되 원문 HTML은 실행하지 않고, 이미지는 대체 텍스트로만 표시 | AI 답변·문서에 섞인 `<script>` 실행(XSS)과 외부 이미지 URL을 통한 정보 유출 방지 |
| 답변 중지 | `AbortController`로 fetch 연결을 끊고, 대화 전환 · 로그아웃 · 페이지 이탈 시에도 자동 중지 | 서버가 연결 끊김을 감지해 LLM 생성을 멈추고(비용 절감) 받은 데까지 저장, 이전 답변 토큰이 다른 대화에 섞이지 않음 |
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

- 인증 · 문서 · 대화 · 채팅 API 11개를 사용합니다. 모든 요청에 JWT를 자동으로 붙이고, 401이면 로그인 페이지로 이동합니다.
- 채팅은 `POST /api/chat/stream`(본문에 질문)의 SSE 이벤트(`conversation` → `sources` → `token` [→ `error`])를 받아 화면에 반영합니다.
- 소셜 로그인은 백엔드가 OAuth2 인증 완료 후 `/auth/callback?code=<1회용 코드>` 로 리다이렉트하고, 콜백 페이지가 `POST /api/auth/oauth2/token`으로 JWT와 교환합니다.

→ 엔드포인트 목록과 오류 처리 방식은 [API 연동 문서](docs/API.md) 참고

---

## 📅 개발 진행 기록

| 시기 | 단계 | 주요 내용 |
|---|---|---|
| 2026-06 | 기반 구축 | Next.js 프로젝트 생성, API 클라이언트 · 인증 스토어, 로그인 · 회원가입, 채팅 페이지와 SSE 스트리밍 |
| 2026-07 | 소셜 로그인 | 카카오 · 네이버 · 구글 로그인 버튼과 OAuth 콜백 |
| 2026-11-10 | 답변 출처 | 답변 아래 출처(파일명 · 페이지 · 청크) 표시 |
| 2026-11-15 | 핵심 기능 완성 | 내 문서 관리(목록 · 상태 · 삭제), 업로드 사전 검사, SSE 오류 처리, 대화 목록 사이드바 · 대화 이어가기 |
| 2026-11-20 | CI | GitHub Actions로 push · PR마다 타입 검사 · 린트 · 빌드, 프로덕션 빌드 오류 수정 |
| 2026-12-27 | 공개 전 점검 | 답변 마크다운 렌더링(HTML 미실행 · 이미지 차단), 답변 중지 버튼, 질문 POST 전송, 소셜 로그인 1회용 코드 교환 |

**다음 작업:** 클라우드 배포(프런트는 Vercel, 백엔드는 AWS Lightsail)와 데모 URL 공개 — 자세한 계획은 [백엔드 README](https://github.com/GaEunJJ/my-assistant#-개발-진행-기록) 참고
