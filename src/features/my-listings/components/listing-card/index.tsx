import Link from "next/link";
import { categoryLabel, conditionLabel } from "@convex/lib/constants";
import Badge from "@/components/badge";
import Card from "@/components/card";
import CustomButton from "@/components/custom-button";
import { ROUTES } from "@/constants";
import { AvailabilityBadge } from "../../../components";
import type { IListingCardProps } from "../../my-listings.interface";

const ListingCard = (props: IListingCardProps) => {
  const { tool, onEdit, onDelete } = props;
  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold">{tool.name}</h3>
        <AvailabilityBadge availability={tool.availability} />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Badge>{categoryLabel(tool.category)}</Badge>
        <Badge>{conditionLabel(tool.condition)}</Badge>
        {tool.pendingRequests > 0 && (
          <Link href={ROUTES.INCOMING_REQUESTS}>
            <Badge tone="amber">
              {tool.pendingRequests} pending request
              {tool.pendingRequests > 1 ? "s" : ""}
            </Badge>
          </Link>
        )}
      </div>
      {tool.description && (
        <p className="mt-3 text-sm text-muted">{tool.description}</p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <CustomButton variant="secondary" onClick={() => onEdit(tool)}>
          Edit
        </CustomButton>
        <CustomButton variant="danger" onClick={() => onDelete(tool)}>
          Delete
        </CustomButton>
      </div>
    </Card>
  );
};

export default ListingCard;
