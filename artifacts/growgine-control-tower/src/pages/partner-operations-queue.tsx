import { useMemo, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetControlTowerProvisioningQueryKey,
  getGetPartnerPortalProvisioningQueryKey,
  getGetPartnerPortalSummaryQueryKey,
  getListControlTowerProvisioningQueryKey,
  getListControlTowerInvitationsQueryKey,
  getListControlTowerMembersQueryKey,
  getListControlTowerPartnersQueryKey,
  getListPartnerPortalProvisioningQueryKey,
  getListPartnerPortalCustomersQueryKey,
  useGetControlTowerProvisioning,
  useGetPartnerPortalProvisioning,
  useGetPartnerPortalSummary,
  useListControlTowerProvisioning,
  useListControlTowerInvitations,
  useListControlTowerMembers,
  useListControlTowerPartners,
  useListPartnerPortalCatalog,
  useListPartnerPortalCustomers,
  useListPartnerPortalProvisioning,
  useSubmitPartnerProvisioning,
  useTransitionControlTowerProvisioning,
  useTransitionPartnerPortalProvisioning,
  useUpdateControlTowerOnboardingTask,
  useCreateControlTowerInvitation,
  useUpdateControlTowerMember,
  useUpdatePartnerOnboardingTask,
  useUpdatePartnerPortalCustomer,
  type ProvisioningInput,
  type ListPartnerPortalCustomersStatus,
} from "@workspace/api-client-react";

const panel = "panel";
const primaryButton = "button-primary";
const dateTime = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

function QueryState({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: boolean;
  retry: () => void;
}) {
  if (loading) {
    return (
      <div className="panel animate-pulse space-y-3 p-8">
        <div className="h-4 w-40 rounded bg-[#e9e5da]" />
        <div className="h-24 rounded bg-[#e9e5da]" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="notice-error flex items-center justify-between" role="alert">
        <span>Could not load this data. Your changes have not been applied.</span>
        <button className="button-small" onClick={retry}>
          Retry
        </button>
      </div>
    );
  }
  return null;
}

function Status({ value }: { value?: string | null }) {
  const status = value || "not started";
  const good = ["active", "approved", "provisioned", "completed", "current"].includes(
    status,
  );
  const bad = ["failed", "suspended", "rejected"].includes(status);
  return (
    <span
      className={`pill capitalize ${good ? "status-good" : bad ? "text-[#9c5147] bg-[#f8e9e5]" : "status-gold"}`}
      data-testid={`status-${status.replaceAll("_", "-")}`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}

export function PartnerPortalPage({
  canManage,
}: {
  canManage: boolean;
}) {
  const [, go] = useLocation();
  const summary = useGetPartnerPortalSummary();
  const catalog = useListPartnerPortalCatalog();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ListPartnerPortalCustomersStatus | "">("");
  const [sortBy, setSortBy] = useState<"organizationName" | "createdAt" | "status">(
    "createdAt",
  );
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const params = {
    page,
    pageSize: 10,
    search: search.trim() || undefined,
    status: status || undefined,
    sortBy,
    direction,
  };
  const customers = useListPartnerPortalCustomers(params);
  const operations = useListPartnerPortalProvisioning();

  return (
    <div className="rise space-y-6">
      <QueryState
        loading={summary.isLoading || catalog.isLoading || customers.isLoading}
        error={summary.isError || catalog.isError || customers.isError}
        retry={() => {
          void summary.refetch();
          void catalog.refetch();
          void customers.refetch();
        }}
      />
      {summary.data && (
        <>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">Partner workspace / scoped operations</p>
              <h2 className="mt-2 font-display text-3xl tracking-tight">
                {summary.data.partnerName}
              </h2>
              <p className="mt-2 text-sm text-[#737b7e]">
                Your authorized customer network, in one working view.
              </p>
            </div>
            {canManage && (
              <button
                className={primaryButton}
                onClick={() => go("/partner-portal/customers/new")}
                data-testid="button-new-customer"
              >
                Start onboarding
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-8">
            {[
              ["Customers", summary.data.totalCustomers],
              ["Active", summary.data.activeCustomers],
              ["Inactive", summary.data.inactiveCustomers],
              ["In onboarding", summary.data.onboardingCustomers],
              ["Suspended", summary.data.suspendedCustomers],
              ["Failed", summary.data.failedProvisioning],
              ["Customer limit", summary.data.customerLimit ?? "—"],
              ["Available", summary.data.availableCapacity ?? "—"],
            ].map(([label, value]) => (
              <div className={`${panel} p-5`} key={label}>
                <p className="eyebrow">{label}</p>
                <p className="mt-3 font-display text-3xl">{value}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-[1.4fr_.6fr]">
            <section className={`${panel} overflow-hidden`}>
              <div className="flex flex-col justify-between gap-3 border-b border-[#e8e4d9] p-5 lg:flex-row lg:items-end">
                <div>
                  <p className="eyebrow">Customer queue</p>
                  <h3 className="mt-1 font-display text-xl">Downstream accounts</h3>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    className="field-input"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPage(1);
                    }}
                    placeholder="Search name or email"
                    aria-label="Search partner customers"
                    data-testid="input-customer-search"
                  />
                  <select
                    className="control-select"
                    value={status}
                    onChange={(event) => {
                      setStatus(event.target.value as ListPartnerPortalCustomersStatus | "");
                      setPage(1);
                    }}
                    aria-label="Filter customer status"
                    data-testid="select-customer-status"
                  >
                    <option value="">All statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="suspended">Suspended</option>
                  </select>
                  <select
                    className="control-select"
                    value={sortBy}
                    onChange={(event) =>
                      setSortBy(event.target.value as typeof sortBy)
                    }
                    aria-label="Sort customers"
                    data-testid="select-customer-sort"
                  >
                    <option value="createdAt">Created date</option>
                    <option value="organizationName">Organization</option>
                    <option value="status">Status</option>
                  </select>
                  <button
                    className="button-secondary"
                    onClick={() => setDirection(direction === "asc" ? "desc" : "asc")}
                    aria-label="Toggle sort direction"
                    data-testid="button-customer-sort-direction"
                  >
                    {direction === "asc" ? "Ascending" : "Descending"}
                  </button>
                </div>
              </div>
              {customers.isError ? (
                <div className="p-5">
                  <QueryState
                    loading={false}
                    error
                    retry={() => void customers.refetch()}
                  />
                </div>
              ) : customers.data?.items.length ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="data-table min-w-[650px]">
                      <thead>
                        <tr>
                          <th>Organization</th>
                          <th>Owner contact</th>
                          <th>Onboarding</th>
                          <th>Readiness</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {customers.data.items.map((customer) => (
                          <tr key={customer.id} data-testid={`row-partner-customer-${customer.id}`}>
                            <td>
                              <span className="text-sm font-semibold">
                                {customer.organizationName}
                              </span>
                              <p className="mt-1 text-[10px] text-[#808984]">
                                {customer.customerType} · {customer.status}
                              </p>
                            </td>
                            <td>
                              <span className="text-xs">{customer.contactName || "—"}</span>
                              <p className="mt-1 text-[10px] text-[#808984]">
                                {customer.contactEmail || "—"}
                              </p>
                            </td>
                            <td>
                              <Status value={customer.onboardingStatus} />
                            </td>
                            <td>
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 w-20 rounded bg-[#e9e5da]">
                                  <div
                                    className="h-full rounded bg-[#326c5c]"
                                    style={{ width: `${customer.progressPercent}%` }}
                                  />
                                </div>
                                <span className="font-mono text-[10px]">
                                  {customer.progressPercent}%
                                </span>
                              </div>
                              {!customer.operationallyActive && (
                                <span className="text-[9px] text-[#8b6d2b]">
                                  Not production active
                                </span>
                              )}
                            </td>
                            <td>
                              <button
                                className="row-action"
                                onClick={() =>
                                  go(`/partner-portal/customers/${customer.id}`)
                                }
                                data-testid={`button-open-customer-${customer.id}`}
                              >
                                Open
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#e8e4d9] p-4">
                    <span className="text-xs text-[#737b7e]">
                      {customers.data.total} customer(s) · Page {customers.data.page} of{" "}
                      {Math.max(1, Math.ceil(customers.data.total / customers.data.pageSize))}
                    </span>
                    <div className="flex gap-2">
                      <button
                        className="button-secondary"
                        disabled={page <= 1}
                        onClick={() => setPage(Math.max(1, page - 1))}
                        data-testid="button-customer-page-previous"
                      >
                        Previous
                      </button>
                      <button
                        className="button-secondary"
                        disabled={page >= Math.max(1, Math.ceil(customers.data.total / customers.data.pageSize))}
                        onClick={() => setPage(page + 1)}
                        data-testid="button-customer-page-next"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="py-12 text-center">
                  <h4 className="mt-3 font-display text-xl">No customer records found</h4>
                  <p className="mt-2 text-sm text-[#737b7e]">
                    Change the filters or start a customer onboarding record.
                  </p>
                </div>
              )}
            </section>
            <section className={`${panel} p-5`}>
              <p className="eyebrow">Inherited controls</p>
              <h3 className="mt-1 font-display text-xl">Catalog & branding</h3>
              <p className="mt-2 text-xs text-[#737b7e]">
                Eligibility and customer branding requests follow your approved partner
                scope and inherited policy.
              </p>
              {summary.data.brandingPolicy && (
                <div className="mt-3 space-y-1 text-[10px] text-[#69736f]">
                  <p>
                    White label:{" "}
                    {summary.data.brandingPolicy.allowWhiteLabel ? "Allowed" : "Restricted"}
                  </p>
                  <p>
                    Subdomain:{" "}
                    {summary.data.brandingPolicy.allowSubdomain ? "Allowed" : "Restricted"}
                  </p>
                  <p>
                    Custom-domain requests:{" "}
                    {summary.data.brandingPolicy.allowCustomDomainRequests
                      ? "Allowed, activation not included"
                      : "Restricted"}
                  </p>
                </div>
              )}
              <div className="mt-4 max-h-64 space-y-2 overflow-auto">
                {(catalog.data || []).map((item, index) => (
                  <div
                    key={`${item.productId}-${item.moduleId || ""}-${item.submoduleId || ""}-${index}`}
                    className="flex justify-between gap-3 rounded-lg bg-[#f7f5ee] p-3"
                    data-testid={`catalog-entry-${index}`}
                  >
                    <div>
                      <p className="text-xs font-semibold">
                        {item.submoduleName || item.moduleName || item.productName}
                      </p>
                      <p className="mt-1 font-mono text-[9px] text-[#818983]">
                        {item.productKey}
                        {item.moduleKey ? ` / ${item.moduleKey}` : ""}
                      </p>
                    </div>
                    <Status value={item.available ? item.status : "unavailable"} />
                  </div>
                ))}
                {!catalog.data?.length && (
                  <p className="text-xs text-[#737b7e]">
                    No catalog entries are available for this scope.
                  </p>
                )}
              </div>
            </section>
          </div>
          <section className={`${panel} overflow-hidden`}>
            <div className="border-b border-[#e8e4d9] p-5">
              <p className="eyebrow">Recent operations</p>
              <h3 className="mt-1 font-display text-xl">Provisioning activity</h3>
            </div>
            {operations.data?.length ? (
              <div className="divide-y divide-[#ece8de]">
                {operations.data.slice(0, 8).map((operation) => (
                  <button
                    key={operation.id}
                    className="flex w-full items-center gap-4 px-5 py-3 text-left hover:bg-[#fbfaf6]"
                    onClick={() =>
                      go(`/partner-portal/provisioning/${operation.id}`)
                    }
                    data-testid={`operation-${operation.id}`}
                  >
                    <span className="flex-1 text-sm">
                      {operation.customerName || "Customer onboarding"}
                    </span>
                    <Status value={operation.status} />
                    <span className="font-mono text-[10px] text-[#808984]">
                      {dateTime(operation.updatedAt)}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="p-5 text-sm text-[#737b7e]">No operations recorded.</p>
            )}
          </section>
          <p className="rounded-xl border border-[#e3dfd4] bg-[#f1eee5] p-4 text-xs">
            A customer record remains inactive until entitlement, product integration,
            and final activation checks are verified. Record creation does not mean
            production readiness.
          </p>
        </>
      )}
    </div>
  );
}

export function PartnerCustomerNewPage() {
  const [, go] = useLocation();
  const queryClient = useQueryClient();
  const summary = useGetPartnerPortalSummary();
  const catalog = useListPartnerPortalCatalog();
  const submit = useSubmitPartnerProvisioning();
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [reviewValues, setReviewValues] = useState<Record<string, string>>({
    whiteLabelEnabled: "No",
  });
  const eligible = (catalog.data || []).filter((item) => item.available);
  const policy = summary.data?.brandingPolicy;
  const steps = ["Profile", "Products", "Branding", "Review"];

  const submitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const chosen = eligible.filter((item) =>
      selected.includes(`${item.productId}|${item.moduleId || ""}|${item.submoduleId || ""}`),
    );
    if (!chosen.length) {
      setError("Select at least one eligible product or module.");
      setStep(1);
      return;
    }
    const selectedKeys = new Set(
      chosen.flatMap((item) => [item.moduleKey, item.submoduleKey].filter(Boolean)),
    );
    const missingDependencies = chosen.flatMap((item) =>
      (item.dependencies || []).filter((dependency) => !selectedKeys.has(dependency)),
    );
    if (missingDependencies.length) {
      setError(`Include required catalog dependencies: ${[...new Set(missingDependencies)].join(", ")}.`);
      setStep(1);
      return;
    }
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    const missingRequired = [
      "organizationName",
      "contactName",
      "contactEmail",
      "customerType",
      "country",
      "city",
    ].find((key) => !text(key));
    if (missingRequired) {
      setError("Complete the required organization and contact fields before submitting.");
      setStep(0);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text("contactEmail"))) {
      setError("Enter a valid contact email address.");
      setStep(0);
      return;
    }
    const integerOrNull = (key: string) => {
      const value = text(key);
      return value ? Number(value) : null;
    };
    const nullable = (key: string) => text(key) || null;
    const data: ProvisioningInput = {
      idempotencyKey: crypto.randomUUID(),
      organizationName: text("organizationName"),
      legalName: nullable("legalName"),
      industry: nullable("industry"),
      contactName: text("contactName"),
      contactEmail: text("contactEmail"),
      contactPhone: nullable("contactPhone"),
      country: text("country"),
      state: nullable("state"),
      city: text("city"),
      businessAddress: nullable("businessAddress"),
      customerType: text("customerType"),
      selections: chosen.map((item) => ({
        productId: item.productId,
        moduleId: item.moduleId || null,
        submoduleId: item.submoduleId || null,
      })),
      brandName: nullable("brandName"),
      primaryColor: nullable("primaryColor"),
      secondaryColor: nullable("secondaryColor"),
      customerLogoReference: nullable("customerLogoReference"),
      faviconReference: nullable("faviconReference"),
      preferredSubdomain: nullable("preferredSubdomain"),
      customDomainRequest: nullable("customDomainRequest"),
      whiteLabelEnabled: form.has("whiteLabelEnabled"),
      expectedUserCount: integerOrNull("expectedUserCount"),
      expectedBranchCount: integerOrNull("expectedBranchCount"),
      administratorName: nullable("administratorName"),
      administratorEmail: nullable("administratorEmail"),
      onboardingNotes: nullable("onboardingNotes"),
    };
    submit.mutate(
      { data },
      {
        onSuccess: (operation) => {
          void queryClient.invalidateQueries({ queryKey: getGetPartnerPortalSummaryQueryKey() });
          void queryClient.invalidateQueries({ queryKey: getListPartnerPortalCustomersQueryKey() });
          void queryClient.invalidateQueries({ queryKey: getListPartnerPortalProvisioningQueryKey() });
          go(
            operation.customer
              ? `/partner-portal/customers/${operation.customer.id}`
              : `/partner-portal/provisioning/${operation.operation.id}`,
          );
        },
        onError: () =>
          setError("Submission failed. Review the required fields and inherited partner policies; no production activation was performed."),
      },
    );
  };

  const toggleSelection = (key: string) =>
    setSelected((current) =>
      current.includes(key) ? current.filter((entry) => entry !== key) : [...current, key],
    );

  return (
    <div className="rise max-w-4xl space-y-6">
      <Link href="/partner-portal" className="row-action">← Partner overview</Link>
      <div>
        <p className="eyebrow">Guided onboarding / partner scope</p>
        <h2 className="mt-2 font-display text-3xl">Create a customer record</h2>
        <p className="mt-2 text-sm text-[#737b7e]">
          Customer identity and partner ownership are assigned by the server.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map((label, index) => (
          <button
            key={label}
            type="button"
            className={`rounded-lg px-3 py-2 text-xs ${step === index ? "bg-[#326c5c] text-white" : "bg-[#ece9df] text-[#586562]"}`}
            onClick={() => setStep(index)}
            data-testid={`step-${label.toLowerCase()}`}
          >
            {index + 1}. {label}
          </button>
        ))}
      </div>
      <form
        noValidate
        onSubmit={submitForm}
        onChange={(event) => {
          const form = new FormData(event.currentTarget);
          setReviewValues({
            ...Object.fromEntries(
              [...form.entries()].map(([key, value]) => [
                key,
                typeof value === "string" ? value : "File reference",
              ]),
            ),
            whiteLabelEnabled: form.has("whiteLabelEnabled") ? "Yes" : "No",
          });
        }}
        className={`${panel} space-y-5 p-5 md:p-7`}
      >
          <div hidden={step !== 0} className="grid gap-4 md:grid-cols-2">
            <FormField name="organizationName" label="Organization name" required />
            <FormField name="legalName" label="Legal name" />
            <FormField name="contactName" label="Primary contact" required />
            <FormField name="contactEmail" label="Contact email" type="email" required />
            <FormField name="contactPhone" label="Contact phone" />
            <FormField name="customerType" label="Customer type" required defaultValue="business" />
            <FormField name="country" label="Country" required />
            <FormField name="state" label="State / region" />
            <FormField name="city" label="City" required />
            <FormField name="industry" label="Industry" />
            <FormField name="expectedUserCount" label="Expected user count" type="number" min={1} max={1000000} />
            <FormField name="expectedBranchCount" label="Expected branch count" type="number" min={1} max={1000000} />
            <FormField name="administratorName" label="Administrator name" />
            <FormField name="administratorEmail" label="Administrator email" type="email" />
            <FormTextArea name="businessAddress" label="Business address" />
            <FormTextArea name="onboardingNotes" label="Onboarding notes" />
          </div>
          <section hidden={step !== 1}>
            <h3 className="font-display text-xl">Choose eligible products</h3>
            <p className="mt-1 text-xs text-[#737b7e]">
              Required dependencies must be selected with their dependent modules.
            </p>
            {catalog.isLoading ? (
              <div className="mt-4 h-32 animate-pulse rounded-xl bg-[#e9e5da]" />
            ) : catalog.isError ? (
              <QueryState loading={false} error retry={() => void catalog.refetch()} />
            ) : (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {(catalog.data || []).map((item, index) => {
                  const key = `${item.productId}|${item.moduleId || ""}|${item.submoduleId || ""}`;
                  const checked = selected.includes(key);
                  return (
                    <label
                      key={`${key}-${index}`}
                      className="flex items-start justify-between gap-3 rounded-xl border border-[#e3dfd4] bg-[#faf9f4] p-4 text-sm"
                    >
                      <span>
                        <span className="block font-semibold">
                          {item.submoduleName || item.moduleName || item.productName}
                        </span>
                        <span className="mt-2 block text-[10px] text-[#737b7e]">
                          {item.productName}
                          {item.moduleName ? ` / ${item.moduleName}` : ""}
                        </span>
                        {(item.submoduleDescription ||
                          item.moduleDescription ||
                          item.productDescription) && (
                          <span className="mt-2 block text-[10px] text-[#69736f]">
                            {item.submoduleDescription ||
                              item.moduleDescription ||
                              item.productDescription}
                          </span>
                        )}
                        <span className="mt-1 block text-[9px] text-[#326c5c]">
                          {item.available ? "Available in this partner scope" : "Not available"}
                        </span>
                        {item.dependencies?.length > 0 && (
                          <span className="mt-1 block text-[10px] text-[#8b6d2b]">
                            Requires: {item.dependencies.join(", ")}
                          </span>
                        )}
                        {!item.available && (
                          <span className="mt-2 block text-[10px] text-[#9c5147]">
                            {item.unavailableReason || "Unavailable in this scope"}
                          </span>
                        )}
                      </span>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!item.available}
                        onChange={() => toggleSelection(key)}
                        data-testid={`select-catalog-${index}`}
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </section>
          <section hidden={step !== 2} className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg bg-[#f7f5ee] p-3 text-xs md:col-span-2">
              White label: {policy?.allowWhiteLabel ? "allowed" : "not allowed"} ·
              subdomain requests: {policy?.allowSubdomain ? "allowed" : "not allowed"} ·
              custom-domain requests: {policy?.allowCustomDomainRequests ? "allowed" : "not allowed"}.
              Domain activation is not performed here.
            </div>
            <FormField name="brandName" label="Brand name" />
            <label className="block">
              <span className="label-text">Primary color</span>
              {policy?.allowedPrimaryColors.length ? (
                <select className="field-input" name="primaryColor" defaultValue="">
                  <option value="">Use inherited default</option>
                  {policy.allowedPrimaryColors.map((color) => (
                    <option key={color} value={color}>{color}</option>
                  ))}
                </select>
              ) : (
                <input className="field-input" name="primaryColor" placeholder="#326c5c" />
              )}
            </label>
            <label className="block">
              <span className="label-text">Secondary color</span>
              {policy?.allowedSecondaryColors.length ? (
                <select className="field-input" name="secondaryColor" defaultValue="">
                  <option value="">Use inherited default</option>
                  {policy.allowedSecondaryColors.map((color) => (
                    <option key={color} value={color}>{color}</option>
                  ))}
                </select>
              ) : (
                <input className="field-input" name="secondaryColor" placeholder="#d2b878" />
              )}
            </label>
            <FormField name="customerLogoReference" label="Logo reference" />
            <FormField name="faviconReference" label="Favicon reference" />
            {policy?.allowSubdomain && (
              <div className="md:col-span-2">
                <FormField name="preferredSubdomain" label="Preferred subdomain request" />
                {!!policy.allowedSubdomainSuffixes.length && (
                  <p className="mt-1 text-[10px] text-[#737b7e]">
                    Approved suffixes: {policy.allowedSubdomainSuffixes.join(", ")}
                  </p>
                )}
              </div>
            )}
            {policy?.allowCustomDomainRequests && (
              <FormField name="customDomainRequest" label="Custom domain request" />
            )}
            <label className="flex items-center justify-between rounded-lg bg-[#f7f5ee] p-3 text-xs md:col-span-2">
              <span>Request white-label presentation</span>
              <input
                name="whiteLabelEnabled"
                type="checkbox"
                disabled={!policy?.allowWhiteLabel}
                data-testid="checkbox-onboarding-white-label"
              />
            </label>
            <p className="rounded-lg bg-[#f1eee5] p-3 text-xs md:col-span-2">
              Asset fields accept references to stored assets or URLs, not inline file data.
              Branding values remain subject to inherited policy.
            </p>
          </section>
          <section hidden={step !== 3}>
            <h3 className="font-display text-xl">Review before submission</h3>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {[
                ["Organization", "organizationName"],
                ["Legal name", "legalName"],
                ["Contact", "contactName"],
                ["Contact email", "contactEmail"],
                ["Contact phone", "contactPhone"],
                ["Customer type", "customerType"],
                ["Country", "country"],
                ["State / region", "state"],
                ["City", "city"],
                ["Industry", "industry"],
                ["Expected users", "expectedUserCount"],
                ["Expected branches", "expectedBranchCount"],
                ["Administrator", "administratorName"],
                ["Administrator email", "administratorEmail"],
                ["Brand name", "brandName"],
                ["Primary color", "primaryColor"],
                ["Secondary color", "secondaryColor"],
                ["Logo reference", "customerLogoReference"],
                ["Favicon reference", "faviconReference"],
                ["Preferred subdomain", "preferredSubdomain"],
                ["Custom domain request", "customDomainRequest"],
                ["White label", "whiteLabelEnabled"],
                ["Business address", "businessAddress"],
                ["Onboarding notes", "onboardingNotes"],
              ].map(([label, key]) => (
                <div key={key} className="rounded-lg bg-[#f7f5ee] p-3">
                  <p className="eyebrow">{label}</p>
                  <p className="mt-1 break-words text-xs">
                    {reviewValues[key] || "—"}
                  </p>
                </div>
              ))}
              <div className="rounded-lg bg-[#f7f5ee] p-3 sm:col-span-2">
                <p className="eyebrow">Product and module selections</p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">
                  {eligible
                    .filter((item) =>
                      selected.includes(`${item.productId}|${item.moduleId || ""}|${item.submoduleId || ""}`),
                    )
                    .map((item, index) => (
                      <li key={`${item.productId}-${item.moduleId || ""}-${item.submoduleId || ""}-${index}`}>
                        {item.productName}
                        {item.moduleName ? ` / ${item.moduleName}` : ""}
                        {item.submoduleName ? ` / ${item.submoduleName}` : ""}
                      </li>
                    ))}
                  {!selected.length && <li>No product selected</li>}
                </ul>
              </div>
            </div>
            <p className="mt-4 rounded-xl border border-[#e3dfd4] bg-[#f7f5ee] p-4 text-xs leading-relaxed">
              Submission creates an inactive customer record and a provisioning operation.
              Entitlement, product integration, and final activation remain separate
              verification steps.
            </p>
          </section>
        {error && <div className="notice-error" role="alert">{error}</div>}
        <div className="flex justify-between border-t border-[#e8e4d9] pt-3">
          <button
            type="button"
            className="button-secondary"
            disabled={step === 0}
            onClick={() => setStep(Math.max(0, step - 1))}
          >
            Previous
          </button>
          {step < steps.length - 1 ? (
            <button
              type="button"
              className={primaryButton}
              onClick={() => {
                setError("");
                setStep(Math.min(steps.length - 1, step + 1));
              }}
            >
              Continue
            </button>
          ) : (
            <button className={primaryButton} disabled={submit.isPending}>
              {submit.isPending ? "Submitting…" : "Submit for review"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function FormField({
  name,
  label,
  type = "text",
  required = false,
  defaultValue,
  min,
  max,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
  min?: number;
  max?: number;
}) {
  return (
    <label className="block">
      <span className="label-text">{label}</span>
      <input
        className="field-input"
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue}
        min={min}
        max={max}
        data-testid={`input-onboarding-${name}`}
      />
    </label>
  );
}

function FormTextArea({ name, label }: { name: string; label: string }) {
  return (
    <label className="block md:col-span-2">
      <span className="label-text">{label}</span>
      <textarea className="field-input min-h-20" name={name} />
    </label>
  );
}

export function PartnerCustomerDetailPage({
  id,
  canManage,
}: {
  id: string;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const [, go] = useLocation();
  const customers = useListPartnerPortalCustomers({
    search: id,
    page: 1,
    pageSize: 1,
  });
  const catalog = useListPartnerPortalCatalog();
  const operations = useListPartnerPortalProvisioning();
  const customer = customers.data?.items.find((entry) => entry.id === id);
  const operation = operations.data?.find((entry) => entry.customerId === id);
  const detail = useGetPartnerPortalProvisioning(operation?.id || "", {
    query: {
      queryKey: getGetPartnerPortalProvisioningQueryKey(operation?.id || ""),
      enabled: Boolean(operation?.id),
    },
  });
  const update = useUpdatePartnerPortalCustomer();
  const transition = useTransitionPartnerPortalProvisioning();
  const updateTask = useUpdatePartnerOnboardingTask();
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: getListPartnerPortalCustomersQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListPartnerPortalProvisioningQueryKey() });
    if (operation?.id) {
      void queryClient.invalidateQueries({
        queryKey: getGetPartnerPortalProvisioningQueryKey(operation.id),
      });
    }
  };

  const submitProfile = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data: Record<string, unknown> = Object.fromEntries(form.entries());
    for (const key of ["expectedUserCount", "expectedBranchCount"]) {
      const value = String(data[key] ?? "").trim();
      data[key] = value ? Number(value) : null;
    }
    data.whiteLabelEnabled = form.has("whiteLabelEnabled");
    for (const key of [
      "legalName",
      "contactName",
      "contactEmail",
      "contactPhone",
      "country",
      "state",
      "city",
      "businessAddress",
      "industry",
      "administratorName",
      "administratorEmail",
      "onboardingNotes",
      "customerLogoReference",
      "faviconReference",
      "brandName",
      "primaryColor",
      "secondaryColor",
      "preferredSubdomain",
      "customDomainRequest",
    ]) {
      if (data[key] === "") data[key] = null;
    }
    if (data.contactName === null) data.contactName = null;
    if (data.contactEmail === null) data.contactEmail = null;
    if (detail.data?.selections) {
      data.selections = detail.data.selections
        .filter((selection) => selection.isCurrent)
        .map((selection) => ({
          productId: selection.productId,
          moduleId: selection.moduleId,
          submoduleId: selection.submoduleId,
        }));
    }
    update.mutate(
      { id, data },
      {
        onSuccess: () => {
          invalidate();
          setNotice("Customer profile saved.");
        },
        onError: () => setNotice("Profile update was rejected. Check the partner policy and retry."),
      },
    );
  };

  const updateSelections = (productId: string, moduleId: string | null, submoduleId: string | null, checked: boolean) => {
    if (!detail.data) return;
    const current = detail.data.selections
      .filter((selection) => selection.isCurrent)
      .map((selection) => ({
        productId: selection.productId,
        moduleId: selection.moduleId,
        submoduleId: selection.submoduleId,
      }));
    const same = (selection: typeof current[number]) =>
      selection.productId === productId &&
      selection.moduleId === moduleId &&
      selection.submoduleId === submoduleId;
    const next = checked
      ? [...current, { productId, moduleId, submoduleId }]
      : current.filter((selection) => !same(selection));
    update.mutate(
      { id, data: { selections: next } },
      {
        onSuccess: () => {
          invalidate();
          setNotice("Product selections saved; onboarding review is required again.");
        },
        onError: () => setNotice("Product selection update failed."),
      },
    );
  };

  if (customers.isLoading || operations.isLoading) {
    return <QueryState loading error={false} retry={() => undefined} />;
  }
  if (customers.isError || operations.isError) {
    return (
      <QueryState
        loading={false}
        error
        retry={() => {
          void customers.refetch();
          void operations.refetch();
        }}
      />
    );
  }
  if (!customer) {
    return (
      <div className={`${panel} p-8`}>
        Customer record not found in the authorized partner scope.{" "}
        <Link className="row-action" href="/partner-portal">
          Return
        </Link>
      </div>
    );
  }

  const profile = detail.data?.profile;
  const selected = detail.data?.selections.filter((selection) => selection.isCurrent) || [];
  const canManageLifecycle = Boolean(canManage && operation);
  const lifecycleAction =
    operation?.status === "suspended" ? "reactivate" : "suspend";
  const canReactivate =
    operation?.status === "suspended" &&
    detail.data?.operation.suspensionAuthority === "partner";

  return (
    <div className="rise space-y-5">
      <button onClick={() => go("/partner-portal")} className="row-action">
        ← Customer queue
      </button>
      <div className="flex flex-col justify-between gap-4 md:flex-row">
        <div>
          <p className="eyebrow">Partner customer / onboarding record</p>
          <h2 className="mt-2 font-display text-3xl">{customer.organizationName}</h2>
          <div className="mt-3 flex gap-2">
            <Status value={customer.status} />
            <Status value={customer.onboardingStatus} />
            <span className="pill">{customer.progressPercent}% complete</span>
          </div>
        </div>
        {canManageLifecycle &&
          (lifecycleAction === "suspend" || canReactivate) && (
          <div className="flex gap-2">
            <input
              aria-label="Lifecycle reason"
              className="field-input max-w-56"
              placeholder="Reason for lifecycle change"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <button
              className="button-secondary"
              disabled={transition.isPending}
              onClick={() =>
                transition.mutate(
                  {
                    id: operation!.id,
                    data: {
                      action: lifecycleAction,
                      expectedVersion: operation!.transitionVersion,
                      reason: reason.trim() || `Partner ${lifecycleAction}`,
                    },
                  },
                  {
                    onSuccess: () => {
                      invalidate();
                      setNotice(`Customer operation ${lifecycleAction} requested.`);
                    },
                    onError: () => setNotice("Lifecycle update was rejected."),
                  },
                )
              }
              data-testid="button-toggle-lifecycle"
            >
              {lifecycleAction === "reactivate" ? "Reactivate" : "Suspend"}
            </button>
          </div>
        )}
      </div>
      {notice && <p className="notice-success" role="status">{notice}</p>}
      <p className="rounded-xl border border-[#e3dfd4] bg-[#f1eee5] p-4 text-xs">
        This customer remains inactive until entitlement, product integration, and
        final activation checks are verified.
      </p>
      <div className="grid gap-5 xl:grid-cols-[1fr_.85fr]">
        {canManage && profile && (
          <form onSubmit={submitProfile} className={`${panel} space-y-4 p-5`}>
            <div>
              <p className="eyebrow">Editable profile</p>
              <h3 className="mt-1 font-display text-xl">Customer configuration</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <ProfileField name="organizationName" label="Organization name" value={customer.organizationName} required />
              <ProfileField name="legalName" label="Legal name" value={profile.legalName} />
              <ProfileField name="contactName" label="Contact name" value={customer.contactName} required />
              <ProfileField name="contactEmail" label="Contact email" value={customer.contactEmail} type="email" required />
              <ProfileField name="contactPhone" label="Contact phone" value={profile.contactPhone} />
              <ProfileField name="customerType" label="Customer type" value={customer.customerType} required />
              <ProfileField name="industry" label="Industry" value={profile.industry} />
              <ProfileField name="country" label="Country" value={profile.country} required />
              <ProfileField name="state" label="State / region" value={profile.state} />
              <ProfileField name="city" label="City" value={profile.city} required />
              <ProfileField name="expectedUserCount" label="Expected users" value={profile.expectedUserCount} type="number" />
              <ProfileField name="expectedBranchCount" label="Expected branches" value={profile.expectedBranchCount} type="number" />
              <ProfileField name="administratorName" label="Administrator name" value={profile.administratorName} />
              <ProfileField name="administratorEmail" label="Administrator email" value={profile.administratorEmail} type="email" />
              <ProfileField name="brandName" label="Brand name" value={profile.brandName} />
              <ProfileField name="customerLogoReference" label="Logo reference" value={profile.customerLogoReference} />
              <ProfileField name="faviconReference" label="Favicon reference" value={profile.faviconReference} />
              <ProfileField name="primaryColor" label="Primary color" value={profile.primaryColor} />
              <ProfileField name="secondaryColor" label="Secondary color" value={profile.secondaryColor} />
              <ProfileField name="preferredSubdomain" label="Preferred subdomain" value={profile.preferredSubdomain} />
              <ProfileField name="customDomainRequest" label="Custom domain request" value={profile.customDomainRequest} />
              <label className="flex items-center justify-between rounded-lg bg-[#f7f5ee] p-3 text-xs">
                White-label request
                <input
                  name="whiteLabelEnabled"
                  type="checkbox"
                  defaultChecked={profile.whiteLabelEnabled}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="label-text">Business address</span>
                <textarea
                  name="businessAddress"
                  defaultValue={profile.businessAddress || ""}
                  className="field-input min-h-20"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="label-text">Onboarding notes</span>
                <textarea
                  name="onboardingNotes"
                  defaultValue={profile.onboardingNotes || ""}
                  className="field-input min-h-20"
                />
              </label>
            </div>
            <button className={primaryButton} disabled={update.isPending}>
              {update.isPending ? "Saving…" : "Save customer profile"}
            </button>
          </form>
        )}
        <section className={`${panel} space-y-5 p-5`}>
          {detail.isLoading ? (
            <div className="h-20 animate-pulse rounded bg-[#e9e5da]" />
          ) : detail.isError ? (
            <QueryState loading={false} error retry={() => void detail.refetch()} />
          ) : detail.data ? (
            <>
              <div>
                <p className="eyebrow">Provisioning history</p>
                <h3 className="mt-1 font-display text-xl">Progress & events</h3>
                <div className="mt-3 flex justify-between text-sm">
                  <Status value={detail.data.operation.status} />
                  <span className="font-mono text-xs">{detail.data.progressPercent}%</span>
                </div>
              </div>
              <div>
                <p className="eyebrow mb-2">Current and historical selections</p>
                <div className="space-y-2">
                  {detail.data.selections.map((selection) => (
                    <div
                      key={selection.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#f7f5ee] p-3 text-xs"
                    >
                      <span>
                        {selection.productName}
                        {selection.moduleName ? ` / ${selection.moduleName}` : ""}
                        {selection.submoduleName ? ` / ${selection.submoduleName}` : ""}
                      </span>
                      <Status value={selection.isCurrent ? "current" : "historical"} />
                    </div>
                  ))}
                </div>
              </div>
              {canManage && (
                <div>
                  <p className="eyebrow mb-2">Eligible catalog selections</p>
                  <div className="space-y-2">
                    {(catalog.data || [])
                      .filter((item) => item.available)
                      .map((item, index) => {
                        const checked = selected.some(
                          (selection) =>
                            selection.productId === item.productId &&
                            selection.moduleId === item.moduleId &&
                            selection.submoduleId === item.submoduleId,
                        );
                        return (
                          <label
                            key={`${item.productId}-${item.moduleId || ""}-${item.submoduleId || ""}-${index}`}
                            className="flex items-center justify-between gap-3 rounded-lg bg-[#f7f5ee] p-3 text-xs"
                          >
                            <span>{item.submoduleName || item.moduleName || item.productName}</span>
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={update.isPending}
                              onChange={(event) =>
                                updateSelections(
                                  item.productId,
                                  item.moduleId || null,
                                  item.submoduleId || null,
                                  event.target.checked,
                                )
                              }
                            />
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}
              <div>
                <p className="eyebrow mb-2">Onboarding tasks</p>
                <div className="space-y-2">
                  {detail.data.tasks.map((task) => {
                    const adminOnly = [
                      "entitlement_approval",
                      "product_integration",
                      "final_activation",
                    ].includes(task.taskKey);
                    return (
                      <div
                        key={task.id}
                        className="flex items-center justify-between gap-3 rounded-lg bg-[#f7f5ee] p-3"
                      >
                        <div>
                          <p className="text-xs font-medium">{task.label}</p>
                          <p className="mt-1 text-[9px] text-[#808984]">
                            {task.required ? "Required" : "Optional"} · {task.status}
                          </p>
                        </div>
                        {canManage && task.status !== "completed" && !adminOnly && (
                          <button
                            className="button-small"
                            disabled={updateTask.isPending}
                            onClick={() =>
                              updateTask.mutate(
                                {
                                  id: task.id,
                                  data: {
                                    status: "completed",
                                    reason: "Partner completed an onboarding task",
                                  },
                                },
                                {
                                  onSuccess: () => {
                                    invalidate();
                                    setNotice("Onboarding task completed.");
                                  },
                                  onError: () => setNotice("Task update was rejected."),
                                },
                              )
                            }
                          >
                            Complete
                          </button>
                        )}
                        {adminOnly && (
                          <span className="text-[9px] text-[#8b6d2b]">
                            Super Admin confirmation
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-2 border-t border-[#e8e4d9] pt-4">
                <p className="eyebrow">Append-only event history</p>
                {detail.data.events.map((event) => (
                  <div key={event.id} className="flex gap-3 text-xs">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#326c5c]" />
                    <div>
                      <p className="font-medium">
                        {event.action} · {event.toStatus}
                      </p>
                      <p className="mt-1 text-[#737b7e]">
                        {event.reason} · {dateTime(event.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-[#737b7e]">
              No provisioning operation is associated with this customer yet.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function ProfileField({
  name,
  label,
  value,
  type = "text",
  required = false,
}: {
  name: string;
  label: string;
  value: string | number | null | undefined;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="label-text">{label}</span>
      <input
        name={name}
        type={type}
        required={required}
        min={type === "number" ? 1 : undefined}
        max={type === "number" ? 1000000 : undefined}
        defaultValue={value ?? ""}
        className="field-input"
      />
    </label>
  );
}

export function PartnerOperationDetailPage({
  id,
  canManage,
}: {
  id: string;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const [, go] = useLocation();
  const detail = useGetPartnerPortalProvisioning(id);
  const transition = useTransitionPartnerPortalProvisioning();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: getGetPartnerPortalProvisioningQueryKey(id) });
    void queryClient.invalidateQueries({ queryKey: getListPartnerPortalProvisioningQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getGetPartnerPortalSummaryQueryKey() });
  };
  const act = (action: "retry" | "cancel" | "suspend" | "reactivate") => {
    if (!detail.data) return;
    transition.mutate(
      {
        id,
        data: {
          action,
          expectedVersion: detail.data.operation.transitionVersion,
          reason: reason.trim() || `Partner ${action}`,
        },
      },
      {
        onSuccess: invalidate,
        onError: () => setError("This operation cannot use that transition. Refresh its status and retry."),
      },
    );
  };
  return (
    <div className="rise max-w-4xl space-y-5">
      <button className="row-action" onClick={() => go("/partner-portal")}>
        ← Partner overview
      </button>
      <QueryState
        loading={detail.isLoading}
        error={detail.isError}
        retry={() => void detail.refetch()}
      />
      {detail.data && (
        <>
          <div>
            <p className="eyebrow">Partner provisioning operation</p>
            <h2 className="mt-2 font-display text-3xl">
              {detail.data.operation.customerName || "Onboarding submission"}
            </h2>
            <div className="mt-3 flex items-center gap-3">
              <Status value={detail.data.operation.status} />
              <span className="font-mono text-xs">
                Updated {dateTime(detail.data.operation.updatedAt)}
              </span>
            </div>
          </div>
          {detail.data.operation.lastError && (
            <div className="notice-error" role="alert">
              {detail.data.operation.lastError}
            </div>
          )}
          {detail.data.customer && (
            <button
              className="row-action"
              onClick={() =>
                go(`/partner-portal/customers/${detail.data!.customer!.id}`)
              }
            >
              Open customer record →
            </button>
          )}
          <section className={`${panel} space-y-4 p-5`}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <label className="min-w-64 flex-1">
                <span className="label-text">Reason for operation change</span>
                <input
                  className="field-input"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              {canManage && <div className="flex flex-wrap gap-2">
                {detail.data.operation.status === "failed" && (
                  <button className={primaryButton} onClick={() => act("retry")} disabled={transition.isPending}>
                    Retry
                  </button>
                )}
                {!["provisioned", "cancelled", "rejected", "suspended"].includes(
                  detail.data.operation.status,
                ) && (
                  <>
                    <button className="button-secondary" onClick={() => act("cancel")} disabled={transition.isPending}>
                      Cancel
                    </button>
                    <button className="button-secondary" onClick={() => act("suspend")} disabled={transition.isPending}>
                      Suspend
                    </button>
                  </>
                )}
                {detail.data.operation.status === "suspended" &&
                  detail.data.operation.suspensionAuthority === "partner" && (
                    <button className={primaryButton} onClick={() => act("reactivate")} disabled={transition.isPending}>
                      Reactivate
                    </button>
                  )}
              </div>}
            </div>
            <div className="space-y-3 border-t border-[#e8e4d9] pt-4">
              <p className="eyebrow">Operation history</p>
              {detail.data.events.map((event) => (
                <div key={event.id} className="grid gap-1 border-b border-[#f0ede5] pb-3 text-xs sm:grid-cols-[1fr_auto]">
                  <span className="font-medium">{event.action} · {event.toStatus}</span>
                  <span className="font-mono text-[10px] text-[#808984]">{dateTime(event.createdAt)}</span>
                  <span className="text-[#737b7e]">{event.reason}</span>
                </div>
              ))}
            </div>
          </section>
          {error && <p className="notice-error" role="alert">{error}</p>}
        </>
      )}
    </div>
  );
}

export function ProvisioningPage({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const list = useListControlTowerProvisioning();
  const transition = useTransitionControlTowerProvisioning();
  const updateTask = useUpdateControlTowerOnboardingTask();
  const [filter, setFilter] = useState("");
  const [reason, setReason] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [notice, setNotice] = useState("");
  const selected = useGetControlTowerProvisioning(selectedId, {
    query: {
      queryKey: getGetControlTowerProvisioningQueryKey(selectedId),
      enabled: Boolean(selectedId),
    },
  });
  const rows = useMemo(
    () => (list.data || []).filter((operation) => !filter || operation.status === filter),
    [list.data, filter],
  );
  const invalidate = (id: string) => {
    void queryClient.invalidateQueries({ queryKey: getListControlTowerProvisioningQueryKey({}) });
    if (id) {
      void queryClient.invalidateQueries({
        queryKey: getGetControlTowerProvisioningQueryKey(id),
      });
    }
  };
  const act = (
    id: string,
    expectedVersion: number,
    action: "approve" | "reject" | "retry" | "cancel" | "suspend" | "reactivate",
  ) => {
    transition.mutate(
      {
        id,
        data: {
          action,
          expectedVersion,
          reason: reason.trim() || `Super Admin ${action}`,
        },
      },
      {
        onSuccess: () => {
          invalidate(id);
          setNotice(`Operation ${action} completed.`);
        },
        onError: () => setNotice("Operation transition rejected. Refresh and review its current state."),
      },
    );
  };
  const completeTask = (taskId: string) =>
    updateTask.mutate(
      {
        id: taskId,
        data: {
          status: "completed",
          reason: reason.trim() || "Super Admin verified onboarding task",
        },
      },
      {
        onSuccess: () => {
          if (selectedId) invalidate(selectedId);
          setNotice("Onboarding task completed.");
        },
        onError: () => setNotice("Task cannot be completed until its verification requirements pass."),
      },
    );

  return (
    <div className="rise space-y-5">
      <QueryState loading={list.isLoading} error={list.isError} retry={() => void list.refetch()} />
      {!list.isLoading && !list.isError && (
        <>
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">Super Admin / provisioning ledger</p>
              <h2 className="mt-2 font-display text-3xl">Provisioning operations</h2>
              <p className="mt-2 text-sm text-[#737b7e]">
                Review, verify, retry, cancel, reject, suspend, and reactivate scoped
                onboarding operations.
              </p>
            </div>
            {canManage && <div className="flex gap-2">
              <select
                className="control-select"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                data-testid="select-provisioning-status"
              >
                <option value="">All statuses</option>
                {[
                  "submitted",
                  "validating",
                  "approved",
                  "provisioning",
                  "provisioned",
                  "pending_entitlement",
                  "pending_configuration",
                  "failed",
                  "suspended",
                  "cancelled",
                  "rejected",
                ].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
              <input
                className="field-input max-w-64"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Reason for transition"
                data-testid="input-transition-reason"
              />
            </div>}
          </div>
          {notice && <p className="notice-success" role="status">{notice}</p>}
          <div className={`${panel} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="data-table min-w-[980px]">
                <thead>
                  <tr>
                    <th>Customer / operation</th>
                    <th>Status</th>
                    <th>Attempts</th>
                    <th>Updated</th>
                    <th>Failure detail</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((operation) => (
                    <tr key={operation.id} data-testid={`row-provisioning-${operation.id}`}>
                      <td>
                        <button
                          className="text-left text-sm font-semibold hover:text-[#326c5c]"
                          onClick={() => setSelectedId(operation.id)}
                          data-testid={`button-view-provisioning-${operation.id}`}
                        >
                          {operation.customerName || operation.customerId || "Customer not resolved"}
                        </button>
                        <p className="mt-1 font-mono text-[9px] text-[#808984]">
                          {operation.id}
                        </p>
                      </td>
                      <td><Status value={operation.status} /></td>
                      <td className="font-mono text-xs">{operation.attemptCount}</td>
                      <td className="font-mono text-[10px]">{dateTime(operation.updatedAt)}</td>
                      <td className="max-w-52 text-xs">{operation.lastError || "—"}</td>
                      <td>
                        {canManage && <div className="flex flex-wrap gap-1">
                          {operation.status === "submitted" && (
                            <Action label="Approve" onClick={() => act(operation.id, operation.transitionVersion, "approve")} />
                          )}
                          {["submitted", "validating", "approved", "pending_entitlement", "pending_configuration"].includes(operation.status) && (
                            <Action label="Reject" onClick={() => act(operation.id, operation.transitionVersion, "reject")} />
                          )}
                          {operation.status === "failed" && (
                            <Action label="Retry" onClick={() => act(operation.id, operation.transitionVersion, "retry")} />
                          )}
                          {!["provisioned", "cancelled", "rejected", "suspended"].includes(operation.status) && (
                            <>
                              <Action label="Cancel" onClick={() => act(operation.id, operation.transitionVersion, "cancel")} />
                              <Action label="Suspend" onClick={() => act(operation.id, operation.transitionVersion, "suspend")} />
                            </>
                          )}
                          {operation.status === "suspended" && (
                            <Action label="Reactivate" onClick={() => act(operation.id, operation.transitionVersion, "reactivate")} />
                          )}
                        </div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && (
                <div className="p-10 text-center text-sm text-[#737b7e]">
                  No operations match this filter.
                </div>
              )}
            </div>
          </div>
          {selectedId && (
            <section className={`${panel} space-y-5 p-5`} data-testid="panel-provisioning-detail">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow">Super Admin review</p>
                  <h3 className="mt-1 font-display text-xl">Operation details and evidence</h3>
                </div>
                <button className="button-small" onClick={() => setSelectedId("")}>Close</button>
              </div>
              {selected.isLoading ? (
                <div className="h-20 animate-pulse rounded bg-[#e9e5da]" />
              ) : selected.isError ? (
                <QueryState loading={false} error retry={() => void selected.refetch()} />
              ) : selected.data ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{selected.data.operation.customerName || "Customer submission"}</p>
                      <p className="mt-1 font-mono text-[10px] text-[#808984]">{selected.data.operation.id}</p>
                    </div>
                    <Status value={selected.data.operation.status} />
                  </div>
                  {selected.data.operation.lastError && (
                    <div className="notice-error" role="alert">{selected.data.operation.lastError}</div>
                  )}
                  {selected.data.profile && (
                    <div className="grid gap-2 rounded-lg bg-[#f7f5ee] p-4 text-xs sm:grid-cols-3">
                      <span>Legal name: {selected.data.profile.legalName || "—"}</span>
                      <span>Industry: {selected.data.profile.industry || "—"}</span>
                      <span>Administrator: {selected.data.profile.administratorEmail || "—"}</span>
                    </div>
                  )}
                  <div>
                    <p className="eyebrow mb-2">Current selections & grants</p>
                    <div className="space-y-2">
                      {selected.data.selections.map((selection) => (
                        <div key={selection.id} className="flex justify-between gap-3 rounded-lg bg-[#f7f5ee] p-3 text-xs">
                          <span>{selection.productName}{selection.moduleName ? ` / ${selection.moduleName}` : ""}{selection.submoduleName ? ` / ${selection.submoduleName}` : ""}</span>
                          <Status value={selection.isCurrent ? selection.status : "historical"} />
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="eyebrow mb-2">Verification tasks</p>
                    <div className="space-y-2">
                      {selected.data.tasks.map((task) => {
                        const adapterRequired = task.taskKey === "product_integration";
                        return (
                          <div key={task.id} className="flex items-center justify-between gap-3 rounded-lg bg-[#f7f5ee] p-3">
                            <div>
                              <p className="text-xs font-medium">{task.label}</p>
                              <p className="mt-1 text-[9px] text-[#808984]">{task.required ? "Required" : "Optional"} · {task.status}</p>
                              {adapterRequired && task.status !== "completed" && (
                                <p className="mt-1 text-[9px] text-[#8b6d2b]">Requires a verified product-owner integration; no adapter is connected.</p>
                              )}
                            </div>
                            {canManage && !adapterRequired && task.status !== "completed" && (
                              <button
                                className="button-small"
                                disabled={updateTask.isPending}
                                onClick={() => completeTask(task.id)}
                              >
                                Verify and complete
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-2 border-t border-[#e8e4d9] pt-4">
                    <p className="eyebrow">Append-only operation events</p>
                    {selected.data.events.map((event) => (
                      <div key={event.id} className="grid gap-1 border-b border-[#f0ede5] pb-3 text-xs sm:grid-cols-[1fr_auto]">
                        <span className="font-medium">{event.action} · {event.toStatus}</span>
                        <span className="font-mono text-[10px] text-[#808984]">{dateTime(event.createdAt)}</span>
                        <span className="text-[#737b7e]">{event.reason}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </section>
          )}
          <p className="rounded-xl border border-[#e3dfd4] bg-[#f1eee5] p-4 text-xs">
            Approval advances the workflow only. Customer activation stays blocked until
            every required entitlement, product integration, and activation check is
            verified.
          </p>
        </>
      )}
    </div>
  );
}

export function PartnerAccessAssignments() {
  const queryClient = useQueryClient();
  const members = useListControlTowerMembers({
    query: { queryKey: getListControlTowerMembersQueryKey() },
  });
  const invitations = useListControlTowerInvitations({
    query: { queryKey: getListControlTowerInvitationsQueryKey() },
  });
  const partners = useListControlTowerPartners({
    query: { queryKey: getListControlTowerPartnersQueryKey() },
  });
  const updateMember = useUpdateControlTowerMember();
  const createInvitation = useCreateControlTowerInvitation();
  const [partnerId, setPartnerId] = useState("");
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const assignMember = (id: string, assignedPartnerId: string) => {
    updateMember.mutate(
      { id, data: { partnerId: assignedPartnerId || null } },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: getListControlTowerMembersQueryKey() });
          setNotice("Partner scope updated.");
          setError("");
        },
        onError: () => setError("Member scope could not be changed for this role."),
      },
    );
  };
  const invite = () => {
    if (!partnerId) {
      setError("Choose a partner before creating a local invitation record.");
      return;
    }
    createInvitation.mutate(
      { data: { email, roleKey: "partner_admin", partnerId } },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: getListControlTowerInvitationsQueryKey() });
          setEmail("");
          setNotice("Partner-admin access record created. No email was sent.");
          setError("");
        },
        onError: () => setError("Invitation record could not be created."),
      },
    );
  };

  return (
    <section className={`${panel} mt-6 space-y-4 p-5`}>
      <div>
        <p className="eyebrow">Internal access scope</p>
        <h3 className="mt-1 font-display text-xl">Partner members and invitations</h3>
        <p className="mt-2 text-xs text-[#737b7e]">
          Invitations are local access records only. A matching verified account must
          claim one; the system does not send email.
        </p>
      </div>
      {notice && <p className="notice-success" role="status">{notice}</p>}
      {error && <p className="notice-error" role="alert">{error}</p>}
      {members.isError || partners.isError ? (
        <QueryState
          loading={false}
          error
          retry={() => {
            void members.refetch();
            void partners.refetch();
          }}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table min-w-[700px]">
            <thead>
              <tr>
                <th>Member</th>
                <th>Role</th>
                <th>Partner scope</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(members.data || []).map((member) => (
                <tr key={member.id} data-testid={`partner-member-${member.id}`}>
                  <td className="text-xs">
                    {member.displayName || member.email}
                    <p className="text-[10px] text-[#808984]">{member.email}</p>
                  </td>
                  <td className="text-xs">{member.roleName}</td>
                  <td>
                    <select
                      className="control-select"
                      value={member.partnerId || ""}
                      disabled={
                        updateMember.isPending ||
                        member.roleKey !== "partner_admin"
                      }
                      onChange={(event) =>
                        assignMember(member.id, event.target.value)
                      }
                      aria-label={`Partner scope for ${member.email}`}
                      data-testid={`select-partner-scope-${member.id}`}
                    >
                      <option value="">No partner scope</option>
                      {(partners.data || []).map((partner) => (
                        <option value={partner.id} key={partner.id}>
                          {partner.name}
                        </option>
                      ))}
                    </select>
                    {member.roleKey !== "partner_admin" && (
                      <p className="mt-1 text-[9px] text-[#737b7e]">
                        Only partner-admin roles can receive partner scope here.
                      </p>
                    )}
                  </td>
                  <td><Status value={member.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
        <input
          className="field-input"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Member email"
          aria-label="Partner member email"
          data-testid="input-local-invitation-email"
        />
        <select
          className="field-input"
          value={partnerId}
          onChange={(event) => setPartnerId(event.target.value)}
          aria-label="Partner for invitation"
          data-testid="select-invitation-partner"
        >
          <option value="">Choose partner</option>
          {(partners.data || []).map((partner) => (
            <option key={partner.id} value={partner.id}>{partner.name}</option>
          ))}
        </select>
        <button
          className={primaryButton}
          disabled={!email || !partnerId || createInvitation.isPending}
          onClick={invite}
          data-testid="button-create-local-invitation"
        >
          Create partner-admin record
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {(invitations.data || []).map((invitation) => (
          <span className="tag" key={invitation.id} data-testid={`local-invite-${invitation.id}`}>
            {invitation.email} · {invitation.roleKey} · {invitation.partnerId || "global"} · {invitation.status}
          </span>
        ))}
      </div>
    </section>
  );
}

function Action({ label, onClick }: { label: string; onClick: () => void }) {
  return <button className="button-small" onClick={onClick}>{label}</button>;
}
