import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  FileDown,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api, exportTournamentPlayersPdf, type BootstrapPayload } from '../services/apiClient';
import type {
  GameItem,
  LeaderboardMetric,
  PromotionItem,
  SlotType,
  TournamentItem,
  TournamentMode,
  TournamentStatus,
} from '../types/arena';
import {
  calculatePlayerPrize,
  collectUsedMatchCodes,
  ensureTournamentNameWithCode,
  extractMatchCode,
  filterTournamentsByCode,
  formatCurrency,
  formatDateTime,
  generateUniqueMatchCode,
} from '../utils/arenaLogic';
import {
  ConfirmDialog,
  CopyButton,
  EmptyState,
  FieldInput,
  ImageUploadField,
  ModalDialog,
  StatusBanner,
  type BannerTone,
} from './ui';

interface CommonProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
}

/* =========================== GAMES =========================== */
export const GamesSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GameItem | null>(null);
  const [name, setName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<GameItem | null>(null);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setImageUrl('');
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (g: GameItem) => {
    setEditing(g);
    setName(g.name);
    setImageUrl(g.imageUrl);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!name.trim() || !imageUrl.trim()) {
      setModalError('Game name and image are required.');
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      if (editing) {
        await api.updateGame(editing.id, { name: name.trim(), imageUrl: imageUrl.trim() });
        setStatus({ msg: 'Game updated successfully!', tone: 'success' });
      } else {
        await api.createGame({ name: name.trim(), imageUrl: imageUrl.trim() });
        setStatus({ msg: 'Game added successfully!', tone: 'success' });
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setModalError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      await api.deleteGame(confirmDelete.id);
      setConfirmDelete(null);
      setStatus({ msg: 'Game data deleted.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
      setConfirmDelete(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold font-display">Manage Games</h2>
        <button
          type="button"
          onClick={openAdd}
          className="nm-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--success-color)' }}
        >
          <Plus className="w-4 h-4" />
          <span>Add Game</span>
        </button>
      </div>

      <StatusBanner
        message={status?.msg ?? null}
        tone={status?.tone}
        onDismiss={() => setStatus(null)}
      />

      <div className="nm-card overflow-hidden">
        {data.games.length === 0 ? (
          <EmptyState
            title="No games added yet"
            description="Add your first supported game title so tournaments can be linked to it."
            action={
              <button
                type="button"
                onClick={openAdd}
                className="nm-btn px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--primary-button-bg)' }}
              >
                Add Game
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4 font-semibold">Image</th>
                  <th className="py-3 px-4 font-semibold">Name</th>
                  <th className="py-3 px-4 font-semibold">Game ID</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.games.map((g) => (
                  <tr key={g.id} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                    <td className="py-2.5 px-4">
                      <img
                        src={g.imageUrl}
                        alt={g.name}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.src = '/src/assets/images/fire_x_arena_logo_1796990476503.jpg';
                        }}
                        className="w-14 h-9 rounded-lg object-cover border"
                        style={{ borderColor: 'var(--nm-dark)' }}
                      />
                    </td>
                    <td className="py-2.5 px-4 font-medium">{g.name}</td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {g.id}
                        </span>
                        <CopyButton value={g.id} label="Copy ID" />
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(g)}
                        aria-label={`Edit ${g.name}`}
                        className="nm-btn nm-btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(g)}
                        aria-label={`Delete ${g.name}`}
                        className="nm-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white"
                        style={{ backgroundColor: 'var(--danger-color)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Game' : 'Add New Game'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="nm-btn nm-btn-surface px-4 py-2 text-xs font-medium"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving}
              className="nm-btn px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--primary-button-bg)' }}
            >
              {saving ? 'Saving...' : 'Save Game'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <StatusBanner message={modalError} tone="danger" onDismiss={() => setModalError(null)} />
          <FieldInput id="game-name" label="Game Name" value={name} onChange={setName} required placeholder="e.g. Free Fire MAX" />
          <ImageUploadField id="game-img" label="Game Image" value={imageUrl} onChange={setImageUrl} required />
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Game"
        message={confirmDelete ? `Delete game "${confirmDelete.name}" (ID: ${confirmDelete.id})?` : ''}
        confirmLabel="Delete Game"
        tone="danger"
        busy={saving}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={executeDelete}
      />
    </div>
  );
};

/* =========================== PROMOTIONS =========================== */
export const PromotionsSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PromotionItem | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [link, setLink] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PromotionItem | null>(null);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  const openAdd = () => {
    setEditing(null);
    setImageUrl('');
    setLink('');
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (p: PromotionItem) => {
    setEditing(p);
    setImageUrl(p.imageUrl);
    setLink(p.link || '');
    setModalError(null);
    setModalOpen(true);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!imageUrl.trim()) {
      setModalError('Promotion image is required.');
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      const payload = { imageUrl: imageUrl.trim(), link: link.trim() || null };
      if (editing) {
        await api.updatePromotion(editing.id, payload);
        setStatus({ msg: 'Promotion updated successfully!', tone: 'success' });
      } else {
        await api.createPromotion(payload);
        setStatus({ msg: 'Promotion added successfully!', tone: 'success' });
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setModalError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      await api.deletePromotion(confirmDelete.id);
      setConfirmDelete(null);
      setStatus({ msg: 'Promotion data deleted.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
      setConfirmDelete(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold font-display">Manage Promotions</h2>
        <button
          type="button"
          onClick={openAdd}
          className="nm-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--success-color)' }}
        >
          <Plus className="w-4 h-4" />
          <span>Add Promotion</span>
        </button>
      </div>

      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <div className="nm-card overflow-hidden">
        {data.promotions.length === 0 ? (
          <EmptyState title="No promotions" description="Add banner promotions to display in the user app." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4 font-semibold">Image</th>
                  <th className="py-3 px-4 font-semibold">Link</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.promotions.map((p) => (
                  <tr key={p.id} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                    <td className="py-2.5 px-4">
                      <img
                        src={p.imageUrl}
                        alt="Promotion"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.src = '/src/assets/images/fire_x_arena_logo_1796990476503.jpg';
                        }}
                        className="w-16 h-10 rounded-lg object-cover border"
                        style={{ borderColor: 'var(--nm-dark)' }}
                      />
                    </td>
                    <td className="py-2.5 px-4">
                      {p.link ? (
                        <a
                          href={p.link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                          style={{ color: 'var(--info-color)' }}
                        >
                          <span className="truncate max-w-xs">{p.link}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          No Link
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        aria-label={`Edit promotion ${p.id}`}
                        className="nm-btn nm-btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(p)}
                        aria-label={`Delete promotion ${p.id}`}
                        className="nm-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white"
                        style={{ backgroundColor: 'var(--danger-color)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Promotion' : 'Add New Promotion'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="nm-btn nm-btn-surface px-4 py-2 text-xs font-medium"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving}
              className="nm-btn px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--primary-button-bg)' }}
            >
              {saving ? 'Saving...' : 'Save Promotion'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <StatusBanner message={modalError} tone="danger" onDismiss={() => setModalError(null)} />
          <ImageUploadField id="promo-img" label="Promotion Image" value={imageUrl} onChange={setImageUrl} required />
          <FieldInput id="promo-link" label="Link (Optional)" type="url" value={link} onChange={setLink} placeholder="https://t.me/firexarena" />
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Promotion"
        message={confirmDelete ? `Delete promotion ID: ${confirmDelete.id}?` : ''}
        confirmLabel="Delete Promotion"
        tone="danger"
        busy={saving}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={executeDelete}
      />
    </div>
  );
};

/* =========================== TOURNAMENTS =========================== */
export const TournamentsSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [playersModal, setPlayersModal] = useState<TournamentItem | null>(null);
  const [editing, setEditing] = useState<TournamentItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<TournamentItem | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ msg: string; tone: BannerTone } | null>(null);
  const [searchCode, setSearchCode] = useState('');
  const [autoMatchCode, setAutoMatchCode] = useState('');

  const [gameId, setGameId] = useState('');
  const [name, setName] = useState('');
  const [startTimeLocal, setStartTimeLocal] = useState('');
  const [status, setStatus] = useState<TournamentStatus>('upcoming');
  const [entryFee, setEntryFee] = useState('0');
  const [prizePool, setPrizePool] = useState('0');
  const [perKillPrize, setPerKillPrize] = useState('0');
  const [maxPlayers, setMaxPlayers] = useState('48');
  const [mode, setMode] = useState<TournamentMode>('Solo');
  const [slotType, setSlotType] = useState<SlotType>('disabled');
  const [slotsPerEntry, setSlotsPerEntry] = useState('1');
  const [totalSlots, setTotalSlots] = useState(String(data.settings.defaultTournamentSlots || 48));
  const [tags, setTags] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [description, setDescription] = useState('');
  const [roomId, setRoomId] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [showIdPass, setShowIdPass] = useState(false);

  const gameMap = useMemo(() => new Map(data.games.map((g) => [g.id, g.name])), [data.games]);
  const userMap = useMemo(() => new Map(data.users.map((u) => [u.uid, u])), [data.users]);
  const usedCodeSet = useMemo(
    () => collectUsedMatchCodes(data.tournaments, data.usedMatchCodes),
    [data.tournaments, data.usedMatchCodes]
  );
  const filteredTournaments = useMemo(
    () => filterTournamentsByCode(data.tournaments, searchCode),
    [data.tournaments, searchCode]
  );

  const toLocalDateTime = (ts: number) => {
    const d = new Date(ts);
    const off = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - off).toISOString().slice(0, 16);
  };

  const regenerateModalCode = () => {
    const exclude = new Set(usedCodeSet);
    const curDigits = autoMatchCode.replace(/^#/, '');
    if (curDigits) exclude.add(curDigits);
    const nextCode = generateUniqueMatchCode(exclude);
    setName((prev) => {
      const trimmed = prev.trim();
      if (autoMatchCode && trimmed.includes(autoMatchCode)) {
        return prev.replace(autoMatchCode, nextCode);
      }
      return ensureTournamentNameWithCode(prev, nextCode, true).name + (trimmed ? '' : ' ');
    });
    setAutoMatchCode(nextCode);
  };

  const openAdd = () => {
    const initialCode = generateUniqueMatchCode(usedCodeSet);
    setEditing(null);
    setGameId(data.games[0]?.id || '');
    setAutoMatchCode(initialCode);
    setName(`${initialCode} `);
    setStartTimeLocal(toLocalDateTime(Date.now() + 3_600_000));
    setStatus('upcoming');
    setEntryFee('20');
    setPrizePool('1000');
    setPerKillPrize('10');
    setMaxPlayers('48');
    setMode('Solo');
    setSlotType('disabled');
    setSlotsPerEntry('1');
    setTotalSlots(String(data.settings.defaultTournamentSlots || 48));
    setTags('');
    setBannerUrl('');
    setDescription('');
    setRoomId('');
    setRoomPassword('');
    setShowIdPass(false);
    setModalError(null);
    setModalOpen(true);

    // Sync with latest server-side registry in case another session just created a match
    api.getNextMatchCode().then((res) => {
      if (res?.code && res.code !== initialCode) {
        setName((prev) => {
          if (prev.trim() === initialCode || prev === `${initialCode} `) {
            setAutoMatchCode(res.code);
            return `${res.code} `;
          }
          return prev;
        });
      }
    }).catch(() => undefined);
  };

  const openEdit = (t: TournamentItem) => {
    const existingCode = t.matchCode || extractMatchCode(t.name) || '';
    setEditing(t);
    setAutoMatchCode(existingCode);
    setGameId(t.gameId);
    setName(t.name);
    setStartTimeLocal(t.startTime ? toLocalDateTime(t.startTime) : '');
    setStatus(t.status);
    setEntryFee(String(t.entryFee ?? 0));
    setPrizePool(String(t.prizePool ?? 0));
    setPerKillPrize(String(t.perKillPrize ?? 0));
    setMaxPlayers(String(t.maxPlayers ?? 0));
    setMode(t.mode || 'Solo');
    setSlotType(t.slotConfig?.type || 'disabled');
    setSlotsPerEntry(String(t.slotConfig?.slotsPerEntry || 1));
    setTotalSlots(String(t.slotConfig?.totalSlots || t.maxPlayers || 48));
    setTags((t.tags || []).join(', '));
    setBannerUrl(t.bannerUrl || '');
    setDescription(t.description || '');
    setRoomId(t.roomId || '');
    setRoomPassword(t.roomPassword || '');
    setShowIdPass(Boolean(t.showIdPass));
    setModalError(null);
    setModalOpen(true);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const startTs = new Date(startTimeLocal).getTime();
    if (!gameId || !name.trim() || !Number.isFinite(startTs)) {
      setModalError('Game, Tournament Name, and Start Date & Time are required.');
      return;
    }

    const ensured = !editing
      ? ensureTournamentNameWithCode(name, autoMatchCode || generateUniqueMatchCode(usedCodeSet))
      : {
          name: name.trim(),
          matchCode: extractMatchCode(name) || autoMatchCode || undefined,
        };

    const payload = {
      gameId,
      name: ensured.name,
      ...(ensured.matchCode ? { matchCode: ensured.matchCode } : {}),
      startTime: startTs,
      status,
      entryFee: Math.max(0, Number(entryFee) || 0),
      prizePool: Math.max(0, Number(prizePool) || 0),
      perKillPrize: Math.max(0, Number(perKillPrize) || 0),
      maxPlayers: Math.max(0, Math.floor(Number(maxPlayers) || 0)),
      mode,
      tags: tags.split(',').map((s) => s.trim()).filter(Boolean),
      bannerUrl: bannerUrl.trim() || null,
      description: description.trim(),
      roomId: roomId.trim() || null,
      roomPassword: roomPassword.trim() || null,
      showIdPass,
      slotConfig: {
        type: slotType,
        slotsPerEntry: Math.max(1, Math.floor(Number(slotsPerEntry) || 1)),
        totalSlots: Math.max(1, Math.floor(Number(totalSlots) || 48)),
      },
    };

    setSaving(true);
    setModalError(null);
    try {
      if (editing) {
        await api.updateTournament(editing.id, payload);
        setStatusMsg({ msg: 'Tournament updated!', tone: 'success' });
      } else {
        await api.createTournament(payload);
        setStatusMsg({ msg: 'Tournament added!', tone: 'success' });
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setModalError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      await api.deleteTournament(confirmDelete.id);
      setConfirmDelete(null);
      setStatusMsg({ msg: 'Tournament deleted.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatusMsg({ msg: (err as Error).message, tone: 'danger' });
      setConfirmDelete(null);
    } finally {
      setSaving(false);
    }
  };

  const registeredPlayersList = useMemo(() => {
    if (!playersModal?.registeredPlayers) return [];
    return Object.entries(playersModal.registeredPlayers).map(([uid, reg]) => ({
      uid,
      user: userMap.get(uid),
      reg,
    }));
  }, [playersModal, userMap]);

  const statusColorVar: Record<TournamentStatus, string> = {
    ongoing: 'var(--success-color)',
    upcoming: 'var(--info-color)',
    result: 'var(--warning-color)',
    completed: 'var(--text-secondary)',
    cancelled: 'var(--danger-color)',
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">Manage Tournaments</h2>
          {searchCode.trim() && (
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Showing {filteredTournaments.length} of {data.tournaments.length} matches for &ldquo;{searchCode.trim()}&rdquo;
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3.5 top-2.5" style={{ color: 'var(--text-secondary)' }} />
            <input
              id="tournament-code-search"
              type="text"
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              placeholder="Search by code (e.g. #1234)..."
              aria-label="Search tournaments by match code"
              className="nm-input w-full pl-9 pr-8 py-2 text-sm font-mono"
            />
            {searchCode && (
              <button
                type="button"
                onClick={() => setSearchCode('')}
                aria-label="Clear code search"
                className="absolute right-2.5 top-2 p-0.5 rounded-full hover:opacity-80"
                style={{ color: 'var(--text-secondary)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="nm-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--success-color)' }}
          >
            <Plus className="w-4 h-4" />
            <span>Add Tournament</span>
          </button>
        </div>
      </div>

      <StatusBanner message={statusMsg?.msg ?? null} tone={statusMsg?.tone} onDismiss={() => setStatusMsg(null)} />

      <div className="nm-card overflow-hidden">
        {data.tournaments.length === 0 ? (
          <EmptyState title="No tournaments created" description="Create your first esports match room." />
        ) : filteredTournaments.length === 0 ? (
          <EmptyState
            title={`No match found for "${searchCode.trim()}"`}
            description="Check the 4-digit match code (e.g. #1234) or clear the filter."
            action={
              <button
                type="button"
                onClick={() => setSearchCode('')}
                className="nm-btn nm-btn-surface px-4 py-2 text-xs font-semibold"
              >
                Clear Code Search
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Name</th>
                  <th className="py-3 px-4 font-semibold">Game</th>
                  <th className="py-3 px-4 font-semibold">Fee</th>
                  <th className="py-3 px-4 font-semibold">Prize</th>
                  <th className="py-3 px-4 font-semibold">Start Time</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Players</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTournaments.map((t) => {
                  const regCount = t.registeredPlayers ? Object.keys(t.registeredPlayers).length : 0;
                  const code = t.matchCode || extractMatchCode(t.name) || '';
                  return (
                    <tr key={t.id} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        {code ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span
                              className="font-mono text-xs font-bold"
                              style={{ color: 'var(--primary-button-bg)' }}
                            >
                              {code}
                            </span>
                            <CopyButton value={code} label="Copy code" />
                          </div>
                        ) : (
                          <span className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                            —
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-medium">
                        <div>{t.name}</div>
                        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {t.mode} {t.tags?.length ? `· ${t.tags.join(' · ')}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">{gameMap.get(t.gameId) || 'Unknown'}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums">{formatCurrency(t.entryFee)}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums">{formatCurrency(t.prizePool)}</td>
                      <td className="py-2.5 px-4 text-xs font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        {formatDateTime(t.startTime)}
                      </td>
                      <td
                        className="py-2.5 px-4 text-xs font-semibold capitalize"
                        style={{ color: statusColorVar[t.status] }}
                      >
                        {t.status}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums">
                        {regCount}
                        {t.maxPlayers > 0 ? ` / ${t.maxPlayers}` : ''}
                      </td>
                      <td className="py-2.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          aria-label={`Edit ${t.name}`}
                          className="nm-btn nm-btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPlayersModal(t)}
                          aria-label={`View players for ${t.name}`}
                          className="nm-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-white"
                          style={{ backgroundColor: 'var(--info-color)' }}
                        >
                          <Users className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(t)}
                          aria-label={`Delete ${t.name}`}
                          className="nm-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-white"
                          style={{ backgroundColor: 'var(--danger-color)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Tournament Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Tournament' : 'Add New Tournament'}
        maxWidthClass="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="nm-btn nm-btn-surface px-4 py-2 text-xs font-medium"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving}
              className="nm-btn px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--primary-button-bg)' }}
            >
              {saving ? 'Saving...' : 'Save Tournament'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <StatusBanner message={modalError} tone="danger" onDismiss={() => setModalError(null)} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="t-game" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Game *
              </label>
              <select
                id="t-game"
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                required
                className="nm-input w-full px-3.5 py-2 text-sm"
              >
                <option value="">-- Select Game --</option>
                {data.games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldInput
                id="t-name"
                label="Tournament Name (Auto Code Included)"
                value={name}
                onChange={setName}
                placeholder={`e.g. ${autoMatchCode || '#1234'} Free Fire Solo`}
                required
              />
              {!editing && autoMatchCode && (
                <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    Unique Match Code:{' '}
                    <strong className="font-mono" style={{ color: 'var(--primary-button-bg)' }}>
                      {autoMatchCode}
                    </strong>{' '}
                    (never repeats)
                  </span>
                  <button
                    type="button"
                    onClick={regenerateModalCode}
                    className="nm-btn nm-btn-surface inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>New Code</span>
                  </button>
                </div>
              )}
            </div>
            <FieldInput id="t-start" label="Start Date & Time" type="datetime-local" value={startTimeLocal} onChange={setStartTimeLocal} required />
            <div>
              <label htmlFor="t-status" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Status
              </label>
              <select
                id="t-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TournamentStatus)}
                className="nm-input w-full px-3.5 py-2 text-sm"
              >
                <option value="upcoming">Upcoming</option>
                <option value="ongoing">Ongoing</option>
                <option value="completed">Completed</option>
                <option value="result">Result</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <FieldInput id="t-fee" label="Entry Fee (₹)" type="number" step="any" min={0} value={entryFee} onChange={setEntryFee} required />
            <FieldInput id="t-prize" label="Total Prize Pool (₹)" type="number" step="any" min={0} value={prizePool} onChange={setPrizePool} />
            <FieldInput id="t-kill" label="Per Kill Prize (₹)" type="number" step="any" min={0} value={perKillPrize} onChange={setPerKillPrize} />
            <FieldInput id="t-max" label="Max Players (0 for Unlimited)" type="number" min={0} value={maxPlayers} onChange={setMaxPlayers} />
            <div>
              <label htmlFor="t-mode" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Mode
              </label>
              <select
                id="t-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as TournamentMode)}
                className="nm-input w-full px-3.5 py-2 text-sm"
              >
                <option value="Solo">Solo</option>
                <option value="Duo">Duo</option>
                <option value="Squad">Squad</option>
              </select>
            </div>
            <div>
              <label htmlFor="t-slot-type" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Slot Selection
              </label>
              <select
                id="t-slot-type"
                value={slotType}
                onChange={(e) => setSlotType(e.target.value as SlotType)}
                className="nm-input w-full px-3.5 py-2 text-sm"
              >
                <option value="disabled">Disabled</option>
                <option value="individual">Individual Slot</option>
                <option value="team">Team Slots</option>
              </select>
            </div>
            <FieldInput id="t-slots-entry" label="Slots Per Entry" type="number" min={1} max={10} value={slotsPerEntry} onChange={setSlotsPerEntry} />
            <FieldInput id="t-total-slots" label="Total Selectable Slots" type="number" min={1} value={totalSlots} onChange={setTotalSlots} />
            <div className="sm:col-span-2">
              <FieldInput id="t-tags" label="Tags (comma-separated)" value={tags} onChange={setTags} placeholder="Erangel, TPP, Mobile" />
            </div>
            <div className="sm:col-span-2">
              <ImageUploadField id="t-banner" label="Tournament Banner (16:9)" value={bannerUrl} onChange={setBannerUrl} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="t-desc" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Description / Rules
              </label>
              <textarea
                id="t-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="nm-input w-full px-3.5 py-2 text-sm"
              />
            </div>
            <FieldInput id="t-room-id" label="Room ID" value={roomId} onChange={setRoomId} />
            <FieldInput id="t-room-pass" label="Room Password" value={roomPassword} onChange={setRoomPassword} />
            <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input type="checkbox" checked={showIdPass} onChange={(e) => setShowIdPass(e.target.checked)} />
              <span>Show ID/Pass?</span>
            </label>
          </div>
        </form>
      </ModalDialog>

      {/* Registered Players Modal */}
      <ModalDialog
        open={Boolean(playersModal)}
        onClose={() => setPlayersModal(null)}
        title={`Registered Players (${registeredPlayersList.length}) — ${playersModal?.name || ''}`}
        maxWidthClass="max-w-4xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => playersModal && exportTournamentPlayersPdf(playersModal.name, registeredPlayersList)}
              disabled={registeredPlayersList.length === 0}
              className="nm-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: 'var(--primary-button-bg)' }}
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setPlayersModal(null)}
              className="nm-btn nm-btn-surface px-4 py-2 text-xs font-medium"
            >
              Close
            </button>
          </>
        }
      >
        {registeredPlayersList.length === 0 ? (
          <EmptyState title="No registered players" description="Players who join this match will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-2 px-3">Registered By</th>
                  <th className="py-2 px-3">Player 1</th>
                  <th className="py-2 px-3">Teammates</th>
                  <th className="py-2 px-3">Joined At</th>
                </tr>
              </thead>
              <tbody>
                {registeredPlayersList.map(({ uid, user, reg }) => {
                  const tmList = Array.isArray(reg.teammates) ? reg.teammates : [];
                  return (
                    <tr key={uid} className="border-b last:border-b-0" style={{ borderColor: 'var(--nm-dark)' }}>
                      <td className="py-2 px-3">
                        <div className="font-medium">{user?.displayName || uid}</div>
                        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {user?.email || uid}
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <div>{reg.username || 'N/A'}</div>
                        <div className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                          UID: {reg.gameUid || 'N/A'}
                          {reg.slots?.length ? ` · Slots: ${reg.slots.join(', ')}` : ''}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-xs">
                        {tmList.length > 0 ? (
                          tmList.map((tm, i) => (
                            <div key={i}>
                              P{i + 2}: {tm.username} ({tm.gameUid})
                            </div>
                          ))
                        ) : reg.teammateUsername ? (
                          <div>
                            {reg.teammateUsername} ({reg.teammateGameUid || 'N/A'})
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-secondary)' }}>Solo</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-xs font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        {formatDateTime(reg.joinedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Tournament"
        message={confirmDelete ? `Delete tournament "${confirmDelete.name}"? This cannot be undone.` : ''}
        confirmLabel="Delete Tournament"
        tone="danger"
        busy={saving}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={executeDelete}
      />
    </div>
  );
};

/* =========================== TOURNAMENT MANAGEMENT (PRIZES) =========================== */
export const TournamentManagementSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const manageable = useMemo(
    () =>
      data.tournaments
        .filter((t) => ['ongoing', 'completed', 'result'].includes(t.status))
        .sort((a, b) => (b.startTime || 0) - (a.startTime || 0)),
    [data.tournaments]
  );

  const [selectedId, setSelectedId] = useState<string>(manageable[0]?.id || '');
  const [scores, setScores] = useState<Record<string, { kills: number; extraAmount: number; rank: number }>>({});
  const [crediting, setCrediting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  useEffect(() => {
    if (!selectedId && manageable.length > 0) {
      setSelectedId(manageable[0].id);
    }
  }, [manageable, selectedId]);

  const tournament = manageable.find((t) => t.id === selectedId) || null;
  const userMap = useMemo(() => new Map(data.users.map((u) => [u.uid, u])), [data.users]);

  const playerEntries = useMemo(() => {
    if (!tournament?.registeredPlayers) return [];
    return Object.entries(tournament.registeredPlayers).map(([uid, reg]) => ({
      uid,
      reg,
      user: userMap.get(uid),
    }));
  }, [tournament, userMap]);

  const updateRow = (uid: string, field: 'kills' | 'extraAmount' | 'rank', val: number) => {
    setScores((prev) => ({
      ...prev,
      [uid]: {
        kills: prev[uid]?.kills ?? 0,
        extraAmount: prev[uid]?.extraAmount ?? 0,
        rank: prev[uid]?.rank ?? 0,
        [field]: val,
      },
    }));
  };

  const executeCreditAll = async () => {
    if (!tournament) return;
    setCrediting(true);
    setStatus(null);
    try {
      const entries = playerEntries.map((p) => ({
        uid: p.uid,
        kills: scores[p.uid]?.kills ?? 0,
        extraAmount: scores[p.uid]?.extraAmount ?? 0,
        rank: scores[p.uid]?.rank ?? 0,
      }));
      const res = await api.creditTournamentWinnings(tournament.id, entries);
      setConfirmOpen(false);
      setStatus({
        msg: `Successfully credited ${formatCurrency(res.totalCredited)} to ${res.playersCredited} players and updated stats.`,
        tone: 'success',
      });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
      setConfirmOpen(false);
    } finally {
      setCrediting(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold font-display">Tournament Prize Management</h2>

      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <div className="nm-card p-6 space-y-4">
        <div className="max-w-md">
          <label htmlFor="tms-select" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Select Tournament
          </label>
          <select
            id="tms-select"
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setScores({});
              setStatus(null);
            }}
            className="nm-input w-full px-3.5 py-2 text-sm"
          >
            <option value="">-- Select Tournament --</option>
            {manageable.map((t) => {
              const code = t.matchCode || extractMatchCode(t.name);
              return (
                <option key={t.id} value={t.id}>
                  {code ? `${code} · ` : ''}{t.name} ({t.status})
                </option>
              );
            })}
          </select>
        </div>

        {tournament?.winningsCredited && (
          <StatusBanner message="Winnings for this tournament have already been credited." tone="info" />
        )}

        {tournament && (
          <>
            {playerEntries.length === 0 ? (
              <EmptyState title="No players joined this tournament" description="Players registered in this match will appear here." />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                        <th className="py-2.5 px-3">Player</th>
                        <th className="py-2.5 px-3">Game UID</th>
                        <th className="py-2.5 px-3">Per Kill Prize</th>
                        <th className="py-2.5 px-3">Kills</th>
                        <th className="py-2.5 px-3">Extra Amount</th>
                        <th className="py-2.5 px-3">Rank</th>
                        <th className="py-2.5 px-3 text-right">Calculated Prize</th>
                      </tr>
                    </thead>
                    <tbody>
                      {playerEntries.map(({ uid, reg, user }) => {
                        const row = scores[uid] || { kills: 0, extraAmount: 0, rank: 0 };
                        const calc = calculatePlayerPrize(row.kills, tournament.perKillPrize, row.extraAmount);
                        return (
                          <tr key={uid} className="border-b last:border-b-0" style={{ borderColor: 'var(--nm-dark)' }}>
                            <td className="py-2.5 px-3 font-medium">{user?.displayName || reg.username || uid}</td>
                            <td className="py-2.5 px-3 font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                              {reg.gameUid || user?.gameUid || 'N/A'}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums">{formatCurrency(tournament.perKillPrize)}</td>
                            <td className="py-2.5 px-3">
                              <input
                                type="number"
                                min={0}
                                disabled={tournament.winningsCredited}
                                value={row.kills}
                                onChange={(e) => updateRow(uid, 'kills', Number(e.target.value))}
                                aria-label={`Kills for ${user?.displayName || uid}`}
                                className="nm-input w-20 px-2 py-1 text-center font-mono text-sm"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                disabled={tournament.winningsCredited}
                                value={row.extraAmount}
                                onChange={(e) => updateRow(uid, 'extraAmount', Number(e.target.value))}
                                aria-label={`Extra amount for ${user?.displayName || uid}`}
                                className="nm-input w-24 px-2 py-1 text-center font-mono text-sm"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="number"
                                min={0}
                                disabled={tournament.winningsCredited}
                                value={row.rank || ''}
                                onChange={(e) => updateRow(uid, 'rank', Number(e.target.value))}
                                placeholder="-"
                                aria-label={`Rank for ${user?.displayName || uid}`}
                                className="nm-input w-20 px-2 py-1 text-center font-mono text-sm"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums" style={{ color: 'var(--primary-button-bg)' }}>
                              {formatCurrency(calc)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={tournament.winningsCredited || crediting}
                    onClick={() => setConfirmOpen(true)}
                    className="nm-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                    style={{ backgroundColor: 'var(--success-color)' }}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {tournament.winningsCredited
                        ? 'Winnings Credited'
                        : crediting
                          ? 'Crediting...'
                          : 'Credit All Winnings'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Credit Tournament Winnings"
        message={tournament ? `Are you sure you want to credit winnings for "${tournament.name}"? This cannot be undone.` : ''}
        confirmLabel="Credit All Winnings"
        tone="success"
        busy={crediting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={executeCreditAll}
      />
    </div>
  );
};

/* =========================== LEADERBOARD MANAGEMENT =========================== */
export const LeaderboardManagementSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [autoMetric, setAutoMetric] = useState<LeaderboardMetric>(
    data.settings.autoLeaderboard?.metric || 'totalEarnings'
  );
  const [autoEnabled, setAutoEnabled] = useState<boolean>(Boolean(data.settings.autoLeaderboard?.enabled));
  const [showAllUsers, setShowAllUsers] = useState<boolean>(Boolean(data.settings.leaderboard?.showAllUsers));
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { rank: string; earnings: string }>>({});
  const [saving, setSaving] = useState(false);
  const [confirmManualOpen, setConfirmManualOpen] = useState(false);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  useEffect(() => {
    setAutoMetric(data.settings.autoLeaderboard?.metric || 'totalEarnings');
    setAutoEnabled(Boolean(data.settings.autoLeaderboard?.enabled));
    setShowAllUsers(Boolean(data.settings.leaderboard?.showAllUsers));
  }, [data.settings]);

  const filteredUsers = useMemo(() => {
    const q = search.toLowerCase().trim();
    return [...data.users]
      .sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''))
      .filter((u) => !q || u.displayName?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q));
  }, [data.users, search]);

  const handleAutoRank = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await api.runAutoLeaderboard(autoEnabled, autoMetric);
      setStatus({
        msg: autoEnabled
          ? `Auto ranking enabled. ${res.rankedCount} users ranked by ${autoMetric}.`
          : 'Auto ranking disabled.',
        tone: 'success',
      });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveShowAll = async () => {
    setSaving(true);
    try {
      await api.updateSettings({
        leaderboard: { showAllUsers, updatedAt: Date.now() },
      });
      setStatus({
        msg: showAllUsers
          ? 'Show All Users is ON — every user (including ₹0) will show on the leaderboard.'
          : 'Show All Users is OFF — only ranked users show.',
        tone: 'success',
      });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const executeSaveManual = async () => {
    setSaving(true);
    try {
      const entries = data.users.map((u) => {
        const d = drafts[u.uid];
        const rankStr = d ? d.rank : u.leaderboardRank ? String(u.leaderboardRank) : '';
        const earnStr = d ? d.earnings : u.leaderboardDisplayEarnings != null ? String(u.leaderboardDisplayEarnings) : '';
        return {
          uid: u.uid,
          rank: rankStr ? Number(rankStr) : null,
          displayEarnings: earnStr !== '' ? Number(earnStr) : null,
        };
      });
      await api.saveManualLeaderboard(entries);
      setConfirmManualOpen(false);
      setDrafts({});
      setStatus({ msg: 'Leaderboard data saved successfully!', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
      setConfirmManualOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold font-display">Leaderboard Management</h2>
      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <div className="nm-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: 'var(--warning-color)' }} />
          <h3 className="text-sm font-semibold">Auto Leaderboard</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="auto-lb-metric" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Ranking Metric
            </label>
            <select
              id="auto-lb-metric"
              value={autoMetric}
              onChange={(e) => setAutoMetric(e.target.value as LeaderboardMetric)}
              className="nm-input w-full px-3.5 py-2 text-sm"
            >
              <option value="totalEarnings">Total Earnings</option>
              <option value="winningCash">Winning Cash</option>
              <option value="wonMatches">Matches Won</option>
              <option value="totalMatches">Total Matches</option>
            </select>
          </div>
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer pb-2">
            <input type="checkbox" checked={autoEnabled} onChange={(e) => setAutoEnabled(e.target.checked)} />
            <span>Enable Auto Ranking</span>
          </label>
          <button
            type="button"
            onClick={handleAutoRank}
            disabled={saving}
            className="nm-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--warning-color)' }}
          >
            <Award className="w-4 h-4" />
            <span>Save &amp; Rank All Users</span>
          </button>
        </div>

        <hr style={{ borderColor: 'var(--nm-dark)' }} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={showAllUsers} onChange={(e) => setShowAllUsers(e.target.checked)} />
            <span>Show All Users (including 0)</span>
          </label>
          <button
            type="button"
            onClick={handleSaveShowAll}
            disabled={saving}
            className="nm-btn px-4 py-2 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--primary-button-bg)' }}
          >
            Save Leaderboard View
          </button>
        </div>
      </div>

      <div className="nm-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 absolute left-3.5 top-2.5" style={{ color: 'var(--text-secondary)' }} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search for user..."
              className="nm-input w-full pl-9 pr-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => setConfirmManualOpen(true)}
            disabled={saving}
            className="nm-btn px-4 py-2 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--primary-button-bg)' }}
          >
            Save Leaderboard Changes
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                <th className="py-2.5 px-3">User</th>
                <th className="py-2.5 px-3">Rank</th>
                <th className="py-2.5 px-3">Display Earnings (₹)</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u) => {
                const draft = drafts[u.uid];
                const rankVal = draft ? draft.rank : u.leaderboardRank ? String(u.leaderboardRank) : '';
                const earnVal = draft ? draft.earnings : u.leaderboardDisplayEarnings != null ? String(u.leaderboardDisplayEarnings) : '';
                return (
                  <tr key={u.uid} className="border-b last:border-b-0" style={{ borderColor: 'var(--nm-dark)' }}>
                    <td className="py-2.5 px-3">
                      <div className="font-medium">{u.displayName || 'N/A'}</div>
                      <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {u.email}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min={1}
                        value={rankVal}
                        placeholder="N/A"
                        onChange={(e) =>
                          setDrafts((p) => ({
                            ...p,
                            [u.uid]: { rank: e.target.value, earnings: earnVal },
                          }))
                        }
                        className="nm-input w-24 px-2.5 py-1.5 font-mono text-sm"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={earnVal}
                        placeholder="0"
                        onChange={(e) =>
                          setDrafts((p) => ({
                            ...p,
                            [u.uid]: { rank: rankVal, earnings: e.target.value },
                          }))
                        }
                        className="nm-input w-32 px-2.5 py-1.5 font-mono text-sm"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={confirmManualOpen}
        title="Save Leaderboard Changes"
        message="Are you sure you want to save all leaderboard changes?"
        confirmLabel="Save Changes"
        tone="primary"
        busy={saving}
        onCancel={() => setConfirmManualOpen(false)}
        onConfirm={executeSaveManual}
      />
    </div>
  );
};
