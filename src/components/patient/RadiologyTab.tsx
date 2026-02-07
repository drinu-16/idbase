import { Card, CardContent } from "@/components/ui/card";

interface RadiologyTabProps {
  patientId: string;
}

export default function RadiologyTab({ patientId }: RadiologyTabProps) {
  return (
    <Card>
      <CardContent className="p-6">
        <p className="text-muted-foreground text-sm">No radiology results yet.</p>
      </CardContent>
    </Card>
  );
}
