import { Search } from "lucide-react";

interface SearchBarProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  children?: React.ReactNode;
}

export default function SearchBar({
  value,
  onChange,
  placeholder = "Buscar...",
  children,
}: SearchBarProps) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        background: "white",
        border: "1px solid #e8e4da",
        borderRadius: 10,
        padding: "8px 14px",
        marginBottom: 20,
      }}
    >
      <Search size={16} style={{ color: "#5a7566", flexShrink: 0 }} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          flex: 1,
          border: "none",
          outline: "none",
          fontSize: 14,
          color: "#18372e",
          background: "transparent",
          fontFamily: "inherit",
        }}
      />
      {children && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexShrink: 0,
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
