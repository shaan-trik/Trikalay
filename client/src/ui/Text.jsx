// Plain text from an admin, laid out for reading. A blank line starts a paragraph. A line that begins with > is a verse.
export default function Text({ children }) {
  return children.split(/\n\s*\n/).filter((p) => p.trim()).map((p, i) => {
    const lines = p.trim().split('\n');
    if (lines[0].startsWith('>')) {
      const verse = lines.map((l) => l.replace(/^>\s?/, ''));
      return <blockquote key={i} lang={/[\u0900-\u097f]/.test(p) ? 'sa' : undefined}>{verse.map((l, j) => <span key={j}>{l}</span>)}</blockquote>;
    }
    return <p key={i}>{lines.map((l, j) => <span key={j}>{j > 0 && <br />}{l}</span>)}</p>;
  });
}
