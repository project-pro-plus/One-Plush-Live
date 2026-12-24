"use client";

import { Check, Input, TextArea } from "@/components/admin/form";

export type SeoValue = { title: string; description: string; noindex: boolean };

export function SeoFields({ value, onChange }: { value: SeoValue; onChange: (v: SeoValue) => void }) {
  return (
    <div className="space-y-4">
      <Input
        label="Search title"
        hint={`${value.title.length}/70 · Leave empty to use the name.`}
        maxLength={70}
        value={value.title}
        onChange={(e) => onChange({ ...value, title: e.target.value })}
      />
      <TextArea
        label="Search description"
        hint={`${value.description.length}/170 · Shown under the title in Google.`}
        maxLength={170}
        rows={3}
        value={value.description}
        onChange={(e) => onChange({ ...value, description: e.target.value })}
      />
      <Check
        label="Hide from search engines"
        checked={value.noindex}
        onChange={(e) => onChange({ ...value, noindex: e.target.checked })}
      />
    </div>
  );
}
