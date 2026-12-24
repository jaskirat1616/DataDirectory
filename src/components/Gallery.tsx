"use client";

import { useEffect, useState } from "react";
import type { GalleryItem } from "@/lib/gallery";

export function Gallery() {
  const [items, setItems] = useState<GalleryItem[]>([]);

  useEffect(() => {
    fetch("/api/gallery")
      .then((res) => res.json())
      .then((json: { items?: GalleryItem[] }) => setItems(json.items || []))
      .catch(() => setItems([]));
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-6 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="display text-[clamp(32px,4vw,52px)]">Images from the catalogs.</h2>
          <p className="lede mt-3 max-w-xl">Live samples from vision datasets and GBIF occurrence photos.</p>
        </div>
      </div>
      <div className="gallery-mosaic mt-8">
        {items.map((item, index) => (
          <a
            key={`${item.src}-${index}`}
            href={item.href}
            className={index === 0 ? "gallery-tile gallery-tile-hero tilt-card" : "gallery-tile tilt-card"}
            onPointerMove={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const x = (event.clientX - rect.left) / rect.width;
              const y = (event.clientY - rect.top) / rect.height;
              event.currentTarget.style.transform = `perspective(800px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 8}deg)`;
            }}
            onPointerLeave={(event) => {
              event.currentTarget.style.transform = "";
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.src} alt={item.alt} />
            <span>
              <strong>{item.title}</strong>
              {item.source}
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
