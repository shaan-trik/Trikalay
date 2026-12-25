// Three nested doorways, the innermost one lit: tri (three) and alay (abode).
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 40 42" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M2 41V20a18 18 0 0 1 36 0v21" />
        <path d="M9 41V20a11 11 0 0 1 22 0v21" />
      </g>
      <path d="M15.500 41V20a4.500 4.500 0 0 1 9 0v21z" fill="currentColor" />
    </svg>
  );
}
export default function Logo() {
  return (
    <>
      <Mark />
      <span>Trikalay</span>
    </>
  );
}
