import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  EmptyState,
  ErrorAlert,
  PageHeader,
  RefreshIcon,
  SearchIcon,
  SectionHeading,
  UsersIcon,
  XIcon,
} from "../components/ui";
import {
  acceptFriendRequest,
  getFriends,
  getIncomingRequests,
  getMyProfile,
  getOutgoingRequests,
  rejectFriendRequest,
  removeFriend,
  searchFriends,
  sendFriendRequest,
  updatePrivacy,
} from "../features/friends/api";
import type {
  FriendRequest,
  FriendSearchResult,
  Friendship,
  UserProfile,
} from "../features/friends/types";

// Amigos: privacy switch, username search, pending/sent requests and the
// friend ledger — same flows, Campo rows.

export function Friends() {
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequest[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendRequest[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FriendSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [f, incoming, outgoing, p] = await Promise.all([
        getFriends(),
        getIncomingRequests(),
        getOutgoingRequests(),
        getMyProfile(),
      ]);
      setFriends(f);
      setIncomingRequests(incoming);
      setOutgoingRequests(outgoing);
      setProfile(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao carregar dados");
    } finally {
      setLoading(false);
    }
  }

  const mountedRef = useRef(false);

  useEffect(() => {
    if (mountedRef.current) return;
    mountedRef.current = true;
    loadData();
  }, []);

  const handleSearch = async () => {
    if (searchQuery.length < 2) return;
    setSearching(true);
    setError("");
    try {
      setSearchResults(await searchFriends(searchQuery));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro na pesquisa");
    } finally {
      setSearching(false);
    }
  };

  const handleSendRequest = async (username: string) => {
    setError("");
    try {
      await sendFriendRequest(username);
      setSearchResults([]);
      setSearchQuery("");
      setOutgoingRequests(await getOutgoingRequests());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao enviar pedido");
    }
  };

  const handleAccept = async (requestId: string) => {
    setError("");
    try {
      await acceptFriendRequest(requestId);
      const [f, incoming, outgoing] = await Promise.all([
        getFriends(),
        getIncomingRequests(),
        getOutgoingRequests(),
      ]);
      setFriends(f);
      setIncomingRequests(incoming);
      setOutgoingRequests(outgoing);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao aceitar pedido");
    }
  };

  const handleReject = async (requestId: string) => {
    setError("");
    try {
      await rejectFriendRequest(requestId);
      setIncomingRequests(await getIncomingRequests());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao rejeitar pedido");
    }
  };

  const handleRemove = async (friendId: string) => {
    setError("");
    try {
      await removeFriend(friendId);
      setFriends(await getFriends());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao remover amigo");
    }
  };

  const handlePrivacyToggle = async (value: boolean) => {
    setError("");
    try {
      await updatePrivacy(value);
      setProfile(await getMyProfile());
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Erro ao atualizar privacidade",
      );
    }
  };

  const showBookings = profile?.showBookingsToFriends ?? false;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-8 px-5 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Amigos"
        subtitle={
          loading
            ? "A carregar…"
            : `${friends.length} ${friends.length !== 1 ? "amigos" : "amigo"}`
        }
        actions={
          <button
            onClick={loadData}
            disabled={loading}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-ink/15 bg-cream text-ink/60 transition-[transform,background-color,color] duration-150 ease-snap hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-40"
            title="Atualizar"
            type="button"
          >
            <RefreshIcon
              className={`h-4.5 w-4.5 ${loading ? "animate-spin" : ""}`}
            />
          </button>
        }
      />

      {error && <ErrorAlert message={error} />}

      {/* Privacy */}
      <section className="space-y-3">
        <SectionHeading>Privacidade</SectionHeading>
        <div className="flex items-center justify-between gap-3 rounded-md border border-ink/10 bg-cream px-4 py-3.5">
          <span className="text-[14px]">
            Mostrar as minhas reservas aos amigos
          </span>
          {!profile ? (
            <div
              className="campo-skeleton h-5 w-9 shrink-0 rounded-full"
              aria-hidden="true"
            />
          ) : (
            <button
              onClick={() => handlePrivacyToggle(!showBookings)}
              className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200 ease-snap ${
                showBookings ? "bg-court" : "bg-ink/15"
              }`}
              role="switch"
              aria-checked={showBookings}
              aria-label="Mostrar as minhas reservas aos amigos"
              type="button"
            >
              <span
                className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full border border-ink/10 bg-field transition-transform duration-200 ease-snap ${
                  showBookings ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          )}
        </div>
      </section>

      {/* Add friend */}
      <section className="space-y-3">
        <SectionHeading>Adicionar amigo</SectionHeading>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <SearchIcon className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="Pesquisar por username…"
              className="h-11 w-full rounded-md border border-ink/15 bg-field pr-4 pl-10 text-[15px] text-ink outline-none transition-colors duration-150 ease-snap placeholder:text-ink/35 focus:border-court focus:ring-2 focus:ring-optic/70"
            />
          </div>
          <button
            onClick={handleSearch}
            disabled={searching || searchQuery.length < 2}
            className="rounded-md bg-court px-4 text-[14px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
          >
            {searching ? "…" : "Pesquisar"}
          </button>
        </div>

        {searching && (
          <div
            className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream"
            aria-hidden="true"
          >
            {[1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3.5">
                <div className="flex-1 space-y-2">
                  <div className="campo-skeleton h-3.5 w-1/3 rounded-sm" />
                  <div className="campo-skeleton h-3 w-1/4 rounded-sm" />
                </div>
                <div className="campo-skeleton h-6 w-20 rounded-sm" />
              </div>
            ))}
          </div>
        )}

        {searchResults.length > 0 && (
          <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
            {searchResults.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">
                    {user.displayName}
                  </p>
                  <p className="truncate font-mono text-[11px] text-ink/50">
                    @{user.username}
                  </p>
                </div>
                <button
                  onClick={() => handleSendRequest(user.username)}
                  className="shrink-0 rounded-sm border border-court/30 bg-court/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-court transition-colors duration-150 ease-snap hover:bg-court/20 active:scale-[0.97]"
                  type="button"
                >
                  Adicionar
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Incoming requests */}
      {loading && (
        <section className="space-y-3" aria-hidden="true">
          <SectionHeading>Pedidos pendentes</SectionHeading>
          <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between px-4 py-3.5"
              >
                <div className="campo-skeleton h-3.5 w-32 rounded-sm" />
                <div className="flex gap-2">
                  <div className="campo-skeleton h-6 w-16 rounded-sm" />
                  <div className="campo-skeleton h-6 w-16 rounded-sm" />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {incomingRequests.length > 0 && (
        <section className="space-y-3">
          <SectionHeading>Pedidos pendentes</SectionHeading>
          <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
            {incomingRequests.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <p className="min-w-0 truncate font-mono text-[13px]">
                  @{req.sender?.username}
                </p>
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => handleAccept(req.id)}
                    className="rounded-sm border border-court/30 bg-court/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-court transition-colors duration-150 ease-snap hover:bg-court/20 active:scale-[0.97]"
                    type="button"
                  >
                    Aceitar
                  </button>
                  <button
                    onClick={() => handleReject(req.id)}
                    className="rounded-sm border border-ink/15 bg-field px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/60 transition-colors duration-150 ease-snap hover:bg-cream active:scale-[0.97]"
                    type="button"
                  >
                    Rejeitar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Outgoing requests */}
      {loading && (
        <section className="space-y-3" aria-hidden="true">
          <SectionHeading>Pedidos enviados</SectionHeading>
          <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
            <div className="flex items-center justify-between px-4 py-3.5">
              <div className="campo-skeleton h-3.5 w-32 rounded-sm" />
              <div className="campo-skeleton h-3 w-16 rounded-sm" />
            </div>
          </div>
        </section>
      )}

      {outgoingRequests.length > 0 && (
        <section className="space-y-3">
          <SectionHeading>Pedidos enviados</SectionHeading>
          <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
            {outgoingRequests.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <p className="min-w-0 truncate font-mono text-[13px]">
                  @{req.receiver?.username}
                </p>
                <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/40">
                  Pendente
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Friends ledger */}
      <section className="space-y-3">
        <SectionHeading>Os teus amigos</SectionHeading>

        {loading ? (
          <div
            className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream"
            aria-hidden="true"
          >
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3.5">
                <div className="campo-skeleton h-9 w-9 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="campo-skeleton h-3.5 w-1/3 rounded-sm" />
                  <div className="campo-skeleton h-3 w-1/4 rounded-sm" />
                </div>
                <div className="campo-skeleton h-6 w-20 rounded-sm" />
              </div>
            ))}
          </div>
        ) : friends.length === 0 ? (
          <EmptyState
            icon={<UsersIcon className="h-5 w-5" />}
            title="Ainda sem amigos"
            description="Pesquisa por username para começar a adicionar amigos."
          />
        ) : (
          <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
            {friends.map((friendship) => (
              <div
                key={friendship.id}
                className="group flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">
                    {friendship.friend.user.name}
                  </p>
                  <p className="truncate font-mono text-[11px] text-ink/50">
                    @{friendship.friend.username}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Link
                    to={`/friends/${friendship.friendId}`}
                    state={{
                      displayName: friendship.friend.user.name,
                      username: friendship.friend.username,
                    }}
                    className="rounded-sm border border-court/30 bg-court/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-court transition-colors duration-150 ease-snap hover:bg-court/20 active:scale-[0.97]"
                  >
                    Ver reservas
                  </Link>
                  <button
                    onClick={() => handleRemove(friendship.friendId)}
                    className="rounded p-1.5 text-ink/35 transition-colors duration-150 ease-snap hover:bg-alert-surface hover:text-alert-text"
                    title="Remover amigo"
                    type="button"
                  >
                    <XIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
