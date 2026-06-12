import { WebConstants } from './constants';

export type ToastKind = 'info' | 'good' | 'bad';

export function showToast(text: string, kind: ToastKind = 'info'): void {
  const container = document.getElementById('toasts');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'toast toast-' + kind;
  toast.textContent = text;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), WebConstants.toastDurationMs);
}
