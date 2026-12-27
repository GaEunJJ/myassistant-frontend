"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { Square } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { useDocumentStore } from "@/store/documentStore";
import { useConversationStore } from "@/store/conversationStore";
import { ChatStreamError, isAbortError, streamChat } from "@/lib/api/chat";
import { useDocumentPolling } from "@/hooks/useDocumentPolling";
import { useConversationSession } from "@/hooks/useConversationSession";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import DocumentManagerDialog from "@/components/documents/DocumentManagerDialog";
import ChatMessageBubble from "@/components/chat/ChatMessageBubble";
import ConversationList from "@/components/conversations/ConversationList";
import ConversationListDialog from "@/components/conversations/ConversationListDialog";

// 중지한 답변 끝에 붙이는 문구 (서버가 이력에 저장하는 문구와 같게 맞춰 새로고침 전후 화면이 같다)
const INTERRUPTED_SUFFIX = "(답변이 중단되었습니다)";

/**
 * 채팅 화면: 대화 목록, 메시지 목록, 질문 입력창(전송/중지)을 표시한다.
 *
 * @return 채팅 페이지
 */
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
  // 진행 중인 답변 스트림을 끊기 위한 컨트롤러 (스트리밍 중이 아니면 null)
  const abortControllerRef = useRef<AbortController | null>(null);

  // 문서 목록 조회 + 인덱싱 중인 문서가 있으면 상태 polling
  useDocumentPolling(isAuthenticated);

  // 대화 목록 조회 + 새로고침 시 마지막 대화 복원
  const { openConversation, startNewConversation, isLoadingMessages, loadError } = useConversationSession(
    isAuthenticated ? username : null
  );

  /**
   * 진행 중인 답변 스트림이 있으면 연결을 끊는다. (서버는 받은 데까지의 답변을 이력에 저장)
   */
  const abortStreaming = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  };

  // 페이지를 벗어나면 진행 중인 스트림도 끊는다
  useEffect(() => () => abortControllerRef.current?.abort(), []);

  /**
   * 다른 대화를 연다. 답변 도중이면 먼저 중지해 이전 답변 토큰이 새 대화 화면에 섞이지 않게 한다.
   *
   * @param id 열 대화 ID
   */
  const handleOpenConversation = (id: number) => {
    abortStreaming();
    return openConversation(id);
  };

  /**
   * 새 대화를 시작한다. 답변 도중이면 먼저 중지한다.
   */
  const handleNewConversation = () => {
    abortStreaming();
    startNewConversation();
  };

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

  /**
   * 질문을 보내고 답변을 스트리밍으로 받는다. 중지/오류 시 안내 문구를 답변 끝에 붙인다.
   *
   * @param e 폼 제출 이벤트
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;

    setInput("");
    addUserMessage(trimmed);
    const assistantMessageId = startAssistantMessage();
    setIsStreaming(true);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      await streamChat({
        message: trimmed,
        conversationId,
        signal: abortController.signal,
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
      // 대화 전환·로그아웃으로 이미 다른 화면이 되었으면, 그 화면에 문구를 붙이지 않는다
      const lastMessage = useChatStore.getState().messages.at(-1);
      if (lastMessage?.id !== assistantMessageId) return;

      if (isAbortError(error)) {
        // 사용자가 중지: 받은 데까지의 답변은 그대로 두고 중단 표시만 붙인다
        appendToLastMessage(lastMessage.content ? `\n\n${INTERRUPTED_SUFFIX}` : INTERRUPTED_SUFFIX);
        return;
      }
      // 서버 오류(4xx/5xx, error 이벤트) 또는 네트워크 오류: 빈 답변 대신 안내 문구를 답변 자리에 표시
      const errorMessage =
        error instanceof ChatStreamError
          ? error.message
          : "서버에 연결하지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해주세요.";
      appendToLastMessage(`⚠️ ${errorMessage}`);
    } finally {
      // 내 요청이 아직 현재 요청일 때만 정리 (중지 직후 보낸 새 질문의 컨트롤러를 지우지 않도록)
      if (abortControllerRef.current === abortController) {
        abortControllerRef.current = null;
      }
      // 예외가 나도 입력창이 응답 중 상태에 멈추지 않도록 해제 (다른 질문이 진행 중이면 그대로 둔다)
      if (abortControllerRef.current === null) {
        setIsStreaming(false);
      }
    }
  };

  /**
   * 로그아웃하고 화면 데이터를 모두 초기화한다. 답변 도중이면 먼저 중지한다.
   */
  const handleLogout = () => {
    abortStreaming();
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
        <ConversationList onSelect={handleOpenConversation} onNew={handleNewConversation} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* 헤더 */}
        <header className="flex items-center justify-between gap-2 border-b px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="text-lg font-semibold md:hidden">My Assistant</h1>
            <ConversationListDialog onSelect={handleOpenConversation} onNew={handleNewConversation} />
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
            {/* 답변 중에는 전송 버튼 자리에 중지 버튼을 보여준다 */}
            {isStreaming ? (
              <Button type="button" variant="outline" onClick={abortStreaming} aria-label="답변 중지">
                <Square className="fill-current" />
                중지
              </Button>
            ) : (
              <Button type="submit" disabled={isLoadingMessages || !input.trim()}>
                전송
              </Button>
            )}
          </form>
        </footer>
      </div>
    </div>
  );
}
