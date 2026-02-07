import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Home, ChevronLeft, ChevronRight } from "lucide-react";

interface AppHeaderProps {
  /** Content rendered after the nav buttons (left side) */
  left?: React.ReactNode;
  /** Content rendered in the center */
  center?: React.ReactNode;
  /** Content rendered on the right side */
  right?: React.ReactNode;
  /** Use full width instead of max-w-6xl */
  fullWidth?: boolean;
}

export default function AppHeader({ left, center, right, fullWidth }: AppHeaderProps) {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
      <div className={`mx-auto flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${fullWidth ? "" : "max-w-6xl"}`}>
        <div className="flex items-center gap-1 min-w-0">
          <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => window.history.back()}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => window.history.forward()}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={() => navigate("/")}>
            <Home className="h-4 w-4" />
          </Button>
          {left && <div className="flex items-center gap-2 ml-2 min-w-0">{left}</div>}
        </div>
        {center && <div className="flex items-center gap-2">{center}</div>}
        {right && <div className="flex flex-wrap items-center gap-2 min-w-0">{right}</div>}
      </div>
    </header>
  );
}
