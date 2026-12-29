"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { captureAttribution } from "../lib/marketing-attribution";

export default function AttributionTracker() {
  const searchParams = useSearchParams();

  useEffect(() => {
    captureAttribution();
  }, [searchParams]);

  return null;
}
