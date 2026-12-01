import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListControlTowerPlansQueryKey,
  getListControlTowerProductsQueryKey,
  useApproveControlTowerPlanVersion,
  useCreateControlTowerPlan,
  useCreateControlTowerPlanVersion,
  useListControlTowerModules,
  useListControlTowerPlanVersions,
  useListControlTowerPlans,
  useListControlTowerProducts,
  useListControlTowerSubmodules,
  useRetireControlTowerPlan,
  useRetireControlTowerPlanVersion,
} from "@workspace/api-client-react";

type PlanItem = {
  productId: string;
  moduleId: string | null;
  submoduleId: string | null;
  includedFeatures: string[];
};

type VersionDraft = {
  description: string;
  userLimit: string;
  branchLimit: string;
  customerLimit: string;
  allowedPartnerTiers: string;
  allowedCustomerTypes: string;
  includedFeatures: string;
  usageLimitsJson: string;
  selectedItems: string[];
};

const blankDraft = (): VersionDraft => ({
  description: "",
  userLimit: "",
  branchLimit: "",
  customerLimit: "",
  allowedPartnerTiers: "",
  allowedCustomerTypes: "",
  includedFeatures: "",
  usageLimitsJson: "{}",
  selectedItems: [],
});

const splitList = (value: string) =>
  value.split(",").map((item) => item.trim()).filter(Boolean);

const numberOrNull = (value: string) =>
  value.trim() ? Number.parseInt(value, 10) : null;

function parseError(error: unknown) {
  const candidate = error as { data?: { error?: string }; message?: string };
  return candidate?.data?.error || candidate?.message || "The change could not be saved.";
}

function PlanVersionHistory({
  planId,
  busy,
  canApprove,
  onApprove,
  onRetire,
}: {
  planId: string;
  busy: boolean;
  canApprove: boolean;
  onApprove: (id: string) => void;
  onRetire: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const versions = useListControlTowerPlanVersions(planId, {
    query: { enabled: open },
  });
  return (
    <div className="mt-3 border-t border-[#ece8df] pt-3">
      <button className="button-secondary text-xs" type="button" onClick={() => setOpen((value) => !value)}>
        {open ? "Hide versions" : "View all versions"}
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {versions.isLoading ? <p className="text-xs text-[#737b7e]">Loading versions…</p>
            : versions.isError ? <p className="text-xs text-[#a85248]">Version history could not be loaded.</p>
              : versions.data?.map((version: any) => (
                <div key={version.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#faf9f4] px-3 py-2">
                  <div>
                    <p className="text-xs font-semibold">Version {version.version} <span className="pill ml-1 capitalize">{version.status}</span></p>
                    <p className="text-[11px] text-[#737b7e] mt-1">{version.items.length} access items · {new Date(version.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="flex gap-2">
                    {canApprove && version.status === "draft" && <button className="button-primary text-xs" type="button" disabled={busy} onClick={() => onApprove(version.id)}>Approve for grants</button>}
                    {canApprove && version.status === "approved" && <button className="button-secondary text-xs" type="button" disabled={busy} onClick={() => onRetire(version.id)}>Retire</button>}
                  </div>
                </div>
              ))}
        </div>
      )}
    </div>
  );
}

export function PlansPage({ canManage, canApprove }: { canManage: boolean; canApprove: boolean }) {
  const queryClient = useQueryClient();
  const plans = useListControlTowerPlans();
  const products = useListControlTowerProducts();
  const modules = useListControlTowerModules();
  const submodules = useListControlTowerSubmodules({});
  const createPlan = useCreateControlTowerPlan();
  const createVersion = useCreateControlTowerPlanVersion();
  const approveVersion = useApproveControlTowerPlanVersion();
  const retireVersion = useRetireControlTowerPlanVersion();
  const retirePlan = useRetireControlTowerPlan();
  const [planName, setPlanName] = useState("");
  const [planKey, setPlanKey] = useState("");
  const [draft, setDraft] = useState<VersionDraft>(blankDraft());
  const [versionPlan, setVersionPlan] = useState<any>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const busy =
    createPlan.isPending ||
    createVersion.isPending ||
    approveVersion.isPending ||
    retirePlan.isPending ||
    retireVersion.isPending;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: getListControlTowerPlansQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListControlTowerProductsQueryKey() });
  };

  const beginNewVersion = (plan: any) => {
    const latest = plan.latestVersion;
    setVersionPlan(plan);
    setPlanName(plan.name);
    setPlanKey(plan.key);
    setDraft({
      description: latest?.description || "",
      userLimit: latest?.limits.userLimit?.toString() || "",
      branchLimit: latest?.limits.branchLimit?.toString() || "",
      customerLimit: latest?.limits.customerLimit?.toString() || "",
      allowedPartnerTiers: latest?.allowedPartnerTiers?.join(", ") || "",
      allowedCustomerTypes: latest?.allowedCustomerTypes?.join(", ") || "",
      includedFeatures: [...new Set((latest?.items || []).flatMap((item: PlanItem) => item.includedFeatures || []))].join(", "),
      usageLimitsJson: JSON.stringify(latest?.limits.usageLimits || {}, null, 2),
      selectedItems: (latest?.items || []).map((item: PlanItem) => item.submoduleId
        ? `submodule:${item.productId}:${item.moduleId}:${item.submoduleId}`
        : item.moduleId
          ? `module:${item.productId}:${item.moduleId}`
          : `product:${item.productId}`),
    });
    setError("");
    setNotice("");
  };

  const toggleItem = (value: string) => {
    setDraft((current) => ({
      ...current,
      selectedItems: current.selectedItems.includes(value)
        ? current.selectedItems.filter((item) => item !== value)
        : [...current.selectedItems, value],
    }));
  };

  const makeItems = (): PlanItem[] =>
    draft.selectedItems.map((selected) => {
      const [kind, productId, moduleId, submoduleId] = selected.split(":");
      return {
        productId,
        moduleId: kind === "product" ? null : moduleId,
        submoduleId: kind === "submodule" ? submoduleId : null,
        includedFeatures: splitList(draft.includedFeatures),
      };
    });

  const makeVersionInput = (usageLimits: Record<string, number>) => ({
    description: draft.description.trim() || null,
    limits: {
      userLimit: numberOrNull(draft.userLimit),
      branchLimit: numberOrNull(draft.branchLimit),
      customerLimit: numberOrNull(draft.customerLimit),
      usageLimits,
    },
    allowedPartnerTiers: splitList(draft.allowedPartnerTiers),
    allowedCustomerTypes: splitList(draft.allowedCustomerTypes),
    items: makeItems(),
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (draft.selectedItems.length === 0) {
      setError("Add at least one product or module to this plan version.");
      return;
    }
    let usageLimits: Record<string, number>;
    try {
      const parsed = JSON.parse(draft.usageLimitsJson || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Usage limits must be a JSON object.");
      }
      if (Object.values(parsed).some((value) => typeof value !== "number" || !Number.isFinite(value) || value < 0)) {
        throw new Error("Usage limits must contain non-negative numbers only.");
      }
      usageLimits = parsed as Record<string, number>;
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "Usage limits must be valid JSON.");
      return;
    }
    const version = makeVersionInput(usageLimits);
    if (versionPlan) {
      createVersion.mutate(
        { id: versionPlan.id, data: version } as any,
        {
          onSuccess: () => {
            refresh();
            setVersionPlan(null);
            setNotice("Draft version created. Existing grants remain pinned to their original version.");
          },
          onError: (mutationError) => setError(parseError(mutationError)),
        },
      );
      return;
    }
    createPlan.mutate(
      {
        data: {
          key: planKey.trim(),
          name: planName.trim(),
          description: version.description,
          version,
        },
      } as any,
      {
        onSuccess: () => {
          refresh();
          setPlanName("");
          setPlanKey("");
          setDraft(blankDraft());
          setNotice("Draft plan created. It does not grant access until its version is approved.");
        },
        onError: (mutationError) => setError(parseError(mutationError)),
      },
    );
  };

  const onApprove = (versionId: string) => {
    const reason = window.prompt(
      "Reason for approving this version for entitlement grants? This does not enable billing or public sale.",
    );
    if (!reason?.trim()) return;
    approveVersion.mutate(
      { id: versionId, data: { reason: reason.trim() } } as any,
      {
        onSuccess: () => {
          refresh();
          setNotice("Plan version approved for entitlement grants. No billing was enabled.");
        },
        onError: (mutationError) => setError(parseError(mutationError)),
      },
    );
  };

  const onRetire = (versionId: string) => {
    const reason = window.prompt(
      "Reason for retiring this version from new grants? Existing grants will remain unchanged.",
    );
    if (!reason?.trim()) return;
    retireVersion.mutate(
      { id: versionId, data: { reason: reason.trim() } } as any,
      {
        onSuccess: () => {
          refresh();
          setNotice("Version retired from new grants. Existing access was not changed.");
        },
        onError: (mutationError) => setError(parseError(mutationError)),
      },
    );
  };

  const onRetirePlan = (plan: any) => {
    const reason = window.prompt(
      "Reason for retiring this plan from future grants? Existing grants will remain unchanged.",
    );
    if (!reason?.trim()) return;
    retirePlan.mutate(
      { id: plan.id, data: { reason: reason.trim() } } as any,
      {
        onSuccess: () => {
          refresh();
          setNotice("Plan retired from future grants. Existing access was not changed.");
        },
        onError: (mutationError) => setError(parseError(mutationError)),
      },
    );
  };

  const productRows = products.data || [];
  const moduleRows = modules.data || [];
  const loading = plans.isLoading || products.isLoading || modules.isLoading || submodules.isLoading;
  const failed = plans.isError || products.isError || modules.isError || submodules.isError;

  return (
    <section className="space-y-6">
      <div className="panel p-5 md:p-7">
        <p className="eyebrow">Commercial controls · no billing</p>
        <h2 className="font-display text-2xl mt-2">Product plans</h2>
        <p className="text-sm text-[#737b7e] leading-relaxed mt-2 max-w-3xl">
          Draft, versioned access bundles. Approval makes a version eligible for
          entitlement grants only. Growgine AI subscriptions remain authoritative
          in their existing product system; no payment provider, pricing, tax
          treatment, or billing authority has been selected, and payment
          automation remains disabled.
        </p>
      </div>

      {notice && <p className="notice-success" role="status">{notice}</p>}
      {error && <p className="notice-error" role="alert">{error}</p>}

      <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(360px,.85fr)] gap-5 items-start">
        <div className="panel p-5 md:p-6">
          <div className="flex justify-between items-start gap-4">
            <div>
              <p className="eyebrow">{versionPlan ? "New version" : "Plan catalogue"}</p>
              <h3 className="font-display text-xl mt-1">
                {versionPlan ? `Version of ${versionPlan.name}` : "Create a draft plan"}
              </h3>
            </div>
            {versionPlan && canManage && (
              <button className="button-secondary" type="button" onClick={() => {
                setVersionPlan(null);
                setPlanName("");
                setPlanKey("");
                setDraft(blankDraft());
              }}>
                Cancel version
              </button>
            )}
          </div>
          <form className="mt-5 space-y-5" onSubmit={onSubmit}>
            {!versionPlan && (
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="field-label">Plan name
                  <input className="field-input" required minLength={2} maxLength={120} value={planName} onChange={(event) => setPlanName(event.target.value)} />
                </label>
                <label className="field-label">Plan key
                  <input className="field-input" required minLength={2} maxLength={80} pattern="[a-z0-9-]+" value={planKey} onChange={(event) => setPlanKey(event.target.value)} placeholder="example-plan" />
                </label>
              </div>
            )}
            <label className="field-label">Version description
              <textarea className="field-input min-h-20" maxLength={2000} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
            </label>
            <div>
              <p className="field-label mb-2">Products and included capabilities</p>
              <div className="grid md:grid-cols-2 gap-3">
                {productRows.filter((product: any) => product.status === "registered").map((product: any) => {
                  const productKey = `product:${product.id}`;
                  return (
                    <fieldset key={product.id} className="rounded-xl border border-[#e3dfd4] p-3">
                      <label className="flex gap-2 items-center text-sm font-semibold">
                        <input type="checkbox" checked={draft.selectedItems.includes(productKey)} onChange={() => toggleItem(productKey)} />
                        {product.name}
                      </label>
                      <div className="mt-2 pl-5 space-y-2">
                        {moduleRows.filter((module: any) => module.status === "registered" && module.productIds?.includes(product.id)).map((module: any) => {
                          const moduleKey = `module:${product.id}:${module.id}`;
                          return (
                            <div key={module.id}>
                              <label className="flex gap-2 items-center text-xs text-[#65716d]">
                                <input type="checkbox" checked={draft.selectedItems.includes(moduleKey)} onChange={() => toggleItem(moduleKey)} />
                                {module.name}
                              </label>
                              <div className="ml-5 mt-1 space-y-1">
                                {(submodules.data || []).filter((submodule: any) => submodule.moduleId === module.id && submodule.status === "registered").map((submodule: any) => {
                                  const submoduleKey = `submodule:${product.id}:${module.id}:${submodule.id}`;
                                  return (
                                    <label key={submodule.id} className="flex gap-2 items-center text-[11px] text-[#737b7e]">
                                      <input type="checkbox" checked={draft.selectedItems.includes(submoduleKey)} onChange={() => toggleItem(submoduleKey)} />
                                      {submodule.name}
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </fieldset>
                  );
                })}
              </div>
              <p className="text-xs text-[#737b7e] mt-2">A product-level item grants product access; module items add specific modules. Drafts cannot be granted.</p>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <label className="field-label">User limit
                <input className="field-input" type="number" min="1" value={draft.userLimit} onChange={(event) => setDraft({ ...draft, userLimit: event.target.value })} placeholder="No limit" />
              </label>
              <label className="field-label">Branch limit
                <input className="field-input" type="number" min="1" value={draft.branchLimit} onChange={(event) => setDraft({ ...draft, branchLimit: event.target.value })} placeholder="No limit" />
              </label>
              <label className="field-label">Partner customer limit
                <input className="field-input" type="number" min="1" value={draft.customerLimit} onChange={(event) => setDraft({ ...draft, customerLimit: event.target.value })} placeholder="No limit" />
              </label>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="field-label">Allowed partner tiers
                <input className="field-input" value={draft.allowedPartnerTiers} onChange={(event) => setDraft({ ...draft, allowedPartnerTiers: event.target.value })} placeholder="All tiers, or comma-separated values" />
              </label>
              <label className="field-label">Allowed customer types
                <input className="field-input" value={draft.allowedCustomerTypes} onChange={(event) => setDraft({ ...draft, allowedCustomerTypes: event.target.value })} placeholder="All types, or comma-separated values" />
              </label>
            </div>
            <label className="field-label">Included feature keys
              <input className="field-input" value={draft.includedFeatures} onChange={(event) => setDraft({ ...draft, includedFeatures: event.target.value })} placeholder="Comma-separated feature keys" />
            </label>
            <label className="field-label">Usage limits
              <textarea className="field-input min-h-24 font-mono text-xs" value={draft.usageLimitsJson} onChange={(event) => setDraft({ ...draft, usageLimitsJson: event.target.value })} spellCheck={false} />
              <span className="block text-xs text-[#737b7e] mt-1">JSON object of named, non-negative numeric limits. Product-side usage enforcement requires an adapter.</span>
            </label>
            <button className="button-primary" type="submit" disabled={!canManage || busy || loading}>
              {busy ? "Saving…" : versionPlan ? "Create immutable draft version" : "Create draft plan"}
            </button>
            {!canManage && <p className="text-xs text-[#737b7e]">You have read-only access to plans.</p>}
          </form>
        </div>

        <div className="panel p-5 md:p-6">
          <p className="eyebrow">Plan catalogue</p>
          <h3 className="font-display text-xl mt-1">Plans and access rules</h3>
          {loading ? <p className="text-sm text-[#737b7e] mt-5">Loading plan catalogue…</p>
            : failed ? <p className="text-sm text-[#a85248] mt-5">Plan catalogue could not be loaded. Reload this page and try again.</p>
              : plans.data?.length ? <div className="mt-4 space-y-3">
                {plans.data.map((plan: any) => (
                  <article key={plan.id} className="rounded-xl border border-[#e3dfd4] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div><h4 className="font-semibold">{plan.name}</h4><p className="text-xs font-mono text-[#737b7e] mt-1">{plan.key} · {plan.status}</p></div>
                      <div className="flex flex-wrap gap-2">
                        <button className="button-secondary text-xs" type="button" disabled={!canManage || plan.status === "retired"} onClick={() => beginNewVersion(plan)}>New version</button>
                        {canApprove && plan.status !== "retired" && <button className="button-secondary text-xs" type="button" disabled={busy} onClick={() => onRetirePlan(plan)}>Retire plan</button>}
                      </div>
                    </div>
                    {plan.latestVersion && (
                      <div className="mt-3 border-t border-[#ece8df] pt-3">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm font-medium">Version {plan.latestVersion.version}</span>
                          <span className="pill capitalize">{plan.latestVersion.status}</span>
                        </div>
                        <p className="text-xs text-[#737b7e] mt-2">
                          {plan.latestVersion.items.length} access item{plan.latestVersion.items.length === 1 ? "" : "s"}
                          {plan.latestVersion.limits.customerLimit ? ` · up to ${plan.latestVersion.limits.customerLimit} partner customers` : ""}
                        </p>
                      </div>
                    )}
                    <PlanVersionHistory planId={plan.id} busy={busy || plan.status === "retired"} canApprove={canApprove} onApprove={onApprove} onRetire={onRetire} />
                  </article>
                ))}
              </div> : <p className="text-sm text-[#737b7e] mt-5">No plans yet. New plans start as drafts and do not change any customer access.</p>}
        </div>
      </div>
    </section>
  );
}
