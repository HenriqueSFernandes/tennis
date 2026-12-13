import { useEffect, useState } from "react";
import { Field } from "./ui/Field";
import { Modal } from "./ui/Modal";
import type { AccountSummary, UpdateAccountRequest } from "../types";

interface EditAccountModalProps {
  account: AccountSummary;
  onSave: (id: string, data: UpdateAccountRequest) => Promise<void>;
  onCancel: () => void;
  saving: boolean;
}

export function EditAccountModal({
  account,
  onSave,
  onCancel,
  saving,
}: EditAccountModalProps) {
  const [form, setForm] = useState({
    displayName: account.displayName,
    phone: account.phone,
  });
  const [formErrors, setFormErrors] = useState<
    Partial<Record<keyof UpdateAccountRequest, string>>
  >({});
  const [touched, setTouched] = useState<
    Partial<Record<keyof UpdateAccountRequest, boolean>>
  >({});

  useEffect(() => {
    setForm({ displayName: account.displayName, phone: account.phone });
    setFormErrors({});
    setTouched({});
  }, [account]);

  function validateField(
    field: keyof UpdateAccountRequest,
    value: string,
  ): string | undefined {
    switch (field) {
      case "displayName":
        return value.length < 2
          ? "Nome deve ter pelo menos 2 caracteres"
          : undefined;
      case "phone":
        if (!value) return "Telemóvel é obrigatório";
        if (!/^\d{9}$/.test(value)) return "Telemóvel deve ter 9 dígitos";
        return undefined;
      default:
        return undefined;
    }
  }

  function handleFieldChange(field: keyof UpdateAccountRequest, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    if (touched[field]) {
      setFormErrors((e) => ({ ...e, [field]: validateField(field, value) }));
    }
  }

  function handleFieldBlur(field: keyof UpdateAccountRequest) {
    setTouched((t) => ({ ...t, [field]: true }));
    setFormErrors((e) => ({
      ...e,
      [field]: validateField(field, form[field]),
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched({ displayName: true, phone: true });

    const errors: Partial<Record<keyof UpdateAccountRequest, string>> = {};
    (Object.keys(form) as Array<keyof UpdateAccountRequest>).forEach((key) => {
      const error = validateField(key, form[key]);
      if (error) errors[key] = error;
    });
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    await onSave(account.id, form);
  }

  const isFormValid =
    form.displayName.length >= 2 && /^\d{9}$/.test(form.phone);

  return (
    <Modal title="Editar conta" onClose={onCancel} locked={saving}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          id="edit-display-name"
          label="Nome de apresentação"
          placeholder="Ex: João Silva"
          value={form.displayName}
          onChange={(v) => handleFieldChange("displayName", v)}
          onBlur={() => handleFieldBlur("displayName")}
          error={touched.displayName ? formErrors.displayName : undefined}
          required
        />

        <Field
          id="edit-phone"
          label="Telemóvel"
          placeholder="912345678"
          type="tel"
          value={form.phone}
          onChange={(v) => handleFieldChange("phone", v.replace(/\D/g, ""))}
          onBlur={() => handleFieldBlur("phone")}
          error={touched.phone ? formErrors.phone : undefined}
          maxLength={9}
          required
        />

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="flex-1 rounded-md border border-ink/15 bg-field py-2.5 text-[14px] font-medium transition-[transform,background-color] duration-150 ease-snap hover:bg-cream active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving || !isFormValid}
            className="flex-1 rounded-md bg-court py-2.5 text-[14px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "A guardar…" : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
