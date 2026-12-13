import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import {
  CheckIcon,
  DeviceIcon,
  EyeIcon,
  EyeOffIcon,
  PageHeader,
  SectionHeading,
  ShieldIcon,
  SpinnerIcon,
  TrashIcon,
  XIcon,
} from "../components/ui";
import { Field } from "../components/ui/Field";
import { Modal } from "../components/ui/Modal";
import { getMyProfile, updateUsername } from "../features/friends/api";
import type { UserProfile } from "../features/friends/types";
import { authClient } from "../lib/auth";
import { getDeviceDisplayName } from "../utils/userAgent";

interface Session {
  id: string;
  token: string;
  createdAt: Date;
  expiresAt: Date;
  ipAddress?: string | null;
  userAgent?: string | null;
  isCurrent?: boolean;
}

type DefaultView = "dashboard" | "schedule";

const DEFAULT_VIEW_KEY = "rio-tinto-default-view";

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatSessionDate(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return `Hoje às ${date.toLocaleTimeString("pt-PT", {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  }
  if (diffDays === 1) {
    return `Ontem às ${date.toLocaleTimeString("pt-PT", {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  }
  if (diffDays < 7) return `Há ${diffDays} dias`;
  return date.toLocaleDateString("pt-PT");
}

// Perfil: identity, editable name + username, default view, password
// change, active sessions, and the danger zone — same flows, Campo.

export function Profile() {
  const navigate = useNavigate();
  const { user, refreshUser, signOut } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [isEditingName, setIsEditingName] = useState(false);
  const [isSavingName, setIsSavingName] = useState(false);
  const [nameError, setNameError] = useState("");
  const [nameSuccess, setNameSuccess] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [revokeOnPasswordChange, setRevokeOnPasswordChange] = useState(true);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  const [sessions, setSessions] = useState<Session[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(
    null,
  );
  const [isRevokingAll, setIsRevokingAll] = useState(false);

  const [defaultView, setDefaultView] = useState<DefaultView>("dashboard");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [username, setUsername] = useState("");
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [isSavingUsername, setIsSavingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState("");
  const [usernameSuccess, setUsernameSuccess] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(DEFAULT_VIEW_KEY) as DefaultView;
    if (saved) {
      setDefaultView(saved);
    }
  }, []);

  useEffect(() => {
    loadSessions();
    loadProfile();
  }, []);

  async function loadProfile() {
    try {
      const p = await getMyProfile();
      setProfile(p);
      setUsername(p.username);
    } catch (err) {
      console.error("Failed to load profile:", err);
    }
  }

  async function loadSessions() {
    try {
      const { data } = await authClient.getSession();
      const currentToken = data?.session?.token;

      const sessionList = await authClient.listSessions();
      const mapped: Session[] = (sessionList.data ?? []).map((s) => ({
        id: s.id,
        token: s.token,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        isCurrent: s.token === currentToken,
      }));

      mapped.sort((a, b) => {
        if (a.isCurrent) return -1;
        if (b.isCurrent) return 1;
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });

      setSessions(mapped);
    } catch (err) {
      console.error("Failed to load sessions:", err);
    } finally {
      setIsLoadingSessions(false);
    }
  }

  async function handleSaveName() {
    if (!name.trim()) {
      setNameError("O nome não pode estar vazio");
      return;
    }

    setIsSavingName(true);
    setNameError("");
    setNameSuccess(false);

    try {
      const result = await authClient.updateUser({ name: name.trim() });
      if (result.error) {
        setNameError(result.error.message ?? "Erro ao guardar o nome");
      } else {
        setNameSuccess(true);
        setIsEditingName(false);
        await refreshUser();
        setTimeout(() => setNameSuccess(false), 3000);
      }
    } catch {
      setNameError("Erro ao guardar o nome");
    } finally {
      setIsSavingName(false);
    }
  }

  async function handleSaveUsername() {
    const normalized = username.toLowerCase().trim();
    if (!/^[a-z0-9_.]{3,20}$/.test(normalized)) {
      setUsernameError(
        "3-20 caracteres. Apenas letras, números, underscores e pontos",
      );
      return;
    }

    setIsSavingUsername(true);
    setUsernameError("");
    setUsernameSuccess(false);

    try {
      await updateUsername(normalized);
      setUsernameSuccess(true);
      setIsEditingUsername(false);
      const p = await getMyProfile();
      setProfile(p);
      setUsername(p.username);
      setTimeout(() => setUsernameSuccess(false), 3000);
    } catch (e) {
      setUsernameError(
        e instanceof Error ? e.message : "Erro ao guardar username",
      );
    } finally {
      setIsSavingUsername(false);
    }
  }

  async function handleChangePassword() {
    setPasswordError("");

    if (!currentPassword) {
      setPasswordError("Introduz a palavra-passe atual");
      return;
    }
    if (!newPassword) {
      setPasswordError("Introduz a nova palavra-passe");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("A nova palavra-passe deve ter pelo menos 8 caracteres");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("As palavras-passe não coincidem");
      return;
    }

    setIsChangingPassword(true);

    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: revokeOnPasswordChange,
      });

      if (result.error) {
        setPasswordError(
          result.error.message ?? "Erro ao alterar a palavra-passe",
        );
      } else {
        setPasswordSuccess(true);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setTimeout(() => setPasswordSuccess(false), 3000);
      }
    } catch {
      setPasswordError("Erro ao alterar a palavra-passe");
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function handleRevokeSession(token: string) {
    setRevokingSessionId(token);
    try {
      await authClient.revokeSession({ token });
      await loadSessions();
    } catch (err) {
      console.error("Failed to revoke session:", err);
    } finally {
      setRevokingSessionId(null);
    }
  }

  async function handleRevokeOtherSessions() {
    setIsRevokingAll(true);
    try {
      await authClient.revokeOtherSessions();
      await loadSessions();
    } catch (err) {
      console.error("Failed to revoke other sessions:", err);
    } finally {
      setIsRevokingAll(false);
    }
  }

  async function handleDeleteAccount() {
    if (!deletePassword) {
      setDeleteError("Introduz a tua palavra-passe para confirmar");
      return;
    }

    setIsDeleting(true);
    setDeleteError("");

    try {
      const result = await authClient.deleteUser({ password: deletePassword });
      if (result.error) {
        setDeleteError(result.error.message ?? "Erro ao eliminar a conta");
      } else {
        await signOut();
        navigate("/login");
      }
    } catch {
      setDeleteError("Erro ao eliminar a conta");
    } finally {
      setIsDeleting(false);
    }
  }

  function handleDefaultViewChange(view: DefaultView) {
    setDefaultView(view);
    localStorage.setItem(DEFAULT_VIEW_KEY, view);
  }

  if (!user) {
    return null;
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-8 px-5 py-6 sm:px-8 sm:py-8">
      <PageHeader title="Perfil" subtitle="Gere a tua conta e preferências" />

      {/* Identity */}
      <div className="flex items-center gap-4 rounded-md border border-ink/10 bg-cream px-4 py-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-ink/15 bg-field font-mono text-[16px] font-semibold">
          {getInitials(user.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate font-bold tracking-tight">{user.name}</p>
          <p className="truncate text-[13px] text-ink/60">{user.email}</p>
        </div>
      </div>

      {/* Name */}
      <section className="space-y-3">
        <SectionHeading>Nome</SectionHeading>
        <div className="rounded-md border border-ink/10 bg-cream px-4 py-3.5">
          {isEditingName ? (
            <div className="space-y-3">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="O teu nome"
                autoFocus
                className="h-11 w-full rounded-md border border-ink/15 bg-field px-3.5 text-[15px] text-ink outline-none transition-colors duration-150 ease-snap placeholder:text-ink/35 focus:border-court focus:ring-2 focus:ring-optic/70"
              />
              {nameError && (
                <p className="text-[12px] text-alert-text" role="alert">
                  {nameError}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingName(false);
                    setNameError("");
                    setName(user.name);
                  }}
                  className="flex-1 rounded-md border border-ink/15 bg-field py-2 text-[13px] font-medium transition-colors duration-150 ease-snap hover:bg-cream active:scale-[0.98]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveName}
                  disabled={isSavingName}
                  className="flex flex-1 items-center justify-center gap-2 rounded-md bg-court py-2 text-[13px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98] disabled:opacity-60"
                >
                  {isSavingName ? (
                    <>
                      <SpinnerIcon className="h-4 w-4 animate-spin" />A guardar…
                    </>
                  ) : (
                    "Guardar"
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-medium">{user.name}</p>
                {nameSuccess && (
                  <p className="mt-1 flex items-center gap-1 text-[12px] text-court">
                    <CheckIcon className="h-3 w-3" />
                    Nome atualizado
                  </p>
                )}
              </div>
              <button
                onClick={() => setIsEditingName(true)}
                className="shrink-0 font-mono text-[11px] uppercase tracking-[0.1em] text-court transition-colors duration-150 ease-snap hover:text-court-deep"
                type="button"
              >
                Editar
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Username */}
      <section className="space-y-3">
        <SectionHeading>Username</SectionHeading>
        <div className="rounded-md border border-ink/10 bg-cream px-4 py-3.5">
          {isEditingUsername ? (
            <div className="space-y-3">
              <div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username"
                  autoFocus
                  className="h-11 w-full rounded-md border border-ink/15 bg-field px-3.5 font-mono text-[15px] text-ink outline-none transition-colors duration-150 ease-snap placeholder:text-ink/35 focus:border-court focus:ring-2 focus:ring-optic/70"
                />
                <p className="mt-1.5 text-[12px] text-ink/50">
                  3-20 caracteres. Apenas letras, números, underscores e pontos.
                </p>
              </div>
              {usernameError && (
                <p className="text-[12px] text-alert-text" role="alert">
                  {usernameError}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingUsername(false);
                    setUsernameError("");
                    setUsername(profile?.username ?? "");
                  }}
                  className="flex-1 rounded-md border border-ink/15 bg-field py-2 text-[13px] font-medium transition-colors duration-150 ease-snap hover:bg-cream active:scale-[0.98]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveUsername}
                  disabled={isSavingUsername}
                  className="flex flex-1 items-center justify-center gap-2 rounded-md bg-court py-2 text-[13px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98] disabled:opacity-60"
                >
                  {isSavingUsername ? (
                    <>
                      <SpinnerIcon className="h-4 w-4 animate-spin" />A guardar…
                    </>
                  ) : (
                    "Guardar"
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                {profile ? (
                  <p className="truncate font-mono text-[14px] font-medium">
                    @{profile.username}
                  </p>
                ) : (
                  <div
                    className="campo-skeleton h-4 w-28 rounded-sm"
                    aria-hidden="true"
                  />
                )}
                {usernameSuccess && (
                  <p className="mt-1 flex items-center gap-1 text-[12px] text-court">
                    <CheckIcon className="h-3 w-3" />
                    Username atualizado
                  </p>
                )}
              </div>
              <button
                onClick={() => setIsEditingUsername(true)}
                className="shrink-0 font-mono text-[11px] uppercase tracking-[0.1em] text-court transition-colors duration-150 ease-snap hover:text-court-deep"
                type="button"
              >
                Editar
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Preferences */}
      <section className="space-y-3">
        <SectionHeading>Preferências</SectionHeading>
        <div className="rounded-md border border-ink/10 bg-cream px-4 py-3.5">
          <p className="mb-3 text-[13px] text-ink/60">
            Página inicial após iniciar sessão
          </p>
          <div
            className="inline-flex overflow-hidden rounded-md border border-ink/15 bg-field"
            role="tablist"
            aria-label="Página inicial"
          >
            {(
              [
                { id: "dashboard", label: "Dashboard" },
                { id: "schedule", label: "Campos" },
              ] as const
            ).map((view) => (
              <button
                key={view.id}
                type="button"
                role="tab"
                aria-selected={defaultView === view.id}
                onClick={() => handleDefaultViewChange(view.id)}
                className={`px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors duration-150 ease-snap active:scale-[0.98] ${
                  defaultView === view.id
                    ? "bg-court text-cream"
                    : "text-ink/60 hover:bg-ink/5 hover:text-ink"
                }`}
              >
                {view.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Change password */}
      <section className="space-y-3">
        <SectionHeading>Alterar palavra-passe</SectionHeading>
        <div className="space-y-4 rounded-md border border-ink/10 bg-cream px-4 py-4">
          <div className="relative">
            <Field
              id="current-password"
              label="Palavra-passe atual"
              type={showCurrentPassword ? "text" : "password"}
              placeholder="••••••••"
              value={currentPassword}
              onChange={setCurrentPassword}
            />
            <button
              type="button"
              onClick={() => setShowCurrentPassword(!showCurrentPassword)}
              className="absolute top-[30px] right-2 flex h-8 w-8 items-center justify-center rounded text-ink/50 transition-colors duration-150 ease-snap hover:text-ink"
              aria-label={
                showCurrentPassword
                  ? "Esconder palavra-passe"
                  : "Mostrar palavra-passe"
              }
            >
              {showCurrentPassword ? (
                <EyeOffIcon className="h-4 w-4" />
              ) : (
                <EyeIcon className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="relative">
            <Field
              id="new-password"
              label="Nova palavra-passe"
              type={showNewPassword ? "text" : "password"}
              placeholder="Mínimo 8 caracteres"
              value={newPassword}
              onChange={setNewPassword}
            />
            <button
              type="button"
              onClick={() => setShowNewPassword(!showNewPassword)}
              className="absolute top-[30px] right-2 flex h-8 w-8 items-center justify-center rounded text-ink/50 transition-colors duration-150 ease-snap hover:text-ink"
              aria-label={
                showNewPassword
                  ? "Esconder palavra-passe"
                  : "Mostrar palavra-passe"
              }
            >
              {showNewPassword ? (
                <EyeOffIcon className="h-4 w-4" />
              ) : (
                <EyeIcon className="h-4 w-4" />
              )}
            </button>
          </div>

          <Field
            id="confirm-password"
            label="Confirmar nova palavra-passe"
            type="password"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={setConfirmPassword}
          />

          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={revokeOnPasswordChange}
              onChange={(e) => setRevokeOnPasswordChange(e.target.checked)}
              className="h-4 w-4 rounded-sm accent-[var(--color-court)]"
            />
            <span className="text-[13px]">
              Terminar todas as outras sessões
            </span>
          </label>

          {passwordError && (
            <p className="text-[12px] text-alert-text" role="alert">
              {passwordError}
            </p>
          )}
          {passwordSuccess && (
            <p className="flex items-center gap-1 text-[12px] text-court">
              <CheckIcon className="h-3 w-3" />
              Palavra-passe alterada com sucesso
            </p>
          )}

          <button
            type="button"
            onClick={handleChangePassword}
            disabled={isChangingPassword}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-court py-2.5 text-[14px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98] disabled:opacity-60"
          >
            {isChangingPassword ? (
              <>
                <SpinnerIcon className="h-4 w-4 animate-spin" />A alterar…
              </>
            ) : (
              "Alterar palavra-passe"
            )}
          </button>
        </div>
      </section>

      {/* Sessions */}
      <section className="space-y-3">
        <SectionHeading
          action={
            sessions.length > 1 ? (
              <button
                onClick={handleRevokeOtherSessions}
                disabled={isRevokingAll}
                className="font-mono text-[11px] uppercase tracking-[0.1em] text-alert-text transition-colors duration-150 ease-snap hover:opacity-80 disabled:opacity-50"
                type="button"
              >
                {isRevokingAll ? "A terminar…" : "Terminar outras"}
              </button>
            ) : undefined
          }
        >
          Sessões ativas
        </SectionHeading>

        <div className="overflow-hidden rounded-md border border-ink/10 bg-cream">
          {isLoadingSessions ? (
            <div className="space-y-3 px-4 py-4">
              {[1, 2].map((i) => (
                <div key={i} className="campo-skeleton h-12 rounded-sm" />
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <DeviceIcon className="mx-auto mb-2 h-6 w-6 text-ink/30" />
              <p className="text-[13px] text-ink/50">Nenhuma sessão ativa</p>
            </div>
          ) : (
            <div className="divide-y divide-ink/10">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-ink/10 bg-field">
                      <DeviceIcon className="h-4 w-4 text-ink/50" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-[13px] font-medium">
                          {session.userAgent
                            ? getDeviceDisplayName(session.userAgent)
                            : "Dispositivo desconhecido"}
                        </p>
                        {session.isCurrent && (
                          <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] text-court">
                            Atual
                          </span>
                        )}
                      </div>
                      <p className="truncate font-mono text-[11px] text-ink/45">
                        {formatSessionDate(session.createdAt)}
                        {session.ipAddress && ` · ${session.ipAddress}`}
                      </p>
                    </div>
                  </div>
                  {!session.isCurrent && (
                    <button
                      onClick={() => handleRevokeSession(session.token)}
                      disabled={revokingSessionId === session.token}
                      className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] text-ink/50 transition-colors duration-150 ease-snap hover:text-alert-text disabled:opacity-50"
                      type="button"
                    >
                      {revokingSessionId === session.token ? (
                        <SpinnerIcon className="h-4 w-4 animate-spin" />
                      ) : (
                        "Terminar"
                      )}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Danger zone */}
      <section className="space-y-3">
        <SectionHeading>
          <span className="flex items-center gap-2 text-alert-text">
            <ShieldIcon className="h-3.5 w-3.5" />
            Zona de perigo
          </span>
        </SectionHeading>
        <div className="flex items-center justify-between gap-3 rounded-md border border-alert-text/20 bg-alert-surface px-4 py-3.5">
          <div className="min-w-0">
            <p className="text-[14px] font-medium">Eliminar conta</p>
            <p className="mt-0.5 text-[12px] text-ink/50">
              Esta ação é irreversível. Todos os dados serão eliminados.
            </p>
          </div>
          <button
            onClick={() => setShowDeleteModal(true)}
            className="flex shrink-0 items-center gap-2 rounded-md border border-alert-text/30 bg-field px-4 py-2 text-[13px] font-medium text-alert-text transition-colors duration-150 ease-snap hover:bg-cream active:scale-[0.98]"
            type="button"
          >
            <TrashIcon className="h-4 w-4" />
            Eliminar
          </button>
        </div>
      </section>

      {/* Delete account modal */}
      {showDeleteModal && (
        <Modal
          title="Eliminar conta"
          onClose={() => {
            setShowDeleteModal(false);
            setDeletePassword("");
            setDeleteError("");
          }}
          locked={isDeleting}
        >
          <p className="text-[13px] leading-relaxed text-ink/70">
            Para confirmar, introduz a tua palavra-passe.
          </p>

          <input
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="Palavra-passe"
            className="h-11 w-full rounded-md border border-ink/15 bg-field px-3.5 text-[15px] text-ink outline-none transition-colors duration-150 ease-snap placeholder:text-ink/35 focus:border-alert-text focus:ring-2 focus:ring-alert-text/30"
          />

          {deleteError && (
            <p
              className="flex items-center gap-1.5 text-[12px] text-alert-text"
              role="alert"
            >
              <XIcon className="h-3.5 w-3.5" />
              {deleteError}
            </p>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setShowDeleteModal(false);
                setDeletePassword("");
                setDeleteError("");
              }}
              disabled={isDeleting}
              className="flex-1 rounded-md border border-ink/15 bg-field py-2.5 text-[14px] font-medium transition-colors duration-150 ease-snap hover:bg-cream disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleDeleteAccount}
              disabled={isDeleting}
              className="flex flex-1 items-center justify-center gap-2 rounded-md bg-alert-text py-2.5 text-[14px] font-semibold text-cream transition-[transform,opacity] duration-150 ease-snap active:scale-[0.98] disabled:opacity-60"
            >
              {isDeleting ? (
                <>
                  <SpinnerIcon className="h-4 w-4 animate-spin" />A eliminar…
                </>
              ) : (
                "Eliminar conta"
              )}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
