import type { Message } from "@/store/chatStore";
import { cn } from "@/lib/utils";

interface ChatMessageBubbleProps {
  message: Message;
  /** 스트리밍 중인 마지막 답변이면 커서를 표시 */
  showCursor: boolean;
}

/**
 * 채팅 메시지 1건(말풍선)과 답변 출처를 표시한다.
 *
 * @param message 표시할 메시지
 * @param showCursor 스트리밍 커서 표시 여부
 */
export default function ChatMessageBubble({ message, showCursor }: ChatMessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap break-words sm:max-w-[75%]",
          isUser ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
        )}
      >
        {message.content}
        {showCursor && <span className="inline-block w-1 h-4 ml-0.5 bg-current animate-pulse" />}

        {!isUser && !!message.sources?.length && (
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
  );
}
