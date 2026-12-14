import type { ReactElement } from 'react';
export function WorkspaceStatus(props: {
  loading: boolean; loaded: boolean; failed: boolean; busy: boolean; onRetry: () => void;
}): ReactElement | null;
