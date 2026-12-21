export function canStartWorkspaceWrite(state: {
  loaded: boolean; refreshing: boolean; writing: boolean; pendingRemoval: boolean; needsRefresh?: boolean;
}): boolean;

