import { Platform } from 'react-native';
import { ShowroomProduct } from '../data/supplierShowroom';
import { QuoteDraftState } from '../../shared/quoteEngine';

export type DesignVersionKind = 'original' | 'edited_photo' | 'concept_render' | '3d_view';

export interface DesignVersion {
  id: string;
  label: string;
  kind: DesignVersionKind;
  imageUri: string;
  instruction?: string;
  projectType?: string;
  approved?: boolean;
  createdAt: number;
}

export interface SetuAiProject {
  id: string;
  name: string;
  updatedAt: number;
  location: string;
  activeProjectType: string;
  activeCustomTopic: string;
  originalPhotoUri: string;
  activeSitePhotoUri: string;
  sceneContextPrompt: string;
  targetZone: string;
  protectedObjects: string[];
  measurements: string;
  customerBudget: number;
  selectedProducts: ShowroomProduct[];
  designVersions: DesignVersion[];
  currentVersionIdx: number;
  approvedVersionId?: string;
  quoteDraftState: QuoteDraftState | null;
  lastQuotation?: any;
  messages: any[];
}

const PROJECTS_INDEX_KEY = 'setu_ai_projects_index_v2';
const ACTIVE_PROJECT_ID_KEY = 'setu_ai_active_project_id_v2';
const MEDIA_PREFIX = 'setu_ai_media_ref_';

function safeGet(key: string): string | null {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // ignore private browsing / SSR
  }
  return null;
}

function safeSet(key: string, value: string): boolean {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
      return true;
    }
  } catch {
    // quota exceeded or restricted storage
  }
  return false;
}

function safeRemove(key: string): void {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

/**
 * Stores a durable reference for heavy base64 photos separately from chat turn history
 * so freeing old turn RAM never loses the room's original or approved image.
 */
export function saveDurableMediaRef(refKey: string, uriOrData: string): string {
  if (!uriOrData || !refKey) return '';
  if (uriOrData.startsWith('http://') || uriOrData.startsWith('https://')) {
    return uriOrData;
  }
  const storageKey = `${MEDIA_PREFIX}${refKey}`;
  const ok = safeSet(storageKey, uriOrData);
  return ok ? uriOrData : uriOrData;
}

export function loadDurableMediaRef(refKey: string): string {
  if (!refKey) return '';
  return safeGet(`${MEDIA_PREFIX}${refKey}`) || '';
}

export function clearDurableMediaRef(refKey: string): void {
  if (!refKey) return;
  safeRemove(`${MEDIA_PREFIX}${refKey}`);
}

export function createEmptyProject(name = 'नया प्रोजेक्ट 1', location = 'भोपाल'): SetuAiProject {
  const id = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    name,
    updatedAt: Date.now(),
    location,
    activeProjectType: '',
    activeCustomTopic: '',
    originalPhotoUri: '',
    activeSitePhotoUri: '',
    sceneContextPrompt: '',
    targetZone: '',
    protectedObjects: [],
    measurements: '',
    customerBudget: 0,
    selectedProducts: [],
    designVersions: [],
    currentVersionIdx: -1,
    approvedVersionId: undefined,
    quoteDraftState: null,
    lastQuotation: null,
    messages: [],
  };
}

export function listAiProjects(): SetuAiProject[] {
  const raw = safeGet(PROJECTS_INDEX_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.id === 'string')
      .map((p) => {
        const orig = p.originalPhotoUri || loadDurableMediaRef(`${p.id}_orig`);
        const active = p.activeSitePhotoUri || loadDurableMediaRef(`${p.id}_active`) || orig;
        return {
          ...p,
          originalPhotoUri: orig || '',
          activeSitePhotoUri: active || '',
        };
      })
      .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function getActiveAiProjectId(): string {
  return safeGet(ACTIVE_PROJECT_ID_KEY) || '';
}

export function setActiveAiProjectId(id: string): void {
  if (id) safeSet(ACTIVE_PROJECT_ID_KEY, id);
}

export function upsertAiProject(proj: SetuAiProject): SetuAiProject[] {
  if (proj.originalPhotoUri) saveDurableMediaRef(`${proj.id}_orig`, proj.originalPhotoUri);
  if (proj.activeSitePhotoUri) saveDurableMediaRef(`${proj.id}_active`, proj.activeSitePhotoUri);

  const sanitizedMsgs = (Array.isArray(proj.messages) ? proj.messages : []).slice(-20).map((m) => ({
    ...m,
    photoUri: m?.photoUri && String(m.photoUri).startsWith('http') ? m.photoUri : undefined,
    payload: m?.payload
      ? {
          ...m.payload,
          editedImageBase64:
            m.payload.editedImageBase64 && String(m.payload.editedImageBase64).startsWith('http')
              ? m.payload.editedImageBase64
              : undefined,
          renderedImageUrl:
            m.payload.renderedImageUrl && String(m.payload.renderedImageUrl).startsWith('http')
              ? m.payload.renderedImageUrl
              : undefined,
        }
      : undefined,
  }));

  const compactVersions = (Array.isArray(proj.designVersions) ? proj.designVersions : []).slice(-8).map((v) => {
    const saved = v.imageUri ? saveDurableMediaRef(`${proj.id}_v_${v.id}`, v.imageUri) : '';
    return {
      ...v,
      imageUri: saved && saved.length < 4000 ? saved : '',
    };
  });

  const compactProj: SetuAiProject = {
    ...proj,
    updatedAt: Date.now(),
    originalPhotoUri: proj.originalPhotoUri?.startsWith('http') ? proj.originalPhotoUri : '',
    activeSitePhotoUri: proj.activeSitePhotoUri?.startsWith('http') ? proj.activeSitePhotoUri : '',
    designVersions: compactVersions,
    messages: sanitizedMsgs,
  };

  const existing = listAiProjects().filter((p) => p.id !== proj.id);
  const nextRaw = [compactProj, ...existing].slice(0, 12);
  if (!safeSet(PROJECTS_INDEX_KEY, JSON.stringify(nextRaw))) {
    // Retry trimming messages further if localStorage quota is tight
    const leaner = nextRaw.map((p, idx) =>
      idx === 0 ? { ...p, messages: p.messages.slice(-8) } : { ...p, messages: p.messages.slice(-4) }
    );
    safeSet(PROJECTS_INDEX_KEY, JSON.stringify(leaner));
  }
  setActiveAiProjectId(proj.id);

  return [proj, ...existing].slice(0, 12);
}

export function hydrateProjectVersions(proj: SetuAiProject): SetuAiProject {
  const hydratedOrig = proj.originalPhotoUri || loadDurableMediaRef(`${proj.id}_orig`);
  const hydratedActive = proj.activeSitePhotoUri || loadDurableMediaRef(`${proj.id}_active`) || hydratedOrig;
  const hydratedVersions = (proj.designVersions || []).map((v) => ({
    ...v,
    imageUri: v.imageUri || loadDurableMediaRef(`${proj.id}_v_${v.id}`) || '',
  }));
  return {
    ...proj,
    originalPhotoUri: hydratedOrig,
    activeSitePhotoUri: hydratedActive,
    designVersions: hydratedVersions.filter((v) => Boolean(v.imageUri)),
  };
}

export function deleteAiProject(id: string): SetuAiProject[] {
  const current = listAiProjects();
  const target = current.find((p) => p.id === id);
  if (target) {
    clearDurableMediaRef(`${id}_orig`);
    clearDurableMediaRef(`${id}_active`);
    (target.designVersions || []).forEach((v) => clearDurableMediaRef(`${id}_v_${v.id}`));
  }
  const remaining = current.filter((p) => p.id !== id);
  safeSet(PROJECTS_INDEX_KEY, JSON.stringify(remaining));
  return remaining;
}

export function exportAiProjectJson(proj: SetuAiProject): boolean {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
  try {
    const cleanName = (proj.name || 'SETU-Project')
      .replace(/[^a-zA-Z0-9\u0900-\u097F_-]+/g, '-')
      .slice(0, 32);
    const jsonStr = JSON.stringify(hydrateProjectVersions(proj), null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SETU-Project-${cleanName || proj.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}
