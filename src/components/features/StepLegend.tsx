import type { ReactNode } from "react";

import RubyText from "@/lib/ruby/RubyText";

interface StepLegendProps {
  number?: number;
  label: ReactNode;
}

export default function StepLegend({ number, label }: StepLegendProps) {
  return (
    <legend className="fieldset-legend text-xl">
      <span className="inline-flex items-center gap-2">
        {number !== undefined && (
          <>
            <span className="badge badge-primary badge-md text-base font-semibold">
              {number}
            </span>{" "}
          </>
        )}
        <RubyText>{label}</RubyText>
      </span>
    </legend>
  );
}
