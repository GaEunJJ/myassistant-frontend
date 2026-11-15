"use client";

import { useChatStore } from "@/store/chatStore";
import { useConversationStore } from "@/store/conversationStore";
import { Button } from "@/components/ui/button";
import ConversationListItem from "./ConversationListItem";

interface ConversationListProps {
  onSelect: (id: number) => void;
  onNew: () => void;
}

/**
 * "새 대화" 버튼과 대화 목록. 데스크톱 사이드바와 모바일 다이얼로그에서 함께 사용한다.
 *
 * @param onSelect 대화 선택 시 호출
 * @param onNew 새 대화 시작 시 호출
 */
export default function ConversationList({ onSelect, onNew }: ConversationListProps) {
  const conversations = useConversationStore((state) => state.conversations);
  const isLoading = useConversationStore((state) => state.isLoading);
  const error = useConversationStore((state) => state.error);
  const activeId = useChatStore((state) => state.conversationId);
  const isStreaming = useChatStore((state) => state.isStreaming);

  // 현재 열린 대화를 삭제했다면 빈 새 대화로 전환
  const handleDeleted = (id: number) => {
    if (id === activeId) {
      onNew();
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Button variant="outline" className="w-full" onClick={onNew} disabled={isStreaming}>
        + 새 대화
      </Button>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {error && <p className="mb-2 text-xs text-destructive">{error}</p>}

        {conversations.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            {isLoading ? "불러오는 중..." : "아직 대화가 없습니다."}
          </p>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((conversation) => (
              <ConversationListItem
                key={conversation.id}
                conversation={conversation}
                isActive={conversation.id === activeId}
                disabled={isStreaming}
                onSelect={onSelect}
                onDeleted={handleDeleted}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
