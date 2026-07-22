import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import React, { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Share } from 'react-native';
import { evaluateGuess, getDateKey, Group, Member } from '@/data/game';
import { supabase, supabaseWithAccessToken } from '@/lib/supabase';

const STORAGE_KEY = 'palabra-mobile-v1';
const GAME_RESET_VERSION = 3;

export type Game = {
  guesses: string[];
  completed: boolean;
  won: boolean;
  startedAt: number | null;
  elapsedSeconds: number | null;
};

type HistoryEntry = { won: boolean; attempts: number; seconds: number };
export type AppNotification = { id: string; message: string; createdAt: string; readAt: string | null };
type UsernameAuthSession = { access_token?: string; refresh_token?: string };
type UsernameAuthResponse = { session?: UsernameAuthSession; error?: string };
type AppState = {
  gameResetVersion: number;
  hasOnboarded: boolean;
  profile: { name: string; initials: string };
  group: { name: string; code: string };
  activeGroupId: string | null;
  customGroups: Group[];
  games: Record<string, Game>;
  history: HistoryEntry[];
};

type ContextValue = {
  ready: boolean;
  authReady: boolean;
  isAuthenticated: boolean;
  state: AppState;
  game: Game;
  solution: string;
  members: Member[];
  allMembers: Member[];
  groups: Group[];
  activeGroup: Group | null;
  isActiveGroupOwner: boolean;
  setActiveGroup: (groupId: string) => void;
  createGroup: (name: string) => Promise<string | null>;
  joinGroupByCode: (code: string) => Promise<string | null>;
  renameActiveGroup: (name: string) => Promise<string | null>;
  removeMemberFromActiveGroup: (userId: string) => Promise<string | null>;
  register: (username: string, email: string, password: string) => Promise<string | null>;
  login: (username: string, password: string) => Promise<string | null>;
  pressKey: (key: string) => Promise<void>;
  setGuessAt: (index: number, letter: string) => void;
  currentGuess: string;
  message: string;
  toastMessage: string | null;
  isValidatingWord: boolean;
  shareResult: () => Promise<void>;
  shareInvite: () => Promise<void>;
  shareStats: () => Promise<void>;
  currentStreak: number;
  profile: { id: string; name: string; username: string; email: string; notificationsEnabled: boolean };
  notifications: AppNotification[];
  unreadNotifications: number;
  setNotificationsEnabled: (enabled: boolean) => Promise<void>;
  markNotificationsRead: (ids?: string[]) => Promise<void>;
  signOut: () => Promise<string | null>;
  deleteAccount: () => Promise<string | null>;
};

const emptyGame = (): Game => ({ guesses: [], completed: false, won: false, startedAt: null, elapsedSeconds: null });
const defaults: AppState = {
  gameResetVersion: GAME_RESET_VERSION,
  hasOnboarded: false,
  profile: { name: '', initials: '' },
  group: { name: '', code: '' },
  activeGroupId: null,
  customGroups: [],
  games: {},
  history: [],
};

const GameContext = createContext<ContextValue | null>(null);

function initialsFor(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function groupInitialsFor(name: string) {
  return initialsFor(name) || 'PG';
}

function inviteCodeFor(name: string) {
  const base = groupInitialsFor(name).padEnd(4, 'X').slice(0, 4);
  return `${base}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

function monthYearLabel(value?: string | null) {
  if (!value) return 'julio de 2026';
  return new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(new Date(value));
}

function profileName(profile: AppState['profile']) {
  return profile.name.trim() || 'Jugador';
}

function profileInitials(profile: AppState['profile']) {
  return profile.initials.trim() || initialsFor(profileName(profile)) || 'JU';
}

async function functionErrorMessage(error: unknown) {
  const context = (error as { context?: { json?: () => Promise<unknown> } })?.context;
  if (context?.json) {
    try {
      const body = await context.json() as { error?: unknown };
      if (typeof body.error === 'string' && body.error.trim()) return body.error;
    } catch {
      // Se muestra el mensaje genérico de abajo si la respuesta no es JSON.
    }
  }
  return 'No se ha podido conectar. Inténtalo de nuevo.';
}

export function GameProvider({ children }: PropsWithChildren) {
  const dateKey = getDateKey();
  const [ready, setReady] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [state, setState] = useState<AppState>(defaults);
  const [currentGuess, setCurrentGuess] = useState('');
  const [message, setMessage] = useState('Escribe tu primera palabra');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isValidatingWord, setIsValidatingWord] = useState(false);
  const [remoteUserId, setRemoteUserId] = useState<string | null>(null);
  const [remoteChallengeId, setRemoteChallengeId] = useState<string | null>(null);
  const [remoteSolution, setRemoteSolution] = useState<string | null>(null);
  const [remoteGameLoaded, setRemoteGameLoaded] = useState(false);
  const [remoteGroups, setRemoteGroups] = useState<Group[]>([]);
  const [remoteMembersByGroup, setRemoteMembersByGroup] = useState<Record<string, Member[]>>({});
  const [remoteHistory, setRemoteHistory] = useState<HistoryEntry[]>([]);
  const [syncTick, setSyncTick] = useState(0);
  const [accountProfile, setAccountProfile] = useState({ username: '', notificationsEnabled: true });
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (!saved) return;
        const parsed = JSON.parse(saved) as Partial<AppState>;
        const storedVersion = parsed.gameResetVersion || 0;
        const games = storedVersion < GAME_RESET_VERSION ? {} : { ...(parsed.games || {}) };
        setState({
          ...defaults,
          ...parsed,
          gameResetVersion: GAME_RESET_VERSION,
          profile: storedVersion < GAME_RESET_VERSION ? defaults.profile : { ...defaults.profile, ...parsed.profile },
          group: defaults.group,
          activeGroupId: defaults.activeGroupId,
          customGroups: [],
          games,
          history: [],
        });
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => undefined);
  }, [ready, state]);

  useEffect(() => {
    let active = true;
    const applySession = (session: Awaited<ReturnType<typeof supabase.auth.getSession>>['data']['session']) => {
      if (session?.user.is_anonymous) {
        setAuthUserId(null);
        setAuthEmail('');
        void supabase.auth.signOut({ scope: 'local' });
      } else {
        setAuthUserId(session?.user.id || null);
        setAuthEmail(session?.user.email || '');
      }
      if (active) setAuthReady(true);
    };

    void supabase.auth.getSession().then(({ data }) => applySession(data.session)).catch(() => {
      if (active) setAuthReady(true);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => applySession(session));
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const toGroup = useCallback((row: { id: string; name: string; code: string; created_by: string; created_at?: string | null }): Group => ({
    id: row.id,
    name: row.name,
    code: row.code,
    createdBy: row.created_by,
    initials: groupInitialsFor(row.name),
    since: monthYearLabel(row.created_at),
    weeklyWins: 0,
  }), []);

  const refreshGroups = useCallback(async () => {
    const result = await supabase.from('groups').select('id, name, code, created_by, created_at').order('created_at', { ascending: true });
    const groups = (result.data || []).map(toGroup);

    setRemoteGroups(groups);
    setState((current) => {
      const active = groups.find((group) => group.id === current.activeGroupId) || groups[0] || null;
      return {
        ...current,
        activeGroupId: active?.id || null,
        group: active ? { name: active.name, code: active.code } : { name: '', code: '' },
      };
    });
  }, [toGroup]);

  useEffect(() => {
    if (!ready || !authReady) return;
    let cancelled = false;
    const connect = async () => {
      if (!authUserId) {
        setRemoteUserId(null);
        setRemoteChallengeId(null);
        setRemoteSolution(null);
        setRemoteGroups([]);
        setRemoteMembersByGroup({});
        setRemoteHistory([]);
        setNotifications([]);
        setAccountProfile({ username: '', notificationsEnabled: true });
        return;
      }

      try {
        const profile = await supabase
          .from('profiles')
          .select('name, initials, username, notification_enabled')
          .eq('id', authUserId)
          .maybeSingle();
        const remoteProfile = profile.data;
        if (cancelled || !remoteProfile) return;

        setRemoteUserId(authUserId);
        setAccountProfile({ username: remoteProfile.username || '', notificationsEnabled: remoteProfile.notification_enabled ?? true });
        setState((current) => ({
          ...current,
          hasOnboarded: true,
          profile: {
            name: remoteProfile.name || 'Jugador',
            initials: remoteProfile.initials || initialsFor(remoteProfile.name || 'Jugador') || 'JU',
          },
        }));

        setRemoteChallengeId(null);
        setRemoteSolution(null);
        const challenge = await supabase.from('daily_challenges').select('id, solution').eq('challenge_date', dateKey).maybeSingle();
        if (challenge.data && !cancelled) {
          setRemoteChallengeId(challenge.data.id);
          setRemoteSolution(challenge.data.solution);
          setMessage('Escribe tu primera palabra');
        } else if (!cancelled) {
          setMessage('El reto de hoy todavia no esta disponible');
        }

        await refreshGroups();
      } catch {
        // Se reintentará al abrir la aplicación de nuevo.
      }
    };
    void connect();
    return () => { cancelled = true; };
  }, [authReady, authUserId, dateKey, ready, refreshGroups]);

  const loadNotifications = useCallback(async () => {
    if (!authUserId) return;
    const result = await supabase.from('user_notifications').select('id, message, created_at, read_at').order('created_at', { ascending: false }).limit(30);
    if (!result.error) setNotifications((result.data || []).map((item) => ({ id: item.id, message: item.message, createdAt: item.created_at, readAt: item.read_at })));
  }, [authUserId]);

  useEffect(() => {
    void loadNotifications();
    if (!authUserId) return;
    const interval = setInterval(() => void loadNotifications(), 30000);
    return () => clearInterval(interval);
  }, [authUserId, loadNotifications]);

  const game = state.games[dateKey] || emptyGame();
  const activeSolution = remoteSolution || '';

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 1800);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    setRemoteGameLoaded(false);
  }, [remoteChallengeId, remoteUserId]);

  useEffect(() => {
    if (!remoteUserId || !remoteChallengeId) return;
    let cancelled = false;
    const loadGame = async () => {
      const result = await supabase.from('games').select('guesses, completed, won, started_at, elapsed_seconds')
        .eq('user_id', remoteUserId).eq('challenge_id', remoteChallengeId).maybeSingle();
      if (!cancelled && result.data) {
        const remoteGame: Game = {
          guesses: result.data.guesses || [],
          completed: result.data.completed,
          won: result.data.won,
          startedAt: result.data.started_at ? Date.parse(result.data.started_at) : null,
          elapsedSeconds: result.data.elapsed_seconds,
        };
        setState((current) => ({ ...current, games: { ...current.games, [dateKey]: remoteGame } }));
      } else if (!cancelled) {
        setState((current) => ({ ...current, games: { ...current.games, [dateKey]: emptyGame() } }));
      }
      if (!cancelled) setRemoteGameLoaded(true);
    };
    void loadGame();
    return () => { cancelled = true; };
  }, [dateKey, remoteChallengeId, remoteUserId]);

  useEffect(() => {
    if (!ready || !remoteUserId || !remoteChallengeId || !remoteGameLoaded) return;
    void supabase.from('games').upsert({
      user_id: remoteUserId,
      challenge_id: remoteChallengeId,
      guesses: game.guesses,
      completed: game.completed,
      won: game.won,
      started_at: game.startedAt ? new Date(game.startedAt).toISOString() : null,
      completed_at: game.completed ? new Date().toISOString() : null,
      elapsed_seconds: game.elapsedSeconds,
    }, { onConflict: 'user_id,challenge_id' }).then(() => setSyncTick((value) => value + 1));
  }, [game, ready, remoteChallengeId, remoteGameLoaded, remoteUserId]);

  const groups = useMemo(() => remoteGroups, [remoteGroups]);
  const activeGroup = groups.find((group) => group.id === state.activeGroupId) || null;
  const isActiveGroupOwner = Boolean(activeGroup && activeGroup.createdBy === remoteUserId);

  useEffect(() => {
    if (!remoteUserId || !remoteChallengeId || !activeGroup) return;
    let cancelled = false;
    const loadMembers = async () => {
      const memberships = await supabase
        .from('group_members')
        .select('user_id, profiles(id, name, initials, color)')
        .eq('group_id', activeGroup.id);
      const rows = memberships.data || [];
      const userIds = rows.map((row) => row.user_id).filter(Boolean);
      const gamesResult = userIds.length
        ? await supabase.from('games').select('user_id, guesses, completed, won, elapsed_seconds').eq('challenge_id', remoteChallengeId).in('user_id', userIds)
        : { data: [] };
      const gamesByUser = new Map((gamesResult.data || []).map((row) => [row.user_id, row]));
      const members = rows.map((row) => {
        const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        const memberGame = gamesByUser.get(row.user_id);
        return {
          id: row.user_id === remoteUserId ? 'self' : row.user_id,
          name: profile?.name || 'Jugador',
          initials: profile?.initials || initialsFor(profile?.name || 'Jugador') || 'JU',
          color: profile?.color || '#386B51',
          attempts: memberGame?.completed && memberGame?.won ? memberGame.guesses?.length || null : null,
          seconds: memberGame?.completed ? memberGame.elapsed_seconds : null,
          streak: memberGame?.completed && memberGame?.won ? 1 : 0,
          avg: memberGame?.completed && memberGame?.won ? memberGame.guesses?.length || 0 : 0,
        };
      });
      if (!cancelled) setRemoteMembersByGroup((current) => ({ ...current, [activeGroup.id]: members }));
    };
    void loadMembers();
    return () => { cancelled = true; };
  }, [activeGroup, remoteChallengeId, remoteUserId, syncTick]);

  useEffect(() => {
    if (!remoteUserId) return;
    let cancelled = false;
    const loadHistory = async () => {
      const result = await supabase
        .from('games')
        .select('guesses, won, completed, elapsed_seconds')
        .eq('user_id', remoteUserId)
        .eq('completed', true)
        .order('completed_at', { ascending: true });
      const history = (result.data || []).map((entry) => ({
        won: entry.won,
        attempts: entry.guesses?.length || 0,
        seconds: entry.elapsed_seconds || 0,
      }));
      if (!cancelled) setRemoteHistory(history);
    };
    void loadHistory();
    return () => { cancelled = true; };
  }, [remoteUserId, syncTick]);

  const updateGame = useCallback((updater: (current: Game) => Game) => {
    setState((current) => ({
      ...current,
      games: { ...current.games, [dateKey]: updater(current.games[dateKey] || emptyGame()) },
    }));
  }, [dateKey]);

  const authenticate = useCallback(async (action: 'login' | 'register', username: string, password: string, email?: string) => {
    const { data, error } = await supabase.functions.invoke<UsernameAuthResponse>('username-auth', {
      body: { action, username: username.trim().toLowerCase(), password, email: email?.trim().toLowerCase() },
    });
    if (error) return functionErrorMessage(error);
    if (data?.error) return data.error;

    const accessToken = data?.session?.access_token;
    const refreshToken = data?.session?.refresh_token;
    if (!accessToken || !refreshToken) return 'El acceso no ha devuelto una sesión válida.';

    const { error: setSessionError } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    return setSessionError ? 'No se ha podido guardar la sesión en este dispositivo.' : null;
  }, []);

  const register = useCallback((username: string, email: string, password: string) => (
    authenticate('register', username, password, email)
  ), [authenticate]);

  const login = useCallback((username: string, password: string) => (
    authenticate('login', username, password)
  ), [authenticate]);

  const setNotificationsEnabled = useCallback(async (enabled: boolean) => {
    if (!authUserId) return;
    setAccountProfile((current) => ({ ...current, notificationsEnabled: enabled }));
    const { error } = await supabase.from('profiles').update({ notification_enabled: enabled }).eq('id', authUserId);
    if (error) setAccountProfile((current) => ({ ...current, notificationsEnabled: !enabled }));
  }, [authUserId]);

  const markNotificationsRead = useCallback(async (ids?: string[]) => {
    const targetIds = ids || notifications.filter((notification) => !notification.readAt).map((notification) => notification.id);
    if (!targetIds.length) return;
    const readAt = new Date().toISOString();
    setNotifications((current) => current.map((notification) => targetIds.includes(notification.id) ? { ...notification, readAt } : notification));
    await supabase.from('user_notifications').update({ read_at: readAt }).in('id', targetIds);
  }, [notifications]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    return error ? 'No se ha podido cerrar la sesión en este dispositivo.' : null;
  }, []);

  const deleteAccount = useCallback(async () => {
    const { data, error } = await supabase.functions.invoke<{ error?: string }>('username-auth', { body: { action: 'delete' } });
    if (error) return await functionErrorMessage(error);
    if (data?.error) return data.error;
    const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
    return signOutError ? 'La cuenta se borró, pero no se ha podido cerrar la sesión local.' : null;
  }, []);

  const setActiveGroup = useCallback((groupId: string) => {
    if (!groups.some((group) => group.id === groupId)) return;
    const group = groups.find((item) => item.id === groupId)!;
    setState((current) => ({ ...current, activeGroupId: groupId, group: { name: group.name, code: group.code } }));
  }, [groups]);

  const createGroup = useCallback(async (name: string) => {
    const cleanName = name.trim();
    if (!cleanName) return 'Escribe un nombre para el grupo.';
    const { data: sessionData, error: sessionError } = await supabase.auth.refreshSession();
    const session = sessionData.session;
    const user = session?.user;
    if (sessionError || !user || user.is_anonymous) return 'Tu sesión no es válida. Cierra sesión y vuelve a entrar.';
    const database = supabaseWithAccessToken(session.access_token);

    const profileCheck = await database.from('profiles').select('id').eq('id', user.id).maybeSingle();
    if (profileCheck.error || !profileCheck.data) {
      return 'La sesión actual no coincide con ningún perfil de este proyecto. Cierra sesión, elimina la sesión guardada y vuelve a registrarte o iniciar sesión.';
    }

    const result = await database
      .from('groups')
      .insert({ name: cleanName, code: inviteCodeFor(cleanName) })
      .select('id, name, code, created_by, created_at')
      .single();
    if (result.error || !result.data) {
      if (result.error?.code === '23505') return 'Ya existe un grupo con ese código. Inténtalo otra vez.';
      if (result.error?.code === '42501') {
        const detail = [result.error.message, result.error.details, result.error.hint].filter(Boolean).join(' ');
        return `Supabase ha rechazado la operación (RLS 42501). ${detail || 'Revisa la sesión y las policies.'}`;
      }
      return result.error?.message || 'No se ha podido crear el grupo. Inténtalo de nuevo.';
    }
    const group = toGroup(result.data);
    setRemoteGroups((current) => [...current, group]);
    setState((current) => ({ ...current, activeGroupId: group.id, group: { name: group.name, code: group.code } }));
    return null;
  }, [remoteUserId, toGroup]);

  const joinGroupByCode = useCallback(async (code: string) => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return 'Escribe el código del grupo.';
    const { data: sessionData, error: sessionError } = await supabase.auth.refreshSession();
    const session = sessionData.session;
    if (sessionError || !session?.access_token || session.user.is_anonymous) {
      return 'Tu sesión no es válida. Cierra sesión y vuelve a entrar.';
    }

    const result = await supabaseWithAccessToken(session.access_token)
      .rpc('join_group_by_code', { p_code: cleanCode });
    const joined = Array.isArray(result.data) ? result.data[0] : result.data;
    if (result.error || !joined) return result.error?.message || 'No se ha podido encontrar ese grupo.';

    const group = toGroup(joined);
    await refreshGroups();
    setState((current) => ({ ...current, activeGroupId: group.id, group: { name: group.name, code: group.code } }));
    return null;
  }, [refreshGroups, toGroup]);

  const renameActiveGroup = useCallback(async (name: string) => {
    const cleanName = name.trim();
    if (!cleanName) return 'Escribe un nombre para el grupo.';
    if (!activeGroup) return 'No hay ningún grupo seleccionado.';
    const { data: sessionData, error: sessionError } = await supabase.auth.refreshSession();
    const session = sessionData.session;
    if (sessionError || !session?.access_token || session.user.is_anonymous) {
      return 'Tu sesión no es válida. Cierra sesión y vuelve a entrar.';
    }

    const result = await supabaseWithAccessToken(session.access_token)
      .from('groups')
      .update({ name: cleanName })
      .eq('id', activeGroup.id)
      .select('id, name, code, created_by, created_at')
      .maybeSingle();
    const renamed = result.data;
    if (result.error || !renamed) return result.error?.message || 'No tienes permiso para cambiar el nombre de este grupo.';

    const group = toGroup(renamed);
    setRemoteGroups((current) => current.map((item) => item.id === group.id ? group : item));
    setState((current) => current.activeGroupId === group.id
      ? { ...current, group: { name: group.name, code: group.code } }
      : current);
    return null;
  }, [activeGroup, toGroup]);

  const removeMemberFromActiveGroup = useCallback(async (userId: string) => {
    if (!activeGroup) return 'No hay ningún grupo seleccionado.';
    if (!userId || userId === 'self') return 'No puedes eliminar a la persona que creó el grupo.';
    const { data: sessionData, error: sessionError } = await supabase.auth.refreshSession();
    const session = sessionData.session;
    if (sessionError || !session?.access_token || session.user.is_anonymous) {
      return 'Tu sesión no es válida. Cierra sesión y vuelve a entrar.';
    }

    const result = await supabaseWithAccessToken(session.access_token)
      .from('group_members')
      .delete()
      .eq('group_id', activeGroup.id)
      .eq('user_id', userId)
      .select('user_id')
      .maybeSingle();
    if (result.error || !result.data) return result.error?.message || 'No tienes permiso para eliminar a ese usuario.';

    setRemoteMembersByGroup((current) => ({
      ...current,
      [activeGroup.id]: (current[activeGroup.id] || []).filter((member) => member.id !== userId),
    }));
    setSyncTick((value) => value + 1);
    return null;
  }, [activeGroup]);

  const pressKey = useCallback(async (rawKey: string) => {
    if (!activeSolution) {
      setMessage('El reto de hoy todavia no esta disponible');
      return;
    }
    if (game.completed || isValidatingWord) return;
    if (rawKey === '⌫') {
      setCurrentGuess((value) => value.slice(0, -1));
      setMessage('Escribe una palabra de 5 letras');
      void Haptics.selectionAsync();
      return;
    }
    if (rawKey === 'ENTER') {
      if (currentGuess.length !== 5) {
        const lengthMessage = 'La palabra debe tener 5 letras';
        setMessage(lengthMessage);
        setToastMessage(lengthMessage);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }
      setIsValidatingWord(true);
      try {
        const functionName = `validate-word?word=${encodeURIComponent(currentGuess)}`;
        const { data, error } = await supabase.functions.invoke<{ ok?: boolean; error?: string }>(functionName, {
          headers: { 'x-word': currentGuess },
          method: 'GET',
        });
        if (error || data?.error) {
          const validationError = 'No se ha podido validar la palabra';
          setMessage(validationError);
          setToastMessage(validationError);
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          return;
        }
        if (data?.ok !== true) {
          const invalidMessage = 'La palabra introducida no existe';
          setMessage(invalidMessage);
          setToastMessage(invalidMessage);
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          return;
        }
      } catch {
        const validationError = 'No se ha podido validar la palabra';
        setMessage(validationError);
        setToastMessage(validationError);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      } finally {
        setIsValidatingWord(false);
      }
      const now = Date.now();
      const nextGuesses = [...game.guesses, currentGuess];
      const won = currentGuess === activeSolution;
      const completed = won || nextGuesses.length === 6;
      updateGame((current) => ({
        ...current,
        startedAt: current.startedAt || now,
        guesses: nextGuesses,
        completed,
        won,
        elapsedSeconds: completed ? Math.max(18, Math.round((now - (current.startedAt || now)) / 1000)) : null,
      }));
      setCurrentGuess('');
      setMessage(completed ? (won ? `¡Muy bien! La palabra era ${activeSolution}` : `La palabra era ${activeSolution}`) : `${6 - nextGuesses.length} intentos restantes`);
      void Haptics.notificationAsync(won ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
      return;
    }
    if (/^[A-ZÑ]$/.test(rawKey) && currentGuess.length < 5) {
      if (!game.startedAt) updateGame((current) => ({ ...current, startedAt: Date.now() }));
      setCurrentGuess((value) => `${value}${rawKey}`);
      setMessage(currentGuess.length === 4 ? 'Pulsa Enter para comprobar' : 'Escribe una palabra de 5 letras');
      void Haptics.selectionAsync();
    }
  }, [activeSolution, currentGuess, game, isValidatingWord, updateGame]);

  const setGuessAt = useCallback((index: number, letter: string) => {
    if (!activeSolution) {
      setMessage('El reto de hoy todavia no esta disponible');
      return;
    }
    if (game.completed || index < 0 || index > 4) return;
    if (!game.startedAt) updateGame((current) => ({ ...current, startedAt: Date.now() }));
    setCurrentGuess((value) => {
      const characters = Array.from(value.padEnd(5, ' ')).slice(0, 5);
      characters[index] = letter || ' ';
      return characters.join('').replace(/\s+$/, '');
    });
    if (letter) void Haptics.selectionAsync();
  }, [activeSolution, game.completed, game.startedAt, updateGame]);

  const selfMember = useMemo<Member>(() => ({
    id: 'self',
    name: profileName(state.profile),
    initials: profileInitials(state.profile),
    color: '#386B51',
    attempts: game.completed && game.won ? game.guesses.length : null,
    seconds: game.completed ? game.elapsedSeconds : null,
    streak: game.completed && game.won ? 1 : 0,
    avg: game.completed && game.won ? game.guesses.length : 0,
  }), [game, state.profile]);

  const members = useMemo(() => {
    if (!activeGroup) return [];
    const remoteMembers = remoteMembersByGroup[activeGroup.id] || [];
    return remoteMembers.length ? remoteMembers : [selfMember];
  }, [activeGroup, remoteMembersByGroup, selfMember]);

  const allMembers = useMemo(() => {
    if (!activeGroup) return [];
    const unique = new Map<string, Member>();
    Object.values(remoteMembersByGroup).flat().forEach((member) => unique.set(member.id, member));
    if (!unique.size) unique.set('self', selfMember);
    return Array.from(unique.values());
  }, [activeGroup, remoteMembersByGroup, selfMember]);

  const currentStreak = useMemo(() => {
    const history = remoteHistory.length ? remoteHistory : state.history;
    if (game.completed && !game.won) return 0;
    let streak = 0;
    for (let index = history.length - 1; index >= 0; index -= 1) {
      if (!history[index].won) break;
      streak += 1;
    }
    if (game.completed && game.won) streak += 1;
    return streak;
  }, [game, remoteHistory, state.history]);

  const shareText = useCallback(async (text: string) => {
    try { await Share.share({ title: 'Palabra', message: text }); }
    catch { Alert.alert('No se ha podido compartir', 'Inténtalo de nuevo en unos segundos.'); }
  }, []);

  const shareResult = useCallback(async () => {
    if (!activeSolution) return;
    const grid = game.guesses.map((guess) => evaluateGuess(guess, activeSolution).map((tile) => ({ correct: '🟩', present: '🟨', absent: '⬜' })[tile]).join('')).join('\n');
    await shareText(`Palabra ${game.won ? `${game.guesses.length}/6` : 'X/6'}\n${grid}\n\n¿Puedes superarme?`);
  }, [activeSolution, game, shareText]);

  const shareInvite = useCallback(() => shareText(`Únete a "${state.group.name}" en Palabra con el código ${state.group.code}. ¿Quién adivina mejor?`), [shareText, state.group]);
  const shareStats = useCallback(() => {
    const wonGames = remoteHistory.filter((entry) => entry.won);
    const average = wonGames.reduce((total, entry) => total + entry.attempts, 0) / Math.max(1, wonGames.length);
    return shareText(`${profileName(state.profile)} en Palabra: racha de ${currentStreak} días y media de ${average.toFixed(1).replace('.', ',')} intentos.`);
  }, [currentStreak, remoteHistory, shareText, state.profile]);

  const value = useMemo<ContextValue>(() => ({
    ready,
    authReady,
    isAuthenticated: Boolean(authUserId),
    state: { ...state, history: remoteHistory.length ? remoteHistory : state.history },
    game,
    solution: activeSolution,
    members,
    allMembers,
    groups,
    activeGroup,
    isActiveGroupOwner,
    setActiveGroup,
    createGroup,
    joinGroupByCode,
    renameActiveGroup,
    removeMemberFromActiveGroup,
    register,
    login,
    pressKey,
    setGuessAt,
    currentGuess,
    message,
    toastMessage,
    isValidatingWord,
    shareResult,
    shareInvite,
    shareStats,
    currentStreak,
    profile: { id: authUserId || '', name: profileName(state.profile), username: accountProfile.username, email: authEmail, notificationsEnabled: accountProfile.notificationsEnabled },
    notifications,
    unreadNotifications: notifications.filter((notification) => !notification.readAt).length,
    setNotificationsEnabled,
    markNotificationsRead,
    signOut,
    deleteAccount,
  }), [accountProfile, activeGroup, activeSolution, allMembers, authEmail, authReady, authUserId, createGroup, currentGuess, currentStreak, deleteAccount, game, groups, isActiveGroupOwner, isValidatingWord, joinGroupByCode, login, markNotificationsRead, members, message, notifications, pressKey, ready, register, remoteHistory, removeMemberFromActiveGroup, renameActiveGroup, setActiveGroup, setGuessAt, setNotificationsEnabled, shareInvite, shareResult, shareStats, signOut, state, toastMessage]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const value = useContext(GameContext);
  if (!value) throw new Error('useGame debe usarse dentro de GameProvider');
  return value;
}
