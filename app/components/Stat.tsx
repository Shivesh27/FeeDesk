export default function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className={`stat ${color}`}>
      <div className="stat-icon">
        {color === "green"
          ? "↗"
          : color === "orange"
            ? "◷"
            : color === "violet"
              ? "▤"
              : "♙"}
      </div>
      <p>{label}</p>
      <h2>{value}</h2>
      <small>Live college records</small>
    </div>
  );
}