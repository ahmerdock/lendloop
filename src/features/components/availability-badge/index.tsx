import Badge from "@/components/badge";
import type { Availability } from "@/interfaces";
import { formatDate } from "@/lib/format";

const AvailabilityBadge = ({
  availability,
}: {
  availability: Availability;
}) => {
  if (availability.state === "on_loan") {
    return availability.overdue ? (
      <Badge tone="clay">Overdue since {formatDate(availability.until)}</Badge>
    ) : (
      <Badge tone="amber">On loan until {formatDate(availability.until)}</Badge>
    );
  }
  return <Badge tone="green">Available</Badge>;
};

export default AvailabilityBadge;
