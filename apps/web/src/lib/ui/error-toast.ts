import { toast } from 'sonner';

type ErrorToastOptions = {
  /** Secondary line, typically the request ID support will ask for. */
  description?: string;
  action?: { label: string; onClick: () => void };
  duration?: number;
};

/**
 * One shape for action/API failures across the app.
 *
 * Server actions cannot throw into the nearest boundary (the form owns the failure), so forms call this
 * when their action state carries an error. Request IDs stay visible longer because pushing support to
 * reproduce an intermittent failure is worse than a toast that lingers.
 */
export function showErrorToast(message: string, options: ErrorToastOptions = {}) {
  const { description, action, duration } = options;
  toast.error(message, {
    description,
    action,
    duration: duration ?? (description ? 10_000 : 6_000),
  });
}
