import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListControlTowerModulesQueryKey,
  getListControlTowerSubmodulesQueryKey,
  useCreateControlTowerSubmodule,
  useListControlTowerModules,
  useListControlTowerSubmodules,
  useUpdateControlTowerSubmodule,
} from "@workspace/api-client-react";

const splitList = (value: string) =>
  value.split(",").map((item) => item.trim()).filter(Boolean);

function parseError(error: unknown) {
  const candidate = error as { data?: { error?: string }; message?: string };
  return candidate?.data?.error || candidate?.message || "The submodule could not be saved.";
}

export function SubmodulesPage({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const modules = useListControlTowerModules();
  const submodules = useListControlTowerSubmodules({});
  const createSubmodule = useCreateControlTowerSubmodule();
  const updateSubmodule = useUpdateControlTowerSubmodule();
  const [editing, setEditing] = useState<any>(null);
  const [moduleId, setModuleId] = useState("");
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("draft");
  const [dependencies, setDependencies] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const busy = createSubmodule.isPending || updateSubmodule.isPending;
  const moduleMap = new Map((modules.data || []).map((module: any) => [module.id, module]));

  const reset = () => {
    setEditing(null);
    setModuleId("");
    setKey("");
    setName("");
    setDescription("");
    setStatus("draft");
    setDependencies("");
  };

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: getListControlTowerSubmodulesQueryKey({}) });
    void queryClient.invalidateQueries({ queryKey: getListControlTowerModulesQueryKey() });
    setError("");
    reset();
  };

  const edit = (submodule: any) => {
    setEditing(submodule);
    setModuleId(submodule.moduleId);
    setKey(submodule.key);
    setName(submodule.name);
    setDescription(submodule.description || "");
    setStatus(submodule.status);
    setDependencies((submodule.dependencies || []).join(", "));
    setError("");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setNotice("");
    const data = {
      ...(editing ? {} : { moduleId }),
      key: key.trim(),
      name: name.trim(),
      description: description.trim() || null,
      status,
      dependencies: splitList(dependencies),
    };
    if (!moduleId || !key.trim() || !name.trim()) {
      setError("Choose a parent module and enter a key and name.");
      return;
    }
    const onSuccess = () => {
      refresh();
      setNotice(editing ? "Submodule updated." : "Submodule registered.");
    };
    const onError = (mutationError: unknown) => setError(parseError(mutationError));
    if (editing) {
      updateSubmodule.mutate(
        { id: editing.id, data } as any,
        { onSuccess, onError },
      );
    } else {
      createSubmodule.mutate({ data } as any, { onSuccess, onError });
    }
  };

  const rows = submodules.data || [];
  const loadError = modules.isError || submodules.isError;
  const loading = modules.isLoading || submodules.isLoading;

  return (
    <section className="space-y-6">
      <div className="panel p-5 md:p-7">
        <p className="eyebrow">Product registry</p>
        <h2 className="font-display text-2xl mt-2">Submodules</h2>
        <p className="text-sm text-[#737b7e] leading-relaxed mt-2 max-w-3xl">
          Define the capabilities beneath a module and their dependency keys.
          Submodule access can be granted separately from whole-module access.
          Registration alone does not grant anyone access.
        </p>
      </div>
      {notice && <p className="notice-success" role="status">{notice}</p>}
      {error && <p className="notice-error" role="alert">{error}</p>}

      {canManage && (
        <div className="panel p-5 md:p-6">
          <div className="flex items-center justify-between gap-3">
            <div><p className="eyebrow">{editing ? "Edit registry entry" : "New registry entry"}</p><h3 className="font-display text-xl mt-1">{editing ? editing.name : "Add a submodule"}</h3></div>
            {editing && <button className="button-secondary" type="button" onClick={reset}>Cancel edit</button>}
          </div>
          <form className="grid md:grid-cols-2 gap-4 mt-5" onSubmit={submit}>
            <label className="field-label md:col-span-2">Parent module
              <select className="field-input" value={moduleId} onChange={(event) => setModuleId(event.target.value)} disabled={!!editing}>
                <option value="">Choose a module</option>
                {(modules.data || []).map((module: any) => <option key={module.id} value={module.id}>{module.name} · {module.status}</option>)}
              </select>
            </label>
            <label className="field-label">Submodule key
              <input className="field-input" required minLength={2} maxLength={80} value={key} onChange={(event) => setKey(event.target.value)} />
            </label>
            <label className="field-label">Submodule name
              <input className="field-input" required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="field-label">Lifecycle status
              <select className="field-input" value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="draft">Draft</option><option value="registered">Registered</option><option value="suspended">Suspended</option><option value="retired">Retired</option>
              </select>
            </label>
            <label className="field-label">Dependency keys · comma separated
              <input className="field-input" value={dependencies} onChange={(event) => setDependencies(event.target.value)} placeholder="core, contacts" />
            </label>
            <label className="field-label md:col-span-2">Description
              <textarea className="field-input min-h-20" maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} />
            </label>
            <div className="md:col-span-2 flex gap-3 items-center">
              <button className="button-primary" type="submit" disabled={busy || loading}>{busy ? "Saving…" : editing ? "Save submodule" : "Register submodule"}</button>
              {loading && <span className="text-xs text-[#737b7e]">Loading modules…</span>}
            </div>
          </form>
        </div>
      )}

      <div className="panel p-5 md:p-6">
        <div className="flex items-end justify-between gap-3">
          <div><p className="eyebrow">Registry entries</p><h3 className="font-display text-xl mt-1">Submodule catalog</h3></div>
          {!canManage && <p className="text-xs text-[#737b7e]">Read-only access</p>}
        </div>
        {loading ? <p className="text-sm text-[#737b7e] mt-5">Loading submodules…</p>
          : loadError ? <p className="text-sm text-[#a85248] mt-5">Submodule catalog could not be loaded.</p>
            : rows.length ? (
              <div className="overflow-x-auto mt-5">
                <table className="data-table min-w-[720px]">
                  <thead><tr><th>Submodule</th><th>Parent module</th><th>Status</th><th>Dependencies</th><th>Updated</th><th /></tr></thead>
                  <tbody>
                    {rows.map((submodule: any) => (
                      <tr key={submodule.id}>
                        <td><div className="font-semibold text-sm">{submodule.name}</div><div className="font-mono text-xs text-[#737b7e] mt-1">{submodule.key}</div></td>
                        <td className="text-sm">{moduleMap.get(submodule.moduleId)?.name || "Unknown module"}</td>
                        <td><span className="pill capitalize">{submodule.status}</span></td>
                        <td className="text-xs">{submodule.dependencies?.join(", ") || "None"}</td>
                        <td className="text-xs">{new Date(submodule.updatedAt).toLocaleDateString()}</td>
                        <td>{canManage && <button className="button-secondary text-xs" type="button" onClick={() => edit(submodule)}>Edit</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-sm text-[#737b7e] mt-5">No submodules registered. Add one to define a smaller access boundary beneath a module.</p>}
      </div>
    </section>
  );
}
