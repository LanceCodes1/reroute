// U40: program names on Routes link to their pages, but only when the app has that program (active, in `names`).
// Never invents a link: an unknown id stays plain text.
export type ProgramLink = { id: string; name: string; href: string | null };

export function programLinks(ids: string[], names: Record<string, string>): ProgramLink[] {
  return ids.map((id) =>
    Object.hasOwn(names, id) ? { id, name: names[id], href: `/programs/${encodeURIComponent(id)}` } : { id, name: id, href: null },
  );
}
