"use client";

import { LIMITS } from "@convex/lib/constants";
import CustomButton from "@/components/custom-button";
import ErrorText from "@/components/error-text";
import Modal from "@/components/modal";
import { formatRange } from "@/lib/format";
import { inputClass } from "@/lib/utils";
import type {
  IBorrowDialogProps,
  IBorrowTarget,
} from "../../browse-tools.interface";
import useBorrowForm from "./use-borrow-form";

const BorrowForm = ({
  tool,
  onClose,
  onDone,
}: {
  tool: IBorrowTarget;
  onClose: () => void;
  onDone: () => void;
}) => {
  const {
    today,
    startDate,
    endDate,
    note,
    busy,
    error,
    onStartChange,
    setEndDate,
    setNote,
    onSubmit,
  } = useBorrowForm(tool, onDone);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-sm text-muted">
        {tool.ownerName} will get a notification and can approve or decline. Up
        to {LIMITS.maxLoanDays} days.
      </p>
      {tool.booked.length > 0 && (
        <div className="rounded-lg bg-amber-soft px-3 py-2 text-sm">
          <p className="font-medium">Already booked</p>
          <ul className="text-muted">
            {tool.booked.map((b) => (
              <li key={b.startDate}>{formatRange(b.startDate, b.endDate)}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1 text-sm">
          <span className="font-medium">From</span>
          <input
            type="date"
            className={inputClass}
            min={today}
            value={startDate}
            onChange={(e) => onStartChange(e.target.value)}
            required
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Until (inclusive)</span>
          <input
            type="date"
            className={inputClass}
            min={startDate}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
          />
        </label>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Note for the owner (optional)</span>
        <input
          className={inputClass}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={LIMITS.note}
          placeholder="e.g. Putting up shelves this weekend"
        />
      </label>
      <ErrorText>{error}</ErrorText>
      <div className="flex justify-end gap-2">
        <CustomButton variant="secondary" onClick={onClose}>
          Cancel
        </CustomButton>
        <CustomButton type="submit" disabled={busy}>
          {busy ? "Sending..." : "Send request"}
        </CustomButton>
      </div>
    </form>
  );
};

const BorrowDialog = (props: IBorrowDialogProps) => {
  const { tool, onClose, onRequested } = props;
  return (
    <Modal
      open={tool !== null}
      onClose={onClose}
      title={tool ? `Borrow: ${tool.name}` : ""}
    >
      {tool && (
        <BorrowForm
          key={tool._id}
          tool={tool}
          onClose={onClose}
          onDone={() => {
            onRequested(tool.name);
            onClose();
          }}
        />
      )}
    </Modal>
  );
};

export default BorrowDialog;
