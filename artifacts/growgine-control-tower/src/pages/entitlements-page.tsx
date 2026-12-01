import { useMemo, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListControlTowerEntitlementsQueryKey,
  getListControlTowerPartnersQueryKey,
  useCreateControlTowerEntitlement,
  getGetControlTowerAccountEntitlementsQueryKey,
  useGetControlTowerAccountEntitlements,
  useListControlTowerCustomers,
  useListControlTowerEntitlementHistory,
  useListControlTowerEntitlements,
  useListControlTowerModules,
  useListControlTowerPartners,
  useListControlTowerPlans,
  useListControlTowerProducts,
  useListControlTowerSubmodules,
  useResolveControlTowerEntitlements,
  useTransitionControlTowerEntitlement,
} from "@workspace/api-client-react";

type ScopeType = "partner" | "customer";
type GrantSource = "super_admin" | "plan" | "trial" | "complimentary" | "contract" | "temporary";

function localDateTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function parseError(error: unknown) {
  const candidate = error as { data?: { error?: string }; message?: string };
  return candidate?.data?.error || candidate?.message || "The change could not be saved.";
}

export function EntitlementsPage({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [scopeType, setScopeType] = useState<ScopeType>("customer");
  const [scopeId, setScopeId] = useState("");
  const [source, setSource] = useState<GrantSource>("super_admin");
  const [planVersionId, setPlanVersionId] = useState("");
  const [productId, setProductId] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [submoduleId, setSubmoduleId] = useState("");
  const [startsAt, setStartsAt] = useState(() => localDateTime(new Date()));
  const [expiresAt, setExpiresAt] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [historyId, setHistoryId] = useState("");
  const [resolveProductId, setResolveProductId] = useState("");
  const [resolveModuleId, setResolveModuleId] = useState("");
  const [resolveSubmoduleId, setResolveSubmoduleId] = useState("");
  const [resolveRequested, setResolveRequested] = useState(false);

  const partners = useListControlTowerPartners();
  const customers = useListControlTowerCustomers();
  const products = useListControlTowerProducts();
  const modules = useListControlTowerModules();
  const submodules = useListControlTowerSubmodules({});
  const plans = useListControlTowerPlans();
  const effectiveAccess = useGetControlTowerAccountEntitlements(scopeType, scopeId, {
    query: { enabled: !!scopeId },
  });
  const grants = useListControlTowerEntitlements(
    { scopeType, scopeId },
    { query: { enabled: !!scopeId } },
  );
  const history = useListControlTowerEntitlementHistory(
    historyId || "",
    { query: { enabled: !!historyId } },
  );
  const decisionParams = {
    scopeType,
    scopeId,
    productId: resolveProductId,
    ...(resolveModuleId ? { moduleId: resolveModuleId } : {}),
    ...(resolveSubmoduleId ? { submoduleId: resolveSubmoduleId } : {}),
  };
  const decision = useResolveControlTowerEntitlements(decisionParams, {
    query: { enabled: resolveRequested && !!scopeId && !!resolveProductId },
  });
  const createGrant = useCreateControlTowerEntitlement();
  const transitionGrant = useTransitionControlTowerEntitlement();
  const busy = createGrant.isPending || transitionGrant.isPending;

  const accounts = scopeType === "partner" ? partners.data || [] : customers.data || [];
  const selectedAccount: any = accounts.find((account: any) => account.id === scopeId);
  const registeredProducts = (products.data || []).filter(
    (product: any) => product.status === "registered",
  );
  const selectedModules = (modules.data || []).filter(
    (module: any) =>
      module.status === "registered" &&
      module.productIds?.includes(productId),
  );
  const selectedSubmodules = (submodules.data || []).filter(
    (submodule: any) =>
      submodule.status === "registered" && submodule.moduleId === moduleId,
  );
  const approvedPlanVersions = useMemo(
    () =>
      (plans.data || [])
        .filter((plan: any) => plan.status === "active")
        .map((plan: any) => ({ plan, version: plan.latestVersion }))
        .filter((entry: any) => entry.version?.status === "approved"),
    [plans.data],
  );

  const invalidateAccount = () => {
    void queryClient.invalidateQueries({
      queryKey: getListControlTowerEntitlementsQueryKey({ scopeType, scopeId }),
    });
    void queryClient.invalidateQueries({
      queryKey: getGetControlTowerAccountEntitlementsQueryKey(scopeType, scopeId),
    });
    void queryClient.invalidateQueries({
      queryKey: getListControlTowerPartnersQueryKey(),
    });
    setResolveRequested(false);
  };

  const onScopeTypeChange = (value: ScopeType) => {
    setScopeType(value);
    setScopeId("");
    setHistoryId("");
    setResolveRequested(false);
  };

  const onCreateGrant = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!scopeId || !reason.trim()) {
      setError("Choose an account and give a reason for the access change.");
      return;
    }
    if ((source === "trial" || source === "temporary") && !expiresAt) {
      setError("Trial and temporary access need an expiry time.");
      return;
    }
    const body: Record<string, unknown> = {
      scopeType,
      scopeId,
      source,
      planVersionId: source === "plan" ? planVersionId : null,
      productId: source === "plan" ? null : productId,
      moduleId: source === "plan" || !moduleId ? null : moduleId,
      submoduleId: source === "plan" || !submoduleId ? null : submoduleId,
      grantingPartnerId: null,
      startsAt: new Date(startsAt).toISOString(),
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      idempotencyKey: crypto.randomUUID(),
      reason: reason.trim(),
    };
    if (source !== "plan" && !productId) {
      setError("Choose a product for a direct access grant.");
      return;
    }
    if (source === "plan" && !planVersionId) {
      setError("Choose an approved plan version.");
      return;
    }
    createGrant.mutate(
      { data: body } as any,
      {
        onSuccess: (created: any[]) => {
          invalidateAccount();
          setReason("");
          setExpiresAt("");
          setNotice(`Created ${created.length} auditable grant${created.length === 1 ? "" : "s"}.`);
        },
        onError: (mutationError) => setError(parseError(mutationError)),
      },
    );
  };

  const transition = (grant: any, status: "active" | "suspended" | "revoked") => {
    if (status === "revoked" && !window.confirm("Revoke this grant permanently? Its history will be retained.")) return;
    const transitionReason = window.prompt(`Reason for changing access to ${status}?`);
    if (!transitionReason?.trim()) return;
    setError("");
    transitionGrant.mutate(
      {
        id: grant.id,
        data: {
          status,
          expectedVersion: grant.version,
          reason: transitionReason.trim(),
        },
      } as any,
      {
        onSuccess: () => {
          invalidateAccount();
          setNotice(`Entitlement access is now ${status}.`);
        },
        onError: (mutationError) => setError(parseError(mutationError)),
      },
    );
  };

  const runCheck = () => {
    setError("");
    setResolveRequested(true);
  };

  const loading =
    products.isLoading ||
    modules.isLoading ||
    submodules.isLoading ||
    plans.isLoading ||
    (scopeType === "partner" ? partners.isLoading : customers.isLoading);
  const accountFetchError =
    products.isError ||
    modules.isError ||
    submodules.isError ||
    plans.isError ||
    (scopeType === "partner" ? partners.isError : customers.isError);

  return (
    <section className="space-y-6">
      <div className="panel p-5 md:p-7">
        <p className="eyebrow">Access governance · no payment processing</p>
        <h2 className="font-display text-2xl mt-2">Entitlements</h2>
        <p className="text-sm text-[#737b7e] leading-relaxed mt-2 max-w-3xl">
          Grant, schedule, suspend, reactivate, or revoke product access with a
          reason and history. These decisions are enforced by the Control Tower
          API; product applications still need approved adapters before their
          own APIs can enforce them. Growgine AI remains the source of truth for
          its existing subscriptions. No payment provider, pricing, tax
          treatment, or billing authority has been selected, and payment
          automation remains disabled.
        </p>
      </div>
      {notice && <p className="notice-success" role="status">{notice}</p>}
      {error && <p className="notice-error" role="alert">{error}</p>}

      <div className="panel p-5 md:p-6">
        <div className="grid md:grid-cols-[180px_minmax(220px,1fr)] gap-3">
          <label className="field-label">Account type
            <select className="field-input" value={scopeType} onChange={(event) => onScopeTypeChange(event.target.value as ScopeType)}>
              <option value="customer">Customer</option>
              <option value="partner">Partner</option>
            </select>
          </label>
          <label className="field-label">Account
            <select className="field-input" value={scopeId} onChange={(event) => {
              setScopeId(event.target.value);
              setHistoryId("");
              setResolveRequested(false);
            }}>
              <option value="">Select an account</option>
              {accounts.map((account: any) => (
                <option key={account.id} value={account.id}>
                  {scopeType === "customer" ? account.organizationName : account.name}
                  {account.status === "suspended" ? " · suspended" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
        {selectedAccount && (
          <p className="text-xs text-[#737b7e] mt-3">
            {scopeType === "customer" ? "Customer type" : "Partner tier"}:{" "}
            {scopeType === "customer" ? selectedAccount.customerType : selectedAccount.tier}
            {" · Status: "}{selectedAccount.status}
          </p>
        )}
        {loading && <p className="text-xs text-[#737b7e] mt-3">Loading accounts and catalogue…</p>}
        {accountFetchError && <p className="text-xs text-[#a85248] mt-3">Account or catalogue data could not be loaded.</p>}
      </div>

      <div className="panel p-5 md:p-6">
        <div>
          <p className="eyebrow">Account-wide access</p>
          <h3 className="font-display text-xl mt-1">Effective products and modules</h3>
        </div>
        {!scopeId ? (
          <p className="text-sm text-[#737b7e] mt-4">Select an account to resolve its current product and module access.</p>
        ) : effectiveAccess.isLoading ? (
          <p className="text-sm text-[#737b7e] mt-4">Resolving all product and module access…</p>
        ) : effectiveAccess.isError ? (
          <p className="text-sm text-[#a85248] mt-4">Effective account access could not be loaded.</p>
        ) : (
          <div className="mt-4 divide-y divide-[#ece8df]">
            {effectiveAccess.data?.products.map((product: any) => (
              <div key={product.productId} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <span className={`w-2 h-2 rounded-full ${product.allowed ? "bg-[#548b70]" : "bg-[#a85248]"}`} />
                  <span className="font-semibold text-sm flex-1">{product.name}</span>
                  <span className="pill">{product.allowed ? "Access enabled" : product.reason}</span>
                </div>
                {product.modules.length > 0 && (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-3 ml-5">
                    {product.modules.map((module: any) => (
                      <div key={module.moduleId} className="flex items-center gap-2 text-xs text-[#737b7e]">
                        <span className={`w-1.5 h-1.5 rounded-full ${module.allowed ? "bg-[#548b70]" : "bg-[#aab3af]"}`} />
                        <span className="flex-1">{module.name}</span>
                        <span className="text-[9px]">{module.allowed ? "Enabled" : module.reason}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(340px,.8fr)] gap-5 items-start">
        <div className="panel p-5 md:p-6">
          <p className="eyebrow">New access</p>
          <h3 className="font-display text-xl mt-1">Issue a plan or direct grant</h3>
          <form className="mt-5 space-y-4" onSubmit={onCreateGrant}>
            <label className="field-label">Grant source
              <select className="field-input" disabled={!canManage} value={source} onChange={(event) => setSource(event.target.value as GrantSource)}>
                <option value="super_admin">Super Admin grant</option>
                <option value="plan">Approved plan</option>
                <option value="trial">Trial</option>
                <option value="complimentary">Complimentary</option>
                <option value="contract">Contract</option>
                <option value="temporary">Temporary</option>
              </select>
            </label>
            {source === "plan" ? (
              <label className="field-label">Approved plan version
                <select className="field-input" disabled={!canManage} value={planVersionId} onChange={(event) => setPlanVersionId(event.target.value)}>
                  <option value="">Choose an approved plan</option>
                  {approvedPlanVersions.map(({ plan, version }: any) => (
                    <option key={version.id} value={version.id}>{plan.name} · v{version.version}</option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <label className="field-label">Product
                  <select className="field-input" disabled={!canManage} value={productId} onChange={(event) => {
                    setProductId(event.target.value);
                    setModuleId("");
                    setSubmoduleId("");
                  }}>
                    <option value="">Choose a product</option>
                    {registeredProducts.map((product: any) => <option key={product.id} value={product.id}>{product.name}</option>)}
                  </select>
                </label>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="field-label">Module
                    <select className="field-input" disabled={!canManage} value={moduleId} onChange={(event) => {
                      setModuleId(event.target.value);
                      setSubmoduleId("");
                    }}>
                      <option value="">Product-level access</option>
                      {selectedModules.map((module: any) => <option key={module.id} value={module.id}>{module.name}</option>)}
                    </select>
                  </label>
                  <label className="field-label">Submodule
                    <select className="field-input" value={submoduleId} onChange={(event) => setSubmoduleId(event.target.value)} disabled={!canManage || !moduleId}>
                      <option value="">Entire module</option>
                      {selectedSubmodules.map((submodule: any) => <option key={submodule.id} value={submodule.id}>{submodule.name}</option>)}
                    </select>
                  </label>
                </div>
              </>
            )}
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="field-label">Starts at
                <input className="field-input" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required disabled={!canManage} />
              </label>
              <label className="field-label">Expires at
                <input className="field-input" type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} required={source === "trial" || source === "temporary"} disabled={!canManage} />
              </label>
            </div>
            <label className="field-label">Reason or contract reference
              <textarea className="field-input min-h-20" minLength={3} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} required disabled={!canManage} />
            </label>
            <button className="button-primary" type="submit" disabled={!canManage || busy || !scopeId || loading}>
              {busy ? "Saving…" : "Create auditable grant"}
            </button>
            {!canManage && <p className="text-xs text-[#737b7e]">You have read-only access to entitlement records.</p>}
          </form>
        </div>

        <div className="panel p-5 md:p-6">
          <p className="eyebrow">Effective access</p>
          <h3 className="font-display text-xl mt-1">Check one product capability</h3>
          <div className="mt-4 space-y-3">
            <label className="field-label">Product
              <select className="field-input" value={resolveProductId} onChange={(event) => {
                setResolveProductId(event.target.value);
                setResolveModuleId("");
                setResolveSubmoduleId("");
                setResolveRequested(false);
              }}>
                <option value="">Choose a product</option>
                {registeredProducts.map((product: any) => <option key={product.id} value={product.id}>{product.name}</option>)}
              </select>
            </label>
            <label className="field-label">Module
              <select className="field-input" value={resolveModuleId} onChange={(event) => {
                setResolveModuleId(event.target.value);
                setResolveSubmoduleId("");
                setResolveRequested(false);
              }}>
                <option value="">Product-level access</option>
                {(modules.data || []).filter((module: any) => module.status === "registered" && module.productIds?.includes(resolveProductId)).map((module: any) => <option key={module.id} value={module.id}>{module.name}</option>)}
              </select>
            </label>
            <label className="field-label">Submodule
              <select className="field-input" value={resolveSubmoduleId} onChange={(event) => {
                setResolveSubmoduleId(event.target.value);
                setResolveRequested(false);
              }} disabled={!resolveModuleId}>
                <option value="">Entire module</option>
                {(submodules.data || []).filter((submodule: any) => submodule.moduleId === resolveModuleId && submodule.status === "registered").map((submodule: any) => <option key={submodule.id} value={submodule.id}>{submodule.name}</option>)}
              </select>
            </label>
            <button className="button-secondary" type="button" onClick={runCheck} disabled={!scopeId || !resolveProductId}>Check access</button>
            {decision.isLoading && <p className="text-xs text-[#737b7e]">Resolving current grants…</p>}
            {decision.isError && <p className="text-xs text-[#a85248]">The access decision could not be loaded.</p>}
            {resolveRequested && decision.data && (
              <div className={`rounded-xl border p-4 ${decision.data.allowed ? "border-[#c5d5c7] bg-[#e7eee7]" : "border-[#e8c5bd] bg-[#f9e9e5]"}`} role="status">
                <p className="font-semibold">{decision.data.allowed ? "Access allowed" : "Access unavailable"}</p>
                <p className="text-xs mt-1">{decision.data.reason}</p>
                <p className="text-xs mt-2">User limit: {decision.data.limits.userLimit ?? "—"} · Branch limit: {decision.data.limits.branchLimit ?? "—"} · Partner customer limit: {decision.data.limits.customerLimit ?? "—"}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="panel p-5 md:p-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div><p className="eyebrow">Grant ledger</p><h3 className="font-display text-xl mt-1">Access history for this account</h3></div>
          {!scopeId && <p className="text-xs text-[#737b7e]">Select an account to view grants.</p>}
        </div>
        {grants.isLoading && scopeId ? <p className="text-sm text-[#737b7e] mt-5">Loading grants…</p>
          : grants.isError && scopeId ? <p className="text-sm text-[#a85248] mt-5">Grant history could not be loaded.</p>
            : grants.data?.length ? (
              <div className="overflow-x-auto mt-5">
                <table className="data-table min-w-[980px]">
                  <thead><tr><th>Capability</th><th>Source</th><th>Effective status</th><th>Period</th><th>Reason</th><th>History / action</th></tr></thead>
                  <tbody>
                    {grants.data.map((grant: any) => {
                      const product = registeredProducts.find((item: any) => item.id === grant.productId);
                      const module = (modules.data || []).find((item: any) => item.id === grant.moduleId);
                      const submodule = (submodules.data || []).find((item: any) => item.id === grant.submoduleId);
                      const canReactivate = grant.status === "suspended" && (!grant.expiresAt || new Date(grant.expiresAt) > new Date());
                      return (
                        <tr key={grant.id}>
                          <td><div className="font-semibold text-sm">{product?.name || "Unknown product"}</div><div className="text-xs text-[#737b7e] mt-1">{submodule?.name || module?.name || "Product access"}</div></td>
                          <td className="text-xs capitalize">{grant.source.replaceAll("_", " ")}</td>
                          <td><span className="pill capitalize">{grant.effectiveStatus}</span></td>
                          <td className="text-xs">{new Date(grant.startsAt).toLocaleDateString()}<br />{grant.expiresAt ? `to ${new Date(grant.expiresAt).toLocaleDateString()}` : "No expiry"}</td>
                          <td className="text-xs max-w-56">{grant.reason}</td>
                          <td><div className="flex flex-wrap gap-2">
                            <button className="button-secondary text-xs" type="button" onClick={() => setHistoryId(historyId === grant.id ? "" : grant.id)}>{historyId === grant.id ? "Hide history" : "View history"}</button>
                            {canManage && grant.status === "active" && <button className="button-secondary text-xs" type="button" disabled={busy} onClick={() => transition(grant, "suspended")}>Suspend</button>}
                            {canManage && canReactivate && <button className="button-secondary text-xs" type="button" disabled={busy} onClick={() => transition(grant, "active")}>Reactivate</button>}
                            {canManage && grant.status !== "revoked" && grant.status !== "expired" && <button className="button-secondary text-xs" type="button" disabled={busy} onClick={() => transition(grant, "revoked")}>Revoke</button>}
                          </div>
                          {historyId === grant.id && (
                            <div className="mt-3 border-t border-[#ece8df] pt-2 min-w-64">
                              {history.isLoading ? <p className="text-xs text-[#737b7e]">Loading history…</p>
                                : history.isError ? <p className="text-xs text-[#a85248]">Could not load event history.</p>
                                  : history.data?.map((event: any) => <p key={event.id} className="text-xs py-1"><span className="font-medium">{event.action}</span> · {new Date(event.createdAt).toLocaleString()} · {event.actorEmail} · {event.reason}</p>)}
                            </div>
                          )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : scopeId ? <p className="text-sm text-[#737b7e] mt-5">No grants exist for this account yet.</p> : null}
      </div>
    </section>
  );
}
