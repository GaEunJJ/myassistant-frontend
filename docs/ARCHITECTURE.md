# 🏗 아키텍처

> [← README로 돌아가기](../README.md) · [아키텍처](ARCHITECTURE.md) · [API 연동](API.md)

## 목차

- [페이지 흐름](#페이지-흐름)
- [채팅 흐름](#채팅-흐름)
- [상태 관리](#상태-관리)
- [프로젝트 구조](#프로젝트-구조)
- [기술 스택 상세](#기술-스택-상세)

---

## 페이지 흐름

```
/  →  /chat (비로그인 시 /login으로 리다이렉트)

/login       로그인 (일반 + 소셜)
/register    회원가입
/chat        AI 채팅 (인증 필요)
/auth/callback  소셜 로그인 콜백 (JWT 추출 후 /chat 이동)
```

---

## 채팅 흐름

```
질문 전송 (현재 conversationId 포함, 새 대화면 생략)
   │
   ▼  SSE 이벤트 수신
conversation  → 서버가 발급한 대화 ID 저장, 사이드바 맨 위로 올림
sources       → 답변 말풍선에 출처 표시
token (N건)   → 답변 말풍선에 이어붙이기 (flushSync로 즉시 렌더링)
error         → ⚠️ 안내 문구 표시
```

- `EventSource`는 `Authorization` 헤더를 붙일 수 없어 **fetch + ReadableStream**으로 SSE를 직접 파싱 (`lib/api/chat.ts`)
- fetch 청크 경계와 SSE 이벤트 경계가 다를 수 있어 빈 줄(`\n\n`) 단위로 버퍼링해 완전한 이벤트만 처리
- 401이면 토큰 삭제 후 로그인 페이지로 이동, 그 외 4xx/5xx·`error` 이벤트·네트워크 오류는 답변 자리에 안내 문구 표시
- 예외가 나도 `finally`에서 스트리밍 상태를 해제해 입력창이 "응답 중..."에 멈추지 않음

---

## 상태 관리

Zustand 스토어 4개로 화면 상태를 나누고, 로그아웃 시 모두 초기화해 다른 사용자에게 이전 데이터가 보이지 않게 합니다.

| 스토어 | 상태 | 비고 |
|---|---|---|
| `authStore` | JWT 토큰, 사용자명, 로그인 여부 | localStorage에 저장 · 새로고침 시 복원 |
| `chatStore` | 현재 대화 ID, 메시지 목록, 스트리밍 여부 | 첫 질문 시 서버가 발급한 대화 ID 기록 |
| `conversationStore` | 대화 목록 | SSE `conversation` 이벤트로 목록 재조회 없이 맨 위로 갱신 |
| `documentStore` | 내 문서 목록 | 인덱싱 중인 문서가 있을 때만 3초 polling (`useDocumentPolling`) |

- **마지막 대화 복원:** `useConversationSession`이 보던 대화 ID를 사용자별 localStorage 키(`lastConversationId:{username}`)에 기억해 두었다가, 새로고침 시 대화 목록에 있으면 다시 연다
- **응답 형식 방어:** 목록 API 응답이 배열이 아니면(인증 리다이렉트 HTML 등) 상태에 넣지 않고 오류 메시지만 표시

---

## 프로젝트 구조

```
myassistant-frontend/
├── app/
│   ├── layout.tsx              # 루트 레이아웃 (AuthProvider 적용)
│   ├── page.tsx                # 루트 → /chat 리다이렉트
│   ├── login/page.tsx          # 로그인 페이지
│   ├── register/page.tsx       # 회원가입 페이지
│   ├── chat/page.tsx           # AI 채팅 페이지 (사이드바 + 메시지 + 입력창)
│   └── auth/callback/page.tsx  # 소셜 로그인 OAuth 콜백
├── components/
│   ├── AuthProvider.tsx        # 앱 초기 로드 시 인증 상태 복원
│   ├── SocialLoginButtons.tsx  # 소셜 로그인 버튼 목록
│   ├── chat/
│   │   └── ChatMessageBubble.tsx     # 메시지 말풍선 + 출처 표시
│   ├── conversations/
│   │   ├── ConversationList.tsx      # 새 대화 버튼 + 대화 목록 (사이드바/다이얼로그 공용)
│   │   ├── ConversationListItem.tsx  # 대화 1건 (선택, 2단계 삭제)
│   │   └── ConversationListDialog.tsx # 모바일용 대화 목록 다이얼로그
│   ├── documents/
│   │   ├── DocumentManagerDialog.tsx # 내 문서 다이얼로그 (업로드 + 목록)
│   │   ├── DocumentUploadArea.tsx    # 파일 선택/업로드 영역 (사전 검사)
│   │   ├── DocumentListItem.tsx      # 문서 1건 (상태, 삭제)
│   │   └── DocumentStatusBadge.tsx   # 인덱싱 상태 배지
│   └── ui/                    # shadcn/ui 기본 컴포넌트
├── hooks/
│   ├── useDocumentPolling.ts   # 인덱싱 중인 문서 상태 polling
│   └── useConversationSession.ts # 대화 목록 조회, 대화 열기/새 대화, 마지막 대화 복원
├── store/
│   ├── authStore.ts            # 인증 상태 (Zustand)
│   ├── chatStore.ts            # 현재 대화 ID + 채팅 메시지 상태 (Zustand)
│   ├── conversationStore.ts    # 대화 목록 상태 (Zustand)
│   └── documentStore.ts        # 내 문서 목록 상태 (Zustand)
└── lib/
    ├── utils.ts
    └── api/
        ├── client.ts           # Axios 인스턴스 + JWT 인터셉터
        ├── auth.ts             # 회원가입/로그인 API
        ├── chat.ts             # SSE 스트리밍 채팅 API (conversation/sources/token/error 이벤트)
        ├── conversation.ts     # 대화 목록/메시지/삭제 API
        └── document.ts         # 문서 업로드/목록/삭제 API, 업로드 사전 검사
```

---

## 기술 스택 상세

| 분류 | 기술 |
|------|------|
| 프레임워크 | Next.js 16.2.9 (App Router) |
| UI 라이브러리 | React 19 |
| 언어 | TypeScript |
| 스타일 | Tailwind CSS v4 |
| UI 컴포넌트 | shadcn/ui (Radix UI) |
| 상태 관리 | Zustand |
| 폼 유효성 | React Hook Form + Zod |
| HTTP 클라이언트 | Axios |
| AI 스트리밍 | Fetch API (SSE) |
