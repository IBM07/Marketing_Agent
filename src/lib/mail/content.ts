import sanitizeHtml from "sanitize-html";

/** Keeps normal email formatting and drops scripts, event handlers and unsafe links. */
export function sanitizeEmail(content: string): string {
  return sanitizeHtml(content, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["h1", "h2", "h3", "span", "img"]),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height"],
      span: ["style"],
      p: ["style"],
      div: ["style"],
    },
    allowedSchemes: ["https", "mailto"],
  });
}

/** Turns bare URLs into links, leaving existing tags and links alone. */
function linkify(html: string): string {
  let insideAnchor = false;
  return html
    .split(/(<[^>]+>)/g)
    .map((part, i) => {
      if (i % 2 === 1) {
        if (/^<a\s/i.test(part)) insideAnchor = true;
        else if (/^<\/a>/i.test(part)) insideAnchor = false;
        return part;
      }
      return insideAnchor ? part : part.replace(/(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/g, '<a href="$1">$1</a>');
    })
    .join("");
}

export function toEmailHtml(safeContent: string): string {
  return linkify(safeContent).replace(/\n/g, "<br>");
}
