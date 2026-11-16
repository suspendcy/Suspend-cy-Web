"use client";
import { useEffect, useRef, useState } from "react";
import { MOCK_OBJS, mockObj, mockSvg, mount3D, stopMockView, mockCtl, weakDevice } from "@/lib/mockup/objects";
export type MockItem = { id: string; obj: string; color: string; status: string; design_url: string | null; note?: string | null };
export type Brand = { palette: Record<string, string>; wordmark: string | null; logo_url: string | null; fonts: string[]; name: string };
export const OBJS = (MOCK_OBJS as { key: string; name: string; print: string }[]).map((o) => ({ key: o.key, name: o.name, print: o.print }));
const kitOf = (b: Brand) => ({ col: { primary: "#1F2A44", secondary: "#C9B79C", accent: "#D9773B", light: "#F6F3EE", dark: "#1A1A1A", ...b.palette }, word: (b.wordmark || b.name).toUpperCase(), lines: [], font: b.fonts[0] ? `${b.fonts[0]}, sans-serif` : "sans-serif", name: b.name });

export function MockThumb({ brand, item }: { brand: Brand; item: MockItem }) {
  return <span className="mk-svg" dangerouslySetInnerHTML={{ __html: mockSvg(kitOf(brand), item, item.design_url || brand.logo_url || "", `Mockup ${mockObj(item.obj).name} ${brand.name}`) }} />;
}
/** Penampil 3D (three.js dari cdnjs, dimuat saat dibuka). Perangkat lemah / tanpa WebGL → mockup 2D. */
export function Mockup3D({ brand, item }: { brand: Brand; item: MockItem }) {
  const host = useRef<HTMLDivElement>(null), [why, setWhy] = useState<string | null>(null), [err, setErr] = useState(false);
  useEffect(() => {
    const w = weakDevice(); if (w) { setWhy(w); return; }
    if (host.current) mount3D(host.current, kitOf(brand), item, { logo: brand.logo_url, design: item.design_url }).catch(() => setErr(true));
    return () => stopMockView();
  }, [item.id, item.color, item.design_url]); // eslint-disable-line
  if (why || err) return <div className="mk-2d"><MockThumb brand={brand} item={item} /><p className="small mute">{why ?? "The 3D model could not be loaded"} — showing a 2D mockup instead.</p></div>;
  return <div><div ref={host} className="mk-3d" /><div className="row" style={{ gap: 6, marginTop: 6 }}>
    {[["in", "Zoom in"], ["out", "Zoom out"], ["spin", "Auto-rotate"], ["reset", "Reset"]].map(([a, l]) => <button key={a} type="button" className="btn ghost" style={{ padding: "4px 10px" }} onClick={() => mockCtl(a)}>{l}</button>)}
  </div><p className="hint">Drag to rotate, scroll/pinch to zoom. Colours and logo come from your brand kit; the final design from our team replaces the print area.</p></div>;
}
