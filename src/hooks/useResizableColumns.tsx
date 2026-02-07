import { useState, useCallback, useRef } from "react";

export interface ColumnDef {
  key: string;
  label: string;
  minWidth: number; // percentage
}

export function useResizableColumns(columns: ColumnDef[], initialWidths: number[]) {
  const [widths, setWidths] = useState<number[]>(initialWidths);
  const dragging = useRef<{ index: number; startX: number; startWidths: number[] } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const onMouseDown = useCallback(
    (index: number, e: React.MouseEvent) => {
      e.preventDefault();
      dragging.current = { index, startX: e.clientX, startWidths: [...widths] };

      const onMouseMove = (ev: MouseEvent) => {
        if (!dragging.current || !containerRef.current) return;
        const containerWidth = containerRef.current.offsetWidth;
        const dx = ev.clientX - dragging.current.startX;
        const deltaPct = (dx / containerWidth) * 100;

        const newWidths = [...dragging.current.startWidths];
        const col = dragging.current.index;
        const next = col + 1;
        if (next >= newWidths.length) return;

        const minA = columns[col].minWidth;
        const minB = columns[next].minWidth;
        const sumAB = newWidths[col] + newWidths[next];

        let newA = newWidths[col] + deltaPct;
        let newB = newWidths[next] - deltaPct;

        if (newA < minA) { newA = minA; newB = sumAB - minA; }
        if (newB < minB) { newB = minB; newA = sumAB - minB; }

        newWidths[col] = newA;
        newWidths[next] = newB;
        setWidths(newWidths);
      };

      const onMouseUp = () => {
        dragging.current = null;
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    },
    [widths, columns]
  );

  const resetWidths = useCallback(() => setWidths([...initialWidths]), [initialWidths]);

  return { widths, onMouseDown, containerRef, resetWidths };
}
