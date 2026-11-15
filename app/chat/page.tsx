"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { useDocumentStore } from "@/store/documentStore";
import { useConversationStore } from "@/store/conversationStore";
import { ChatStreamError, streamChat } from "@/lib/api/chat";
import { useDocumentPolling } from "@/hooks/useDocumentPolling";
import { useConversationSession } from "@/hooks/useConversationSession";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import DocumentManagerDialog from "@/components/documents/DocumentManagerDialog";
import ChatMessageBubble from "@/components/chat/ChatMessageBubble";
import ConversationList from "@/components/conversations/ConversationList";
import ConversationListDialog from "@/components/conversations/ConversationListDialog";

export default function ChatPage() {
  const router = useRouter();
  const { isAuthenticated, username, logout } = useAuthStore();
  const {
    messages,
    isStreaming,
    conversationId,
    setConversationId,
    addUserMessage,
    startAssistantMessage,
    appendToLastMessage,
    setSourcesForLastMessage,
    setIsStreaming,
    clearMessages,
  } = useChatStore();

  const resetDocuments = useDocumentStore((state) => state.reset);
  const resetConversations = useConversationStore((state) => state.reset);
  const touchConversation = useConversationStore((state) => state.touchConversation);

  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  // 문서 목록 조회 + 인덱싱 중인 문서가 있으면 상태 polling
  useDocumentPolling(isAuthenticated);

  // 대화 목록 조회 + 새로고침 시 마지막 대화 복원
  const { openConversation, startNewConversation, isLoadingMessages, loadError } = useConversationSession(
    isAuthenticated ? username : null
  );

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
      await streamChat({
        message: trimmed,
        conversationId,
        // 새 대화면 서버가 발급한 ID를 기억해 다음 질문부터 같은 대화로 이어가고, 사이드바 맨 위로 올림
        onConversation: (conversation) => {
          setConversationId(conversation.conversationId);
          touchConversation(conversation.conversationId, conversation.title);
        },
        onSources: (sources) => setSourcesForLastMessage(sources),
        // flushSync: 토큰마다 즉시 강제 렌더링하여 스트리밍 효과 구현
        onChunk: (chunk) => flushSync(() => appendToLastMessage(chunk)),
        onDone: () => setIsStreaming(false),
      });
    } catch (error) {
      // 서버 오류(4xx/5xx, error 이벤트) 또는 네트워크 오류: 빈 답변 대신 안내 문구를 답변 자리에 표시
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
    // 다른 사용자로 로그인했을 때 이전 사용자의 화면 데이터가 보이지 않도록 모두 초기화
    resetDocuments();
    resetConversations();
    clearMessages();
    router.push("/login");
  };

  return (
    <div className="flex h-screen bg-background">
      {/* 데스크톱 사이드바: 대화 목록 */}
      <aside className="hidden w-64 shrink-0 flex-col gap-4 border-r p-4 md:flex">
        <h1 className="text-lg font-semibold">My Assistant</h1>
        <ConversationList onSelect={openConversation} onNew={startNewConversation} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* 헤더 */}
        <header className="flex items-center justify-between gap-2 border-b px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="text-lg font-semibold md:hidden">My Assistant</h1>
            <ConversationListDialog onSelect={openConversation} onNew={startNewConversation} />
          </div>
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
          <div className="mx-auto max-w-3xl space-y-6">
            {loadError && <p className="text-center text-sm text-destructive">{loadError}</p>}

            {isLoadingMessages && (
              <p className="mt-24 text-center text-sm text-muted-foreground">대화를 불러오는 중...</p>
            )}

            {!isLoadingMessages && messages.length === 0 && (
              <div className="mt-24 text-center text-muted-foreground">
                <p className="text-xl font-medium">무엇이든 물어보세요</p>
                <p className="mt-2 text-sm">
                  문서를 업로드하면 문서 기반으로 답변합니다. 같은 대화에서는 이전 질문을 이어서 물어볼 수 있어요.
                </p>
              </div>
            )}

            {!isLoadingMessages &&
              messages.map((message, index) => (
                <ChatMessageBubble
                  key={message.id}
                  message={message}
                  showCursor={isStreaming && message.role === "assistant" && index === messages.length - 1}
                />
              ))}

            <div ref={bottomRef} />
          </div>
        </main>

        {/* 입력창 */}
        <footer className="border-t px-4 py-4">
          <form onSubmit={handleSubmit} className="mx-auto flex max-w-3xl gap-3">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="메시지를 입력하세요..."
              disabled={isStreaming || isLoadingMessages}
              maxLength={2000}
              className="flex-1"
            />
            <Button type="submit" disabled={isStreaming || isLoadingMessages || !input.trim()}>
              {isStreaming ? "응답 중..." : "전송"}
            </Button>
          </form>
        </footer>
      </div>
    </div>
  );
}
