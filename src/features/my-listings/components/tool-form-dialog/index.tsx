"use client";

import {
  CATEGORIES,
  CONDITIONS,
  LIMITS,
  type Category,
  type Condition,
} from "@convex/lib/constants";
import CustomButton from "@/components/custom-button";
import ErrorText from "@/components/error-text";
import Modal from "@/components/modal";
import { inputClass } from "@/lib/utils";
import { EMPTY_DRAFT } from "../../my-listings.data";
import type {
  IToolDraft,
  IToolFormDialogProps,
} from "../../my-listings.interface";
import useToolForm from "./use-tool-form";

const ToolForm = ({
  initial,
  onDone,
}: {
  initial: IToolDraft;
  onDone: () => void;
}) => {
  const { draft, setField, busy, error, onSubmit } = useToolForm(
    initial,
    onDone,
  );

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Name</span>
        <input
          className={inputClass}
          value={draft.name}
          onChange={(e) => setField("name", e.target.value)}
          required
          minLength={2}
          maxLength={LIMITS.toolName}
          placeholder="e.g. Cordless drill"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Category</span>
          <select
            className={inputClass}
            value={draft.category}
            onChange={(e) => setField("category", e.target.value as Category)}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Condition</span>
          <select
            className={inputClass}
            value={draft.condition}
            onChange={(e) => setField("condition", e.target.value as Condition)}
          >
            {CONDITIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Short description</span>
        <textarea
          className={inputClass}
          rows={3}
          value={draft.description}
          onChange={(e) => setField("description", e.target.value)}
          maxLength={LIMITS.description}
          placeholder="What's included, anything borrowers should know"
        />
      </label>
      <ErrorText>{error}</ErrorText>
      <div className="flex justify-end gap-2">
        <CustomButton variant="secondary" onClick={onDone}>
          Cancel
        </CustomButton>
        <CustomButton type="submit" disabled={busy}>
          {busy ? "Saving..." : draft._id ? "Save changes" : "List tool"}
        </CustomButton>
      </div>
    </form>
  );
};

/** Create a listing, or edit one when `initial` has an _id. */
const ToolFormDialog = (props: IToolFormDialogProps) => {
  const { open, onClose, initial } = props;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial?._id ? "Edit listing" : "List a tool"}
    >
      {/* Keyed so the form resets each time it opens. */}
      {open && (
        <ToolForm
          key={initial?._id ?? "new"}
          initial={initial ?? EMPTY_DRAFT}
          onDone={onClose}
        />
      )}
    </Modal>
  );
};

export default ToolFormDialog;
