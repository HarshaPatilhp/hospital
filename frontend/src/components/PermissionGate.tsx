import React, { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { usePermissions } from '../hooks/usePermissions';
import type { PermissionCode } from '../types';
import { Button, Input } from './ui';

export function PermissionGate({
  permission,
  anyOf,
  fallback = null,
  children,
}: {
  permission?: PermissionCode;
  anyOf?: PermissionCode[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { hasPermission, hasAnyPermission } = usePermissions();
  const allowed = permission
    ? hasPermission(permission)
    : anyOf
      ? hasAnyPermission(...anyOf)
      : false;

  if (!allowed) return <>{fallback}</>;
  return <>{children}</>;
}

/**
 * Field-level permission component:
 * - No viewPermission => returns null (field completely hidden).
 * - viewPermission only => renders read-only text with ZERO edit icons, buttons, or inputs.
 * - editPermission => allows inline editing and save callback.
 */
export function PermissionField({
  label,
  value,
  viewPermission,
  editPermission,
  onSave,
  placeholder = 'Not provided',
}: {
  label: string;
  value: string | null | undefined;
  viewPermission: PermissionCode;
  editPermission: PermissionCode;
  onSave?: (nextValue: string) => Promise<void> | void;
  placeholder?: string;
}) {
  const { hasPermission } = usePermissions();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? '');
  const [saving, setSaving] = useState(false);

  if (!hasPermission(viewPermission)) {
    return null;
  }

  const canEdit = hasPermission(editPermission) && Boolean(onSave);

  const handleCommit = async () => {
    if (!onSave) return;
    setSaving(true);
    try {
      await onSave(draft);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/60 px-3.5 py-2.5">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
        {label}
      </div>
      {editing && canEdit ? (
        <div className="mt-1.5 flex items-center gap-2">
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} className="h-8 text-xs" />
          <Button size="sm" isLoading={saving} onClick={handleCommit}>
            <Check className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : (
        <div className="mt-1 flex items-center justify-between gap-2 text-sm text-[var(--text-primary)]">
          <span className="font-medium break-words">{value || placeholder}</span>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setDraft(value ?? '');
                setEditing(true);
              }}
              className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--primary-hover)] transition-colors"
              aria-label={`Edit ${label}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
