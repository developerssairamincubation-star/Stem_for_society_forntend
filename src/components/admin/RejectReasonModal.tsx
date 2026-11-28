import { Button, Modal, Text, Textarea } from "@mantine/core";
import { useState } from "react";

export const REJECT_REASON_MAX_LENGTH = 500;

type Props = {
  opened: boolean;
  onClose: () => void;
  /** Called with the trimmed reason, or undefined when it was left blank. */
  onConfirm: (reason?: string) => void;
  loading?: boolean;
  title: string;
  /** Short line under the title explaining what rejecting does. */
  description?: string;
  confirmLabel?: string;
};

/**
 * Asks for an optional reason before rejecting a partner or a course. The
 * reason is shown to the admin team on the record afterwards.
 */
export default function RejectReasonModal({
  opened,
  onClose,
  onConfirm,
  loading = false,
  title,
  description,
  confirmLabel = "Reject",
}: Props) {
  return (
    <Modal
      centered
      opened={opened}
      onClose={() => {
        if (!loading) onClose();
      }}
      title={
        <Text fw={600} size="lg">
          {title}
        </Text>
      }
    >
      {/* Mantine unmounts modal content when closed, so the reason resets each time. */}
      <RejectReasonForm
        onCancel={onClose}
        onConfirm={onConfirm}
        loading={loading}
        description={description}
        confirmLabel={confirmLabel}
      />
    </Modal>
  );
}

function RejectReasonForm({
  onCancel,
  onConfirm,
  loading,
  description,
  confirmLabel,
}: {
  onCancel: () => void;
  onConfirm: (reason?: string) => void;
  loading: boolean;
  description?: string;
  confirmLabel: string;
}) {
  const [reason, setReason] = useState("");

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const trimmed = reason.trim();
        onConfirm(trimmed ? trimmed : undefined);
      }}
    >
      {description && (
        <Text size="sm" c="dimmed">
          {description}
        </Text>
      )}
      <Textarea
        label="Reason (optional)"
        placeholder="Explain why this is being rejected"
        value={reason}
        onChange={(e) =>
          setReason(e.currentTarget.value.slice(0, REJECT_REASON_MAX_LENGTH))
        }
        maxLength={REJECT_REASON_MAX_LENGTH}
        autosize
        minRows={3}
        maxRows={8}
        radius="md"
        description={`${reason.length}/${REJECT_REASON_MAX_LENGTH} characters`}
        data-autofocus
      />
      <div className="flex justify-end gap-2">
        <Button
          variant="default"
          radius="md"
          onClick={onCancel}
          disabled={loading}
        >
          Cancel
        </Button>
        <Button type="submit" color="red" radius="md" loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </form>
  );
}
