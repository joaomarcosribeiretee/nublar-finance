import { useTranslation } from "react-i18next";
import { institutionColors } from "@/lib/institutions";

export function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const { t } = useTranslation();
  const colors = institutionColors.includes(value) ? institutionColors : [value, ...institutionColors];
  return (
    <div role="radiogroup" aria-label={t("institutions.form.color")} className="flex flex-wrap gap-2.5">
      {colors.map((color, index) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={value === color}
          aria-label={t("institutions.form.colorOption", { index: index + 1 })}
          className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-surface transition-shadow hover:ring-2 hover:ring-line-strong ${value === color ? "ring-2 ring-foreground hover:ring-foreground" : ""}`}
          style={{ background: color }}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  );
}
