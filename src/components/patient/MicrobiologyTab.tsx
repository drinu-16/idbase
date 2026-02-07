import { Card, CardContent } from "@/components/ui/card";

interface MicrobiologyTabProps {
  patientId: string;
}

export default function MicrobiologyTab({ patientId }: MicrobiologyTabProps) {
  return (
    <Card>
      <CardContent className="p-6">
        <p className="text-muted-foreground text-sm">No microbiology results yet.</p>
      </CardContent>
    </Card>
  );
}
