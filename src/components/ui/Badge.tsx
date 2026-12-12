type Variant = "default" | "secondary" | "success" | "error" | "warning" | "neutral";

interface BadgeProps {
  variant?: Variant;
  children: React.ReactNode;
}

const styles: Record<Variant, string> = {
  default: "bg-teal/10 text-teal",
  secondary: "bg-gold/10 text-yellow-700",
  success: "bg-green-100 text-green-700",
  error: "bg-red-100 text-red-700",
  warning: "bg-amber-100 text-amber-700",
  neutral: "bg-gray-100 text-gray-600",
};

export default function Badge({ variant = "default", children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[variant]}`}
    >
      {children}
    </span>
  );
}
