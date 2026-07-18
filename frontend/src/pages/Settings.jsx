import { Check } from "lucide-react";
import { useState } from "react";
import { authApi } from "../api/auth";
import { useAuth } from "../context/AuthContext";

export default function Settings() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({
    full_name: user?.full_name || "",
    job_title: user?.job_title || "",
    organization: user?.organization || "",
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await authApi.updateMe(form);
      await refreshUser();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-6 text-2xl font-bold tracking-tight text-text-primary">Settings</h1>

      <form onSubmit={handleSubmit} className="glass-card space-y-4 p-6">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Email</label>
          <input className="input-field opacity-60" value={user?.email || ""} disabled />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Full name</label>
          <input
            className="input-field"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Job title</label>
          <input
            className="input-field"
            placeholder="e.g. Product Manager"
            value={form.job_title}
            onChange={(e) => setForm({ ...form, job_title: e.target.value })}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Organization</label>
          <input
            className="input-field"
            placeholder="e.g. Acme Inc."
            value={form.organization}
            onChange={(e) => setForm({ ...form, organization: e.target.value })}
          />
        </div>

        <button type="submit" disabled={saving} className="btn-accent w-full disabled:opacity-60">
          {saved ? (
            <>
              <Check size={15} /> Saved
            </>
          ) : saving ? (
            "Saving..."
          ) : (
            "Save changes"
          )}
        </button>
      </form>
    </div>
  );
}
