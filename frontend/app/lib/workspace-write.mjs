/** Require a validated initial snapshot before writes can change its local records. */
export function canStartWorkspaceWrite({ loaded, refreshing, writing, pendingRemoval, needsRefresh }) {
  return loaded === true && !refreshing && !writing && !pendingRemoval && !needsRefresh;
}

