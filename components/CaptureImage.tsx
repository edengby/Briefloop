"use client";

import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function CaptureImage({
  src,
  alt,
  className,
  unavailableLabel = "Screenshot unavailable",
  compact = false,
}: {
  src: string;
  alt: string;
  className?: string;
  unavailableLabel?: string;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-sidebar text-muted-foreground",
          compact ? "h-full w-full gap-0.5" : "gap-2",
          className,
        )}
        role="img"
        aria-label={unavailableLabel}
      >
        <ImageOff className={cn(compact ? "h-4 w-4 opacity-50" : "h-8 w-8 opacity-60")} />
        {!compact ? (
          <>
            <p className="text-xs text-center px-4">Screenshot unavailable</p>
            <p className="text-[10px] text-muted-foreground/80">{unavailableLabel}</p>
          </>
        ) : null}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}