import type { ReactElement } from 'react';
import type { SavedSource } from '../lib/source-request.mjs';
export function SourceList(props: {
  sources: SavedSource[];
  pendingRemovalId?: string;
  busy?: boolean;
  removalAcknowledged?: boolean;
  onAcknowledgeRemoval?: (acknowledged: boolean) => void;
  onRequestRemoval?: (source: SavedSource) => void;
  onConfirmRemoval?: (source: SavedSource) => void;
  onCancelRemoval?: () => void;
}): ReactElement;

