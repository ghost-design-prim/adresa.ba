export default function Mark({ className = "mark" }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <path d="M10,32 L10,10 L32,10" /><path d="M68,10 L90,10 L90,32" />
      <path d="M10,68 L10,90 L32,90" /><path d="M90,68 L90,90 L68,90" />
    </svg>
  );
}
