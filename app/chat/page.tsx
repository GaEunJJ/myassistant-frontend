"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { ChatStreamError, streamChat } from "@/lib/api/chat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import DocumentManagerDialog from "@/components/documents/DocumentManagerDialog";
import { useDocumentStore } from "@/store/documentStore";
import { useDocumentPolling } from "@/hooks/useDocumentPolling";

export default function ChatPage() {
  const router = useRouter();
  const { isAuthenticated, username, logout } = useAuthStore();
  const {
    messages,
    isStreaming,
    addUserMessage,
    startAssistantMessage,
    appendToLastMessage,
    setSourcesForLastMessage,
    setIsStreaming,
  } = useChatStore();

  const resetDocuments = useDocumentStore((state) => state.reset);

  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  // 문서 목록 조회 + 인덱싱 중인 문서가 있으면 상태 polling
  useDocumentPolling(isAuthenticated);

  // 비로그인 사용자 로그인 페이지로 이동
  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, router]);

  // 새 메시지가 추가될 때마다 스크롤을 최하단으로 이동
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;

    setInput("");
    addUserMessage(trimmed);
    startAssistantMessage();
    setIsStreaming(true);

    try {
      await streamChat(
        trimmed,
        (sources) => setSourcesForLastMessage(sources),
        // flushSync: 토큰마다 즉시 강제 렌더링하여 스트리밍 효과 구현
        (chunk) => flushSync(() => appendToLastMessage(chunk)),
        () => setIsStreaming(false)
      );
    } catch (error) {
      // 서버 오류(4xx/5xx) 또는 네트워크 오류: 빈 답변 대신 안내 문구를 답변 자리에 표시
      const errorMessage =
        error instanceof ChatStreamError
          ? error.message
          : "서버에 연결하지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해주세요.";
      appendToLastMessage(`⚠️ ${errorMessage}`);
    } finally {
      // 예외가 나도 입력창이 "응답 중..."에 멈추지 않도록 항상 해제
      setIsStreaming(false);
    }
  };

  const handleLogout = () => {
    logout();
    resetDocuments();
    router.push("/login");
  };

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* 헤더 */}
      <header className="flex items-center justify-between gap-2 px-4 py-4 border-b sm:px-6">
        <h1 className="text-lg font-semibold">My Assistant</h1>
        <div className="flex items-center gap-2 sm:gap-4">
          {/* 모바일에서는 공간 확보를 위해 사용자명 숨김 */}
          <span className="hidden text-sm text-muted-foreground sm:inline">{username}</span>
          <DocumentManagerDialog />
          <Button variant="outline" size="sm" onClick={handleLogout}>
            로그아웃
          </Button>
        </div>
      </header>

      {/* 메시지 목록 */}
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground mt-24">
              <p className="text-xl font-medium">무엇이든 물어보세요</p>
              <p className="text-sm mt-2">문서를 업로드하면 문서 기반으로 답변합니다</p>
            </div>
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                  message.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground"
                }`}
              >
                {message.content}
                {/* 스트리밍 중인 마지막 assistant 메시지에 커서 표시 */}
                {isStreaming &&
                  message.role === "assistant" &&
                  message === messages[messages.length - 1] && (
                    <span className="inline-block w-1 h-4 ml-0.5 bg-current animate-pulse" />
                  )}

                {message.role === "assistant" && !!message.sources?.length && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-2 text-xs text-muted-foreground">
                    <span>출처:</span>
                    {message.sources.map((source, index) => (
                      <span
                        key={`${source.filename}-${source.page}-${source.chunkIndex}-${index}`}
                        className="rounded-full bg-background px-2 py-0.5"
                      >
                        {source.filename}
                        {source.page != null && ` · ${source.page}페이지`}
                        {source.chunkIndex != null && ` · 청크 ${source.chunkIndex + 1}`}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          <div ref={bottomRef} />
        </div>
      </main>

      {/* 입력창 */}
      <footer className="px-4 py-4 border-t">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto flex gap-3">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="메시지를 입력하세요..."
            disabled={isStreaming}
            className="flex-1"
          />
          <Button type="submit" disabled={isStreaming || !input.trim()}>
            {isStreaming ? "응답 중..." : "전송"}
          </Button>
        </form>
      </footer>
    </div>
  );
}
