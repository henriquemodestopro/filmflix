'use client';
import { useActionState, type ReactNode } from 'react';
import type { ActionState } from '@/features/admin/actions';

/** Formulário com server action + feedback acessível. */
export function ActionForm({
  action,
  children,
  submitLabel = 'Salvar',
  disabled = false,
  className = 'space-y-4',
  render,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  children: ReactNode;
  submitLabel?: string;
  disabled?: boolean;
  className?: string;
  render?: (state: ActionState) => ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className={className}>
      <fieldset disabled={disabled || pending} className="space-y-4">
        {children}
        <button type="submit" className="btn btn-primary">{pending ? '…' : submitLabel}</button>
      </fieldset>
      {state && (
        <p role={state.ok ? 'status' : 'alert'} className={`text-sm ${state.ok ? 'text-green-400' : 'text-red-400'}`}>{state.message}</p>
      )}
      {render?.(state)}
    </form>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}
