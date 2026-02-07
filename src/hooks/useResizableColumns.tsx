import { useState, useCallback, useRef } from "react";

export interface ColumnDef {
  key: string;
  label: string;
  minWidth: number; // percentage
}

export function useResizableColumns(columns: ColumnDef[], initialWidths: number[]) {
  const [widths, setWidths] = useState<number[]>(initialWidths);
  const widthsRef = useRef(widths);
  widthsRef.current = widths;

  const dragging = useRef<{ index: number; startX: number; startWidths: number[] } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tableRef = useRef<HTMLTableElement | null>(null);

  const onMouseDown = useCallback(
    (index: number, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dragging.current = { index, startX: e.clientX, startWidths: [...widthsRef.current] };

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
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      };

      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    },
    [columns]
  );

  // Double-click: auto-fit column to its content
  const onDoubleClick = useCallback(
    (index: number) => {
      if (!tableRef.current || !containerRef.current) return;
      const containerWidth = containerRef.current.offsetWidth;
      const rows = tableRef.current.querySelectorAll("tr");
      let maxContentWidth = 0;

      rows.forEach((row) => {
        const cell = row.children[index] as HTMLElement | undefined;
        if (!cell) return;
        // Measure natural content width
        const clone = cell.cloneNode(true) as HTMLElement;
        clone.style.width = "auto";
        clone.style.position = "absolute";
        clone.style.visibility = "hidden";
        clone.style.whiteSpace = "nowrap";
        document.body.appendChild(clone);
        maxContentWidth = Math.max(maxContentWidth, clone.offsetWidth + 4);
        document.body.removeChild(clone);
      });

      const fitPct = Math.max(columns[index].minWidth, (maxContentWidth / containerWidth) * 100);
      const current = [...widthsRef.current];
      const diff = fitPct - current[index];

      // Take/give space from the last column (Investigations)
      const lastIdx = current.length - 1;
      const targetIdx = index === lastIdx ? (lastIdx > 0 ? lastIdx - 1 : 0) : lastIdx;
      
      const newLast = current[targetIdx] - diff;
      if (newLast < columns[targetIdx].minWidth) return; // can't fit

      current[index] = fitPct;
      current[targetIdx] = newLast;
      setWidths(current);
    },
    [columns]
  );

  const resetWidths = useCallback(() => setWidths([...initialWidths]), [initialWidths]);

  return { widths, onMouseDown, onDoubleClick, containerRef, tableRef, resetWidths };
}
