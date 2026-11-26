"use client";
/**
 * 인쇄·PDF: 사람마다 내용 길이가 달라 A4 한 쪽을 넘칠 수 있으므로,
 * 넘치는 쪽만 본문(.pg-body)을 비율대로 줄여 한 쪽에 맞춥니다. (최소 70%)
 */
import { useEffect } from "react";

export function FitPages() {
  useEffect(() => {
    const fit = () => {
      document.querySelectorAll<HTMLElement>(".page .pg-body").forEach((body) => {
        body.style.transform = ""; body.style.width = ""; body.style.height = "";
        const avail = body.clientHeight;
        const need = body.scrollHeight;
        if (need > avail + 1) {
          const z = Math.max(0.7, avail / need);
          body.style.transform = `scale(${z})`;
          body.style.width = `${100 / z}%`;
          body.style.height = `${avail / z}px`;
          body.style.flex = "none";
        }
      });
      document.body.dataset.fitted = "1";
    };
    document.fonts.ready.then(() => requestAnimationFrame(fit));
  }, []);
  return null;
}
