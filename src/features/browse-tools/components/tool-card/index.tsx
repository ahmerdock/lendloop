import { categoryLabel, conditionLabel } from "@convex/lib/constants";
import Badge from "@/components/badge";
import Card from "@/components/card";
import CustomButton from "@/components/custom-button";
import { formatRange } from "@/lib/format";
import { AvailabilityBadge } from "../../../components";
import type { IToolCardProps } from "../../browse-tools.interface";

const ToolCard = (props: IToolCardProps) => {
  const { tool, isAdmin, onRequest, onRemove } = props;
  const { availability } = tool;

  return (
    <Card className="flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold">{tool.name}</h3>
        <AvailabilityBadge availability={availability} />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Badge>{categoryLabel(tool.category)}</Badge>
        <Badge>{conditionLabel(tool.condition)}</Badge>
      </div>
      {tool.description && (
        <p className="mt-3 text-sm text-muted">{tool.description}</p>
      )}
      {availability.state === "available" && availability.nextBooking && (
        <p className="mt-2 text-xs text-muted">
          Booked{" "}
          {formatRange(
            availability.nextBooking.startDate,
            availability.nextBooking.endDate,
          )}
        </p>
      )}
      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <span className="flex items-center gap-1.5 text-sm text-muted">
          {tool.isMine ? "Your listing" : `Lent by ${tool.ownerName}`}
          {tool.ownerTrusted && <Badge tone="green">Trusted Lender</Badge>}
        </span>
        <div className="flex gap-2">
          {isAdmin && (
            <CustomButton variant="danger" onClick={() => onRemove(tool)}>
              Remove
            </CustomButton>
          )}
          {!tool.isMine && (
            <CustomButton onClick={() => onRequest(tool)}>Request</CustomButton>
          )}
        </div>
      </div>
    </Card>
  );
};

export default ToolCard;
