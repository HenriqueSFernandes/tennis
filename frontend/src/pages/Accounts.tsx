import { useState } from "react";
import { AccountCard } from "../components/AccountCard";
import { EditAccountModal } from "../components/EditAccountModal";
import {
  AccountCardSkeleton,
  CheckIcon,
  EmptyState,
  ErrorAlert,
  ExternalLinkIcon,
  InfoIcon,
  PageHeader,
  PlusIcon,
  SpinnerIcon,
  UsersIcon,
  XIcon,
} from "../components/ui";
import { Field } from "../components/ui/Field";
import { useAccounts } from "../features/accounts/hooks";
import { useFormValidation } from "../hooks";
import type { AccountSummary, AddAccountRequest } from "../types";

// Contas: the ledger of linked riotinto.pt accounts — rows with edit and
// remove, the add form folds open in place, credentials validated the
// same as before.

const initialForm: AddAccountRequest = {
  username: "",
  password: "",
  displayName: "",
  phone: "",
};

export function Accounts() {
  const {
    accounts,
    isPending: loading,
    error: queryError,
    addAccount,
    deleteAccount,
    updateAccount,
  } = useAccounts();
  const [actionError, setActionError] = useState("");
  const error = actionError || queryError;
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingAccount, setEditingAccount] = useState<AccountSummary | null>(
    null,
  );
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    values,
    touched,
    errors,
    handleChange,
    handleBlur,
    validateAll,
    reset,
    setTouched,
  } = useFormValidation<AddAccountRequest>({
    initialValues: initialForm,
    rules: [
      {
        field: "displayName",
        validate: (v) =>
          v.length < 2 ? "Nome deve ter pelo menos 2 characters" : undefined,
      },
      {
        field: "username",
        validate: (v) =>
          v.length < 3
            ? "Username deve ter pelo menos 3 characters"
            : undefined,
      },
      {
        field: "password",
        validate: (v) =>
          v.length < 4
            ? "Password deve ter pelo menos 4 characters"
            : undefined,
      },
      {
        field: "phone",
        validate: (v) => {
          if (!v) return "Telemóvel é obrigatório";
          if (!/^\d{9}$/.test(v)) return "Telemóvel deve ter 9 dígitos";
          return undefined;
        },
      },
    ],
  });

  async function handleDelete(id: string) {
    if (!confirm("Tem a certeza que deseja remover esta conta?")) return;
    setActionError("");
    setDeletingId(id);
    try {
      await deleteAccount(id);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Erro ao remover conta");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSaveEdit(
    id: string,
    data: { displayName: string; phone: string },
  ) {
    setActionError("");
    setSavingId(id);
    try {
      await updateAccount(id, data);
      setEditingAccount(null);
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Erro ao guardar alterações",
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setTouched({
      displayName: true,
      username: true,
      password: true,
      phone: true,
    });

    if (!validateAll()) return;

    setSubmitting(true);
    setActionError("");
    try {
      await addAccount(values);
      setShowForm(false);
      reset();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Erro ao adicionar conta",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const stringValues = values as AddAccountRequest;
  const isFormValid =
    stringValues.displayName.length >= 2 &&
    stringValues.username.length >= 3 &&
    stringValues.password.length >= 4 &&
    /^\d{9}$/.test(stringValues.phone);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-5 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Contas"
        subtitle={
          accounts.length > 0
            ? `${accounts.length} conta${accounts.length !== 1 ? "s" : ""} configurada${accounts.length !== 1 ? "s" : ""}`
            : "Gerir contas riotinto.pt"
        }
        actions={
          <button
            onClick={() => setShowForm((v) => !v)}
            type="button"
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-[14px] font-semibold transition-[transform,background-color] duration-150 ease-snap active:scale-[0.98] ${
              showForm
                ? "border border-ink/15 bg-cream text-ink hover:bg-field"
                : "bg-court text-cream hover:bg-court-deep"
            }`}
          >
            {showForm ? (
              <>
                <XIcon className="h-4 w-4" />
                Cancelar
              </>
            ) : (
              <>
                <PlusIcon className="h-4 w-4" />
                Adicionar
              </>
            )}
          </button>
        }
      />

      {error && <ErrorAlert message={error} />}

      {/* Add account form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="entrance space-y-5 rounded-md border border-ink/10 bg-cream p-5 sm:p-6"
        >
          <div className="flex items-center gap-3 border-b border-ink/10 pb-4">
            <div>
              <h2 className="font-bold tracking-tight">
                Nova conta riotinto.pt
              </h2>
              <p className="mt-0.5 text-[13px] text-ink/60">
                Preenche os dados da conta
              </p>
            </div>
          </div>

          <div className="rounded-md border border-court/25 bg-court/10 px-4 py-3 text-[13px] leading-relaxed text-ink/75">
            <p className="flex items-start gap-2.5">
              <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-court" />
              <span>
                Para adicionares uma conta, precisas de ter uma conta válida no
                site riotinto.pt. Se ainda não tiveres uma, podes{" "}
                <a
                  href="https://www.riotinto.pt/area-reservada?view=registration"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-court underline decoration-court/40 underline-offset-2 hover:decoration-court"
                >
                  criar uma nova conta aqui
                  <ExternalLinkIcon className="ml-1 inline h-3 w-3" />
                </a>
                .
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              id="new-display-name"
              label="Nome de apresentação"
              placeholder="Ex: João Silva"
              value={stringValues.displayName}
              onChange={(v) => handleChange("displayName", v)}
              onBlur={() => handleBlur("displayName")}
              error={touched.displayName ? errors.displayName : undefined}
              required
            />
            <Field
              id="new-phone"
              label="Telemóvel"
              placeholder="912345678"
              type="tel"
              value={stringValues.phone}
              onChange={(v) => handleChange("phone", v.replace(/\D/g, ""))}
              onBlur={() => handleBlur("phone")}
              error={touched.phone ? errors.phone : undefined}
              maxLength={9}
              required
            />
          </div>

          <Field
            id="new-username"
            label="Username riotinto.pt"
            placeholder="username"
            value={stringValues.username}
            onChange={(v) => handleChange("username", v)}
            onBlur={() => handleBlur("username")}
            error={touched.username ? errors.username : undefined}
            required
          />

          <Field
            id="new-password"
            label="Palavra-passe riotinto.pt"
            placeholder="••••••••"
            type="password"
            value={stringValues.password}
            onChange={(v) => handleChange("password", v)}
            onBlur={() => handleBlur("password")}
            error={touched.password ? errors.password : undefined}
            required
          />

          <button
            type="submit"
            disabled={submitting || !isFormValid}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-court py-2.5 text-[14px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <SpinnerIcon className="h-4 w-4 animate-spin" />A guardar…
              </>
            ) : (
              <>
                <CheckIcon className="h-4 w-4" />
                Guardar conta
              </>
            )}
          </button>
        </form>
      )}

      {/* Account list */}
      {loading ? (
        <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
          {[1, 2, 3].map((i) => (
            <AccountCardSkeleton key={i} />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <EmptyState
          icon={<UsersIcon className="h-5 w-5" />}
          title="Nenhuma conta adicionada"
          description="Adiciona as contas riotinto.pt que queres gerir."
          action={
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 rounded-md bg-court px-4 py-2.5 text-[14px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98]"
            >
              <PlusIcon className="h-4 w-4" />
              Adicionar conta
            </button>
          }
        />
      ) : (
        <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
          {accounts.map((acc) => (
            <AccountCard
              key={acc.id}
              account={acc}
              onDelete={handleDelete}
              onEdit={setEditingAccount}
              deleting={deletingId === acc.id}
            />
          ))}
        </div>
      )}

      {editingAccount && (
        <EditAccountModal
          account={editingAccount}
          onSave={handleSaveEdit}
          onCancel={() => setEditingAccount(null)}
          saving={savingId === editingAccount.id}
        />
      )}
    </div>
  );
}
