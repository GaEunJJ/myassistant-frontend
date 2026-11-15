# My Assistant — 프론트엔드

문서 기반 AI 채팅 서비스의 프론트엔드입니다. 사용자가 문서를 업로드하면 해당 문서를 바탕으로 AI가 실시간 스트리밍 방식으로 답변하고, 대화별로 이전 맥락을 이어서 질문할 수 있습니다.

> 백엔드 저장소: [my-assistant](https://github.com/GaEunJJ/my-assistant) (Spring Boot 3.5 / WebFlux / Spring AI / PgVector)

## 기술 스택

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

## 주요 기능

- **JWT 인증** — 로그인/회원가입 후 토큰을 localStorage에 저장하고, Axios 인터셉터로 모든 요청에 자동 첨부. 401 응답 시 토큰 삭제 후 로그인 페이지로 이동
- **소셜 로그인** — 카카오, 네이버, Google OAuth2 로그인 지원
- **AI 스트리밍 채팅** — SSE(Server-Sent Events) 방식으로 AI 응답을 토큰 단위로 실시간 수신, 답변 아래에 출처(파일명/페이지/청크) 표시
- **대화 이력** — 대화 목록 사이드바(모바일은 다이얼로그), 대화 전환·새 대화·삭제. 같은 대화에서는 이전 질문을 이어서 물어볼 수 있고, 새로고침해도 마지막으로 보던 대화를 복원
- **채팅 오류 처리** — 서버 오류(4xx/5xx, SSE `error` 이벤트)나 네트워크 오류 시 빈 답변 대신 안내 문구 표시, 입력창이 "응답 중..."에 멈추지 않음
- **문서 업로드** — PDF, DOCX, TXT(최대 50MB) 업로드. 형식·크기를 전송 전에 미리 검사하고, 백엔드에서 비동기 인덱싱 후 문서 기반 답변 제공
- **문서 관리** — 내 문서 목록, 인덱싱 상태(대기/인덱싱 중/완료/실패)와 실패 사유 확인, 2단계 확인 후 삭제. 인덱싱 중인 문서가 있으면 3초마다 상태를 다시 조회
- **인증 상태 복원** — 페이지 새로고침 시 localStorage에서 인증 상태를 자동 복원
- **반응형** — 데스크톱은 사이드바 레이아웃, 모바일은 대화 목록을 다이얼로그로 표시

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

## 페이지 흐름

```
/  →  /chat (비로그인 시 /login으로 리다이렉트)

/login       로그인 (일반 + 소셜)
/register    회원가입
/chat        AI 채팅 (인증 필요)
/auth/callback  소셜 로그인 콜백 (JWT 추출 후 /chat 이동)
```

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

## 환경 변수

`.env.local` 파일을 생성하고 아래 변수를 설정합니다.

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
```

## 실행 방법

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

## API 연동

| 메서드 | 경로 | 설명 |
|--------|------|------|
| POST | `/api/auth/register` | 회원가입 |
| POST | `/api/auth/login` | 로그인 |
| GET | `/api/chat/stream?message=&conversationId=` | SSE 스트리밍 채팅 (conversationId 생략 시 새 대화) |
| GET | `/api/conversations` | 내 대화 목록 (최근 활동 순) |
| GET | `/api/conversations/:id/messages` | 대화 메시지 (새로고침 복원용) |
| DELETE | `/api/conversations/:id` | 대화 삭제 (메시지 포함) |
| POST | `/api/documents/upload` | 문서 업로드 |
| GET | `/api/documents` | 내 문서 목록 (인덱싱 상태 포함) |
| DELETE | `/api/documents/:id` | 문서 삭제 (벡터 데이터 포함) |
| GET | `/oauth2/authorization/:provider` | 소셜 로그인 (카카오/네이버/Google) |

소셜 로그인은 백엔드가 OAuth2 인증 완료 후 `/auth/callback?token=<JWT>` 로 리다이렉트합니다.
