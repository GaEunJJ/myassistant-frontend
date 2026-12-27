# 📡 API 연동

> [← README로 돌아가기](../README.md) · [아키텍처](ARCHITECTURE.md) · [API 연동](API.md)

백엔드 API 서버 주소는 환경 변수 `NEXT_PUBLIC_API_URL`로 지정합니다. 요청/응답 형식 전체는 [백엔드 API 명세](https://github.com/GaEunJJ/my-assistant/blob/main/docs/API.md)를 참고하세요.

## 엔드포인트

| 메서드 | 경로 | 설명 | 사용하는 곳 |
|--------|------|------|------|
| POST | `/api/auth/register` | 회원가입 | `lib/api/auth.ts` |
| POST | `/api/auth/login` | 로그인 | `lib/api/auth.ts` |
| POST | `/api/auth/oauth2/token` | 소셜 로그인 1회용 코드를 JWT로 교환 | `app/auth/callback/page.tsx` → `lib/api/auth.ts` |
| POST | `/api/chat/stream` (본문 `{message, conversationId}`) | SSE 스트리밍 채팅 (conversationId 생략 시 새 대화) | `lib/api/chat.ts` |
| GET | `/api/conversations` | 내 대화 목록 (최근 활동 순) | `lib/api/conversation.ts` |
| GET | `/api/conversations/:id/messages` | 대화 메시지 (새로고침 복원용) | `lib/api/conversation.ts` |
| DELETE | `/api/conversations/:id` | 대화 삭제 (메시지 포함) | `lib/api/conversation.ts` |
| POST | `/api/documents/upload` | 문서 업로드 | `lib/api/document.ts` |
| GET | `/api/documents` | 내 문서 목록 (인덱싱 상태 포함) | `lib/api/document.ts` |
| DELETE | `/api/documents/:id` | 문서 삭제 (벡터 데이터 포함) | `lib/api/document.ts` |
| GET | `/oauth2/authorization/:provider` | 소셜 로그인 (카카오/네이버/Google) | `components/SocialLoginButtons.tsx` |

## 인증

- 로그인/회원가입 후 받은 JWT를 localStorage에 저장하고, Axios 요청 인터셉터가 모든 요청에 `Authorization: Bearer {JWT}`를 붙임 (`lib/api/client.ts`)
- 응답이 401이면 토큰을 지우고 `/login`으로 이동 (SSE 채팅은 fetch를 쓰므로 `lib/api/chat.ts`에서 같은 처리를 직접 수행)
- 소셜 로그인은 백엔드가 OAuth2 인증 완료 후 `/auth/callback?code=<1회용 코드>` 로 리다이렉트합니다. 콜백 페이지가 `POST /api/auth/oauth2/token`(`lib/api/auth.ts`)으로 JWT와 교환하며, 코드는 30초 동안 1번만 쓸 수 있습니다.

## 오류 응답

- 백엔드 오류 본문은 `{"message": "..."}` 형식이며, 화면에 그대로 표시
- SSE 엔드포인트는 `Accept: text/event-stream`으로 요청하므로 오류 본문도 `data:{"message":"..."}` 형태의 SSE로 오며, `lib/api/chat.ts`가 두 형식을 모두 처리

## 업로드 사전 검사

백엔드와 같은 정책으로 전송 전에 검사해, 큰 파일을 보내기 전에 막습니다. (`lib/api/document.ts`의 `validateUploadFile`)

| 검사 | 기준 | 백엔드 응답 (사전 검사를 통과했을 때) |
|---|---|---|
| 형식 | PDF, DOCX, TXT | 400 |
| 빈 파일 | 0바이트 거절 | 400 |
| 크기 | 50MB 이하 | 413 |
