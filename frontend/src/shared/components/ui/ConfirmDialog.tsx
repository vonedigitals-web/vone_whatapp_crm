import React from 'react';
import { Modal } from '@/shared/components/ui/Modal';
import { Button } from '@/shared/components/ui/Button';

export interface ConfirmDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  danger?: boolean;
  confirmText?: string;
  cancelText?: string;
}

export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  message,
  danger = false,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
}: ConfirmDialogProps) {
  const footer = (
    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
      <Button variant="secondary" onClick={onCancel} className="w-full sm:w-auto">
        {cancelText}
      </Button>
      <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} className="w-full sm:w-auto">
        {confirmText}
      </Button>
    </div>
  );

  return (
    <Modal open={open} onClose={onCancel} title={title} footer={footer} size="sm">
      <p className="text-sm text-slate-300">{message}</p>
    </Modal>
  );
}

export default ConfirmDialog;
