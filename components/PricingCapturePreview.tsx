"use client";

import { CaptureImage } from "@/components/CaptureImage";
import { cn } from "@/lib/utils";

export function PricingCapturePreview({
  src,
  alt,
  unavailableLabel,
  onOpenLightbox,
  className,
}: {
  src: string;
  alt: string;
  unavailableLabel: string;
  onOpenLightbox: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-5xl min-h-0 flex-col overflow-hidden",
        className,
      )}
    >
      <button
        type="button"
        onClick={onOpenLightbox}
        title="Open full-size pricing screenshot"
        className="flex min-h-0 flex-1 w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-white p-1 shadow-sm transition hover:ring-2 hover:ring-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        aria-label="Open full-size pricing screenshot"
      >
        <CaptureImage
          key={src}
          src={src}
          alt={alt}
          className="max-h-full max-w-full object-contain object-top"
          unavailableLabel={unavailableLabel}
        />
      </button>
    </div>
  );
}