"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckboxLabel } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { FormGrid, SectionCard } from "@/components/layout/section-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  AppReactSelect,
  stringSelectValue,
  type SelectOption,
} from "@/components/ui/react-select";
import { useActiveShop } from "@/hooks/use-active-shop";
import {
  useAutomationRuns,
  useCreateAutomationRun,
} from "@/hooks/use-automations";
import {
  useBulkSendOutreach,
  useCampaigns,
  useCreateCampaign,
  useCreateOutreachTemplate,
  useCreatorLists,
  useCreators,
  useOutreachEmailStatus,
  useOutreachMessages,
  useOutreachTemplates,
  usePatchOutreachTemplate,
} from "@/hooks/use-creators";
import {
  useAffiliateInvites,
  useCreateAffiliateInvite,
  useInviteProducts,
} from "@/hooks/use-invites";

type OutreachMode = "email" | "invite" | "both";

function defaultEndAt(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d;
}

const MODE_OPTIONS: Array<{ id: OutreachMode; label: string; hint: string }> = [
  {
    id: "email",
    label: "Email only",
    hint: "Bulk email / DM copy via outreach templates",
  },
  {
    id: "invite",
    label: "Target Collab only",
    hint: "TikTok affiliate invite with products + commission",
  },
  {
    id: "both",
    label: "Email then Collab",
    hint: "Automation: email first, optional delayed invite follow-up",
  },
];

export function OutreachPageContent() {
  const searchParams = useSearchParams();
  const templatesQuery = useOutreachTemplates();
  const messagesQuery = useOutreachMessages();
  const creatorsQuery = useCreators();
  const listsQuery = useCreatorLists();
  const campaignsQuery = useCampaigns();
  const emailStatus = useOutreachEmailStatus();
  const invitesQuery = useAffiliateInvites();
  const runsQuery = useAutomationRuns();
  const createTemplate = useCreateOutreachTemplate();
  const patchTemplate = usePatchOutreachTemplate();
  const createCampaign = useCreateCampaign();
  const bulkSend = useBulkSendOutreach();
  const createInvite = useCreateAffiliateInvite();
  const createRun = useCreateAutomationRun();

  const {
    shops,
    activeShopId: globalShopId,
    setActiveShop,
    isLoading: shopsLoading,
  } = useActiveShop();

  const oauthShops = useMemo(
    () => shops.filter((s) => Boolean(s.oauthConnected)),
    [shops],
  );

  const listIdFromUrl = searchParams.get("listId") ?? "";
  const creatorIdsFromUrl = searchParams.get("creatorIds") ?? "";

  const [mode, setMode] = useState<OutreachMode>("both");
  const [runName, setRunName] = useState("Outreach run");
  const [campaignId, setCampaignId] = useState("");
  const [newCampaignName, setNewCampaignName] = useState("");
  const [listId, setListId] = useState(listIdFromUrl);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    const ids = creatorIdsFromUrl
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);
    return new Set(ids);
  });
  const [appliedAudienceUrl, setAppliedAudienceUrl] = useState(
    () => `${listIdFromUrl}\0${creatorIdsFromUrl}`,
  );
  const [shopId, setShopId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [subject, setSubject] = useState("Collab with {{displayName}}");
  const [bodyText, setBodyText] = useState(
    "Hi {{displayName}} (@{{handle}}),\n\nWe'd love to invite you to our TikTok Shop campaign.\n\n— Team",
  );
  const [inviteDelay, setInviteDelay] = useState("1440");
  const [onlyIfNoResponse, setOnlyIfNoResponse] = useState(true);
  const [inviteName, setInviteName] = useState("");
  const [inviteMessage, setInviteMessage] = useState(
    "Exclusive collab invite — check your TikTok Shop affiliate inbox.",
  );
  const [endAt, setEndAt] = useState(defaultEndAt);
  const [commissionPercent, setCommissionPercent] = useState("15");
  const [hasFreeSample, setHasFreeSample] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(
    new Set(),
  );
  const [showTemplates, setShowTemplates] = useState(false);
  const [tplName, setTplName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const audienceUrlKey = `${listIdFromUrl}\0${creatorIdsFromUrl}`;
  if (audienceUrlKey !== appliedAudienceUrl) {
    setAppliedAudienceUrl(audienceUrlKey);
    if (listIdFromUrl) setListId(listIdFromUrl);
    if (creatorIdsFromUrl) {
      const ids = creatorIdsFromUrl
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
      if (ids.length) setSelectedIds(new Set(ids));
    }
  }

  const activeShopId = useMemo(() => {
    const preferred = shopId || globalShopId;
    if (preferred && oauthShops.some((s) => s.id === preferred)) {
      return preferred;
    }
    return oauthShops[0]?.id ?? null;
  }, [shopId, globalShopId, oauthShops]);

  const needsInvite = mode === "invite" || mode === "both";
  const needsEmail = mode === "email" || mode === "both";
  const productsQuery = useInviteProducts(needsInvite ? activeShopId : null);

  const creators = useMemo(
    () => creatorsQuery.data?.creators ?? [],
    [creatorsQuery.data?.creators],
  );
  const withEmail = useMemo(
    () => creators.filter((c) => Boolean(c.contactEmail)),
    [creators],
  );
  const withOpenId = useMemo(
    () => creators.filter((c) => Boolean(c.creatorOpenId)),
    [creators],
  );
  const templates = useMemo(
    () => templatesQuery.data?.templates ?? [],
    [templatesQuery.data?.templates],
  );
  const campaigns = useMemo(
    () => campaignsQuery.data?.campaigns ?? [],
    [campaignsQuery.data?.campaigns],
  );
  const products = productsQuery.data?.products ?? [];
  const messages = messagesQuery.data?.messages ?? [];
  const invites = invitesQuery.data?.invites ?? [];
  const runs = runsQuery.data?.runs ?? [];

  const templateOptions: SelectOption[] = useMemo(
    () => [
      { value: "", label: "Use subject/body below" },
      ...templates.map((t) => ({ value: t.id, label: t.name })),
    ],
    [templates],
  );
  const campaignOptions: SelectOption[] = useMemo(
    () => [
      { value: "", label: "No campaign" },
      ...campaigns.map((c) => ({ value: c.id, label: c.name })),
    ],
    [campaigns],
  );
  const listOptions: SelectOption[] = useMemo(
    () => [
      { value: "", label: "No list (pick creators)" },
      ...(listsQuery.data?.lists ?? []).map((l) => ({
        value: l.id,
        label: `${l.name} (${l.memberCount})`,
      })),
    ],
    [listsQuery.data?.lists],
  );
  const shopOptions: SelectOption[] = useMemo(() => {
    if (oauthShops.length === 0) {
      return [{ value: "", label: "No OAuth shop" }];
    }
    return oauthShops.map((s) => ({
      value: s.id,
      label: `${s.displayName || s.id} (${s.region})`,
    }));
  }, [oauthShops]);

  function toggleCreator(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleProduct(id: string) {
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function audiencePayload():
    | { listId: string }
    | { creatorIds: string[] } {
    if (listId) return { listId };
    return { creatorIds: [...selectedIds] };
  }

  function hasAudience() {
    return Boolean(listId) || selectedIds.size > 0;
  }

  async function onLaunch(e: React.FormEvent) {
    e.preventDefault();
    if (!hasAudience()) {
      toast.error("Select a list or at least one creator");
      return;
    }

    const pct = Number(commissionPercent);
    if (needsInvite) {
      if (!activeShopId) {
        toast.error("Authorize a TikTok shop for Target Collab");
        return;
      }
      if (!inviteName.trim() && !runName.trim()) {
        toast.error("Invite / run name required");
        return;
      }
      if (selectedProductIds.size === 0) {
        toast.error("Select at least one product");
        return;
      }
      if (!Number.isFinite(pct) || pct < 10) {
        toast.error("Commission must be at least 10%");
        return;
      }
    }

    if (needsEmail && !templateId && (!subject.trim() || !bodyText.trim())) {
      toast.error("Pick a template or enter subject + body");
      return;
    }

    try {
      if (mode === "email") {
        const result = await bulkSend.mutateAsync({
          ...audiencePayload(),
          templateId: templateId || undefined,
          campaignId: campaignId || null,
          subject: templateId ? undefined : subject,
          bodyText: templateId ? undefined : bodyText,
          sync: false,
        });
        toast.success(
          result.jobId
            ? `Queued ${result.queued} emails`
            : `Sent ${result.sent}, failed ${result.failed}`,
        );
        void messagesQuery.refetch();
        return;
      }

      if (mode === "invite") {
        const result = await createInvite.mutateAsync({
          shopId: activeShopId!,
          campaignId: campaignId || null,
          name: inviteName.trim() || runName.trim(),
          message: inviteMessage.trim() || null,
          endAt: endAt.toISOString(),
          hasFreeSample,
          sampleApprovalExempt: hasFreeSample,
          products: [...selectedProductIds].map((id) => ({
            id,
            commissionPercent: pct,
          })),
          ...audiencePayload(),
          sync: false,
        });
        toast.success(
          result.status === "QUEUED"
            ? `Queued Target Collab (${result.invite.recipients.length} creators)`
            : `Invite ${result.status.toLowerCase()}`,
        );
        void invitesQuery.refetch();
        return;
      }

      // both → automation
      const delayMinutes = Math.max(0, Number(inviteDelay) || 0);
      const steps: Parameters<typeof createRun.mutateAsync>[0]["steps"] = [
        {
          kind: "EMAIL",
          delayMinutes: 0,
          ...(templateId
            ? { templateId }
            : { subject: subject.trim(), bodyText }),
        },
        {
          kind: "AFFILIATE_INVITE",
          delayMinutes,
          inviteName: inviteName.trim() || runName.trim(),
          message: inviteMessage.trim() || null,
          endAt: endAt.toISOString(),
          hasFreeSample,
          sampleApprovalExempt: hasFreeSample,
          onlyIfNoResponse,
          products: [...selectedProductIds].map((id) => ({
            id,
            commissionPercent: pct,
          })),
        },
      ];

      const result = await createRun.mutateAsync({
        name: runName.trim() || "Email then invite",
        campaignId: campaignId || null,
        shopId: activeShopId,
        ...audiencePayload(),
        steps,
      });
      toast.success(
        `Automation queued (${result.run.steps.length} steps)`,
      );
      void runsQuery.refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Launch failed");
    }
  }

  async function onSaveTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!tplName.trim() || !subject.trim() || !bodyText.trim()) return;
    try {
      if (editingId) {
        await patchTemplate.mutateAsync({
          id: editingId,
          body: {
            name: tplName.trim(),
            subject: subject.trim(),
            bodyText,
          },
        });
        toast.success("Template updated");
      } else {
        const t = await createTemplate.mutateAsync({
          name: tplName.trim(),
          subject: subject.trim(),
          bodyText,
        });
        setTemplateId(t.id);
        toast.success("Template saved");
      }
      setEditingId(null);
      setTplName("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    }
  }

  const loading =
    templatesQuery.isLoading ||
    creatorsQuery.isLoading ||
    shopsLoading ||
    listsQuery.isLoading;

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-14 w-full max-w-md" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  const delivery = emailStatus.data;
  const emailBlocked = needsEmail && delivery?.ready === false;
  const launching =
    bulkSend.isPending || createInvite.isPending || createRun.isPending;
  const audienceCreators = needsEmail && !needsInvite ? withEmail : creators;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Outreach"
        description="One workflow for bulk email, Target Collab invites, or both with optional follow-up delay."
      />

      {delivery && !delivery.ready && needsEmail ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span className="font-medium">Email sending isn&apos;t available.</span>{" "}
          Contact support or use Target Collab only.
        </div>
      ) : delivery && !delivery.live && needsEmail ? (
        <div className="rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Test mode:</span> emails
          are recorded but not delivered.
        </div>
      ) : null}

      <SectionCard
        title="1. Mode"
        description="Choose how this outreach run should contact creators."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMode(opt.id)}
              className={cn(
                "rounded-xl border px-4 py-3 text-left transition-colors",
                mode === opt.id
                  ? "border-primary bg-primary/5"
                  : "border-border hover:bg-muted/40",
              )}
            >
              <p className="text-sm font-medium">{opt.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">{opt.hint}</p>
            </button>
          ))}
        </div>
      </SectionCard>

      <form onSubmit={(e) => void onLaunch(e)} className="flex flex-col gap-6">
        <SectionCard
          title="2. Audience"
          description="Use a saved list from Creator Search, or pick CRM creators."
        >
          <FormGrid columns={2}>
            <Field>
              <FieldLabel>Run name</FieldLabel>
              <Input
                value={runName}
                onChange={(e) => setRunName(e.target.value)}
                placeholder="Spring beauty push"
              />
            </Field>
            <Field>
              <FieldLabel>Campaign (optional)</FieldLabel>
              <div className="flex flex-col gap-2">
                <AppReactSelect
                  options={campaignOptions}
                  value={stringSelectValue(campaignOptions, campaignId)}
                  onChange={(opt) =>
                    setCampaignId(opt?.value ? String(opt.value) : "")
                  }
                  isSearchable
                  aria-label="Campaign"
                />
                <div className="flex gap-2">
                  <Input
                    value={newCampaignName}
                    onChange={(e) => setNewCampaignName(e.target.value)}
                    placeholder="New campaign name"
                    aria-label="New campaign name"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      createCampaign.isPending || !newCampaignName.trim()
                    }
                    onClick={() => {
                      const name = newCampaignName.trim();
                      if (!name) return;
                      void (async () => {
                        try {
                          const created = await createCampaign.mutateAsync({
                            name,
                            brief: null,
                          });
                          setCampaignId(created.id);
                          setNewCampaignName("");
                          toast.success("Campaign created");
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Failed to create campaign",
                          );
                        }
                      })();
                    }}
                  >
                    {createCampaign.isPending ? "Creating…" : "Create"}
                  </Button>
                </div>
              </div>
            </Field>
            <Field>
              <FieldLabel>Creator list</FieldLabel>
              <AppReactSelect
                options={listOptions}
                value={stringSelectValue(listOptions, listId)}
                onChange={(opt) =>
                  setListId(opt?.value ? String(opt.value) : "")
                }
                isSearchable
                aria-label="Creator list"
              />
            </Field>
          </FormGrid>

          {!listId ? (
            <div className="mt-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  {selectedIds.size} selected
                  {needsEmail ? ` · ${withEmail.length} have email` : ""}
                  {needsInvite ? ` · ${withOpenId.length} have TikTok open id` : ""}
                </p>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex">
                    <input
                      type="file"
                      accept=".csv,text/csv,text/plain"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        const lower = file.name.toLowerCase();
                        if (
                          lower.endsWith(".xlsx") ||
                          lower.endsWith(".xls") ||
                          file.type.includes("spreadsheet")
                        ) {
                          toast.error(
                            "Excel (.xlsx) isn’t supported — export CSV or paste handles",
                          );
                          return;
                        }
                        void (async () => {
                          try {
                            const text = await file.text();
                            const tokens = text
                              .split(/[\s,;|\n\r\t]+/)
                              .map((t) => t.trim().replace(/^@/, "").toLowerCase())
                              .filter((t) => t && t !== "handle" && t !== "email");
                            const want = new Set(tokens);
                            const matched = audienceCreators.filter(
                              (c) =>
                                want.has(c.handle.toLowerCase()) ||
                                (c.contactEmail &&
                                  want.has(c.contactEmail.toLowerCase())),
                            );
                            if (matched.length === 0) {
                              toast.error(
                                "No CRM creators matched handles/emails in the file",
                              );
                              return;
                            }
                            setSelectedIds(
                              (prev) =>
                                new Set([...prev, ...matched.map((c) => c.id)]),
                            );
                            toast.success(
                              `Selected ${matched.length} creators from import`,
                            );
                          } catch {
                            toast.error("Could not read import file");
                          }
                        })();
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        const input = e.currentTarget
                          .previousSibling as HTMLInputElement | null;
                        input?.click();
                      }}
                    >
                      Import CSV
                    </Button>
                  </label>
                  {needsEmail ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setSelectedIds(new Set(withEmail.map((c) => c.id)))
                      }
                    >
                      Select all with email
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border p-3">
                {audienceCreators.map((c) => (
                  <CheckboxLabel
                    key={c.id}
                    checked={selectedIds.has(c.id)}
                    onChange={() => toggleCreator(c.id)}
                  >
                    @{c.handle}
                    {c.contactEmail ? "" : " · no email"}
                    {c.creatorOpenId ? "" : " · no open id"}
                  </CheckboxLabel>
                ))}
                {audienceCreators.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No CRM creators yet. Save from Creator Search first.
                  </p>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Using list members (manual picks ignored while a list is selected).
            </p>
          )}
        </SectionCard>

        {needsEmail ? (
          <SectionCard
            title="3. Email"
            description="Template or freeform subject/body. Tokens: {{handle}}, {{displayName}}."
          >
            <FormGrid columns={2}>
              <Field>
                <FieldLabel>Template</FieldLabel>
                <AppReactSelect
                  options={templateOptions}
                  value={stringSelectValue(templateOptions, templateId)}
                  onChange={(opt) => {
                    const id = opt?.value ? String(opt.value) : "";
                    setTemplateId(id);
                    const t = templates.find((x) => x.id === id);
                    if (t) {
                      setSubject(t.subject);
                      setBodyText(t.bodyText);
                    }
                  }}
                  isSearchable
                  aria-label="Email template"
                />
              </Field>
              <Field>
                <FieldLabel>Subject</FieldLabel>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  disabled={Boolean(templateId)}
                />
              </Field>
            </FormGrid>
            <Field className="mt-4">
              <FieldLabel>Body</FieldLabel>
              <Textarea
                rows={6}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                disabled={Boolean(templateId)}
              />
            </Field>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-2"
              onClick={() => setShowTemplates((v) => !v)}
            >
              {showTemplates ? "Hide template editor" : "Manage templates"}
            </Button>
            {showTemplates ? (
              <form
                onSubmit={(e) => void onSaveTemplate(e)}
                className="mt-3 space-y-3 rounded-lg border p-3"
              >
                <Field>
                  <FieldLabel>Template name</FieldLabel>
                  <Input
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="Save current subject/body as…"
                  />
                </Field>
                <div className="flex flex-wrap gap-2">
                  {templates.map((t) => (
                    <Button
                      key={t.id}
                      type="button"
                      size="sm"
                      variant={editingId === t.id ? "default" : "outline"}
                      onClick={() => {
                        setEditingId(t.id);
                        setTplName(t.name);
                        setTemplateId(t.id);
                        setSubject(t.subject);
                        setBodyText(t.bodyText);
                      }}
                    >
                      {t.name}
                    </Button>
                  ))}
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    createTemplate.isPending || patchTemplate.isPending
                  }
                >
                  {editingId ? "Update template" : "Save as template"}
                </Button>
              </form>
            ) : null}
          </SectionCard>
        ) : null}

        {needsInvite ? (
          <SectionCard
            title={needsEmail ? "4. Target Collab" : "3. Target Collab"}
            description="Products, commission, and invite details for TikTok Affiliate Center."
          >
            <FormGrid columns={3}>
              <Field>
                <FieldLabel>Shop</FieldLabel>
                <AppReactSelect
                  options={shopOptions}
                  value={stringSelectValue(shopOptions, activeShopId ?? "")}
                  onChange={(opt) => {
                    const next = opt?.value ? String(opt.value) : "";
                    setShopId(next);
                    if (next) setActiveShop(next);
                    setSelectedProductIds(new Set());
                  }}
                  isDisabled={oauthShops.length === 0}
                  isSearchable
                  aria-label="Shop"
                />
              </Field>
              <Field>
                <FieldLabel>Invite name</FieldLabel>
                <Input
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder={runName || "Collab invite"}
                />
              </Field>
              <Field>
                <FieldLabel>Commission %</FieldLabel>
                <Input
                  inputMode="decimal"
                  value={commissionPercent}
                  onChange={(e) => setCommissionPercent(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>Ends at</FieldLabel>
                <DateTimePicker
                  value={endAt}
                  onChange={(d) => {
                    if (d) setEndAt(d);
                  }}
                  minDate={new Date()}
                  placeholder="Pick date & time"
                  aria-label="Ends at"
                />
              </Field>
              {mode === "both" ? (
                <Field>
                  <FieldLabel>Follow-up delay (minutes)</FieldLabel>
                  <Input
                    inputMode="numeric"
                    value={inviteDelay}
                    onChange={(e) => setInviteDelay(e.target.value)}
                    placeholder="1440 = 1 day"
                  />
                </Field>
              ) : null}
            </FormGrid>
            <Field className="mt-4">
              <FieldLabel>Invite message</FieldLabel>
              <Textarea
                rows={3}
                value={inviteMessage}
                onChange={(e) => setInviteMessage(e.target.value)}
              />
            </Field>
            {mode === "both" ? (
              <CheckboxLabel
                className="mt-3"
                checked={onlyIfNoResponse}
                onChange={(e) => setOnlyIfNoResponse(e.target.checked)}
              >
                Only send invite follow-up if creator hasn&apos;t replied on IM
              </CheckboxLabel>
            ) : null}
            <CheckboxLabel
              className="mt-3"
              checked={hasFreeSample}
              onChange={(e) => setHasFreeSample(e.target.checked)}
            >
              Offer free sample
            </CheckboxLabel>
            <div className="mt-4 max-h-56 space-y-1 overflow-y-auto rounded-lg border p-3">
              {productsQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading products…</p>
              ) : products.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No products for this shop.
                </p>
              ) : (
                products.map((p) => (
                  <CheckboxLabel
                    key={p.id}
                    checked={selectedProductIds.has(p.id)}
                    onChange={() => toggleProduct(p.id)}
                  >
                    {p.title || p.id}
                  </CheckboxLabel>
                ))
              )}
            </div>
          </SectionCard>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" disabled={launching || emailBlocked}>
            {launching
              ? "Launching…"
              : mode === "email"
                ? "Send emails"
                : mode === "invite"
                  ? "Send Target Collabs"
                  : "Start automation"}
          </Button>
          <p className="text-sm text-muted-foreground">
            {mode === "both"
              ? "Runs as an automation (email → delayed invite)."
              : mode === "invite"
                ? "Creates a TikTok affiliate invite job."
                : "Queues bulk outreach email."}
          </p>
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard title="Automation runs" description="Email → invite pipelines.">
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {runs.slice(0, 12).map((run) => (
              <div
                key={run.id}
                className="flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{run.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {run.steps.map((s) => s.kind).join(" → ")}
                  </p>
                </div>
                <Badge variant="secondary">{run.status}</Badge>
              </div>
            ))}
            {runs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No runs yet.</p>
            ) : null}
          </div>
        </SectionCard>

        <SectionCard title="Recent emails" description="Outreach message log.">
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {messages.slice(0, 12).map((m) => (
              <div
                key={m.id}
                className="flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{m.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.toEmail ?? "—"}
                  </p>
                </div>
                <Badge variant="secondary">{m.status}</Badge>
              </div>
            ))}
            {messages.length === 0 ? (
              <p className="text-sm text-muted-foreground">No emails yet.</p>
            ) : null}
          </div>
        </SectionCard>

        <SectionCard
          title="Recent invites"
          description="Target Collab invite jobs."
        >
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {invites.slice(0, 12).map((inv) => (
              <div
                key={inv.id}
                className="flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{inv.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {inv.recipients?.length ?? 0} recipients
                  </p>
                </div>
                <Badge variant="secondary">{inv.status}</Badge>
              </div>
            ))}
            {invites.length === 0 ? (
              <p className="text-sm text-muted-foreground">No invites yet.</p>
            ) : null}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
