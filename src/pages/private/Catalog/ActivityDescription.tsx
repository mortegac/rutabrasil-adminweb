// Descripción secundaria de una actividad (2 líneas máx., texto completo en tooltip).
export default function ActivityDescription({ text, maxWidth }: { text?: string | null; maxWidth?: number }) {
  const t = text?.trim();
  if (!t) return null;
  return (
    <div
      title={t}
      style={{
        fontWeight: 400, fontSize: 12, color: "#5a7566", marginTop: 2, lineHeight: 1.4, maxWidth,
        display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden",
      }}
    >
      {t}
    </div>
  );
}
