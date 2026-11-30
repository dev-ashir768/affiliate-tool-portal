"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchConversationMessages,
  fetchConversations,
  fetchUnreadCount,
  markConversationsRead,
  openConversation,
  sendImMessage,
} from "@/services/messages";

export function useConversations(shopId: string | null) {
  return useQuery({
    queryKey: ["messages", "conversations", shopId],
    queryFn: ({ signal }) => fetchConversations(shopId!, { signal }),
    enabled: Boolean(shopId),
    retry: false,
  });
}

export function useUnreadBadgeCount(shopId: string | null) {
  return useQuery({
    queryKey: ["messages", "unread-count", shopId ?? "all"],
    queryFn: ({ signal }) => fetchUnreadCount(shopId, signal),
    refetchInterval: 60_000,
    retry: false,
  });
}

export function useConversationMessages(conversationId: string | null) {
  return useQuery({
    queryKey: ["messages", "thread", conversationId],
    queryFn: ({ signal }) =>
      fetchConversationMessages(conversationId!, { signal }),
    enabled: Boolean(conversationId),
    retry: false,
    refetchInterval: conversationId ? 15_000 : false,
  });
}

export function useOpenConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: openConversation,
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: ["messages", "conversations"] });
      void qc.invalidateQueries({
        queryKey: ["messages", "thread", data.conversation.id],
      });
    },
  });
}

export function useSendImMessage(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      text?: string;
      productId?: string;
      imageBase64?: string;
      imageMimeType?: string;
      imageFilename?: string;
    }) => {
      if (!conversationId) throw new Error("No conversation selected");
      return sendImMessage(conversationId, body);
    },
    onSuccess: () => {
      if (conversationId) {
        void qc.invalidateQueries({
          queryKey: ["messages", "thread", conversationId],
        });
      }
      void qc.invalidateQueries({ queryKey: ["messages", "conversations"] });
      void qc.invalidateQueries({ queryKey: ["messages", "unread-count"] });
    },
  });
}

export function useMarkConversationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: markConversationsRead,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["messages", "conversations"] });
      void qc.invalidateQueries({ queryKey: ["messages", "unread-count"] });
    },
  });
}
