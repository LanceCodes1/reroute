// U40: program names on Routes link to their pages, but only when the app shows that program (`linkable`: active ids).
// Never invents a link: a known but not-shown program keeps its name as plain text; an unknown id stays as is.
export type ProgramLink = { id: string; name: string; href: string | null };

export function programLinks(ids: string[], names: Record<string, string>, linkable: ReadonlySet<string> = new Set(Object.keys(names))): ProgramLink[] {
  return ids.map((id) => {
    const name = Object.hasOwn(names, id) ? names[id] : id;
    return { id, name, href: linkable.has(id) && Object.hasOwn(names, id) ? `/programs/${encodeURIComponent(id)}` : null };
  });
}
