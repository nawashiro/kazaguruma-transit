"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { Location } from "@/types/core";
import Button from "@/components/ui/Button";
import {
  OUTSIDE_SERVICE_AREA_WARNING,
  WALK_TOO_FAR_WARNING,
  isOutsideServiceArea,
  walkAccessLevel,
} from "@/lib/transit/walk-access-level";
import { WalkWarning } from "./WalkDistance";
import StepLegend from "./StepLegend";
import RubyText from "@/lib/ruby/RubyText";

export interface LocationSelectionProps {
  selectedLocation?: Location | null;
  onEdit?: () => void;
  validationError?: string;
  stepNumber?: number;
}

function tooFarWarning(location: Location): string | null {
  if (isOutsideServiceArea(location)) {
    return null;
  }
  if (location.walkMeters === undefined) {
    return null;
  }
  return walkAccessLevel(location.walkMeters) === "tooFar"
    ? WALK_TOO_FAR_WARNING
    : null;
}

/**
 * 確定済みの地点に出す警告。範囲外と遠さは同じ地点へ同時に出さないため、
 * ここで1つに絞ってから描く。
 */
function SelectedLocationWarnings({ location }: { location: Location }) {
  if (isOutsideServiceArea(location)) {
    return (
      <>
        <span className="badge badge-lg whitespace-nowrap badge-neutral"><RubyText>{OUTSIDE_SERVICE_AREA_WARNING.badge}</RubyText></span>
        <span role="alert" className="mt-1 block text-base">
          <RubyText>{OUTSIDE_SERVICE_AREA_WARNING.description}</RubyText>
        </span>
      </>
    );
  }

  const warning = tooFarWarning(location);
  if (warning === null) {
    return <WalkWarning walkMeters={location.walkMeters} />;
  }
  return (
    <>
      <WalkWarning walkMeters={location.walkMeters} />
      <span role="alert" className="mt-1 block text-base font-medium">
        <RubyText>{warning}</RubyText>
      </span>
    </>
  );
}

export default function LocationFieldset({
  label, selectedLocation, onEdit, children, testId, stepNumber,
}: LocationSelectionProps & { label: string; children: ReactNode; testId: string }) {
  const fieldset = useRef<HTMLFieldSetElement>(null);
  const previous = useRef(selectedLocation);
  const lastFocused = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const active = document.activeElement;
    const focusStayedInGroup = fieldset.current?.contains(active)
      || (active === document.body && lastFocused.current !== null && !lastFocused.current.isConnected);
    if (previous.current !== selectedLocation && (!selectedLocation || focusStayedInGroup)) {
      fieldset.current?.querySelector<HTMLElement>(selectedLocation ? "[data-selected-location]" : "input")?.focus();
    }
    previous.current = selectedLocation;
  }, [selectedLocation]);

  return (
    <section className="min-w-0">
      <fieldset ref={fieldset} onFocusCapture={event => { lastFocused.current = event.target; }} className="fieldset min-w-0 w-full border border-line rounded-box bg-base-200 p-4 text-base">
        <StepLegend number={stepNumber} label={label} />
        {selectedLocation ? (
          <>
            <p data-selected-location tabIndex={-1} data-testid={testId} className="min-w-0 break-words text-base focus-visible:outline-2 focus-visible:outline-offset-2">
              {selectedLocation.address?.trim() ? (
                <>
                  {selectedLocation.address}
                  <span className="ml-2 inline-block">
                    <SelectedLocationWarnings location={selectedLocation} />
                  </span>
                </>
              ) : (
                <SelectedLocationWarnings location={selectedLocation} />
              )}
            </p>
            <p className="min-w-0 text-base"><Button onClick={onEdit}>なおす</Button></p>
          </>
        ) : children}
      </fieldset>
    </section>
  );
}
