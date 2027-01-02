"use client";

import { useEffect } from "react";

const ROUTE_TOILET_HASH_PREFIX = "#route-toilet-";

function openToiletGroup(hash: string): void {
  if (!hash.startsWith(ROUTE_TOILET_HASH_PREFIX)) {
    return;
  }
  const rawId = hash.slice(1);
  let id = rawId;
  try {
    id = decodeURIComponent(rawId);
  } catch {
    id = rawId;
  }
  const target = document.getElementById(id);
  if (target instanceof HTMLDetailsElement) {
    target.open = true;
  }
}

export default function RouteToiletHashOpener() {
  useEffect(() => {
    const openFromLocation = () => openToiletGroup(window.location.hash);
    const openFromLink = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) {
        return;
      }
      const anchor = event.target.closest("a");
      if (!(anchor instanceof HTMLAnchorElement)) {
        return;
      }
      const href = anchor.getAttribute("href");
      if (href !== null) {
        openToiletGroup(href);
      }
    };

    openFromLocation();
    window.addEventListener("hashchange", openFromLocation);
    document.addEventListener("click", openFromLink);
    return () => {
      window.removeEventListener("hashchange", openFromLocation);
      document.removeEventListener("click", openFromLink);
    };
  }, []);

  return null;
}
