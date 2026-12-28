export function fitTools<T>(
  groups: T[][],
  width: number,
  size: number,
  gap: number,
  slots: (tool: T) => number = () => 1
) {
  const visible: T[][] = [];
  const overflow: T[] = [];
  // Reserve Collapse and More while fitting tools in priority order.
  let remaining = width - 2 * size;
  for (const group of groups) {
    const row: T[] = [];
    remaining -= gap;
    for (const tool of group) {
      remaining -= slots(tool) * size;
      if (remaining >= 0) row.push(tool);
      else overflow.push(tool);
    }
    if (row.length) visible.push(row);
  }
  // Reclaim the More button if that lets the entire toolbar fit.
  if (remaining + size >= 0) return { visible: groups, overflow: [] };
  return { visible, overflow };
}
