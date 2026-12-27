"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { exchangeOAuth2Code } from "@/lib/api/auth";
import { getErrorMessage } from "@/lib/api/document";
import { Button } from "@/components/ui/button";

/**
 * 소셜 로그인 완료 후 백엔드가 리다이렉트하는 콜백 페이지.
 * URL: /auth/callback?code=<1회용 코드>
 * - JWT가 URL(방문 기록 · 접속 로그)에 남지 않도록, URL에는 30초짜리 1회용 코드만 오고 POST 요청으로 JWT와 교환한다
 *
 * useSearchParams()는 정적 빌드(prerender) 시 Suspense 경계가 필요하므로
 * 실제 처리 로직을 OAuthCallbackHandler로 분리하고 Suspense로 감싼다.
 *
 * @return 로그인 처리 중 안내 화면
 */
export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={<CallbackMessage text="로그인 처리 중..." />}>
      <OAuthCallbackHandler />
    </Suspense>
  );
}

/**
 * 쿼리스트링의 1회용 코드를 JWT로 교환해 로그인 상태로 저장하고 채팅 화면으로 이동한다.
 * JWT payload의 sub(subject)에서 username을 추출하여
 * 기존 로그인 플로우와 동일하게 localStorage와 Zustand 스토어에 저장한다.
 *
 * @return 로그인 처리 중 또는 실패 안내 화면
 */
function OAuthCallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  // 코드는 1회용이라 두 번 교환하면 두 번째가 실패한다.
  // 개발 모드(StrictMode)에서 effect가 두 번 실행되어도 한 번만 요청하도록 막는다
  const requestedRef = useRef(false);

  useEffect(() => {
    if (requestedRef.current) return;
    requestedRef.current = true;

    const code = searchParams.get("code");
    if (!code) {
      // 코드가 없으면 로그인 페이지로 복귀
      router.replace("/login");
      return;
    }

    const exchange = async () => {
      try {
        const { accessToken } = await exchangeOAuth2Code(code);
        // JWT payload는 서명 없이 base64로 읽을 수 있음 (표시용으로만 사용)
        const username = extractSubject(accessToken) ?? "social_user";

        localStorage.setItem("token", accessToken);
        localStorage.setItem("username", username);
        // Zustand 스토어에 직접 반영
        useAuthStore.setState({ token: accessToken, username, isAuthenticated: true });

        // replace로 이동해 코드가 담긴 콜백 URL이 뒤로가기 기록에 남지 않게 한다
        router.replace("/chat");
      } catch (exchangeError) {
        setError(getErrorMessage(exchangeError, "소셜 로그인에 실패했습니다. 다시 로그인해주세요."));
      }
    };
    exchange();
  }, [searchParams, router]);

  if (error) {
    return (
      <CallbackMessage text={error}>
        <Button asChild variant="outline" size="sm">
          <Link href="/login">로그인 페이지로</Link>
        </Button>
      </CallbackMessage>
    );
  }

  return <CallbackMessage text="로그인 처리 중..." />;
}

interface CallbackMessageProps {
  /** 화면에 표시할 안내 문구 */
  text: string;
  /** 문구 아래에 표시할 버튼 등 (선택) */
  children?: React.ReactNode;
}

/**
 * 안내 문구를 화면 중앙에 표시한다.
 *
 * @param text 안내 문구
 * @param children 문구 아래 요소
 * @return 안내 화면
 */
function CallbackMessage({ text, children }: CallbackMessageProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <p className="text-sm text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

/**
 * JWT의 payload에서 subject(username)를 추출한다.
 *
 * @param token 서버에서 발급한 JWT 문자열
 * @return sub 클레임 값, 파싱 실패 시 null
 */
function extractSubject(token: string): string | null {
  try {
    // JWT는 base64url(-, _)이라 atob가 읽을 수 있는 base64(+, /)로 바꾼다
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}
