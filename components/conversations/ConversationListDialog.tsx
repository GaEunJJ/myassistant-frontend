"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import ConversationList from "./ConversationList";

interface ConversationListDialogProps {
  onSelect: (id: number) => void;
  onNew: () => void;
}

/**
 * 모바일(md 미만)에서 사이드바 대신 대화 목록을 띄우는 다이얼로그.
 * 대화를 고르거나 새 대화를 시작하면 자동으로 닫힌다.
 *
 * @param onSelect 대화 선택 시 호출
 * @param onNew 새 대화 시작 시 호출
 */
export default function ConversationListDialog({ onSelect, onNew }: ConversationListDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="md:hidden">
          대화 목록
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[85vh] flex-col">
        <DialogHeader>
          <DialogTitle>대화 목록</DialogTitle>
          <DialogDescription>이전 대화를 이어가거나 새 대화를 시작하세요.</DialogDescription>
        </DialogHeader>
        <ConversationList
          onSelect={(id) => {
            onSelect(id);
            setOpen(false);
          }}
          onNew={() => {
            onNew();
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
