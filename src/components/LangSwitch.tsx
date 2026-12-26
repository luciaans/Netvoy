"use client";
import { Globe } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function LangSwitch({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { lang, setLang } = useI18n();
  const next = lang === "en" ? "id" : "en";
  return (
    <button
      type="button"
      className={`lang-switch ${className}`.trim()}
      aria-label={
        lang === "en" ? "Switch to Indonesian" : "Ganti ke Bahasa Inggris"
      }
      title={lang === "en" ? "Switch to Indonesian" : "Ganti ke Bahasa Inggris"}
      onClick={() => setLang(next)}
    >
      <Globe aria-hidden="true" />
      <span>
        {compact ? lang.toUpperCase() : lang === "en" ? "English (EN)" : "Indonesia (ID)"}
      </span>
    </button>
  );
}
