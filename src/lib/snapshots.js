export const MAX_SNAPSHOTS = 5;

/** Pure. Stable text signature of a snapshot's tabs, so unchanged sessions do not evict older backups. */
export const signature = (snap) => JSON.stringify((snap.tabs || []).map((t) => [t.url, t.pinned, t.group?.title ?? '']));

/** Pure. Newest first, capped at max. An unchanged newest snapshot is refreshed in place instead of added. */
export function rotateSnapshots(list, snap, max = MAX_SNAPSHOTS) {
  if (list[0] && signature(list[0]) === signature(snap)) return [{ ...list[0], createdAt: snap.createdAt }, ...list.slice(1)];
  return [snap, ...list].slice(0, max);
}
