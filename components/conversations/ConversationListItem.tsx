"use client";

import { useState } from "react";
import type { ConversationItem } from "@/lib/api/conversation";
import { useConversationStore } from "@/store/conversationStore";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ConversationListItemProps {
  conversation: ConversationItem;
  isActive: boolean;
  disabled: boolean;
  onSelect: (id: number) => void;
  onDeleted: (id: number) => void;
}

/**
 * 대화 목록의 한 줄. 클릭하면 대화를 열고, 삭제는 "삭제" → "확인" 2단계로 진행한다.
 *
 * @param conversation 표시할 대화
 * @param isActive 현재 열려 있는 대화인지
 * @param disabled 답변 스트리밍 중 등 전환을 막아야 할 때 true
 * @param onSelect 대화 선택 시 호출
 * @param onDeleted 삭제 완료 시 호출 (현재 대화였다면 새 대화로 전환하기 위함)
 */
export default function ConversationListItem({
  conversation,
  isActive,
  disabled,
  onSelect,
  onDeleted,
}: ConversationListItemProps) {
  const removeConversation = useConversationStore((state) => state.removeConversation);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDelete = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await removeConversation(conversation.id);
      onDeleted(conversation.id);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "대화 삭제에 실패했습니다.");
      setIsDeleting(false);
      setIsConfirming(false);
    }
  };

  return (
    <li>
      <div
        className={cn(
          "group flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm transition-colors",
          isActive ? "bg-muted font-medium" : "hover:bg-muted/60"
        )}
      >
        <button
          type="button"
          className="min-w-0 flex-1 truncate text-left disabled:cursor-not-allowed disabled:opacity-60"
          onClick={() => onSelect(conversation.id)}
          disabled={disabled}
          title={conversation.title}
        >
          {conversation.title}
        </button>

        {isConfirming ? (
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="xs" onClick={() => setIsConfirming(false)} disabled={isDeleting}>
              취소
            </Button>
            <Button variant="destructive" size="xs" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? "삭제 중" : "확인"}
            </Button>
          </div>
        ) : (
          <Button
            variant="ghost"
            size="xs"
            className="shrink-0 text-muted-foreground"
            onClick={() => setIsConfirming(true)}
            disabled={disabled}
            aria-label={`${conversation.title} 대화 삭제`}
          >
            삭제
          </Button>
        )}
      </div>
      {deleteError && <p className="px-2 text-xs text-destructive">{deleteError}</p>}
    </li>
  );
}
