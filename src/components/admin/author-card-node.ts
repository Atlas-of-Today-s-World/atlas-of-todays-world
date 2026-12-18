import { Node } from "@tiptap/react";

export interface EditorAuthor {
  id: string;
  name: string;
}

/**
 * An author's profile in the text: `<figure data-author="<id>">`
 * (lib/text/author-marks). One block that is moved or deleted as a whole; the
 * editor shows the author's name, the page the short card. Every article
 * editor knows it, so a text never loses it; only chapters offer the menu.
 */
export const AuthorCardNode = Node.create<{ authors: EditorAuthor[] }>({
  name: "authorCard",
  group: "block",
  atom: true,
  draggable: true,
  addOptions: () => ({ authors: [] }),
  addAttributes: () => ({
    id: {
      default: null,
      parseHTML: (element: HTMLElement) => element.getAttribute("data-author"),
      renderHTML: (attributes: Record<string, unknown>) => ({ "data-author": attributes.id }),
    },
  }),
  parseHTML: () => [{ tag: "figure[data-author]" }],
  renderHTML: ({ HTMLAttributes }) => ["figure", HTMLAttributes],
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("div");
      dom.className =
        "my-3 cursor-grab rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] px-3 py-2 text-[13px] text-[var(--color-ink)] [&.ProseMirror-selectednode]:border-[var(--color-accent)]";
      const author = this.options.authors.find(({ id }) => id === node.attrs.id);
      dom.textContent = `Author profile: ${author?.name ?? "an author who isn't in this entry"}`;
      return { dom };
    };
  },
});
