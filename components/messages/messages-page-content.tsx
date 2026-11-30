"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useActiveShop } from "@/hooks/use-active-shop";
import { useCreators } from "@/hooks/use-creators";
import { useInviteProducts } from "@/hooks/use-invites";
import {
  useConversationMessages,
  useConversations,
  useMarkConversationsRead,
  useOpenConversation,
  useSendImMessage,
} from "@/hooks/use-messages";
import {
  AppReactSelect,
  stringSelectValue,
  type SelectOption,
} from "@/components/ui/react-select";
import { cn } from "cn";
import type { CreatorImMessage } from "@/types/messages";

import { Field, FieldLabel } from "@/components/ui/field";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";

function parseImageUrl(msg: CreatorImMessage): string | null {
  if (msg.msgType !== "IMAGE" || !msg.contentRaw) return null;
  try {
    const parsed = JSON.parse(msg.contentRaw) as Record<string, unknown>;
    if (typeof parsed.url === "string") return parsed.url;
    if (typeof parsed.image_url === "string") return parsed.image_url;
  } catch {
    /* ignore */
  }
  const fromText = msg.contentText?.match(/https?:\/\/\S+/);
  return fromText?.[0] ?? null;
}

function MessageBubble({ msg }: { msg: CreatorImMessage }) {
  const imageUrl = parseImageUrl(msg);
  const isProduct = msg.msgType === "PRODUCT_CARD";
  const isInvite =
    msg.msgType === "TARGET_COLLABORATION_CARD" ||
    msg.msgType === "TARGET_INVITATION_CARD";

  return (
    <div
      className={cn(
        "max-w-[85%] rounded-xl px-3 py-2 text-sm",
        msg.direction === "OUTBOUND"
          ? "ml-auto bg-primary text-primary-foreground"
          : msg.direction === "SYSTEM"
            ? "mx-auto bg-muted text-muted-foreground"
            : "bg-card ring-1 ring-foreground/10",
      )}
    >
      {isProduct || isInvite ? (
        <div className="space-y-1">
          <Badge
            variant={msg.direction === "OUTBOUND" ? "secondary" : "outline"}
            className="text-[10px]"
          >
            {isProduct ? "Product card" : "Invite card"}
          </Badge>
          <p className="whitespace-pre-wrap">
            {msg.contentText || msg.msgType}
          </p>
        </div>
      ) : imageUrl ? (
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt=""
            className="max-h-48 max-w-full rounded-lg object-contain"
          />
          {msg.contentText && !msg.contentText.startsWith("Image:") ? (
            <p className="whitespace-pre-wrap">{msg.contentText}</p>
          ) : null}
        </div>
      ) : (
        <p className="whitespace-pre-wrap">{msg.contentText || msg.msgType}</p>
      )}
      <p
        className={cn(
          "mt-1 text-[10px] opacity-70",
          msg.status === "FAILED" && "text-destructive opacity-100",
        )}
      >
        {msg.direction} · {msg.msgType} · {msg.status}
        {msg.sentAt ? ` · ${new Date(msg.sentAt).toLocaleString()}` : ""}
        {msg.lastError ? ` · ${msg.lastError}` : ""}
      </p>
    </div>
  );
}

export function MessagesPageContent() {
  const {
    shops,
    activeShopId: globalShopId,
    setActiveShop,
    isLoading: shopsLoading,
  } = useActiveShop();
  const creatorsQuery = useCreators();
  const oauthShops = useMemo(
    () => shops.filter((s) => Boolean(s.oauthConnected)),
    [shops],
  );

  const activeShopId = useMemo(() => {
    if (globalShopId && oauthShops.some((s) => s.id === globalShopId)) {
      return globalShopId;
    }
    return oauthShops[0]?.id ?? null;
  }, [globalShopId, oauthShops]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creatorId, setCreatorId] = useState("");
  const [draft, setDraft] = useState("");
  const [productId, setProductId] = useState("");
  const [pendingImage, setPendingImage] = useState<{
    base64: string;
    mimeType: string;
    filename: string;
    previewUrl: string;
  } | null>(null);

  const conversationsQuery = useConversations(activeShopId);
  const threadQuery = useConversationMessages(selectedId);
  const productsQuery = useInviteProducts(activeShopId);
  const openConversation = useOpenConversation();
  const sendMessage = useSendImMessage(selectedId);
  const markRead = useMarkConversationsRead();

  const creatorsWithOpenId = useMemo(
    () =>
      (creatorsQuery.data?.creators ?? []).filter((c) =>
        Boolean(c.creatorOpenId),
      ),
    [creatorsQuery.data?.creators],
  );

  const shopOptions: SelectOption[] = useMemo(
    () =>
      oauthShops.map((s) => ({
        value: s.id,
        label: `${s.displayName || s.id} (${s.region})`,
      })),
    [oauthShops],
  );

  const creatorOptions: SelectOption[] = useMemo(
    () =>
      creatorsWithOpenId.map((c) => ({
        value: c.id,
        label: `@${c.handle}${c.displayName ? ` · ${c.displayName}` : ""}`,
      })),
    [creatorsWithOpenId],
  );

  const productOptions: SelectOption[] = useMemo(
    () =>
      (productsQuery.data?.products ?? []).map((p) => ({
        value: p.id,
        label: p.title || p.id,
      })),
    [productsQuery.data?.products],
  );

  const conversations = conversationsQuery.data?.conversations ?? [];
  const messages = threadQuery.data?.messages ?? [];
  const selected = conversations.find((c) => c.id === selectedId) ?? null;

  async function onOpenConversation(e: React.FormEvent) {
    e.preventDefault();
    if (!activeShopId || !creatorId) return;
    try {
      const result = await openConversation.mutateAsync({
        shopId: activeShopId,
        creatorId,
      });
      setSelectedId(result.conversation.id);
      toast.success(result.isNew ? "Conversation created" : "Conversation opened");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to open");
    }
  }

  async function onPickImage(file: File | null) {
    if (!file) {
      setPendingImage(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("Choose a jpg, png, gif, or webp image");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image must be 10MB or smaller");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      setPendingImage({
        base64: result,
        mimeType: file.type || "image/jpeg",
        filename: file.name || "image.jpg",
        previewUrl: result,
      });
      setProductId("");
    };
    reader.onerror = () => toast.error("Could not read image");
    reader.readAsDataURL(file);
  }

  async function onSend(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    if (!draft.trim() && !productId && !pendingImage) {
      toast.error("Type a message, attach an image, or pick a product card");
      return;
    }
    try {
      await sendMessage.mutateAsync({
        text: pendingImage ? undefined : draft.trim() || undefined,
        productId: pendingImage ? undefined : productId || undefined,
        imageBase64: pendingImage?.base64,
        imageMimeType: pendingImage?.mimeType as
          | "image/jpeg"
          | "image/jpg"
          | "image/png"
          | "image/gif"
          | "image/webp"
          | undefined,
        imageFilename: pendingImage?.filename,
      });
      setDraft("");
      setProductId("");
      setPendingImage(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Send failed");
    }
  }

  async function onSelectConversation(id: string) {
    setSelectedId(id);
    if (!activeShopId) return;
    const conv = conversations.find((c) => c.id === id);
    if (conv && conv.unreadCount > 0) {
      try {
        await markRead.mutateAsync({
          shopId: activeShopId,
          conversationIds: [id],
        });
      } catch {
        /* non-blocking */
      }
    }
  }

  if (shopsLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-14 w-full max-w-md" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-[28rem] w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Creator Messages"
        description="TikTok Shop affiliate IM with creators (OpenAPI conversations). Requires IM scopes and shop OAuth."
        actions={
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={!activeShopId || conversationsQuery.isFetching}
            onClick={() => void conversationsQuery.refetch()}
          >
            {conversationsQuery.isFetching ? "Syncing…" : "Sync inbox"}
          </Button>
        }
      />

      {oauthShops.length === 0 ? (
        <SectionCard
          title="Connect a shop first"
          description="Creator Messages needs a TikTok Shop with OAuth completed."
        >
          <Link
            href="/shops"
            className={buttonVariants({ variant: "default", size: "lg" })}
          >
            Go to Shops
          </Link>
        </SectionCard>
      ) : null}

      <SectionCard>
        <form
          onSubmit={(e) => void onOpenConversation(e)}
          className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-end"
        >
          <Field>
            <FieldLabel>Shop</FieldLabel>
            <AppReactSelect
              options={shopOptions}
              value={stringSelectValue(shopOptions, activeShopId ?? "")}
              onChange={(opt) => {
                const next = opt?.value ? String(opt.value) : "";
                if (next) setActiveShop(next);
                setSelectedId(null);
              }}
              placeholder={
                oauthShops.length === 0 ? "Authorize a shop first" : "Shop"
              }
              isSearchable
              isDisabled={oauthShops.length === 0}
              aria-label="Shop"
            />
          </Field>
          <Field>
            <FieldLabel>Start or open a chat with a CRM creator</FieldLabel>
            <AppReactSelect
              options={creatorOptions}
              value={stringSelectValue(creatorOptions, creatorId)}
              onChange={(opt) =>
                setCreatorId(opt?.value ? String(opt.value) : "")
              }
              placeholder="Select creator with open_id"
              isClearable
              isSearchable
              aria-label="Start / open with CRM creator"
            />
          </Field>
          <Button
            type="submit"
            size="lg"
            disabled={!creatorId || !activeShopId || openConversation.isPending}
          >
            {openConversation.isPending ? "Opening…" : "Open chat"}
          </Button>
        </form>
      </SectionCard>

      {conversationsQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {conversationsQuery.error instanceof Error
            ? conversationsQuery.error.message
            : "Failed to load conversations"}
        </p>
      ) : null}
      {conversationsQuery.data?.syncWarning ? (
        <p className="text-sm text-destructive" role="alert">
          {conversationsQuery.data.syncWarning}
        </p>
      ) : null}

      <Card className="grid min-h-[32rem] gap-0 overflow-hidden py-0 md:grid-cols-[18rem_1fr]">
        <div className="flex min-h-0 flex-col border-b md:border-r md:border-b-0">
          <div className="border-b px-4 py-3 text-sm font-semibold">
            Conversations
          </div>
          <ul className="max-h-[32rem] flex-1 overflow-y-auto p-2 text-sm">
            {conversations.length === 0 ? (
              <li className="px-2 py-8 text-center text-muted-foreground">
                No conversations yet.
              </li>
            ) : (
              conversations.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className={cn(
                      "flex w-full flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted",
                      selectedId === c.id && "bg-muted",
                    )}
                    onClick={() => void onSelectConversation(c.id)}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">
                        {c.creatorHandle
                          ? `@${c.creatorHandle}`
                          : c.creatorUsername || c.externalConversationId}
                      </span>
                      {c.unreadCount > 0 ? (
                        <Badge variant="default">{c.unreadCount}</Badge>
                      ) : null}
                    </span>
                    {c.lastMessagePreview ? (
                      <span className="truncate text-xs text-muted-foreground">
                        {c.lastMessagePreview}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="flex min-h-[28rem] flex-col">
          {!selectedId ? (
            <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
              Select a conversation
            </div>
          ) : (
            <>
              <div className="border-b px-4 py-3 text-sm font-semibold">
                {selected?.creatorHandle
                  ? `@${selected.creatorHandle}`
                  : selected?.creatorUsername || "Conversation"}
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto bg-muted/30 p-4">
                {threadQuery.isLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : threadQuery.isError ? (
                  <p className="text-sm text-destructive">
                    {threadQuery.error instanceof Error
                      ? threadQuery.error.message
                      : "Failed to load thread"}
                  </p>
                ) : messages.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No messages yet.
                  </p>
                ) : (
                  messages.map((m) => <MessageBubble key={m.id} msg={m} />)
                )}
              </div>
              <form
                onSubmit={(e) => void onSend(e)}
                className="space-y-2 border-t p-3"
              >
                <AppReactSelect
                  options={[{ value: "", label: "No product card" }, ...productOptions]}
                  value={stringSelectValue(
                    [{ value: "", label: "No product card" }, ...productOptions],
                    productId,
                  )}
                  onChange={(opt) => {
                    setProductId(opt?.value ? String(opt.value) : "");
                    if (opt?.value) setPendingImage(null);
                  }}
                  placeholder="Attach product card (optional)"
                  isClearable
                  isSearchable
                  isDisabled={
                    sendMessage.isPending ||
                    productOptions.length === 0 ||
                    Boolean(pendingImage)
                  }
                  aria-label="Product card"
                />
                {pendingImage ? (
                  <div className="flex items-center gap-3 rounded-lg border p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pendingImage.previewUrl}
                      alt=""
                      className="h-14 w-14 rounded object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{pendingImage.filename}</p>
                      <button
                        type="button"
                        className="text-xs text-muted-foreground underline"
                        onClick={() => setPendingImage(null)}
                      >
                        Remove image
                      </button>
                    </div>
                  </div>
                ) : null}
                <div className="flex gap-2">
                  <Input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      pendingImage
                        ? "Caption ignored for IMAGE messages"
                        : "Type a message…"
                    }
                    disabled={sendMessage.isPending || Boolean(pendingImage)}
                  />
                  <label className="inline-flex">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      className="sr-only"
                      disabled={sendMessage.isPending}
                      onChange={(e) =>
                        void onPickImage(e.target.files?.[0] ?? null)
                      }
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      disabled={sendMessage.isPending}
                      onClick={(e) => {
                        const input = (e.currentTarget
                          .previousSibling as HTMLInputElement | null);
                        input?.click();
                      }}
                    >
                      Image
                    </Button>
                  </label>
                  <Button
                    type="submit"
                    size="lg"
                    disabled={
                      (!draft.trim() && !productId && !pendingImage) ||
                      sendMessage.isPending
                    }
                  >
                    {sendMessage.isPending ? "Sending…" : "Send"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Text, outbound images (TikTok upload), and product cards.
                </p>
              </form>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
