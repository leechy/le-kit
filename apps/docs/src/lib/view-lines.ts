/**
 * Which lines of a sample's source belong to which view (`view="a b"` on the
 * component's children), so the code can light up together with the sample.
 * Line-based, like slotLines: one child per line. The component's own opening
 * line (with its current `view`) belongs to none.
 */
export function viewLines(source: string, tag: string): { views: string[]; lines: Record<string, number[]> } {
  const views: string[] = [];
  const lines: Record<string, number[]> = {};
  const open = new RegExp(`<${tag}[\\s>]`);

  source.split('\n').forEach((line, index) => {
    if (open.test(line)) return;
    const value = /\bview="([^"]*)"/.exec(line)?.[1];
    if (!value) return;
    for (const name of value.split(/\s+/).filter(Boolean)) {
      if (!views.includes(name)) views.push(name);
      (lines[name] ??= []).push(index);
    }
  });

  return { views, lines };
}
