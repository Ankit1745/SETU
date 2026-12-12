import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Image,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  Pressable,
} from 'react-native';
import { showAppAlert } from '../utils/appAlert';
import { Ionicons, FontAwesome5, MaterialIcons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { Language, pickLang } from '../i18n/translations';
import { FullPageOverlay } from './FullPageOverlay';
import { SetuIcon } from './SetuIcon';
import { getSetuLogo } from '../constants/logos';
import { Contractor, MaterialItem } from '../data/mockData';
import { ApiService } from '../services/api';
import { pickImageFromGallery, capturePhotoFromCamera } from '../utils/mediaPicker';
import { openWhatsAppChat } from '../utils/whatsapp';
import {
  speakSetuVoice,
  stopSetuVoicePlayback,
  setSetuVoiceMuted,
} from '../utils/setuVoice';
import { pushBackHandler } from '../utils/webBackHandler';
import { SpaceDesignCanvas, SetuVisualPlan } from './SpaceDesignCanvas';
import { VisualMaterialPicker } from './VisualMaterialPicker';
import { ThreeWayQuotationCard, QuoteModeKey } from './ThreeWayQuotationCard';
import { FEATURE_FLAGS } from '../config/featureFlags';
import { GuidedVideoCaptureModal } from './GuidedVideoCaptureModal';
import { InteractiveSpacePlannerModal } from './InteractiveSpacePlannerModal';
import {
  parseExplicitBudget,
  parseStructuredQuoteInputs,
  QuoteDraftState,
} from '../../shared/quoteEngine';
import {
  RepairDiagnosis,
  isColorOrFinishOnlyEdit,
  wantsExplicitVisualPreview,
} from '../../shared/tradeTaxonomy';
import {
  SetuAiProject,
  DesignVersion,
  createEmptyProject,
  listAiProjects,
  getActiveAiProjectId,
  setActiveAiProjectId,
  upsertAiProject,
  hydrateProjectVersions,
  deleteAiProject,
  exportAiProjectJson,
  saveDurableMediaRef,
  clearDurableMediaRef,
} from '../utils/aiProjectStore';
import { useResponsive } from '../hooks/useResponsive';
import {
  ShowroomGroup,
  ShowroomProduct,
  ShowroomProjectType,
  ThreeWayQuotationData,
  normalizeProjectType,
  rankContractorsForProject,
  rankSupplierMaterialsForProject,
} from '../data/supplierShowroom';

export interface SetuQuotationItem {
  name: string;
  qtyRate: string;
  amount: number;
}

export interface SetuQuotation {
  includeQuotation: boolean;
  projectTitle: string;
  dimensionsSummary: string;
  estimatedDuration: string;
  items: SetuQuotationItem[];
  materialTotal: number;
  laborTotal: number;
  grandTotal: number;
  budgetFitNote?: string;
}

export interface SetuBookingPrefill {
  mode?: 'दिहाड़ी' | 'ठेका' | 'भाव_पूछें';
  includeMaterials?: boolean;
  description?: string;
  initialLaborEstimate?: number;
  initialMaterialEstimate?: number;
}

export interface SetuAssistantPayload {
  intentMode: 'repair' | 'build_design' | 'rate_quote' | 'observation';
  interactionStage?: 'repair' | 'explore_design' | 'quote_ready' | 'observation';
  tradeCategory: string;
  replyText: string;
  repairDiagnosis?: RepairDiagnosis;
  showMaterialPicker?: boolean;
  productPickerProjectType?: ShowroomProjectType | string;
  customMaterialGroups?: ShowroomGroup[] | null;
  sceneContextPrompt?: string;
  colorOnlyEdit?: boolean;
  targetZone?: string;
  protectedObjects?: string[];
  placementConfirmed?: boolean;
  measurementLabel?: string;
  isSafetyHazard?: boolean;
  safetyMessage?: string;
  visualPreviewReady?: boolean;
  photorealisticPrompt?: string;
  visualPlan?: SetuVisualPlan;
  renderedImageUrl?: string | null;
  editedImageBase64?: string | null;
  inPlaceEditRequired?: boolean;
  inPlaceEditPrompt?: string;
  textRenderRequired?: boolean;
  renderSeed?: number;
  sitePhotoUri?: string;
  serverHasPaidImageEditor?: boolean;
  isEditingInPhoto?: boolean;
  isTextRenderLoading?: boolean;
  inPhotoEditError?: string | null;
  activeImageEngine?: string | null;
  customerFeedback?: 'like' | 'dislike' | null;
  customerListeningSummary?: string[];
  customerRejections?: string[];
  popularMaterialIds?: string[];
  quotation?: SetuQuotation;
  threeWayQuotations?: ThreeWayQuotationData;
  customerBudget?: number | null;
  quoteDraftState?: QuoteDraftState | null;
  locality?: string;
  upsellPrompt?: string;
  quickReplies?: string[];
  recommendedMaterialIds?: string[];
  websiteAction?: 'NONE' | 'BOOK_PRO' | 'ORDER_MATERIAL' | 'POST_BUDGET_JOB';
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  photoUri?: string;
  payload?: SetuAssistantPayload;
}

interface SetuAIStudioModalProps {
  visible: boolean;
  onClose: () => void;
  language: Language;
  currentLocation: string;
  contractors: Contractor[];
  materials: MaterialItem[];
  initialPrompt?: string;
  onBookContractor: (contractor: Contractor, prefill?: SetuBookingPrefill) => void;
  onFilterCategory: (category: string) => void;
  onOpenBudgetJobPost?: (prefill?: { title?: string; category?: string; budget?: number }) => void;
  onOpen3DVideoStudio?: (photoBase64?: string, prompt?: string, sourceMode?: 'photo' | 'video_call' | 'size') => void;
  onOpenPartnerRegistration?: () => void;
  onOpenLocationPicker?: () => void;
  currentUser?: any;
  onRequestLogin?: () => void;
}

function detectCustomSubTopicClient(text = ''): string {
  const q = (text || '').toLowerCase();
  if (/\b(?:kitchen|cabinet|cabinets|wardrobe|almari|almirah|bathroom)\b|किचन|रसोई|कैबिनेट|अलमारी/.test(q)) return '';
  if (/मंदिर|\bmandir\b|\btemple\b|पूजा/.test(q)) return 'mandir';
  if (/काउंटर|\bcounter\b|दुकान|\bshop\b|\bshowroom\b|कैफे|\bcafe\b/.test(q)) return 'counter';
  if (/ड्रेसिंग|\bdressing\b|\bvanity\b|आईना|\bmirror\b/.test(q)) return 'dressing';
  if (/झूला|\bjhula\b|\bjhoola\b|\bswing\b/.test(q)) return 'jhula';
  if (/ऑफिस|\boffice\b|\bstudy\b|डेस्क|\bdesk\b|केबिन|\bcabin\b/.test(q)) return 'office';
  return '';
}

const BUDGET_PRESETS = [
  { labelHi: 'बजट तय नहीं', labelEn: 'No Cap', value: 0 },
  { labelHi: '₹15,000 तक', labelEn: 'Up to ₹15k', value: 15000 },
  { labelHi: '₹30,000 तक', labelEn: 'Up to ₹30k', value: 30000 },
  { labelHi: '₹60,000 तक', labelEn: 'Up to ₹60k', value: 60000 },
  { labelHi: '₹2 लाख+', labelEn: '₹2L+', value: 250000 },
];

// Render clean formatted headings, bold segments, and bullet lists without raw ** tokens
function renderAiMarkdownText(raw: string | undefined | null, baseStyle: any) {
  const lines = String(raw || '')
    .replace(/<[^>]*>/g, '')
    .split('\n');
  return lines.map((line, lineIdx) => {
    const trimmed = line.trim();
    const isHeading = /^#{1,3}\s+/.test(trimmed);
    const cleanLine = isHeading ? trimmed.replace(/^#{1,3}\s+/, '') : line;
    const parts = cleanLine.split(/(\*\*[^*]+\*\*|__[^_]+__)/g);
    return (
      <Text
        key={lineIdx}
        style={[
          baseStyle,
          isHeading && { fontWeight: '900', fontSize: 14.5, color: '#38BDF8', marginTop: 4, marginBottom: 2 },
          lineIdx < lines.length - 1 && { marginBottom: 3 },
        ]}
      >
        {parts.map((seg, segIdx) => {
          if (
            ((seg.startsWith('**') && seg.endsWith('**')) || (seg.startsWith('__') && seg.endsWith('__'))) &&
            seg.length > 4
          ) {
            return (
              <Text key={segIdx} style={{ fontWeight: '800', color: '#FFFFFF' }}>
                {seg.slice(2, -2)}
              </Text>
            );
          }
          return seg;
        })}
      </Text>
    );
  });
}

// Clean raw LLM text artifacts (stray HTML tags, excessive asterisks) safely for TTS & plain fields
function sanitizeAiDisplayText(raw?: string | null): string {
  return String(raw || '')
    .replace(/<[^>]*>/g, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\[([^\]]+)\]\((?:javascript|vbscript|data):[^)]*\)/gi, '$1')
    .trim();
}

const SETU_AI_DRAFT_KEY = 'setu_ai_chat_draft_v1';

interface AiChatDraft {
  messages: any[];
  customerBudget: number;
  activeProjectType: string;
  activeCustomTopic: string;
}

function loadAiChatDraft(): AiChatDraft | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(SETU_AI_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.messages)) return parsed as AiChatDraft;
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function clearAiChatDraft(): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(SETU_AI_DRAFT_KEY);
    }
  } catch {
    // ignore
  }
}

export const SetuAIStudioModal: React.FC<SetuAIStudioModalProps> = ({
  visible,
  onClose,
  language,
  currentLocation,
  contractors,
  materials,
  initialPrompt = '',
  onBookContractor,
  onFilterCategory,
  onOpenBudgetJobPost,
  onOpen3DVideoStudio,
  onOpenPartnerRegistration,
  onOpenLocationPicker,
  currentUser,
  onRequestLogin,
}) => {
  const isEn = language === 'en' || language === 'hinglish';
  const cityLabel = (currentLocation || 'भोपाल').split('•')[0].trim();

  // Universal Back Handler registration for Setu AI Studio
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (visible) {
      return pushBackHandler('setu_ai_studio', () => {
        onCloseRef.current();
        return true;
      }, 'ai');
    }
  }, [visible]);

  const [guestMsgCount, setGuestMsgCount] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const saved = window.sessionStorage.getItem('setu_guest_ai_count');
      return saved ? parseInt(saved, 10) : 0;
    }
    return 0;
  });

  const [initialBootProject] = useState<SetuAiProject>(() => {
    const existingList = listAiProjects();
    const activeId = getActiveAiProjectId();
    const found = existingList.find((p) => p.id === activeId) || existingList[0];
    if (found) return hydrateProjectVersions(found);
    return createEmptyProject('प्रोजेक्ट 1', cityLabel || 'भोपाल');
  });

  const [projectsList, setProjectsList] = useState<SetuAiProject[]>(() => {
    const existing = listAiProjects();
    return existing.length > 0 ? existing : [initialBootProject];
  });
  const [currentProjectId, setCurrentProjectId] = useState<string>(initialBootProject.id);
  const [currentProjectName, setCurrentProjectName] = useState<string>(initialBootProject.name);
  const [showProjectDrawer, setShowProjectDrawer] = useState<boolean>(false);
  const [renameProjectText, setRenameProjectText] = useState<string>(initialBootProject.name);

  const [initialAiDraft] = useState<AiChatDraft | null>(() => loadAiChatDraft());

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    initialBootProject.messages && initialBootProject.messages.length > 0
      ? (initialBootProject.messages as ChatMessage[])
      : Array.isArray(initialAiDraft?.messages)
      ? (initialAiDraft.messages as ChatMessage[])
      : []
  );
  const [inputText, setInputText] = useState('');
  const [pendingPhotoUri, setPendingPhotoUri] = useState<string>('');
  const [pendingPhotoBase64, setPendingPhotoBase64] = useState<string>('');

  // Active room / project workspace memory (with durable media refs & protected zones)
  const [activeSitePhotoUri, setActiveSitePhotoUri] = useState<string>(
    initialBootProject.activeSitePhotoUri || ''
  );
  const [activeSitePhotoBase64, setActiveSitePhotoBase64] = useState<string>(
    initialBootProject.activeSitePhotoUri || ''
  );
  const [sceneContextPrompt, setSceneContextPrompt] = useState<string>(
    initialBootProject.sceneContextPrompt || ''
  );
  const [activeProjectType, setActiveProjectType] = useState<string>(
    initialBootProject.activeProjectType || initialAiDraft?.activeProjectType || ''
  );
  const [activeCustomTopic, setActiveCustomTopic] = useState<string>(
    initialBootProject.activeCustomTopic || initialAiDraft?.activeCustomTopic || ''
  );
  const [lastSelectedProducts, setLastSelectedProducts] = useState<ShowroomProduct[]>(
    initialBootProject.selectedProducts || []
  );
  const [manualPickerMsgId, setManualPickerMsgId] = useState<string | null>(null);
  // P4 Feature-Flagged States: Guided Capture & 2D/3D Room Planner
  const [showVoiceTranscript] = useState<boolean>(false);
  const [showGuidedCapture, setShowGuidedCapture] = useState<boolean>(false);
  const [showSpacePlanner, setShowSpacePlanner] = useState<boolean>(false);

  // Target Zone, Protected Objects, Measurements & Versioned Design History
  const [targetZone, setTargetZone] = useState<string>(initialBootProject.targetZone || '');
  const [protectedObjects, setProtectedObjects] = useState<string[]>(
    initialBootProject.protectedObjects || []
  );
  const [customProtectedInput, setCustomProtectedInput] = useState<string>('');
  const [placementConfirmed, setPlacementConfirmed] = useState<boolean>(true);
  const [measurementLabel, setMeasurementLabel] = useState<string>(
    initialBootProject.measurements || ''
  );
  const [designVersions, setDesignVersions] = useState<DesignVersion[]>(
    initialBootProject.designVersions || []
  );
  const [currentVersionIdx, setCurrentVersionIdx] = useState<number>(
    initialBootProject.currentVersionIdx ?? (initialBootProject.designVersions?.length ? initialBootProject.designVersions.length - 1 : -1)
  );
  const [approvedVersionId, setApprovedVersionId] = useState<string>(
    initialBootProject.approvedVersionId || ''
  );
  const [loadingStageText, setLoadingStageText] = useState<string>('');

  // Customer Budget & Pre-Quote Drawer state
  const [customerBudget, setCustomerBudget] = useState<number>(
    initialBootProject.customerBudget || initialAiDraft?.customerBudget || 0
  );
  const [quoteDraftState, setQuoteDraftState] = useState<QuoteDraftState | null>(
    initialBootProject.quoteDraftState || null
  );
  const [customBudgetInput, setCustomBudgetInput] = useState<string>(
    initialBootProject.customerBudget || initialAiDraft?.customerBudget
      ? String(initialBootProject.customerBudget || initialAiDraft?.customerBudget)
      : ''
  );
  const [showBudgetDrawer, setShowBudgetDrawer] = useState<boolean>(false);
  const [quotePromptMsgId, setQuotePromptMsgId] = useState<string | null>(null);

  // Unified Gemini/ChatGPT-Style Composer Menus & Mode Selector
  type SetuAiEngineMode = 'AUTO' | 'PHOTO_DOCTOR' | 'COST_BOQ' | 'CREATE_IMAGE' | 'STUDIO_3D' | 'VIDEO_CALL';
  const [aiEngineMode, setAiEngineMode] = useState<SetuAiEngineMode>('AUTO');
  const [showPlusMenu, setShowPlusMenu] = useState<boolean>(false);
  const [showModeDropdown, setShowModeDropdown] = useState<boolean>(false);

  const actorRole: 'CUSTOMER' | 'PARTNER' | 'ADMIN' =
    currentUser?.role === 'ADMIN'
      ? 'ADMIN'
      : currentUser?.role === 'CONTRACTOR' || currentUser?.role === 'VENDOR'
      ? 'PARTNER'
      : 'CUSTOMER';

  // Built-in "2-Year-Old Easy" Conversational AI Partner Profile Creator
  const [aiOnboardStep, setAiOnboardStep] = useState<'IDLE' | 'CHOOSE_TIER' | 'FILL_DETAILS' | 'DONE'>('IDLE');
  const [aiOnboardTier, setAiOnboardTier] = useState<'SKILLED_WORKER' | 'TURNKEY_CONTRACTOR' | 'SUPPLIER'>('SKILLED_WORKER');
  const [aiOnboardVoiceText, setAiOnboardVoiceText] = useState('');
  const [aiOnboardParsing, setAiOnboardParsing] = useState(false);
  const [aiOnboardName, setAiOnboardName] = useState(currentUser?.name || '');
  const [aiOnboardPhone, setAiOnboardPhone] = useState(currentUser?.phone ? String(currentUser.phone).replace(/\D/g, '').slice(-10) : '');
  const [aiOnboardCity, setAiOnboardCity] = useState((currentLocation || 'भोपाल').split('•')[0].trim());
  const [aiOnboardSkillOrStore, setAiOnboardSkillOrStore] = useState('');
  const [aiOnboardRate, setAiOnboardRate] = useState('');
  const [aiOnboardConsent, setAiOnboardConsent] = useState(false);
  const [aiOnboardSubmitting, setAiOnboardSubmitting] = useState(false);
  const [aiOnboardError, setAiOnboardError] = useState('');
  const [aiOnboardResult, setAiOnboardResult] = useState<{ setuId?: string; applicationRefId?: string } | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [autoSpeakEnabled, setAutoSpeakEnabled] = useState<boolean>(true);

  const scrollRef = useRef<any>(null);
  const isSendingRef = useRef<boolean>(false);
  const sessionSeqRef = useRef<number>(0);
  const activeProjectIdRef = useRef<string>(initialBootProject.id);
  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<any>(null);
  const lastHandledPromptRef = useRef<string>('');
  const ttsActiveRef = useRef<boolean>(false);
  const autoSpeakEnabledRef = useRef<boolean>(true);
  const speakingMsgIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeProjectIdRef.current = currentProjectId;
    setActiveAiProjectId(currentProjectId);
  }, [currentProjectId]);

  useEffect(() => {
    const projectSnapshot: SetuAiProject = {
      id: currentProjectId,
      name: currentProjectName || 'प्रोजेक्ट 1',
      updatedAt: Date.now(),
      location: currentLocation || cityLabel,
      activeProjectType,
      activeCustomTopic,
      originalPhotoUri: designVersions.find((v) => v.kind === 'original')?.imageUri || activeSitePhotoUri,
      activeSitePhotoUri,
      sceneContextPrompt,
      targetZone,
      protectedObjects,
      measurements: measurementLabel,
      customerBudget,
      selectedProducts: lastSelectedProducts,
      designVersions,
      currentVersionIdx,
      approvedVersionId,
      quoteDraftState,
      messages,
    };
    upsertAiProject(projectSnapshot);

    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        const sanitizedMsgs = messages.slice(-15).map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          photoUri: m.photoUri && m.photoUri.startsWith('http') ? m.photoUri : undefined,
          payload: m.payload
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
        window.sessionStorage.setItem(
          SETU_AI_DRAFT_KEY,
          JSON.stringify({
            messages: sanitizedMsgs,
            customerBudget,
            activeProjectType,
            activeCustomTopic,
          })
        );
      }
    } catch {
      // ignore storage quota errors
    }
  }, [
    currentProjectId,
    currentProjectName,
    currentLocation,
    cityLabel,
    messages,
    customerBudget,
    activeProjectType,
    activeCustomTopic,
    activeSitePhotoUri,
    sceneContextPrompt,
    targetZone,
    protectedObjects,
    measurementLabel,
    lastSelectedProducts,
    designVersions,
    currentVersionIdx,
    approvedVersionId,
    quoteDraftState,
  ]);

  // Stop SETU voice playback & active microphone stream automatically whenever modal closes or unmounts
  useEffect(() => {
    let resetTimer: ReturnType<typeof setTimeout> | null = null;
    if (!visible) {
      ttsActiveRef.current = false;
      speakingMsgIdRef.current = null;
      stopSetuVoicePlayback();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      resetTimer = setTimeout(() => {
        setSpeakingMsgId(null);
        setIsListening(false);
      }, 0);
    }
    return () => {
      if (resetTimer) clearTimeout(resetTimer);
      ttsActiveRef.current = false;
      speakingMsgIdRef.current = null;
      stopSetuVoicePlayback();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, [visible]);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 120);
  }, []);

  const speakText = useCallback(
    (msgId: string, text: string) => {
      if (speakingMsgIdRef.current === msgId) {
        ttsActiveRef.current = false;
        speakingMsgIdRef.current = null;
        stopSetuVoicePlayback();
        setSpeakingMsgId(null);
        return;
      }
      const cleaned = sanitizeAiDisplayText(text);
      if (!cleaned) return;
      ttsActiveRef.current = true;
      speakingMsgIdRef.current = msgId;
      setSpeakingMsgId(msgId);

      speakSetuVoice({
        text: cleaned,
        language,
        onStart: () => {
          if (ttsActiveRef.current && speakingMsgIdRef.current === msgId) {
            setSpeakingMsgId(msgId);
          }
        },
        onEnd: () => {
          if (speakingMsgIdRef.current === msgId) {
            ttsActiveRef.current = false;
            speakingMsgIdRef.current = null;
            setSpeakingMsgId(null);
          }
        },
      });
    },
    [language]
  );

  const toggleAutoSpeak = () => {
    setAutoSpeakEnabled((prev) => {
      const next = !prev;
      autoSpeakEnabledRef.current = next;
      setSetuVoiceMuted(!next);
      if (!next) {
        ttsActiveRef.current = false;
        speakingMsgIdRef.current = null;
        stopSetuVoicePlayback();
        setSpeakingMsgId(null);
      }
      return next;
    });
  };

  const loadProjectStateIntoModal = (projRaw: SetuAiProject) => {
    const proj = hydrateProjectVersions(projRaw);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    sessionSeqRef.current += 1;
    activeProjectIdRef.current = proj.id;
    setCurrentProjectId(proj.id);
    setCurrentProjectName(proj.name);
    setRenameProjectText(proj.name);
    setMessages((proj.messages || []) as ChatMessage[]);
    setQuoteDraftState(proj.quoteDraftState || null);
    setCustomerBudget(proj.customerBudget || 0);
    setCustomBudgetInput(proj.customerBudget ? String(proj.customerBudget) : '');
    setActiveSitePhotoUri(proj.activeSitePhotoUri || '');
    setActiveSitePhotoBase64(proj.activeSitePhotoUri || '');
    setSceneContextPrompt(proj.sceneContextPrompt || '');
    setActiveProjectType(proj.activeProjectType || '');
    setActiveCustomTopic(proj.activeCustomTopic || '');
    setLastSelectedProducts(proj.selectedProducts || []);
    setTargetZone(proj.targetZone || '');
    setProtectedObjects(proj.protectedObjects || []);
    setMeasurementLabel(proj.measurements || '');
    const vers = proj.designVersions || [];
    setDesignVersions(vers);
    setCurrentVersionIdx(
      typeof proj.currentVersionIdx === 'number' && proj.currentVersionIdx >= 0
        ? Math.min(proj.currentVersionIdx, Math.max(-1, vers.length - 1))
        : vers.length - 1
    );
    setApprovedVersionId(proj.approvedVersionId || '');
    setPendingPhotoUri('');
    setPendingPhotoBase64('');
    setIsLoading(false);
    setLoadingStageText('');
    isSendingRef.current = false;
  };

  const handleCreateNewProject = () => {
    const num = projectsList.length + 1;
    const fresh = createEmptyProject(`प्रोजेक्ट ${num}`, currentLocation || cityLabel);
    upsertAiProject(fresh);
    setProjectsList(listAiProjects());
    loadProjectStateIntoModal(fresh);
    setShowProjectDrawer(false);
  };

  const handleSelectProject = (id: string) => {
    const target = listAiProjects().find((p) => p.id === id);
    if (target) {
      loadProjectStateIntoModal(target);
    }
    setShowProjectDrawer(false);
  };

  const handleRenameProject = () => {
    const clean = renameProjectText.trim();
    if (!clean) return;
    setCurrentProjectName(clean);
    const cur = listAiProjects().find((p) => p.id === currentProjectId);
    if (cur) {
      upsertAiProject({ ...hydrateProjectVersions(cur), name: clean });
      setProjectsList(listAiProjects());
    }
  };

  const handleDeleteProject = (id: string) => {
    const rem = deleteAiProject(id);
    if (id === currentProjectId) {
      if (rem.length > 0) {
        loadProjectStateIntoModal(rem[0]);
      } else {
        const fresh = createEmptyProject('प्रोजेक्ट 1', currentLocation || cityLabel);
        upsertAiProject(fresh);
        loadProjectStateIntoModal(fresh);
      }
    }
    setProjectsList(listAiProjects());
  };

  const handleSaveCurrentProject = () => {
    const snap: SetuAiProject = {
      id: currentProjectId,
      name: currentProjectName || 'प्रोजेक्ट 1',
      updatedAt: Date.now(),
      location: currentLocation || cityLabel,
      activeProjectType,
      activeCustomTopic,
      originalPhotoUri: designVersions.find((v) => v.kind === 'original')?.imageUri || activeSitePhotoUri,
      activeSitePhotoUri,
      sceneContextPrompt,
      targetZone,
      protectedObjects,
      measurements: measurementLabel,
      customerBudget,
      selectedProducts: lastSelectedProducts,
      designVersions,
      currentVersionIdx,
      approvedVersionId,
      quoteDraftState,
      messages,
    };
    upsertAiProject(snap);
    setProjectsList(listAiProjects());
    showAppAlert(
      isEn ? 'Project Saved' : 'प्रोजेक्ट सेव हुआ!',
      isEn ? `"${snap.name}" saved with all versions and quote history.` : `"${snap.name}" सभी वर्जन और कोटेशन सहित सुरक्षित सेव हो गया है।`
    );
  };

  const handleCancelRequest = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    sessionSeqRef.current += 1;
    setIsLoading(false);
    setLoadingStageText('');
    isSendingRef.current = false;
  };

  const applyDesignVersionAtIndex = (idx: number, nextVersionsList?: DesignVersion[]) => {
    const list = nextVersionsList || designVersions;
    if (idx < 0 || idx >= list.length) return;
    const ver = list[idx];
    setCurrentVersionIdx(idx);
    if (ver?.imageUri) {
      setActiveSitePhotoUri(ver.imageUri);
      setActiveSitePhotoBase64(ver.imageUri);
      saveDurableMediaRef(`${currentProjectId}_active`, ver.imageUri);
    }
  };

  const handleUndoDesign = () => {
    if (currentVersionIdx > 0) {
      applyDesignVersionAtIndex(currentVersionIdx - 1);
    }
  };

  const handleRedoDesign = () => {
    if (currentVersionIdx >= 0 && currentVersionIdx < designVersions.length - 1) {
      applyDesignVersionAtIndex(currentVersionIdx + 1);
    }
  };

  const handleApproveVersion = (versionId?: string) => {
    const idToApprove = versionId || designVersions[currentVersionIdx]?.id;
    if (!idToApprove) return;
    setApprovedVersionId(idToApprove);
    setDesignVersions((prev) =>
      prev.map((v) => ({ ...v, approved: v.id === idToApprove }))
    );
  };

  const handleResetChat = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    sessionSeqRef.current += 1;
    ttsActiveRef.current = false;
    speakingMsgIdRef.current = null;
    stopSetuVoicePlayback();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    clearAiChatDraft();
    clearDurableMediaRef(`${currentProjectId}_orig`);
    clearDurableMediaRef(`${currentProjectId}_active`);
    setMessages([]);
    setQuoteDraftState(null);
    setInputText('');
    setPendingPhotoUri('');
    setPendingPhotoBase64('');
    setActiveSitePhotoUri('');
    setActiveSitePhotoBase64('');
    setSceneContextPrompt('');
    setActiveProjectType('');
    setActiveCustomTopic('');
    setLastSelectedProducts([]);
    setTargetZone('');
    setProtectedObjects([]);
    setMeasurementLabel('');
    setDesignVersions([]);
    setCurrentVersionIdx(-1);
    setApprovedVersionId('');
    setManualPickerMsgId(null);
    setQuotePromptMsgId(null);
    setSpeakingMsgId(null);
    setIsListening(false);
    setIsLoading(false);
    setLoadingStageText('');
    isSendingRef.current = false;
  };

  const handleClearActiveSitePhoto = () => {
    clearDurableMediaRef(`${currentProjectId}_orig`);
    clearDurableMediaRef(`${currentProjectId}_active`);
    setActiveSitePhotoUri('');
    setActiveSitePhotoBase64('');
    setPendingPhotoUri('');
    setPendingPhotoBase64('');
    setSceneContextPrompt('');
    setTargetZone('');
    setProtectedObjects([]);
    setDesignVersions([]);
    setCurrentVersionIdx(-1);
    setApprovedVersionId('');
  };

  const handleAttachPhoto = async (source: 'camera' | 'gallery') => {
    const picked =
      source === 'camera' ? await capturePhotoFromCamera() : await pickImageFromGallery();
    if (!picked) return;
    const photoB64 = picked.base64 || picked.uri;
    setPendingPhotoUri(picked.uri);
    setPendingPhotoBase64(photoB64);
    setActiveSitePhotoUri(picked.uri);
    setActiveSitePhotoBase64(photoB64);
    saveDurableMediaRef(`${currentProjectId}_orig`, photoB64);
    saveDurableMediaRef(`${currentProjectId}_active`, photoB64);
    // Reset stale previous-room context whenever a new photo replaces an old one
    setSceneContextPrompt('');
    setTargetZone('');
    setProtectedObjects([]);
    const origVer: DesignVersion = {
      id: `orig_${Date.now()}`,
      label: 'Original',
      kind: 'original',
      imageUri: photoB64,
      createdAt: Date.now(),
    };
    setDesignVersions([origVer]);
    setCurrentVersionIdx(0);
    setApprovedVersionId('');
  };

  const triggerInPlaceEdit = useCallback(
    async (
      targetMsgId: string,
      sitePhotoB64: string,
      editPrompt: string,
      seed = 0,
      preferServer = false,
      projectType = 'custom',
      instructionSummary = ''
    ) => {
      if (!sitePhotoB64 || !editPrompt) return;
      const seqAtStart = sessionSeqRef.current;
      const projAtStart = activeProjectIdRef.current;
      setLoadingStageText(isEn ? 'Editing inside your photo...' : 'आपकी असली फोटो के अंदर एडिटिंग हो रही है...');
      setMessages((prev) =>
        prev.map((m) =>
          m.id === targetMsgId && m.payload
            ? { ...m, payload: { ...m.payload, isEditingInPhoto: true, inPhotoEditError: null } }
            : m
        )
      );

      let editRes: any = null;
      try {
        editRes = await ApiService.editPhotoInPlace({
          imageBase64: sitePhotoB64,
          editPrompt,
          seed,
          preferServer,
        });
      } catch (editErr: any) {
        editRes = { success: false, error: editErr?.message || 'In-photo edit failed' };
      }

      if (seqAtStart !== sessionSeqRef.current || projAtStart !== activeProjectIdRef.current) return;
      setLoadingStageText('');

      if (editRes?.success && editRes?.editedImageBase64) {
        const editedUri = editRes.editedImageBase64;
        setActiveSitePhotoUri(editedUri);
        setActiveSitePhotoBase64(editedUri);
        saveDurableMediaRef(`${projAtStart}_active`, editedUri);

        const curVersions = designVersions;
        const baseList: DesignVersion[] = curVersions.length > 0
          ? curVersions
          : [{
              id: `orig_${Date.now()}`,
              label: 'Original',
              kind: 'original',
              imageUri: sitePhotoB64,
              createdAt: Date.now(),
            }];
        const vNum = baseList.filter((v) => v.kind === 'edited_photo').length + 1;
        const nextVer: DesignVersion = {
          id: `edit_${Date.now()}`,
          label: `Edit v${vNum}`,
          kind: 'edited_photo',
          imageUri: editedUri,
          instruction: instructionSummary || editPrompt.slice(0, 80),
          projectType,
          createdAt: Date.now(),
        };
        const trimmed = [...baseList.slice(0, currentVersionIdx >= 0 ? currentVersionIdx + 1 : baseList.length), nextVer];
        setDesignVersions(trimmed);
        setCurrentVersionIdx(trimmed.length - 1);

        setMessages((prev) =>
          prev.map((m) =>
            m.id === targetMsgId && m.payload
              ? {
                  ...m,
                  payload: {
                    ...m.payload,
                    editedImageBase64: editedUri,
                    activeImageEngine: editRes.engine || 'SETU In-Photo Studio',
                    isEditingInPhoto: false,
                    inPhotoEditError: null,
                  },
                }
              : m
          )
        );
        return;
      }

      // Failed edits NEVER invent/replace the user's room photo with stock/generated rooms!
      // Preserve last good image cleanly and surface Retry + honest provider status.
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== targetMsgId || !m.payload) return m;
          return {
            ...m,
            payload: {
              ...m.payload,
              isEditingInPhoto: false,
              inPhotoEditError: editRes?.quotaExceeded
                ? 'QUOTA_EXCEEDED'
                : editRes?.error || 'इन-फोटो एडिट प्रदाता अभी उपलब्ध नहीं है — पिछली फोटो सुरक्षित है।',
            },
          };
        })
      );
    },
    [isEn, currentVersionIdx, designVersions]
  );

  const triggerTextDesignRender = useCallback(
    async (
      targetMsgId: string,
      prompt: string,
      seed = 42,
      projectType = 'custom',
      preferServer = false
    ) => {
      if (!prompt) return;
      const seqAtStart = sessionSeqRef.current;
      const projAtStart = activeProjectIdRef.current;
      setLoadingStageText(isEn ? 'Rendering concept design...' : 'कॉन्सेप्ट डिज़ाइन प्रीव्यू बन रहा है...');
      setMessages((prev) =>
        prev.map((m) =>
          m.id === targetMsgId && m.payload
            ? {
                ...m,
                payload: {
                  ...m.payload,
                  isEditingInPhoto: true,
                  isTextRenderLoading: true,
                  inPhotoEditError: null,
                },
              }
            : m
        )
      );

      let renderRes: any = null;
      try {
        renderRes = await ApiService.renderDesignInBackground({
          prompt,
          seed,
          projectType,
          preferServer,
        });
      } catch {
        renderRes = { success: false, busy: true };
      }

      if (seqAtStart !== sessionSeqRef.current || projAtStart !== activeProjectIdRef.current) return;
      setLoadingStageText('');

      if (renderRes?.success && renderRes?.renderedImageBase64) {
        const renderedUri = renderRes.renderedImageBase64;
        const vNum = designVersions.filter((v) => v.kind === 'concept_render').length + 1;
        const nextVer: DesignVersion = {
          id: `render_${Date.now()}`,
          label: `Render v${vNum}`,
          kind: 'concept_render',
          imageUri: renderedUri,
          instruction: prompt.slice(0, 80),
          projectType,
          createdAt: Date.now(),
        };
        const nextList = [...designVersions.slice(0, currentVersionIdx >= 0 ? currentVersionIdx + 1 : designVersions.length), nextVer];
        setDesignVersions(nextList);
        setCurrentVersionIdx(nextList.length - 1);
      }

      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== targetMsgId || !m.payload) return m;
          if (renderRes?.success && renderRes?.renderedImageBase64) {
            return {
              ...m,
              payload: {
                ...m.payload,
                renderedImageUrl: renderRes.renderedImageBase64,
                activeImageEngine: renderRes.engine || 'SETU Concept Studio',
                isEditingInPhoto: false,
                isTextRenderLoading: false,
                inPhotoEditError: null,
              },
            };
          }
          return {
            ...m,
            payload: {
              ...m.payload,
              renderedImageUrl: null,
              isEditingInPhoto: false,
              isTextRenderLoading: false,
              inPhotoEditError: isEn
                ? 'Concept render provider is currently unavailable — please retry.'
                : 'रेंडर प्रदाता अभी उपलब्ध नहीं है — कृपया पुनः प्रयास करें।',
            },
          };
        })
      );
    },
    [isEn, designVersions, currentVersionIdx]
  );

  const handleSendMessage = useCallback(
    async (
      overrideText?: string,
      chosenProducts?: ShowroomProduct[],
      regenerateSeed = 0,
      quoteRequested = false,
      budgetOverride?: number
    ) => {
      if (isSendingRef.current || isLoading) return;
      const textToSend = (overrideText !== undefined ? overrideText : inputText).trim();
      const photoToSendUri = pendingPhotoUri;
      const activeVersionUri =
        currentVersionIdx >= 0 && designVersions[currentVersionIdx]?.imageUri
          ? designVersions[currentVersionIdx].imageUri
          : '';
      const photoToSendB64 = pendingPhotoBase64 || activeVersionUri || activeSitePhotoBase64;
      const hasActivePhotoFlag = Boolean(photoToSendB64);
      const activeBudget = budgetOverride !== undefined ? budgetOverride : customerBudget;

      if (!textToSend && !photoToSendUri) return;

      // Local undo/redo command handling without wasting quota or hitting image generation
      if (/^(?:undo|पिछला\s*डिज़ाइन|वापस\s*जाओ)$/i.test(textToSend) && designVersions.length > 0) {
        if (overrideText === undefined) setInputText('');
        if (currentVersionIdx > 0) {
          const prevIdx = currentVersionIdx - 1;
          const prevVer = designVersions[prevIdx];
          setCurrentVersionIdx(prevIdx);
          if (prevVer?.imageUri) {
            setActiveSitePhotoUri(prevVer.imageUri);
            setActiveSitePhotoBase64(prevVer.imageUri);
          }
          setMessages((prev) => [
            ...prev.slice(-23),
            { id: 'u_' + Date.now(), role: 'user', text: textToSend },
            {
              id: 'a_' + Date.now(),
              role: 'assistant',
              text: isEn
                ? `Reverted cleanly to "${prevVer?.label || 'previous version'}". Protected objects remain intact.`
                : `पिछला वर्जन "${prevVer?.label || 'पिछली फोटो'}" वापस लागू कर दिया गया है।`,
              payload: {
                intentMode: 'observation',
                interactionStage: 'observation',
                tradeCategory: 'carpenter',
                replyText: `Restored ${prevVer?.label}`,
                productPickerProjectType: activeProjectType || 'kitchen',
                visualPreviewReady: true,
                visualPlan: {
                  designType: (activeProjectType as any) || 'kitchen',
                  title: currentProjectName || 'प्रोजेक्ट प्रीव्यू',
                  finishLabel: prevVer?.label || 'Restored',
                  dimensionsLabel: measurementLabel || 'अनुमानित साइज',
                  afterCaption: prevVer?.instruction || '',
                },
                editedImageBase64: prevVer?.kind === 'edited_photo' ? prevVer.imageUri : null,
                renderedImageUrl: prevVer?.kind === 'concept_render' ? prevVer.imageUri : null,
                sitePhotoUri: designVersions[0]?.imageUri || activeSitePhotoUri || undefined,
              },
            },
          ]);
        }
        return;
      }

      // 0.7 Intercept conversational partner registration / ID creation queries ("meri id bana do", "profile banao")
      const asksPartnerProfileCreation =
        /(?:meri\s*(?:id|profile)|id\s*(?:banao|banwao|bana\s*do)|profile\s*(?:banao|banani|register)|karigar\s*(?:id|ban|register)|supplier\s*(?:id|ban|register)|partner\s*register|प्रोफाइल\s*बना|आईडी\s*बना|रजिस्ट्रेशन\s*कर)/i.test(
          textToSend
        ) && !/ग्राहक|customer|rate|रेट|खोज/.test(textToSend);
      if (asksPartnerProfileCreation) {
        if (overrideText === undefined) setInputText('');
        setAiOnboardStep('CHOOSE_TIER');
        setAiOnboardError('');
        const promptTitle = isEn
          ? 'Easy! Let us build your SETU Partner Profile in 3 taps — choose your role below:'
          : 'बिल्कुल आसान! 3 छोटे कदमों में आपकी SETU पार्टनर प्रोफाइल बन जाएगी — नीचे चुनें आप कौन हैं:';
        setMessages((prev) => [
          ...prev,
          { id: 'u_' + Date.now(), role: 'user', text: textToSend },
          {
            id: 'a_' + Date.now(),
            role: 'assistant',
            text: promptTitle,
            payload: {
              intentMode: 'observation',
              interactionStage: 'observation',
              tradeCategory: 'all',
              replyText: promptTitle,
              quickReplies: [],
            },
          },
        ]);
        scrollToBottom();
        if (autoSpeakEnabledRef.current) speakText('onb_start', promptTitle);
        return;
      }

      // 1. Guest demo gate: allow 2 free successful questions, restore on failure/cancel
      if (!currentUser && guestMsgCount >= 2) {
        const lockMsg: ChatMessage = {
          id: 'lock_' + Date.now(),
          role: 'assistant',
          text: isEn
            ? '🔒 You have used your 2 free guest demo questions! Please login with your mobile number to get unlimited AI access, save your 3-way quotation, and connect with verified local contractors.'
            : '🔒 नमस्ते! आप अतिथि (Guest) के रूप में 2 डेमो सवाल पूछ चुके हैं। असीमित AI इस्तेमाल, पक्का 3-टाइप कोटेशन सुरक्षित करने और पास के कारीगर से सीधा काम कराने के लिए कृपया 1 मिनट में मोबाइल नंबर से लॉगिन करें।',
          payload: {
            intentMode: 'rate_quote',
            tradeCategory: 'all',
            replyText: isEn ? 'Please sign in to continue' : 'आगे बातचीत जारी रखने के लिए लॉगिन करें',
            quickReplies: [],
          },
        };
        setMessages((prev) => [...prev, lockMsg]);
        scrollToBottom();
        return;
      }

      const seqAtSend = sessionSeqRef.current;
      const projAtSend = activeProjectIdRef.current;
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      abortControllerRef.current = controller;
      isSendingRef.current = true;

      const userMsg: ChatMessage = {
        id: 'u_' + Date.now(),
        role: 'user',
        text:
          textToSend ||
          (isEn ? 'Uploaded site photo — please inspect & advise.' : 'यह फोटो देखें और सही मॉडल बताएं।'),
        photoUri: photoToSendUri || undefined,
      };

      const apiHistory = [...messages, userMsg].slice(-10).map((m) => ({
        role: m.role,
        text: m.text,
        hasImage: !!m.photoUri,
      }));
      setMessages((prev) => [...prev, userMsg].slice(-25));
      if (overrideText === undefined) setInputText('');
      setPendingPhotoUri('');
      setPendingPhotoBase64('');
      setManualPickerMsgId(null);
      setQuotePromptMsgId(null);
      setIsLoading(true);
      setLoadingStageText(
        photoToSendUri
          ? isEn ? 'Uploading & inspecting photo...' : 'फोटो अपलोड व विश्लेषण हो रहा है...'
          : isEn ? 'Analyzing request & local rates...' : 'आपका सवाल और स्थानीय दरें जांची जा रही हैं...'
      );
      scrollToBottom();

      // Keep activeProjectType sharp (preserve kitchen/wardrobe on color/shutter follow-ups!)
      const customSubTopic = detectCustomSubTopicClient(textToSend);
      const explicitCustomTopic = Boolean(customSubTopic);
      const detectedCurrent = normalizeProjectType(undefined, textToSend, activeProjectType);
      const switchedCustomSubtopic = Boolean(
        explicitCustomTopic && activeCustomTopic && customSubTopic !== activeCustomTopic
      );
      const switchedProject = Boolean(
        switchedCustomSubtopic ||
          (activeProjectType &&
            ((detectedCurrent !== 'custom' && detectedCurrent !== activeProjectType) ||
              (explicitCustomTopic && activeProjectType !== 'custom')))
      );

      if (switchedProject && !isColorOrFinishOnlyEdit(textToSend)) {
        setLastSelectedProducts([]);
      }
      if (explicitCustomTopic) {
        setActiveCustomTopic(customSubTopic);
      } else if (detectedCurrent !== 'custom') {
        setActiveCustomTopic('');
      }

      const effectiveActiveProject = explicitCustomTopic
        ? 'custom'
        : detectedCurrent !== 'custom'
        ? detectedCurrent
        : activeProjectType;

      const compactContractors = contractors.slice(0, 45).map((c) => ({
        id: c.id,
        name: c.name,
        category: c.category,
        dailyWageRate: c.dailyWageRate,
        contractUnitRate: c.contractUnitRate,
      }));
      const compactMaterials = materials.slice(0, 45).map((m) => ({
        id: m.id,
        name: m.name,
        brand: m.brand,
        category: m.category,
        sellingPrice: m.sellingPrice,
        storeName: m.storeName,
      }));
      const parsedTextBudget = parseExplicitBudget(textToSend) || 0;
      const nextQuoteDraft = parseStructuredQuoteInputs(textToSend, quoteDraftState);
      setQuoteDraftState(nextQuoteDraft);

      const effectiveBudget = parsedTextBudget > 0
        ? parsedTextBudget
        : nextQuoteDraft.budget && nextQuoteDraft.budget > 0
        ? nextQuoteDraft.budget
        : activeBudget > 0
        ? activeBudget
        : null;

      if (effectiveBudget && effectiveBudget > 0 && (parsedTextBudget > 0 || (nextQuoteDraft.budget && nextQuoteDraft.budget > 0))) {
        setCustomerBudget(effectiveBudget);
        setCustomBudgetInput(String(parsedTextBudget > 0 ? parsedTextBudget : effectiveBudget));
      }

      const effectiveModePrefix =
        aiEngineMode === 'PHOTO_DOCTOR' && !/photo|check|problem|leak|फोटो|जांच/i.test(textToSend)
          ? ''
          : '';
      void effectiveModePrefix;

      const hasBudgetOrQuoteIntent = Boolean(
        quoteRequested ||
        aiEngineMode === 'COST_BOQ' ||
        parsedTextBudget > 0 ||
        (nextQuoteDraft.budget && nextQuoteDraft.budget > 0) ||
        nextQuoteDraft.hasExplicitSpec ||
        /\b\d+\s*k\b|\b\d{4,7}\b|हजार|लाख|बजट|\bbudget\b|\brupaye\b|रुपए|रुपये|\brs\.?\b|₹|कोटेशन|कोटिशन|कौटेशन|\bcotion\b|\bquotation\b|\bquote\b|बिल|3-टाइप/i.test(textToSend)
      );

      const shouldSendImageToChat = Boolean(pendingPhotoBase64 || (!sceneContextPrompt && activeSitePhotoBase64));

      let resp: any = null;
      try {
        resp = await Promise.race([
          ApiService.setuChat({
            messages: apiHistory,
            imageBase64: shouldSendImageToChat ? photoToSendB64 : '',
            hasActiveSitePhoto: hasActivePhotoFlag,
            locality: currentLocation || cityLabel,
            language,
            budget: effectiveBudget,
            quoteRequested: hasBudgetOrQuoteIntent,
            activeProjectType: effectiveActiveProject,
            platformContractors: compactContractors,
            platformMaterials: compactMaterials,
            selectedProducts: chosenProducts || (switchedProject ? [] : lastSelectedProducts),
            sceneContextPrompt,
            regenerateSeed,
            quoteDraftState: nextQuoteDraft,
            targetZone,
            protectedObjects,
            placementConfirmed,
            measurementLabel,
            signal: controller?.signal,
          }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('नेटवर्क टाइमआउट — कृपया पुनः प्रयास करें।')), 45000)
          ),
        ]);
      } catch (reqErr: any) {
        resp = { success: false, error: reqErr?.message };
      } finally {
        if (seqAtSend === sessionSeqRef.current) {
          setIsLoading(false);
          setLoadingStageText('');
          isSendingRef.current = false;
        }
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }

      // Discard late/stale responses if project switched or user cancelled/reset
      if (seqAtSend !== sessionSeqRef.current || projAtSend !== activeProjectIdRef.current) return;
      if (resp?.aborted) return;

      if (resp?.success && resp?.data) {
        // Count successful guest turn ONLY after response succeeded cleanly (never on failed/cancelled turn)
        if (!currentUser) {
          const nextCount = guestMsgCount + 1;
          setGuestMsgCount(nextCount);
          if (typeof window !== 'undefined' && window.sessionStorage) {
            window.sessionStorage.setItem('setu_guest_ai_count', String(nextCount));
          }
        }

        const payload: SetuAssistantPayload = resp.data;
        if (payload.sceneContextPrompt) {
          setSceneContextPrompt(payload.sceneContextPrompt);
        }
        if (payload.productPickerProjectType) {
          setActiveProjectType(String(payload.productPickerProjectType));
        }
        if (payload.quoteDraftState) {
          setQuoteDraftState(payload.quoteDraftState);
        }
        if (payload.customerBudget && payload.customerBudget > 0) {
          const parsedB = Number(payload.customerBudget);
          setCustomerBudget(parsedB);
          setCustomBudgetInput(String(parsedB));
        }

        const isObsStage = payload.intentMode === 'observation' || payload.interactionStage === 'observation';
        const isRepairStage = payload.intentMode === 'repair' || payload.interactionStage === 'repair';
        const hasForceVisualPhrase = /photo\s*(?:बना|अपडेट|एडिट|edit|update|makeover)|इमेज बना|preview बना|बनाकर दिखाओ|लगाकर दिखाओ|बना दो|लगा दो|रख दो|सजा दो|बदल दो|bana do|laga do|rakh do|saja do|badal do|karke dikhao|aisa bana/i.test(textToSend);
        const isPureRateOrRepairAsk = !hasForceVisualPhrase && /रेट|rate|kitna|कितना खर्च|quotation|कोटेशन|रिपेयर|repair|कहाँ|where|how/i.test(textToSend);
        const userExplicitPhotoTransform = Boolean(
          photoToSendB64 &&
            !isObsStage &&
            !isRepairStage &&
            !isPureRateOrRepairAsk &&
            (hasForceVisualPhrase ||
              wantsExplicitVisualPreview(textToSend, {
                hasNewPhoto: Boolean(pendingPhotoBase64),
                hasActivePhoto: Boolean(photoToSendB64),
              }))
        );
        const needsInPlaceEdit = Boolean(
          !isObsStage &&
            !isRepairStage &&
            (payload.visualPreviewReady === true || userExplicitPhotoTransform) &&
            (payload.inPlaceEditRequired === true || userExplicitPhotoTransform) &&
            !payload.editedImageBase64 &&
            photoToSendB64
        );
        const needsTextRender = Boolean(
          !isObsStage &&
            payload.visualPreviewReady === true &&
            payload.textRenderRequired === true &&
            !needsInPlaceEdit &&
            !hasActivePhotoFlag &&
            !payload.editedImageBase64 &&
            !payload.renderedImageUrl &&
            payload.photorealisticPrompt
        );
        const turnSiteUri = needsInPlaceEdit ? (photoToSendUri || designVersions[0]?.imageUri || activeSitePhotoUri || undefined) : undefined;
        const assistantId = 'a_' + Date.now();
        const fallbackPlanForPhotoEdit = payload.visualPlan || {
          designType: (payload.productPickerProjectType || effectiveActiveProject || 'custom') as any,
          title: isEn ? 'Custom Photo Makeover' : 'फोटो के अंदर नया डिज़ाइन',
          finishLabel: isEn ? 'Room Structure Locked' : 'कमरे की दीवारें व साइज सुरक्षित',
          dimensionsLabel: isEn ? 'As Per Photo' : 'फोटो के अनुसार',
          afterCaption: isEn ? 'Edited directly inside your uploaded photo' : 'आपकी असली फोटो के अंदर नया बदलाव',
        };
        const assistantMsg: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          text: sanitizeAiDisplayText(payload.replyText),
          payload: needsInPlaceEdit
            ? {
                ...payload,
                visualPreviewReady: true,
                visualPlan: fallbackPlanForPhotoEdit,
                inPlaceEditRequired: true,
                sitePhotoUri: turnSiteUri,
                isEditingInPhoto: true,
              }
            : needsTextRender
            ? { ...payload, isEditingInPhoto: true, isTextRenderLoading: true }
            : payload,
        };
        setMessages((prev) => {
          const combined = [...prev, assistantMsg].slice(-25);
          let assistantSeen = 0;
          for (let i = combined.length - 1; i >= 0; i--) {
            if (combined[i].role === 'assistant') {
              assistantSeen += 1;
              if (assistantSeen > 4 && combined[i].payload?.editedImageBase64) {
                combined[i] = {
                  ...combined[i],
                  payload: { ...combined[i].payload!, editedImageBase64: null },
                };
              }
            }
          }
          return combined;
        });
        scrollToBottom();
        if (autoSpeakEnabledRef.current && assistantMsg.text) {
          speakText(assistantId, assistantMsg.text);
        }

        const renderPromptText =
          payload.photorealisticPrompt ||
          `Crisp 8K architectural interior photograph of spotless modern ${payload.visualPlan?.title || 'custom interior woodwork'}, crafted with ${payload.visualPlan?.finishLabel || 'natural teak wood and matte laminate'}, warm recessed LED lighting, no clutter, no text`;

        if (needsInPlaceEdit) {
          const fallbackEditPrompt =
            payload.inPlaceEditPrompt ||
            `Preserve the camera angle, walls, window, sink and existing objects while installing ONLY ${payload.visualPlan?.title || 'requested unit'} cleanly.`;
          triggerInPlaceEdit(
            assistantId,
            photoToSendB64,
            fallbackEditPrompt,
            regenerateSeed,
            Boolean(payload.serverHasPaidImageEditor),
            String(payload.productPickerProjectType || effectiveActiveProject || 'custom'),
            textToSend
          );
        } else if (needsTextRender) {
          triggerTextDesignRender(
            assistantId,
            renderPromptText,
            regenerateSeed || payload.renderSeed || Math.floor(Math.random() * 900000) + 100,
            String(payload.productPickerProjectType || 'custom'),
            Boolean(payload.serverHasPaidImageEditor)
          );
        }
      } else {
        const errText =
          resp?.error ||
          (isEn
            ? 'Could not reach SETU right now. Your guest quota was not deducted — please retry.'
            : 'अभी SETU से जुड़ने में दिक्कत आई — आपका प्रश्न कोटा नहीं काटा गया है, कृपया पुनः प्रयास करें।');
        const errMsg: ChatMessage = {
          id: 'err_' + Date.now(),
          role: 'assistant',
          text: errText,
        };
        setMessages((prev) => [...prev, errMsg].slice(-25));
        scrollToBottom();
      }
    },
    [
      isLoading,
      inputText,
      pendingPhotoUri,
      pendingPhotoBase64,
      activeSitePhotoUri,
      activeSitePhotoBase64,
      customerBudget,
      quoteDraftState,
      isEn,
      messages,
      scrollToBottom,
      activeProjectType,
      activeCustomTopic,
      currentLocation,
      cityLabel,
      language,
      contractors,
      materials,
      lastSelectedProducts,
      sceneContextPrompt,
      triggerInPlaceEdit,
      triggerTextDesignRender,
      speakText,
      currentUser,
      aiEngineMode,
      guestMsgCount,
      designVersions,
      currentVersionIdx,
      currentProjectName,
      measurementLabel,
      targetZone,
      protectedObjects,
      placementConfirmed,
    ]
  );

  useEffect(() => {
    if (!visible || !initialPrompt) return;
    if (initialPrompt === lastHandledPromptRef.current && messages.length > 0) return;
    lastHandledPromptRef.current = initialPrompt;
    const timer = setTimeout(() => {
      handleSendMessage(initialPrompt);
    }, 50);
    return () => clearTimeout(timer);
  }, [visible, initialPrompt, messages.length, handleSendMessage]);

  const handleVoiceInput = () => {
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      setIsListening(false);
      return;
    }
    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
    ) {
      try {
        const SpeechRec =
          (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        const recognition = new SpeechRec();
        recognition.lang = isEn ? 'en-IN' : 'hi-IN';
        recognition.continuous = false;
        recognition.interimResults = false;
        setIsListening(true);
        recognitionRef.current = recognition;

        recognition.onresult = (event: any) => {
          setIsListening(false);
          recognitionRef.current = null;
          const transcript = event.results?.[0]?.[0]?.transcript || '';
          if (transcript) {
            handleSendMessage(transcript);
          }
        };
        recognition.onerror = () => {
          recognitionRef.current = null;
          setIsListening(false);
        };
        recognition.onend = () => {
          recognitionRef.current = null;
          setIsListening(false);
        };
        recognition.start();
        return;
      } catch {
        recognitionRef.current = null;
        setIsListening(false);
      }
    }

    showAppAlert(
      isEn ? 'Voice Assistant' : 'बोलकर बताएं',
      isEn
        ? 'Microphone is not supported in this browser view. Please type your need below.'
        : 'कृपया माइक्रोफोन अनुमति दें या नीचे बॉक्स में अपनी बात लिखें।'
    );
  };

  const handleShareQuotationWhatsApp = (q: SetuQuotation, matchedPro?: Contractor) => {
    const itemsText = (q.items || [])
      .map((it) => `• ${it.name} (${it.qtyRate}) — ₹${Number(it.amount || 0).toLocaleString('en-IN')}`)
      .join('\n');

    const msg = `नमस्ते${matchedPro ? ` ${matchedPro.name} जी` : ''},
मैंने *SETU AI* पर अपने काम का कोटेशन व अनुमान बनवाया है:

🏠 *काम:* ${q.projectTitle}
📐 *नाप / अवधि:* ${q.dimensionsSummary} (${q.estimatedDuration})
📍 *शहर/इलाका:* ${currentLocation}

📦 *ज़रूरी सामान विवरण:*
${itemsText || '• साइट विज़िट पर तय किया जाएगा'}

💰 *सामान खर्च:* ₹${Number(q.materialTotal || 0).toLocaleString('en-IN')}
🔨 *कारीगर मजदूरी:* ₹${Number(q.laborTotal || 0).toLocaleString('en-IN')}
✅ *कुल अनुमानित बजट:* ₹${Number(q.grandTotal || 0).toLocaleString('en-IN')}

कृपया साइट विज़िट और पक्के काम के लिए समय बताएं।`;

    openWhatsAppChat(matchedPro?.phone || '', msg);
  };

  const applyCustomBudget = (valStr: string) => {
    setCustomBudgetInput(valStr);
    const parsed = parseInt(valStr.replace(/\D/g, ''), 10);
    setCustomerBudget(!isNaN(parsed) && parsed > 0 ? parsed : 0);
  };

  const logoSource = getSetuLogo(language);
  useResponsive();

  return (
    <FullPageOverlay visible={visible} onRequestClose={onClose} backgroundColor="#020617" zIndex={1300}>
      <View style={[styles.container, { maxWidth: 1020, width: '100%', alignSelf: 'center', flex: 1 }]}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 0}
          >
        {/* Clean Master Karigar Header */}
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerLeft}>
              <View style={styles.headerLogoBox}>
                <Image source={logoSource} style={styles.headerLogoImg} resizeMode="cover" />
              </View>
              <View style={styles.brandRow}>
                <Text style={styles.brandName}>SETU AI</Text>
                <View style={styles.expertPill}>
                  <Text style={styles.expertPillText} numberOfLines={1}>
                    {actorRole === 'ADMIN'
                      ? 'Admin AI'
                      : actorRole === 'PARTNER'
                      ? isEn ? 'Partner AI' : 'पार्टनर AI'
                      : isEn ? 'Customer AI' : 'ग्राहक AI'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                style={[styles.voiceToggleChip, { maxWidth: 74 }, showProjectDrawer && { borderColor: '#38BDF8', backgroundColor: '#0C4A6E' }]}
                onPress={() => {
                  setProjectsList(listAiProjects());
                  setShowProjectDrawer((v) => !v);
                }}
                activeOpacity={0.8}
                accessibilityLabel="Projects"
              >
                <Ionicons name="folder-open-outline" size={13} color="#38BDF8" />
                <Text style={[styles.voiceToggleText, { color: '#E0F2FE', flexShrink: 1 }]} numberOfLines={1}>
                  {currentProjectName}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.voiceToggleChip,
                  autoSpeakEnabled ? styles.voiceToggleChipActive : styles.voiceToggleChipMuted,
                ]}
                onPress={toggleAutoSpeak}
                activeOpacity={0.8}
                accessibilityLabel={autoSpeakEnabled ? 'Mute AI Voice' : 'Enable AI Voice'}
              >
                <Ionicons
                  name={autoSpeakEnabled ? 'volume-high' : 'volume-mute'}
                  size={13}
                  color={autoSpeakEnabled ? '#FBBF24' : '#94A3B8'}
                />
                <Text
                  style={[
                    styles.voiceToggleText,
                    { color: autoSpeakEnabled ? '#FDE68A' : '#94A3B8' },
                  ]}
                >
                  {autoSpeakEnabled ? 'ON' : isEn ? 'Mute' : 'म्यूट'}
                </Text>
              </TouchableOpacity>
              {messages.length > 0 && (
                <TouchableOpacity style={styles.iconCircleBtn} onPress={handleResetChat} activeOpacity={0.8}>
                  <Ionicons name="refresh" size={16} color="#CBD5E1" />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.iconCircleBtn}
                onPress={() => {
                  ttsActiveRef.current = false;
                  speakingMsgIdRef.current = null;
                  stopSetuVoicePlayback();
                  setSpeakingMsgId(null);
                  onClose();
                }}
                activeOpacity={0.8}
                accessibilityLabel="Close AI Studio"
              >
                <Ionicons name="close" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.headerSubRow}>
            <TouchableOpacity
              style={styles.headerLocChip}
              onPress={onOpenLocationPicker}
              activeOpacity={0.8}
            >
              <Ionicons name="location" size={12} color="#F59E0B" />
              <Text style={styles.headerLocText} numberOfLines={1}>
                {cityLabel}
              </Text>
              {onOpenLocationPicker ? (
                <Ionicons name="chevron-down" size={12} color="#94A3B8" />
              ) : null}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.headerBudgetChip, customerBudget > 0 && styles.headerBudgetChipActive]}
              onPress={() => setShowBudgetDrawer((v) => !v)}
              activeOpacity={0.8}
            >
              <Ionicons name="wallet-outline" size={12} color={customerBudget > 0 ? '#34D399' : '#CBD5E1'} />
              <Text style={[styles.headerBudgetText, customerBudget > 0 && styles.headerBudgetTextActive]} numberOfLines={1}>
                {customerBudget > 0
                  ? `₹${customerBudget.toLocaleString('en-IN')}`
                  : pickLang(language, 'बजट सेट', 'Set Budget', 'Budget Set')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {FEATURE_FLAGS.ENABLE_VOICE_CONTROLS && showVoiceTranscript && (
          <View style={styles.budgetDrawer}>
            <Text style={styles.budgetDrawerLabel}>
              📝 {isEn ? 'Latest Voice Transcript:' : 'वॉयस ट्रांसक्रिप्ट (लिखित रूप):'}
            </Text>
            <Text style={{ color: '#E2E8F0', fontSize: 12, lineHeight: 18 }}>
              {sanitizeAiDisplayText(
                [...messages].reverse().find((m) => m.role === 'assistant')?.text ||
                  (isEn ? 'Ask any renovation or cost question to see transcript.' : 'कोई भी डिज़ाइन या रेट प्रश्न पूछें — पूरा उत्तर यहाँ दिखेगा।')
              )}
            </Text>
          </View>
        )}

        {/* Per-Project Memory Manager Drawer (New, Resume, Rename, Save, Export, Delete) */}
        {showProjectDrawer && (
          <View style={styles.projectDrawer}>
            <View style={styles.projectDrawerTopRow}>
              <Text style={styles.projectDrawerTitle}>
                📁 {isEn ? 'Saved Rooms & Projects' : 'मेरे सेव प्रोजेक्ट्स (मेमोरी)'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity style={styles.projNewBtn} onPress={handleCreateNewProject}>
                  <Text style={styles.projNewText}>+ {isEn ? 'New' : 'नया प्रोजेक्ट'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.projBtnSmall} onPress={handleSaveCurrentProject}>
                  <Text style={styles.projBtnSmallText}>💾 {isEn ? 'Save' : 'सेव'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.projBtnSmall}
                  onPress={() => {
                    const target = listAiProjects().find((x) => x.id === currentProjectId);
                    if (target) {
                      const ok = exportAiProjectJson(target);
                      if (ok) {
                        showAppAlert(
                          isEn ? 'Exported' : 'एक्सपोर्ट हुआ',
                          isEn ? 'Project JSON exported cleanly.' : 'प्रोजेक्ट बैकअप फ़ाइल डाउनलोड हो गई।'
                        );
                      }
                    }
                  }}
                >
                  <Text style={styles.projBtnSmallText}>📤 {isEn ? 'Export' : 'Export'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.projRenameRow}>
              <TextInput
                style={styles.projRenameInput}
                value={renameProjectText}
                onChangeText={setRenameProjectText}
                placeholder={isEn ? 'Rename current project...' : 'प्रोजेक्ट का नाम बदलें...'}
                placeholderTextColor="#64748B"
              />
              <TouchableOpacity style={styles.projBtnSmall} onPress={handleRenameProject}>
                <Text style={styles.projBtnSmallText}>{isEn ? 'Rename' : 'नाम बदलें'}</Text>
              </TouchableOpacity>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                {projectsList.map((proj) => {
                  const isAct = proj.id === currentProjectId;
                  return (
                    <View key={proj.id} style={[styles.projItemPill, isAct && styles.projItemPillActive]}>
                      <TouchableOpacity onPress={() => handleSelectProject(proj.id)}>
                        <Text style={[styles.projItemText, isAct && { color: '#0F172A', fontWeight: '900' }]}>
                          {proj.name} ({proj.messages?.length || 0})
                        </Text>
                      </TouchableOpacity>
                      {projectsList.length > 1 && (
                        <TouchableOpacity onPress={() => handleDeleteProject(proj.id)} style={{ marginLeft: 4 }}>
                          <Ionicons name="trash-outline" size={13} color={isAct ? '#7F1D1D' : '#F87171'} />
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}

        {/* Expandable Top Budget Selector Drawer */}
        {showBudgetDrawer && (
          <View style={styles.budgetDrawer}>
            <Text style={styles.budgetDrawerLabel}>
              {isEn
                ? 'Choose your target budget — SETU will filter raw material grades & local pros automatically:'
                : 'अपना अनुमानित बजट चुनें — SETU उसी हिसाब से कच्चा माल और कारीगर दिखाएगा:'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.budgetPillsRow}>
                {BUDGET_PRESETS.map((bp) => {
                  const isActive = customerBudget === bp.value;
                  return (
                    <TouchableOpacity
                      key={bp.value}
                      style={[styles.budgetPresetPill, isActive && styles.budgetPresetPillActive]}
                      onPress={() => {
                        setCustomerBudget(bp.value);
                        setCustomBudgetInput(bp.value > 0 ? String(bp.value) : '');
                      }}
                    >
                      <Text style={[styles.budgetPresetText, isActive && styles.budgetPresetTextActive]}>
                        {isEn ? bp.labelEn : bp.labelHi}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
            <View style={styles.customBudgetRow}>
              <TextInput
                style={styles.customBudgetInput}
                value={customBudgetInput}
                onChangeText={applyCustomBudget}
                keyboardType="numeric"
                placeholder={isEn ? 'Or type custom ₹ (e.g. 25000)' : 'या खुद बजट ₹ लिखें (जैसे 25000)'}
                placeholderTextColor="#64748B"
              />
              <TouchableOpacity
                style={styles.budgetDoneBtn}
                onPress={() => setShowBudgetDrawer(false)}
              >
                <Text style={styles.budgetDoneText}>{isEn ? 'Apply' : 'सेव करें'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Main Chat Area */}
        <ScrollView
          ref={scrollRef}
          style={styles.chatScroll}
          contentContainerStyle={styles.chatContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 ? (
            <View style={styles.welcomeWrap}>
              <View style={styles.welcomeAvatar}>
                <Image source={logoSource} style={styles.welcomeAvatarImg} resizeMode="cover" />
              </View>
              <Text style={styles.welcomeTitle}>
                {actorRole === 'PARTNER'
                  ? pickLang(language, 'नमस्ते पार्टनर! क्या मदद चाहिए?', 'Hi Partner! How can SETU AI help?', 'Hi Partner! Kya madad chahiye?')
                  : actorRole === 'ADMIN'
                  ? pickLang(language, 'SETU एडमिन AI सहायक', 'SETU Admin AI Assistant', 'SETU Admin AI')
                  : pickLang(language, 'नमस्ते! आपको क्या काम करवाना है?', 'Hi! What work do you need?', 'Namaste! Kya kaam karwana hai?')}
              </Text>
              <Text style={styles.welcomeSub}>
                {pickLang(
                  language,
                  'नीचे + बटन से फोटो, वीडियो कॉल, 3D नक्शा या खर्च अनुमान चुनें — या सीधा लिखें।',
                  'Tap + below for Photo, Video Call, 3D Model or Cost Estimate — or just type.',
                  'Neeche + se Photo, Video Call, 3D Studio ya Kharch chunein — ya sidhe likhein.'
                )}
              </Text>

              <View style={styles.starterStack}>
                {(actorRole === 'PARTNER'
                  ? [
                      {
                        icon: '📋',
                        text: isEn
                          ? 'Make 3-tier quotation for a 10x8 modular kitchen'
                          : '10x8 मॉड्यूलर किचन का ग्राहक कोटेशन तैयार करो',
                      },
                      {
                        icon: '🧱',
                        text: isEn
                          ? 'Check today Cement, Sand & Plywood Mandi prices'
                          : 'आज का सीमेंट, रेत और प्लाईवुड मंडी भाव बताओ',
                      },
                      {
                        icon: '📐',
                        text: isEn
                          ? 'Open 3D Video Studio to show client design'
                          : 'ग्राहक को दिखाने के लिए 3D नक्शा व वीडियो बनाओ',
                        open3d: true,
                      },
                    ]
                  : [
                      {
                        icon: '🔧',
                        text: isEn
                          ? 'Plumber / Electrician / AC repair rate today'
                          : 'नल, बिजली या AC रिपेयर का आज का रेट क्या है?',
                      },
                      {
                        icon: '🛏️',
                        text: isEn
                          ? '30k budget double bed or wardrobe quotation'
                          : '₹30,000 बजट में डबल बेड या अलमारी का खर्च बताओ',
                      },
                      {
                        icon: '🏢',
                        text: isEn
                          ? 'Full home construction / interior contractor'
                          : 'पूरे घर निर्माण या रिनोवेशन के लिए ठेकेदार बताओ',
                      },
                    ]
                ).map((s: any, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.starterChip}
                    onPress={() => {
                      if (s.open3d && onOpen3DVideoStudio) {
                        onClose();
                        onOpen3DVideoStudio(activeSitePhotoBase64 || pendingPhotoBase64 || undefined, s.text, 'photo');
                      } else {
                        handleSendMessage(s.text);
                      }
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.starterIcon}>{s.icon}</Text>
                    <Text style={styles.starterText}>{s.text}</Text>
                    <Ionicons name="arrow-forward" size={14} color="#94A3B8" />
                  </TouchableOpacity>
                ))}
                {onOpenPartnerRegistration && actorRole !== 'ADMIN' && (
                  <TouchableOpacity
                    style={[styles.starterChip, { borderColor: '#EA580C', backgroundColor: 'rgba(234, 88, 12, 0.14)' }]}
                    onPress={() => {
                      setAiOnboardStep('CHOOSE_TIER');
                      setAiOnboardError('');
                      setAiOnboardResult(null);
                      scrollToBottom();
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.starterIcon}>👷</Text>
                    <Text style={[styles.starterText, { color: '#FDBA74', fontWeight: '800' }]}>
                      {pickLang(
                        language,
                        'कारीगर / ठेकेदार / सप्लायर ID बनवाएं (AI मदद से)',
                        'Create Karigar / Contractor / Store ID with AI',
                        'Karigar / Contractor / Store ID AI Se Banwayein'
                      )}
                    </Text>
                    <Ionicons name="arrow-forward" size={14} color="#FB923C" />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ) : (
            messages.map((msg, idx) => {
              if (msg.role === 'user') {
                return (
                  <View key={msg.id} style={styles.userMsgRow}>
                    <View style={styles.userBubble}>
                      {msg.photoUri ? (
                        <Image
                          source={{ uri: msg.photoUri }}
                          style={styles.userAttachedThumb}
                          resizeMode="cover"
                        />
                      ) : null}
                      <Text style={styles.userMsgText}>{msg.text}</Text>
                    </View>
                  </View>
                );
              }

              const p = msg.payload;
              const prevUserMsg = [...messages.slice(0, idx)].reverse().find((m) => m.role === 'user')?.text || '';
              const normalizedType = normalizeProjectType(
                p?.productPickerProjectType || activeProjectType,
                p?.productPickerProjectType && p.productPickerProjectType !== 'custom' ? '' : prevUserMsg,
                activeProjectType
              );
              const matchedPros = p
                ? rankContractorsForProject({
                    contractors,
                    tradeCategory: p.tradeCategory,
                    projectType: normalizedType,
                    locality: p.locality || currentLocation || cityLabel,
                    estimatedLaborBudget: p.threeWayQuotations?.onlyKarigar?.laborTotal || null,
                  })
                : [];
              const matchedPro = matchedPros[0];
              const matchedMats = p
                ? rankSupplierMaterialsForProject({
                    materials,
                    tradeCategory: p.tradeCategory,
                    projectType: normalizedType,
                    customerBudget: customerBudget > 0 ? customerBudget : p.customerBudget,
                    locality: p.locality || currentLocation || cityLabel,
                  })
                : [];

              const isLatestAssistant = idx === messages.length - 1;
              const isExploreStage = p?.interactionStage === 'explore_design' || (p?.visualPreviewReady && !p?.threeWayQuotations?.includeQuotation && p?.intentMode !== 'repair');
              const isPickerVisible = Boolean(
                manualPickerMsgId === msg.id ||
                  (p?.showMaterialPicker && (isLatestAssistant || p?.interactionStage === 'explore_design'))
              );
              const showThreeWay = Boolean(p?.threeWayQuotations?.includeQuotation === true);

              return (
                <View key={msg.id} style={styles.assistantMsgRow}>
                  <View style={styles.assistantHeaderBar}>
                    <View style={styles.miniSetuBadge}>
                      <Text style={styles.miniSetuText}>SETU</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.ttsBtn}
                      onPress={() => speakText(msg.id, msg.text)}
                      activeOpacity={0.75}
                    >
                      <Ionicons
                        name={speakingMsgId === msg.id ? 'volume-high' : 'volume-medium-outline'}
                        size={15}
                        color="#94A3B8"
                      />
                      <Text style={styles.ttsText}>
                        {speakingMsgId === msg.id ? (isEn ? 'Stop' : 'रुकें') : isEn ? 'Listen' : 'सुनें'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.assistantCard}>
                    {p?.isSafetyHazard && p?.safetyMessage ? (
                      <View style={styles.hazardBanner}>
                        <Ionicons name="warning" size={16} color="#FEF2F2" />
                        <Text style={styles.hazardText}>{p.safetyMessage}</Text>
                      </View>
                    ) : null}

                    <View style={{ marginBottom: 4 }}>{renderAiMarkdownText(msg.text, styles.assistantText)}</View>

                    {/* Guest Login Gate Button */}
                    {msg.id.startsWith('lock_') && onRequestLogin && (
                      <TouchableOpacity
                        style={{
                          backgroundColor: '#EA580C',
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          paddingVertical: 12,
                          paddingHorizontal: 16,
                          borderRadius: 10,
                          marginTop: 10,
                        }}
                        onPress={() => {
                          onClose();
                          onRequestLogin();
                        }}
                        activeOpacity={0.88}
                      >
                        <SetuIcon name="log-in" size={17} color="#FFFFFF" />
                        <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>
                          {pickLang(
                            language,
                            'मोबाइल नंबर से लॉगिन करें',
                            'Sign In for Unlimited AI Access',
                            'Mobile Number se Login Karein'
                          )}
                        </Text>
                        <SetuIcon name="arrow-right" size={15} color="#FFFFFF" />
                      </TouchableOpacity>
                    )}

                    {/* Customer Listening Confirmation Strip ("मैंने आपकी पसंद सुनी") */}
                    {Array.isArray(p?.customerListeningSummary) && p.customerListeningSummary.length > 0 ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6, marginBottom: 2 }}>
                        <View style={{ backgroundColor: '#064E3B', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 }}>
                          <Text style={{ color: '#A7F3D0', fontSize: 10, fontWeight: '800' }}>
                            👂 {isEn ? 'Heard your taste:' : 'आपकी पसंद समझी:'}
                          </Text>
                        </View>
                        {p.customerListeningSummary.map((chip, cIdx) => (
                          <View
                            key={cIdx}
                            style={{ backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#334155', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 }}
                          >
                            <Text style={{ color: '#FDE68A', fontSize: 10, fontWeight: '700' }}>
                              ✓ {chip}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : null}

                    {/* Structured Repair Diagnosis Card (visible issue, uncertainty, trade, scope, reference basis) */}
                    {p?.repairDiagnosis ? (
                      <View style={styles.diagCard}>
                        <View style={styles.diagHdr}>
                          <Text style={styles.diagTitle}>
                            🩺 {isEn ? 'Repair Diagnosis & Inspection' : 'तकनीकी जांच विवरण (Repair Diagnosis)'}
                          </Text>
                          {p.repairDiagnosis.needsQualifiedInspection ? (
                            <View style={styles.diagInspectBadge}>
                              <Text style={styles.diagInspectText}>
                                ⚠️ {isEn ? 'Inspection Needed' : 'साइट जांच जरूरी'}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.diagLine}>
                          <Text style={styles.diagBold}>{isEn ? 'Visible / Indicated: ' : 'संभावित समस्या: '}</Text>
                          {p.repairDiagnosis.visibleIssue}
                        </Text>
                        <Text style={styles.diagLine}>
                          <Text style={styles.diagBold}>{isEn ? 'Trade & Scope: ' : 'कारीगर व कार्य: '}</Text>
                          {p.repairDiagnosis.tradeLabel} • {p.repairDiagnosis.likelyScope}
                        </Text>
                        <Text style={styles.diagLine}>
                          <Text style={styles.diagBold}>{isEn ? 'Estimated Time: ' : 'अनुमानित समय: '}</Text>
                          {p.repairDiagnosis.timeRange}
                        </Text>
                        <Text style={styles.diagMuted}>
                          ❓ {isEn ? 'Uncertainty: ' : 'अनिश्चितता: '}{p.repairDiagnosis.uncertainty}
                        </Text>
                        {Array.isArray(p.repairDiagnosis.neededInfo) && p.repairDiagnosis.neededInfo.length > 0 ? (
                          <Text style={styles.diagMuted}>
                            📌 {isEn ? 'Still needed: ' : 'और जानकारी चाहिए: '}{p.repairDiagnosis.neededInfo.join(' • ')}
                          </Text>
                        ) : null}
                        <Text style={styles.diagBasis}>{p.repairDiagnosis.referenceBasis}</Text>
                        {p.repairDiagnosis.askAnotherAngle ? (
                          <TouchableOpacity
                            style={styles.diagPhotoBtn}
                            onPress={() => handleAttachPhoto('gallery')}
                            activeOpacity={0.85}
                          >
                            <Ionicons name="camera-outline" size={14} color="#FDE68A" />
                            <Text style={styles.diagPhotoBtnText}>
                              {isEn ? 'Add 2nd Angle Photo / Reference Size' : '📸 दूसरा एंगल / नाप फोटो जोड़ें'}
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ) : null}

                    {/* Visual Model Canvas */}
                    {p?.visualPreviewReady && p?.visualPlan ? (
                      <SpaceDesignCanvas
                        userPhotoUri={p.sitePhotoUri || (p.inPlaceEditRequired ? (designVersions[0]?.imageUri || activeSitePhotoUri) : undefined)}
                        renderedImageUri={p.editedImageBase64 || p.renderedImageUrl}
                        lastGoodImageUri={
                          currentVersionIdx >= 0 && designVersions[currentVersionIdx]?.imageUri
                            ? designVersions[currentVersionIdx].imageUri
                            : activeSitePhotoUri
                        }
                        isEditingPhoto={Boolean(p.isEditingInPhoto)}
                        isTextRender={Boolean(p.isTextRenderLoading)}
                        engineBadge={p.activeImageEngine}
                        inPhotoEditError={p.inPhotoEditError}
                        onRetryInPhotoEdit={() => {
                          const hdPrompt =
                            p.photorealisticPrompt ||
                            `Crisp 8K architectural interior photograph of spotless modern ${p.visualPlan?.title || 'custom interior woodwork'}, crafted with ${p.visualPlan?.finishLabel || 'natural wood and matte laminate'}, warm LED lighting, no clutter, no text`;
                          const retryBasePhoto =
                            (currentVersionIdx >= 0 && designVersions[currentVersionIdx]?.imageUri) ||
                            activeSitePhotoBase64;
                          if (p.inPlaceEditRequired && retryBasePhoto) {
                            triggerInPlaceEdit(
                              msg.id,
                              retryBasePhoto,
                              p.inPlaceEditPrompt ||
                                `Preserve the room camera angle, walls, window, sink and fixtures while building a clean ${p.visualPlan?.title || 'requested finish'}.`,
                              Math.floor(Math.random() * 900000) + 100,
                              Boolean(p.serverHasPaidImageEditor),
                              normalizedType,
                              msg.text
                            );
                          } else {
                            triggerTextDesignRender(
                              msg.id,
                              hdPrompt,
                              Math.floor(Math.random() * 900000) + 100,
                              normalizedType,
                              Boolean(p.serverHasPaidImageEditor)
                            );
                          }
                        }}
                        visualPlan={p.visualPlan}
                        language={language}
                        designVersions={designVersions}
                        currentVersionIdx={currentVersionIdx}
                        canUndo={currentVersionIdx > 0}
                        canRedo={currentVersionIdx >= 0 && currentVersionIdx < designVersions.length - 1}
                        onUndo={handleUndoDesign}
                        onRedo={handleRedoDesign}
                        onSelectVersion={(vIdx) => applyDesignVersionAtIndex(vIdx)}
                        onApproveVersion={handleApproveVersion}
                        onSaveProject={handleSaveCurrentProject}
                        approvedVersionId={approvedVersionId}
                        targetZone={p.targetZone || targetZone}
                        protectedObjects={p.protectedObjects || protectedObjects}
                        userFeedback={p.customerFeedback || null}
                        onFeedback={(rating, comment) => {
                          setMessages((prev) =>
                            prev.map((m) =>
                              m.id === msg.id && m.payload
                                ? { ...m, payload: { ...m.payload, customerFeedback: rating } }
                                : m
                            )
                          );
                          void ApiService.submitAiFeedback({
                            rating,
                            projectType: normalizedType,
                            locality: currentLocation || cityLabel,
                            selectedProducts: lastSelectedProducts,
                            comment,
                          });
                        }}
                        onQuickChangeStyle={(instruction) => {
                          handleSendMessage(
                            instruction,
                            lastSelectedProducts,
                            Math.floor(Math.random() * 900000) + 100
                          );
                        }}
                        onRegenerateAngle={() =>
                          handleSendMessage(
                            isEn
                              ? 'Generate another realistic design variation with the same raw materials'
                              : 'इसी कच्चे माल में एक नया डिज़ाइन लुक बनाकर दिखाओ',
                            lastSelectedProducts,
                            Math.floor(Math.random() * 900000) + 100
                          )
                        }
                      />
                    ) : null}

                    {/* Direct Bridge: Show Photo AI Makeover / 3D Studio ONLY when working on a visual preview or site photo */}
                    {p?.visualPreviewReady ? (
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                        {Boolean(p?.sitePhotoUri || activeSitePhotoBase64) && (
                          <TouchableOpacity
                            style={{
                              flex: 1,
                              minWidth: 160,
                              minHeight: 44,
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 7,
                              backgroundColor: '#EAB308',
                              borderRadius: 12,
                              paddingVertical: 10,
                              paddingHorizontal: 12,
                            }}
                            onPress={() => {
                              handleSendMessage(
                                isEn
                                  ? 'Transform this uploaded photo cleanly with modern interior design & generate a realistic AI preview image'
                                  : 'इस अपलोड की गई फोटो का नया आधुनिक डिज़ाइन बनाकर असली AI इमेज प्रीव्यू दिखाओ',
                                lastSelectedProducts,
                                Math.floor(Math.random() * 900000) + 100
                              );
                            }}
                            activeOpacity={0.85}
                          >
                            <SetuIcon name="sparkles" size={16} color="#111827" />
                            <Text style={{ color: '#111827', fontSize: 12.5, fontWeight: '900' }}>
                              {pickLang(language, '✨ AI फोटो डिज़ाइन बनाएं', '✨ AI Photo Makeover', '✨ AI Photo Design')}
                            </Text>
                          </TouchableOpacity>
                        )}
                        {onOpen3DVideoStudio && (
                          <TouchableOpacity
                            style={{
                              flex: 1,
                              minWidth: 160,
                              minHeight: 44,
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 7,
                              backgroundColor: '#111827',
                              borderWidth: 1,
                              borderColor: '#334155',
                              borderRadius: 12,
                              paddingVertical: 10,
                              paddingHorizontal: 12,
                            }}
                            onPress={() => {
                              stopSetuVoicePlayback();
                              const targetPhoto = p?.editedImageBase64 || p?.sitePhotoUri || activeSitePhotoBase64 || undefined;
                              const matchingUserText = [...messages].reverse().find((m) => m.role === 'user')?.text || '';
                              const promptHint = matchingUserText || sceneContextPrompt || p?.visualPlan?.title || p?.photorealisticPrompt || undefined;
                              onClose();
                              onOpen3DVideoStudio(targetPhoto, promptHint);
                            }}
                            activeOpacity={0.85}
                          >
                            <SetuIcon name="video" size={16} color="#FACC15" />
                            <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                              {pickLang(language, '🎬 स्टेप-बाय-स्टेप 3D वीडियो', '🎬 Step-by-Step 3D Video', '🎬 3D Video Studio')}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ) : null}

                    {/* Raw Materials Showroom Playground ("कच्चा माल चुनकर नया मॉडल बनाएं") */}
                    {isPickerVisible && p?.intentMode !== 'repair' ? (
                      <VisualMaterialPicker
                        key={`${normalizedType}_${activeCustomTopic || 'std'}_${(p?.customMaterialGroups || []).map((g) => g.groupId).join('_')}`}
                        projectType={normalizedType}
                        customGroups={p?.customMaterialGroups}
                        livePlatformMaterials={materials}
                        tradeCategory={p?.tradeCategory}
                        locality={p?.locality || currentLocation || cityLabel}
                        initialSelected={lastSelectedProducts}
                        popularMaterialIds={p?.popularMaterialIds || []}
                        budget={customerBudget > 0 ? customerBudget : p?.customerBudget}
                        language={language}
                        onSelectionChange={(items) => setLastSelectedProducts(items)}
                        onGenerateWithSelection={(items) => {
                          setLastSelectedProducts(items);
                          const names = items.map((i) => `${i.name} (₹${i.price}/${i.unit})`).join(', ');
                          handleSendMessage(
                            isEn
                              ? `Rebuild my design model realistically using these selected raw materials: ${names}`
                              : `इन चुने हुए कच्चे माल से मेरी जगह का नया असली मॉडल बनाकर दिखाओ: ${names}`,
                            items
                          );
                        }}
                        onRequestFinalQuote={(items) => {
                          setLastSelectedProducts(items);
                          setQuotePromptMsgId(msg.id);
                        }}
                      />
                    ) : null}

                    {/* Quick button to reopen raw material picker when hidden */}
                    {!isPickerVisible && p?.intentMode !== 'repair' && (p?.visualPreviewReady || showThreeWay) ? (
                      <TouchableOpacity
                        style={styles.changeMicaBtn}
                        onPress={() => setManualPickerMsgId(msg.id)}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="color-palette-outline" size={14} color="#FBBF24" />
                        <Text style={styles.changeMicaText}>
                          {isEn
                            ? 'Play With Different Raw Material Quality & Rates'
                            : 'अलग-अलग कच्चा माल (रेट & क्वालिटी) चुनकर मॉडल बदलें'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {/* Dedicated On-Demand "Now Give Me 3-Way Quotation" Confirmation Strip */}
                    {!showThreeWay && ((p?.visualPreviewReady && isExploreStage && !isPickerVisible) || quotePromptMsgId === msg.id) ? (
                      <View style={styles.quoteCtaCard}>
                        <View style={styles.quoteCtaHeader}>
                          <Ionicons name="calculator" size={16} color="#10B981" />
                          <Text style={styles.quoteCtaTitle}>
                            {isEn ? 'Ready For Exact Budget & 3-Way Quotation?' : 'डिज़ाइन पसंद आया? अब 3-टाइप कोटेशन पाएं!'}
                          </Text>
                        </View>
                        <Text style={styles.quoteCtaSub}>
                          {isEn
                            ? `Based on ${cityLabel} rates — get: ① Only Karigar ② Maal+Karigar ③ Only Raw Maal`
                            : `📍 ${cityLabel} के हिसाब से: ① बिना माल (सिर्फ कारीगर) ② माल + कारीगर ③ केवल कच्चा माल`}
                        </Text>

                        {/* Optional Inline Budget Input Before Generating Final Quote */}
                        <View style={styles.inlineBudgetRow}>
                          <TextInput
                            style={styles.inlineBudgetInput}
                            value={customBudgetInput}
                            onChangeText={applyCustomBudget}
                            keyboardType="numeric"
                            placeholder={isEn ? 'Target Budget ₹ (Optional)' : 'अपना बजट ₹ लिखें (वैकल्पिक)'}
                            placeholderTextColor="#64748B"
                          />
                          {onOpenLocationPicker ? (
                            <TouchableOpacity style={styles.inlineLocBtn} onPress={onOpenLocationPicker}>
                              <Ionicons name="location-outline" size={13} color="#FBBF24" />
                              <Text style={styles.inlineLocText} numberOfLines={1}>
                                {cityLabel}
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>

                        <TouchableOpacity
                          style={styles.getQuoteFinalBtn}
                          onPress={() =>
                            handleSendMessage(
                              customerBudget > 0
                                ? `मुझे अब ₹${customerBudget.toLocaleString('en-IN')} बजट और ${cityLabel} लोकेशन के अनुसार तीनों प्रकार (बिना माल केवल कारीगर, माल + कारीगर, और केवल माल) का कोटेशन दो`
                                : `मुझे अब ${cityLabel} लोकेशन के अनुसार तीनों प्रकार (बिना माल केवल कारीगर, माल + कारीगर, और केवल माल) का पक्का कोटेशन दो`,
                              lastSelectedProducts,
                              0,
                              true,
                              customerBudget
                            )
                          }
                          activeOpacity={0.88}
                        >
                          <Ionicons name="document-text" size={16} color="#022C22" />
                          <Text style={styles.getQuoteFinalText}>
                            {isEn ? 'Generate 3-Type Quotation Now' : '📋 मुझे अब 3-टाइप कोटेशन दो'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}

                    {/* 3-TYPE SMART QUOTATION CARD (On-Demand After Exploration) */}
                    {showThreeWay && p?.threeWayQuotations ? (
                      <ThreeWayQuotationCard
                        quotation={p.threeWayQuotations}
                        matchedPro={matchedPro}
                        language={language}
                        onSaveQuote={() => handleSaveCurrentProject()}
                        onPostOpenRequest={
                          onOpenBudgetJobPost
                            ? (summaryText, budgetVal) => {
                                onClose();
                                onOpenBudgetJobPost({
                                  title: summaryText,
                                  category: p?.tradeCategory || 'general',
                                  budget: budgetVal > 0 ? budgetVal : undefined,
                                });
                              }
                            : undefined
                        }
                        onBookMode={(
                          mode: QuoteModeKey,
                          amount: number,
                          summaryText: string,
                          editedItems,
                          editedLabor,
                          editedMaterial
                        ) => {
                          void ApiService.submitAiFeedback({
                            rating: 'like',
                            quoteMode: mode,
                            projectType: normalizedType,
                            locality: currentLocation || cityLabel,
                            selectedProducts: lastSelectedProducts,
                          });
                          if (!matchedPro) {
                            if (onOpenBudgetJobPost) {
                              onClose();
                              onOpenBudgetJobPost({
                                title: summaryText,
                                category: p?.tradeCategory || 'general',
                                budget: amount > 0 ? amount : undefined,
                              });
                              return;
                            }
                            onClose();
                            onFilterCategory(p?.tradeCategory || 'all');
                            return;
                          }
                          const chosenMode =
                            mode === 'only_karigar'
                              ? matchedPro.dailyWageRate
                                ? 'दिहाड़ी'
                                : 'ठेका'
                              : matchedPro.contractUnitRate
                              ? 'ठेका'
                              : matchedPro.dailyWageRate
                              ? 'दिहाड़ी'
                              : 'भाव_पूछें';
                          const laborEst =
                            editedLabor !== undefined
                              ? editedLabor
                              : Number(p.threeWayQuotations?.onlyKarigar?.laborTotal || 0);
                          const matEst =
                            editedMaterial !== undefined
                              ? editedMaterial
                              : Number(p.threeWayQuotations?.materialAndKarigar?.materialTotal || 0);
                          const itemsNote =
                            Array.isArray(editedItems) && editedItems.length > 0
                              ? ` • सामग्री: ${editedItems.slice(0, 3).map((x) => x.name).join(', ')}`
                              : '';
                          onClose();
                          onBookContractor(matchedPro, {
                            mode: chosenMode,
                            includeMaterials: mode === 'material_and_karigar',
                            initialLaborEstimate: mode === 'only_material' ? 0 : laborEst,
                            initialMaterialEstimate: mode === 'material_and_karigar' ? matEst : 0,
                            description: `${summaryText}${itemsNote} • अनुमान: ₹${Number(amount || 0).toLocaleString('en-IN')}`,
                          });
                        }}
                        onChangeMaterials={() => setManualPickerMsgId(msg.id)}
                        onAdjustBudget={() => {
                          const projectDefaultFloor =
                            normalizedType === 'house'
                              ? 350000
                              : ['kitchen', 'wardrobe', 'bathroom'].includes(normalizedType)
                              ? 35000
                              : 18000;
                          const targetB = customerBudget > 0 ? customerBudget : projectDefaultFloor;
                          setLastSelectedProducts([]);
                          handleSendMessage(
                            isEn
                              ? `Suggest cheaper budget-friendly raw materials under ₹${targetB} for this same design and show updated 3-way quotation`
                              : `इसी डिज़ाइन को मेरे ₹${targetB.toLocaleString('en-IN')} बजट में फिट करने के लिए किफ़ायती कच्चा माल और नया 3-टाइप कोटेशन दो`,
                            [],
                            0,
                            true,
                            targetB
                          );
                        }}
                      />
                    ) : null}

                    {/* Legacy Single Quotation Receipt ONLY for Quick Repairs */}
                    {!showThreeWay && p?.quotation?.includeQuotation ? (
                      <View style={styles.quoteCard}>
                        <View style={styles.quoteHeader}>
                          <Text style={styles.quoteTitle}>📋 {p.quotation.projectTitle}</Text>
                          <Text style={styles.quoteMeta}>
                            {p.quotation.dimensionsSummary} • {p.quotation.estimatedDuration}
                          </Text>
                        </View>

                        {(p.quotation.items || []).map((item, qIdx) => (
                          <View key={qIdx} style={styles.quoteItemRow}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.quoteItemName}>{item.name}</Text>
                              <Text style={styles.quoteItemSub}>{item.qtyRate}</Text>
                            </View>
                            <Text style={styles.quoteItemPrice}>
                              ₹{Number(item.amount || 0).toLocaleString('en-IN')}
                            </Text>
                          </View>
                        ))}

                        <View style={styles.quoteDivider} />
                        <View style={styles.quoteGrandRow}>
                          <Text style={styles.quoteGrandLabel}>
                            {isEn ? 'Estimated Total' : 'अनुमानित खर्च'}
                          </Text>
                          <Text style={styles.quoteGrandVal}>
                            ₹{Number(p.quotation.grandTotal || 0).toLocaleString('en-IN')}
                          </Text>
                        </View>

                        <TouchableOpacity
                          style={styles.waShareBtn}
                          onPress={() => handleShareQuotationWhatsApp(p.quotation!, matchedPro)}
                          activeOpacity={0.85}
                        >
                          <FontAwesome5 name="whatsapp" size={14} color="#FFFFFF" />
                          <Text style={styles.waShareText}>
                            {isEn ? 'Send Quotation on WhatsApp' : 'WhatsApp पर कोटेशन भेजें'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}

                    {/* Master Karigar Tip */}
                    {p?.upsellPrompt ? (
                      <View style={styles.upsellBox}>
                        <Ionicons name="bulb-outline" size={15} color="#FBBF24" />
                        <Text style={styles.upsellText}>{p.upsellPrompt}</Text>
                      </View>
                    ) : null}

                    {/* Location & Budget Filtered Raw Material Suppliers */}
                    {(showThreeWay || p?.intentMode === 'repair') && matchedMats.length > 0 && (
                      <View style={styles.matStrip}>
                        <Text style={styles.stripHeading}>
                          🏪 {cityLabel} {isEn ? 'Verified Raw Material Suppliers:' : 'के सत्यापित सप्लायर (आपके बजट व काम के अनुसार):'}
                        </Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            {matchedMats.map((m) => (
                              <TouchableOpacity
                                key={m.id}
                                style={styles.matChipCard}
                                onPress={() => {
                                  const vendorShowroomItem: ShowroomProduct = {
                                    id: m.id,
                                    name: m.name,
                                    brand: m.brand || 'Verified Supplier',
                                    qualitySpec: `${m.brand || 'Verified'} • ${m.unit || 'इकाई'} थोक दर`,
                                    tier: 'standard',
                                    price: Number(m.sellingPrice) || 0,
                                    unit: m.unit || 'यूनिट',
                                    approxQtyMultiplier: 1,
                                    supplierName: m.storeName || cityLabel,
                                    imageUrl: m.image || '',
                                    visualDescriptor: `${m.name} (${m.brand}) finish`,
                                  };
                                  const nextPicked = [
                                    vendorShowroomItem,
                                    ...lastSelectedProducts.filter((x) => x.id !== vendorShowroomItem.id),
                                  ];
                                  setLastSelectedProducts(nextPicked);
                                  handleSendMessage(
                                    isEn
                                      ? `Use ${m.name} (₹${m.sellingPrice}) in my 3-way quotation`
                                      : `मेरे कोटेशन में ${m.name} (₹${m.sellingPrice}) जोड़कर नया हिसाब बताओ`,
                                    nextPicked,
                                    0,
                                    true
                                  );
                                }}
                                activeOpacity={0.85}
                              >
                                <Text style={styles.matChipName} numberOfLines={2}>
                                  {m.name}
                                </Text>
                                <Text style={styles.matChipPrice}>
                                  ₹{m.sellingPrice.toLocaleString('en-IN')} / {m.unit}
                                </Text>
                                <Text style={styles.matChipStore} numberOfLines={1}>
                                  📍 {m.storeName}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </ScrollView>
                      </View>
                    )}

                    {/* Location & Budget Filtered Verified Karigars (Shown in Quote Ready or Urgent Repair) */}
                    {matchedPro && (showThreeWay || p?.intentMode === 'repair' || p?.websiteAction === 'BOOK_PRO') ? (
                      <View style={styles.proMatchCard}>
                        <Text style={styles.matchedProBanner}>
                          👷 {cityLabel} {isEn ? 'Best Matched Verified Pro:' : 'में आपके काम व बजट के बेस्ट कारीगर:'}
                        </Text>
                        <View style={styles.proInfoRow}>
                          <Image source={{ uri: matchedPro.avatar }} style={styles.proAvatar} />
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <Text style={styles.proName} numberOfLines={1}>
                                {matchedPro.name}
                              </Text>
                              {matchedPro.verified && (
                                <MaterialIcons name="verified" size={14} color="#38BDF8" />
                              )}
                            </View>
                            <Text style={styles.proMeta} numberOfLines={1}>
                              {matchedPro.specialtyHindi} • {matchedPro.rating > 0 ? `★ ${matchedPro.rating}` : (isEn ? 'New Pro' : 'नया प्रो')} •{' '}
                              {matchedPro.dailyWageRate
                                ? `₹${matchedPro.dailyWageRate}/दिन`
                                : matchedPro.contractUnitRate
                                ? `₹${matchedPro.contractUnitRate} (${matchedPro.unitLabel})`
                                : 'रेट पूछें'}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.proActionsRow}>
                          <TouchableOpacity
                            style={styles.bookNowBtn}
                            onPress={() => {
                              onClose();
                              onBookContractor(matchedPro, {
                                description: p?.threeWayQuotations?.projectTitle
                                  ? `${p.threeWayQuotations.projectTitle} (${cityLabel})`
                                  : undefined,
                              });
                            }}
                            activeOpacity={0.85}
                          >
                            <Text style={styles.bookNowText}>
                              {isEn ? 'Book Now' : '📅 अभी बुक करें'}
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.seeAllProsBtn}
                            onPress={() => {
                              onClose();
                              onFilterCategory(p?.tradeCategory || 'all');
                            }}
                            activeOpacity={0.85}
                          >
                            <Text style={styles.seeAllProsText}>
                              {isEn ? 'View All Pros' : 'सभी कारीगर देखें'}
                            </Text>
                          </TouchableOpacity>

                          {onOpenBudgetJobPost ? (
                            <TouchableOpacity
                              style={styles.seeAllProsBtn}
                              onPress={() => {
                                const suggestedBudget =
                                  customerBudget > 0
                                    ? customerBudget
                                    : p?.customerBudget || p?.threeWayQuotations?.materialAndKarigar?.grandTotal || 0;
                                onClose();
                                onOpenBudgetJobPost({
                                  title: p?.threeWayQuotations?.projectTitle || p?.visualPlan?.title || '',
                                  category: p?.tradeCategory || 'general',
                                  budget: suggestedBudget > 0 ? suggestedBudget : undefined,
                                });
                              }}
                              activeOpacity={0.85}
                            >
                              <Text style={styles.seeAllProsText}>
                                {isEn ? 'Post Budget' : 'बजट पोस्ट करें'}
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </View>
                    ) : null}

                    {/* Direct Website Action CTA Banner when triggered without matched pro card */}
                    {p?.websiteAction === 'ORDER_MATERIAL' || (p?.websiteAction === 'POST_BUDGET_JOB' && !matchedPro) ? (
                      <TouchableOpacity
                        style={styles.seeAllProsBtn}
                        onPress={() => {
                          if (p.websiteAction === 'ORDER_MATERIAL') {
                            openWhatsAppChat(
                              '',
                              `नमस्ते SETU सप्लायर, मुझे ${cityLabel} में ${p?.visualPlan?.title || 'कच्चा माल'} ऑर्डर करना है। कृपया ताजा थोक रेट भेजें।`
                            );
                          } else if (onOpenBudgetJobPost) {
                            onClose();
                            onOpenBudgetJobPost({
                              title: p?.threeWayQuotations?.projectTitle || p?.visualPlan?.title || '',
                              category: p?.tradeCategory || 'general',
                              budget: customerBudget > 0 ? customerBudget : p?.customerBudget || undefined,
                            });
                          }
                        }}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.seeAllProsText}>
                          {p.websiteAction === 'ORDER_MATERIAL'
                            ? isEn
                              ? '🪵 Order Raw Material BOM on WhatsApp'
                              : '🪵 सप्लायर से सीधे कच्चा माल मंगाएं'
                            : isEn
                            ? '📢 Post Custom Budget Task Now'
                            : '📢 इस बजट में ओपन जॉब पोस्ट करें'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {/* Contextual Follow-up Chips */}
                    {p?.quickReplies && p.quickReplies.length > 0 ? (
                      <View style={styles.quickRepliesWrap}>
                        {p.quickReplies.slice(0, 4).map((qr, qIdx) => {
                          const isQuoteChip = /कोटेशन|quotation|cotion|quote|रेट/i.test(qr);
                          return (
                            <TouchableOpacity
                              key={qIdx}
                              style={[styles.quickReplyPill, isQuoteChip && styles.quickReplyQuotePill]}
                              onPress={() => {
                                if (qr.includes('रेंज बदल') || qr.includes('कच्चा माल ट्राई') || qr.toLowerCase().includes('change range')) {
                                  setManualPickerMsgId(msg.id);
                                } else if (isQuoteChip) {
                                  handleSendMessage(qr, lastSelectedProducts, 0, true, customerBudget);
                                } else {
                                  handleSendMessage(qr);
                                }
                              }}
                              activeOpacity={0.8}
                            >
                              <Text style={styles.quickReplyText}>{qr}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })
          )}

          {/* Built-in "2-Year-Old Easy" Conversational AI Partner Profile Creator */}
          {aiOnboardStep !== 'IDLE' && (
            <View
              style={{
                backgroundColor: '#1E293B',
                borderWidth: 1.5,
                borderColor: '#F59E0B',
                borderRadius: 16,
                padding: 14,
                marginTop: 10,
                marginBottom: 14,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <Text style={{ color: '#FBBF24', fontSize: 14, fontWeight: '900' }}>
                  {isEn ? '✨ SETU Easy Partner Profile Builder' : '✨ AI से आसान प्रोफ़ाइल बनाएं (2 मिनट में)'}
                </Text>
                <TouchableOpacity onPress={() => setAiOnboardStep('IDLE')} style={{ padding: 4 }}>
                  <Ionicons name="close-circle" size={20} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              {aiOnboardStep === 'CHOOSE_TIER' && (
                <View style={{ gap: 8 }}>
                  <Text style={{ color: '#E2E8F0', fontSize: 13, fontWeight: '700', marginBottom: 2 }}>
                    {isEn ? 'Step 1: Tap what you do:' : 'कदम 1: बस दबाकर चुनें आप क्या काम करते हैं:'}
                  </Text>
                  {[
                    {
                      id: 'SKILLED_WORKER' as const,
                      title: isEn ? '👷 Skilled Karigar / Technician' : '👷 कारीगर / मिस्त्री (अकेले काम करने वाले)',
                      sub: isEn ? 'Plumber, Electrician, Carpenter, Painter, AC, Mason...' : 'प्लंबर, बिजली मिस्त्री, बढ़ई, पेंटर, AC, राजमिस्त्री...',
                    },
                    {
                      id: 'TURNKEY_CONTRACTOR' as const,
                      title: isEn ? '🏢 Agency / A-to-Z Turnkey Contractor' : '🏢 बड़ी कंपनी / संपूर्ण ठेकेदार (टीम सहित)',
                      sub: isEn ? 'House build, Interior, Events, Audits, IT/Software...' : 'पूरा मकान, इंटीरियर, इवेंट्स, सोलर, IT/कंपनी...',
                    },
                    {
                      id: 'SUPPLIER' as const,
                      title: isEn ? '🏪 Material Shop / Rental Supplier' : '🏪 दुकानदार / मटेरियल व टूल सप्लायर',
                      sub: isEn ? 'Hardware, Plywood, Cement, Electrical, Sanitary, Tools...' : 'सीमेंट, सरिया, प्लाई-हार्डवेयर, बिजली, टाइल्स या रेंटल...',
                    },
                  ].map((opt) => (
                    <TouchableOpacity
                      key={opt.id}
                      style={{
                        backgroundColor: aiOnboardTier === opt.id ? 'rgba(245, 158, 11, 0.22)' : '#0F172A',
                        borderWidth: 1.5,
                        borderColor: aiOnboardTier === opt.id ? '#FBBF24' : '#334155',
                        borderRadius: 12,
                        padding: 12,
                      }}
                      onPress={() => {
                        setAiOnboardTier(opt.id);
                        setAiOnboardStep('FILL_DETAILS');
                        setAiOnboardError('');
                      }}
                      activeOpacity={0.85}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>{opt.title}</Text>
                      <Text style={{ color: '#94A3B8', fontSize: 11.5, marginTop: 3 }}>{opt.sub}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {aiOnboardStep === 'FILL_DETAILS' && (
                <View style={{ gap: 10 }}>
                  <Text style={{ color: '#CBD5E1', fontSize: 12.5, fontWeight: '700' }}>
                    {isEn
                      ? 'Step 2: Say or type 1 sentence — AI fills everything automatically, OR edit the 4 boxes below:'
                      : 'कदम 2: बस 1 लाइन बोलें या लिखें (AI खुद भर देगा), या नीचे 4 आसान खाने भरें:'}
                  </Text>

                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <TextInput
                      style={{
                        flex: 1,
                        backgroundColor: '#0F172A',
                        borderWidth: 1,
                        borderColor: '#475569',
                        borderRadius: 10,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                        color: '#FFFFFF',
                        fontSize: 12.5,
                      }}
                      placeholder={
                        isEn
                          ? 'Ex: Ramesh Sharma, Bhopal Kolar, Plumber, 9876543210, rate 800'
                          : 'उदा: मेरा नाम रमेश, भोपाल, प्लंबर हूँ, नंबर 9876543210, रेट 800'
                      }
                      placeholderTextColor="#64748B"
                      value={aiOnboardVoiceText}
                      onChangeText={setAiOnboardVoiceText}
                    />
                    <TouchableOpacity
                      style={{
                        backgroundColor: '#F59E0B',
                        paddingHorizontal: 12,
                        paddingVertical: 9,
                        borderRadius: 10,
                      }}
                      disabled={aiOnboardParsing}
                      onPress={async () => {
                        if (!aiOnboardVoiceText.trim()) return;
                        setAiOnboardParsing(true);
                        try {
                          const parsedRes = await ApiService.parseVoiceForm({
                            transcript: aiOnboardVoiceText.trim(),
                            formType: 'onboarding',
                            language,
                            partnerTier: aiOnboardTier,
                          });
                          const f = parsedRes?.fields;
                          if (f) {
                            if (f.name) setAiOnboardName(f.name);
                            if (f.phone) setAiOnboardPhone(String(f.phone).replace(/\D/g, '').slice(-10));
                            if (f.city || f.locality) setAiOnboardCity([f.city, f.locality].filter(Boolean).join(', '));
                            if (f.categoryLabel || f.title) setAiOnboardSkillOrStore(f.categoryLabel || f.title || '');
                            if (f.rate) setAiOnboardRate(String(f.rate));
                          }
                        } catch {}
                        setAiOnboardParsing(false);
                      }}
                    >
                      {aiOnboardParsing ? (
                        <ActivityIndicator size="small" color="#0F172A" />
                      ) : (
                        <Text style={{ color: '#0F172A', fontWeight: '900', fontSize: 12 }}>
                          {isEn ? '✨ Auto-Fill' : '✨ AI भरें'}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>

                  <TextInput
                    style={{ backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#334155', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, color: '#FFFFFF', fontSize: 13 }}
                    placeholder={isEn ? 'Your Full Name *' : 'आपका पूरा नाम *'}
                    placeholderTextColor="#64748B"
                    value={aiOnboardName}
                    onChangeText={setAiOnboardName}
                  />
                  <TextInput
                    style={{ backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#334155', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, color: '#FFFFFF', fontSize: 13 }}
                    placeholder={isEn ? '10-Digit Mobile Number *' : '10 अंकों का मोबाइल नंबर *'}
                    placeholderTextColor="#64748B"
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={aiOnboardPhone}
                    onChangeText={(t) => setAiOnboardPhone(t.replace(/\D/g, '').slice(0, 10))}
                  />
                  <TextInput
                    style={{ backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#334155', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, color: '#FFFFFF', fontSize: 13 }}
                    placeholder={isEn ? 'City & Area (e.g. Bhopal, MP Nagar) *' : 'शहर व इलाका (जैसे भोपाल, कोलार) *'}
                    placeholderTextColor="#64748B"
                    value={aiOnboardCity}
                    onChangeText={setAiOnboardCity}
                  />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      style={{ flex: 2, backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#334155', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, color: '#FFFFFF', fontSize: 13 }}
                      placeholder={
                        aiOnboardTier === 'SUPPLIER'
                          ? isEn ? 'Shop / Material Type *' : 'दुकान / सामान का नाम *'
                          : isEn ? 'Your Work / Trade *' : 'आपका काम (जैसे प्लंबर) *'
                      }
                      placeholderTextColor="#64748B"
                      value={aiOnboardSkillOrStore}
                      onChangeText={setAiOnboardSkillOrStore}
                    />
                    <TextInput
                      style={{ flex: 1, backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#334155', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, color: '#FFFFFF', fontSize: 13 }}
                      placeholder={isEn ? 'Rate ₹' : 'रेट ₹'}
                      placeholderTextColor="#64748B"
                      keyboardType="numeric"
                      value={aiOnboardRate}
                      onChangeText={(t) => setAiOnboardRate(t.replace(/\D/g, '').slice(0, 6))}
                    />
                  </View>

                  <TouchableOpacity
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#0F172A', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: aiOnboardConsent ? '#10B981' : '#334155' }}
                    onPress={() => setAiOnboardConsent((v) => !v)}
                  >
                    <Ionicons name={aiOnboardConsent ? 'checkbox' : 'square-outline'} size={18} color={aiOnboardConsent ? '#10B981' : '#94A3B8'} />
                    <Text style={{ flex: 1, color: '#CBD5E1', fontSize: 11.5 }}>
                      {isEn
                        ? 'I accept SETU Partner SLA, honest pricing, and Admin KYC verification before live listing.'
                        : 'मैं SETU पार्टनर नियम, ईमानदार रेट, और एडमिन सत्यापन के बाद प्रोफाइल लाइव होने से सहमत हूँ।'}
                    </Text>
                  </TouchableOpacity>

                  {aiOnboardError ? (
                    <Text style={{ color: '#FCA5A5', fontSize: 12, fontWeight: '700' }}>⚠️ {aiOnboardError}</Text>
                  ) : null}

                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    <TouchableOpacity
                      style={{ flex: 1, minWidth: 140, backgroundColor: '#10B981', borderRadius: 10, paddingVertical: 11, alignItems: 'center' }}
                      disabled={aiOnboardSubmitting}
                      onPress={async () => {
                        const cleanName = aiOnboardName.trim();
                        const cleanPh = aiOnboardPhone.replace(/\D/g, '').slice(-10);
                        const cleanCity = aiOnboardCity.trim() || 'भोपाल';
                        const cleanSkill = aiOnboardSkillOrStore.trim();
                        if (cleanName.length < 2) {
                          setAiOnboardError(isEn ? 'Enter your name (min 2 letters).' : 'कृपया अपना सही नाम लिखें।');
                          return;
                        }
                        if (!/^[6-9]\d{9}$/.test(cleanPh)) {
                          setAiOnboardError(isEn ? 'Enter valid 10-digit Indian mobile number.' : 'मान्य 10 अंकों का मोबाइल नंबर लिखें।');
                          return;
                        }
                        if (cleanSkill.length < 2) {
                          setAiOnboardError(isEn ? 'Enter your work or shop type.' : 'कृपया अपना काम या दुकान का नाम लिखें।');
                          return;
                        }
                        if (!aiOnboardConsent) {
                          setAiOnboardError(isEn ? 'Please tick the SETU Partner consent box.' : 'कृपया ऊपर नियम सहमति बॉक्स पर टिक करें।');
                          return;
                        }
                        setAiOnboardError('');
                        setAiOnboardSubmitting(true);
                        try {
                          const rateNum = Number(aiOnboardRate) || 0;
                          const resp = await ApiService.registerPartner({
                            role: aiOnboardTier === 'SUPPLIER' ? 'VENDOR' : 'CONTRACTOR',
                            partnerTier: aiOnboardTier,
                            name: cleanName,
                            fullName: cleanName,
                            phone: cleanPh,
                            city: cleanCity.split(',')[0].trim(),
                            locality: cleanCity.split(',')[1]?.trim() || cleanCity.split(',')[0].trim(),
                            tradeOrShop: cleanSkill,
                            subCategory: cleanSkill,
                            dailyWageRate: rateNum > 0 && rateNum < 5000 ? rateNum : undefined,
                            contractUnitRate: rateNum >= 5000 ? rateNum : undefined,
                            noCriminalRecord: true,
                            strictValidation: false,
                          });
                          if (resp?.success || resp?.setuId || resp?.contractor?.setuId || resp?.supplier?.setuId) {
                            setAiOnboardResult({
                              setuId: resp.setuId || resp?.contractor?.setuId || resp?.supplier?.setuId || 'SETU-PENDING',
                              applicationRefId: resp.applicationRefId || 'REGISTERED',
                            });
                            setAiOnboardStep('DONE');
                          } else {
                            setAiOnboardError(resp?.error || (isEn ? 'Could not submit right now.' : 'सबमिट नहीं हो सका, कृपया पुनः प्रयास करें।'));
                          }
                        } catch (err: any) {
                          setAiOnboardError(err?.message || 'Network error');
                        } finally {
                          setAiOnboardSubmitting(false);
                        }
                      }}
                    >
                      {aiOnboardSubmitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13 }}>
                          {isEn ? '✅ Submit Profile Now' : '✅ अभी प्रोफाइल सबमिट करें'}
                        </Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={{ flex: 1, minWidth: 140, backgroundColor: '#334155', borderRadius: 10, paddingVertical: 11, alignItems: 'center' }}
                      onPress={() => {
                        try {
                          const draftPayload = {
                            partnerTier: aiOnboardTier,
                            currentStep: 2,
                            fullName: aiOnboardName.trim(),
                            phone: aiOnboardPhone.replace(/\D/g, '').slice(-10),
                            city: aiOnboardCity.split(',')[0].trim(),
                            locality: aiOnboardCity.split(',')[1]?.trim() || aiOnboardCity.trim(),
                            storeName: aiOnboardTier === 'SUPPLIER' ? aiOnboardSkillOrStore.trim() : '',
                            customSkillText: aiOnboardTier !== 'SUPPLIER' ? aiOnboardSkillOrStore.trim() : '',
                            noCriminalRecord: aiOnboardConsent,
                            acceptedPartnerTerms: aiOnboardConsent,
                          };
                          if (typeof window !== 'undefined') {
                            const j = JSON.stringify(draftPayload);
                            window.localStorage?.setItem('setu_partner_reg_draft_v1', j);
                            window.sessionStorage?.setItem('setu_partner_reg_draft_v1', j);
                          }
                        } catch {}
                        setAiOnboardStep('IDLE');
                        onClose();
                        onOpenPartnerRegistration?.();
                      }}
                    >
                      <Text style={{ color: '#FDE68A', fontWeight: '800', fontSize: 12 }}>
                        {isEn ? '🛡️ Add Aadhaar / Bank KYC' : '🛡️ पूरा KYC (Aadhaar/बैंक) जोड़ें'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {aiOnboardStep === 'DONE' && (
                <View style={{ backgroundColor: '#064E3B', borderRadius: 12, padding: 14, gap: 6 }}>
                  <Text style={{ color: '#A7F3D0', fontSize: 14.5, fontWeight: '900' }}>
                    {isEn ? '🎉 Partner Profile Submitted!' : '🎉 बधाई हो! आपकी प्रोफ़ाइल बन गई!'}
                  </Text>
                  <Text style={{ color: '#ECFDF5', fontSize: 12.5 }}>
                    {isEn
                      ? `SETU ID: ${aiOnboardResult?.setuId || 'Generated'} • Status: Pending Admin Approval`
                      : `आपकी SETU ID: ${aiOnboardResult?.setuId || 'जारी'} • एडमिन जांच के बाद लाइव होगी।`}
                  </Text>
                  <TouchableOpacity
                    style={{ alignSelf: 'flex-start', backgroundColor: '#10B981', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, marginTop: 4 }}
                    onPress={() => setAiOnboardStep('IDLE')}
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 12 }}>
                      {isEn ? 'Done' : 'ठीक है'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {isLoading && (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#F59E0B" />
              <Text style={styles.loadingText}>
                {loadingStageText ||
                  (isEn ? 'SETU is processing your request...' : 'SETU आपका अनुरोध जांच रहा है...')}
              </Text>
              <TouchableOpacity style={styles.cancelReqBtn} onPress={handleCancelRequest}>
                <Text style={styles.cancelReqText}>{isEn ? 'Cancel' : 'रद्द करें'}</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>

        {/* Bottom Clean Chat Composer with Zone, Protection & Attachment Controls */}
        <View style={styles.composerWrap}>
          {(pendingPhotoUri || activeSitePhotoUri) ? (
            <View style={styles.activePhotoCard}>
              <View style={styles.pendingPhotoStrip}>
                <Pressable
                  onPress={(e: any) => {
                    const lx = Number(e?.nativeEvent?.locationX ?? -1);
                    if (lx >= 0) {
                      const ratio = lx / 56;
                      const pickedZone =
                        ratio < 0.35 ? 'Left Wall' : ratio > 0.65 ? 'Right Wall' : 'Center';
                      setTargetZone(pickedZone);
                    }
                  }}
                >
                  <Image
                    source={{ uri: pendingPhotoUri || activeSitePhotoUri }}
                    style={styles.pendingThumbLarge}
                    resizeMode="contain"
                  />
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pendingPhotoLabel} numberOfLines={2}>
                    {pendingPhotoUri
                      ? isEn
                        ? 'Photo ready — mark target area & protected objects, or type instructions'
                        : 'फोटो तैयार — नीचे काम की जगह व सुरक्षित वस्तु चुनें या सीधा लिखें'
                      : isEn
                      ? 'Active room memory — tap Replace or × Clear to switch rooms cleanly'
                      : 'कमरे की फोटो सक्रिय है — नई जगह के लिए बदलें या × दबाएं'}
                  </Text>
                  <View style={[styles.photoActionMiniRow, { flexWrap: 'wrap' }]}>
                    <TouchableOpacity
                      style={[styles.photoMiniBtn, { backgroundColor: '#EAB308', borderColor: '#CA8A04' }]}
                      onPress={() =>
                        handleSendMessage(
                          inputText.trim() ||
                            (isEn
                              ? 'Redesign this photo cleanly with modern interior style and generate a new AI photo image'
                              : 'इस फोटो का आधुनिक डिज़ाइन बनाकर नई AI इमेज जनरेट करो'),
                          lastSelectedProducts,
                          Math.floor(Math.random() * 900000) + 100
                        )
                      }
                    >
                      <Text style={[styles.photoMiniBtnText, { color: '#111827', fontWeight: '900' }]}>
                        ✨ {pickLang(language, 'AI फोटो बनाएं', 'AI Image', 'AI Image')}
                      </Text>
                    </TouchableOpacity>
                    {onOpen3DVideoStudio && (
                      <TouchableOpacity
                        style={[styles.photoMiniBtn, { backgroundColor: '#1E293B', borderColor: '#FACC15' }]}
                        onPress={() => {
                          const photo = activeSitePhotoBase64 || pendingPhotoBase64 || undefined;
                          const promptHint = inputText.trim() || sceneContextPrompt || undefined;
                          onClose();
                          onOpen3DVideoStudio(photo, promptHint);
                        }}
                      >
                        <Text style={[styles.photoMiniBtnText, { color: '#FACC15', fontWeight: '800' }]}>
                          🎬 {pickLang(language, '3D वीडियो', '3D Video', '3D Video')}
                        </Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={styles.photoMiniBtn}
                      onPress={() => handleAttachPhoto('gallery')}
                    >
                      <Text style={styles.photoMiniBtnText}>🔄 {isEn ? 'Replace' : 'फोटो बदलें'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.photoMiniBtn, { borderColor: '#EF4444' }]}
                      onPress={() => {
                        if (pendingPhotoUri && !activeSitePhotoUri) {
                          setPendingPhotoUri('');
                          setPendingPhotoBase64('');
                        } else {
                          handleClearActiveSitePhoto();
                        }
                      }}
                    >
                      <Text style={[styles.photoMiniBtnText, { color: '#FCA5A5' }]}>
                        ✕ {isEn ? 'Remove' : 'हटाएं'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Target Zone Selector & Protected Objects Strip */}
              <View style={styles.zoneProtectWrap}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                  <Text style={styles.zoneMiniLabel}>{isEn ? 'Zone:' : 'जगह:'}</Text>
                  {['Left Wall', 'Center', 'Right Wall', 'Full Wall'].map((z) => {
                    const act = targetZone === z;
                    return (
                      <TouchableOpacity
                        key={z}
                        style={[styles.zoneChipBtn, act && styles.zoneChipBtnActive]}
                        onPress={() => setTargetZone(act ? '' : z)}
                      >
                        <Text style={[styles.zoneChipText, act && { color: '#0F172A', fontWeight: '900' }]}>
                          {z}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, alignItems: 'center', marginTop: 4 }}>
                  <Text style={styles.zoneMiniLabel}>{isEn ? 'Keep safe:' : 'बचाएं:'}</Text>
                  {['Window', 'Sink', 'Kettle', 'Door', 'Tiles'].map((obj) => {
                    const isProt = protectedObjects.includes(obj);
                    return (
                      <TouchableOpacity
                        key={obj}
                        style={[styles.protChipBtn, isProt && styles.protChipBtnActive]}
                        onPress={() =>
                          setProtectedObjects((prev) =>
                            isProt ? prev.filter((x) => x !== obj) : [...prev, obj]
                          )
                        }
                      >
                        <Text style={[styles.protChipText, isProt && { color: '#064E3B', fontWeight: '900' }]}>
                          {isProt ? `✓ ${obj}` : `+ ${obj}`}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity
                    style={[styles.protChipBtn, placementConfirmed && { borderColor: '#38BDF8', backgroundColor: '#0C4A6E' }]}
                    onPress={() => setPlacementConfirmed((v) => !v)}
                  >
                    <Text style={{ color: '#E0F2FE', fontSize: 10, fontWeight: '800' }}>
                      {placementConfirmed ? '✓ Placement Confirmed' : 'Confirm Placement'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.customProtRow}>
                  <TextInput
                    style={styles.customProtInput}
                    value={customProtectedInput}
                    onChangeText={setCustomProtectedInput}
                    placeholder={isEn ? '+ Protect custom object / Add approx size (e.g. 8x7 ft)' : '+ सुरक्षित वस्तु या साइज लिखें (जैसे blue window / 8x7 ft)'}
                    placeholderTextColor="#64748B"
                    onSubmitEditing={() => {
                      const v = customProtectedInput.trim();
                      if (v) {
                        if (/\d+\s*[x×*]\s*\d+|ft|फीट|inch/i.test(v)) {
                          setMeasurementLabel(v);
                        } else if (!protectedObjects.includes(v)) {
                          setProtectedObjects((prev) => [...prev, v]);
                        }
                        setCustomProtectedInput('');
                      }
                    }}
                  />
                  {customProtectedInput.trim() ? (
                    <TouchableOpacity
                      style={styles.projBtnSmall}
                      onPress={() => {
                        const v = customProtectedInput.trim();
                        if (/\d+\s*[x×*]\s*\d+|ft|फीट|inch/i.test(v)) {
                          setMeasurementLabel(v);
                        } else if (!protectedObjects.includes(v)) {
                          setProtectedObjects((prev) => [...prev, v]);
                        }
                        setCustomProtectedInput('');
                      }}
                    >
                      <Text style={styles.projBtnSmallText}>{isEn ? 'Add' : 'जोड़ें'}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            </View>
          ) : null}

          {/* Unified Gemini / ChatGPT Style + Attachment Popover Menu */}
          {showPlusMenu && (
            <View style={styles.popoverCard}>
              <Text style={styles.popoverHeading}>
                {pickLang(language, 'AI टूल्स व मीडिया चुनें', 'SETU AI Tools & Media', 'AI Tools Chunein')}
              </Text>
              {[
                {
                  id: 'gallery',
                  icon: 'images-outline' as const,
                  color: '#38BDF8',
                  title: pickLang(language, 'फोटो अपलोड करें', 'Add photos & files', 'Photo Upload Karein'),
                  sub: pickLang(language, 'कमरे या खराबी की तस्वीर चुनें', 'Pick from gallery or device', 'Gallery se photo chunein'),
                },
                {
                  id: 'camera',
                  icon: 'camera-outline' as const,
                  color: '#FACC15',
                  title: pickLang(language, 'कैमरा से फोटो लें', 'Snap live photo', 'Camera Se Photo Lein'),
                  sub: pickLang(language, 'समस्या या कमरे की तुरंत तस्वीर', 'Instant problem or site scan', 'Turant site photo lein'),
                },
                {
                  id: 'create_image',
                  icon: 'color-wand-outline' as const,
                  color: '#A78BFA',
                  title: pickLang(language, 'AI इमेज / डिज़ाइन बनाएं', 'Create image', 'AI Image Banayein'),
                  sub: pickLang(language, 'अपनी फोटो या कमरे का नया डिज़ाइन', 'Visualize colors, tiles & furniture', 'Room ya design visualize karein'),
                },
                ...(onOpen3DVideoStudio
                  ? [
                      {
                        id: 'video_call',
                        icon: 'videocam-outline' as const,
                        color: '#FB923C',
                        title: pickLang(language, 'लाइव वीडियो कॉल (3D & स्कैन)', 'Live Video Call Studio', 'Live Video Call'),
                        sub: pickLang(language, 'कैमरा दिखाकर स्टेप-बाय-स्टेप बनवाएं', 'Show room live on camera for 3D', 'Camera dikhakar step-by-step 3D'),
                      },
                      {
                        id: 'studio_3d',
                        icon: 'cube-outline' as const,
                        color: '#34D399',
                        title: pickLang(language, '3D मॉडल व 9:16 वीडियो स्टूडियो', '3D Design & Walkthrough', '3D Model & Video Studio'),
                        sub: pickLang(language, 'घर/कमरे का 3D नक्शा, खर्च और वीडियो', '3D plot/room timelapse & video export', '3D walkthrough aur video export'),
                      },
                    ]
                  : []),
                {
                  id: 'cost_boq',
                  icon: 'calculator-outline' as const,
                  color: '#FBBF24',
                  title: pickLang(language, 'खर्च, रेट व कोटेशन (BOQ)', 'Cost & Rate Estimate', 'Kharch & Rate Estimate'),
                  sub: pickLang(language, 'लेबर + मटेरियल का पक्का हिसाब', '3-tier quotation & Mandi rates', 'Labor + material ka exact hisaab'),
                },
                ...(onOpenPartnerRegistration
                  ? [
                      {
                        id: 'partner_id',
                        icon: 'person-add-outline' as const,
                        color: '#2DD4BF',
                        title: pickLang(language, 'कारीगर / कंपनी ID बनवाएं', 'Partner / Karigar ID Helper', 'Karigar / Company ID Banwayein'),
                        sub: pickLang(language, 'बोलकर 1 मिनट में प्रोफाइल बनाएं', 'Instant AI voice profile builder', '1 min me AI se ID banayein'),
                      },
                    ]
                  : []),
              ].map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.popoverItemRow}
                  onPress={() => {
                    setShowPlusMenu(false);
                    if (item.id === 'gallery') {
                      void handleAttachPhoto('gallery');
                    } else if (item.id === 'camera') {
                      void handleAttachPhoto('camera');
                    } else if (item.id === 'create_image') {
                      setAiEngineMode('CREATE_IMAGE');
                      if (activeSitePhotoBase64 || pendingPhotoBase64 || inputText.trim()) {
                        void handleSendMessage(
                          inputText.trim() ||
                            (isEn
                              ? 'Create an updated realistic modern design preview for this space'
                              : 'इस जगह का आधुनिक रियलिस्टिक डिज़ाइन और AI इमेज बनाओ'),
                          lastSelectedProducts,
                          Math.floor(Math.random() * 900000) + 100
                        );
                      } else {
                        void handleAttachPhoto('gallery');
                      }
                    } else if (item.id === 'video_call' && onOpen3DVideoStudio) {
                      const photo = activeSitePhotoBase64 || pendingPhotoBase64 || undefined;
                      const promptHint = inputText.trim() || sceneContextPrompt || undefined;
                      onClose();
                      onOpen3DVideoStudio(photo, promptHint, 'video_call');
                    } else if (item.id === 'studio_3d' && onOpen3DVideoStudio) {
                      const photo = activeSitePhotoBase64 || pendingPhotoBase64 || undefined;
                      const promptHint = inputText.trim() || sceneContextPrompt || undefined;
                      onClose();
                      onOpen3DVideoStudio(photo, promptHint, 'photo');
                    } else if (item.id === 'cost_boq') {
                      setAiEngineMode('COST_BOQ');
                      setShowBudgetDrawer(true);
                    } else if (item.id === 'partner_id') {
                      setAiOnboardStep('CHOOSE_TIER');
                      scrollToBottom();
                    }
                  }}
                  activeOpacity={0.82}
                >
                  <View style={[styles.popoverIconWrap, { backgroundColor: `${item.color}18` }]}>
                    <Ionicons name={item.icon} size={18} color={item.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.popoverItemTitle}>{item.title}</Text>
                    <Text style={styles.popoverItemSub} numberOfLines={1}>{item.sub}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={14} color="#64748B" />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Unified Gemini-Style Model / Mode Switcher Dropdown */}
          {showModeDropdown && (
            <View style={styles.popoverCard}>
              <Text style={styles.popoverHeading}>
                {pickLang(language, 'SETU AI मोड चुनें (Switch AI Mode)', 'Choose AI Mode', 'AI Mode Chunein')}
              </Text>
              {(
                [
                  {
                    id: 'AUTO' as const,
                    label: pickLang(language, 'SETU ऑटो स्मार्ट AI', 'SETU Auto Smart', 'SETU Auto Smart'),
                    badge: pickLang(language, 'सभी काम', 'All-in-One', 'All-in-One'),
                    color: '#FACC15',
                  },
                  {
                    id: 'PHOTO_DOCTOR' as const,
                    label: pickLang(language, 'फोटो समस्या डॉक्टर', 'Photo Problem Doctor', 'Photo Doctor'),
                    badge: pickLang(language, 'मरम्मत/लीक', 'Inspection', 'Inspection'),
                    color: '#38BDF8',
                  },
                  {
                    id: 'COST_BOQ' as const,
                    label: pickLang(language, 'खर्च व रेट (BOQ)', 'Cost & Quote BOQ', 'Kharch & BOQ'),
                    badge: pickLang(language, 'बजट हिसाब', 'Estimates', 'Rates'),
                    color: '#34D399',
                  },
                  {
                    id: 'CREATE_IMAGE' as const,
                    label: pickLang(language, 'इमेज / मेकओवर AI', 'Create / Redesign Image', 'Image Design'),
                    badge: pickLang(language, 'विज़ुअल', 'Visuals', 'Visuals'),
                    color: '#A78BFA',
                  },
                  ...(onOpen3DVideoStudio
                    ? [
                        {
                          id: 'STUDIO_3D' as const,
                          label: pickLang(language, '3D डिज़ाइन व वीडियो', '3D Home Studio', '3D Video Studio'),
                          badge: '3D Model',
                          color: '#FB923C',
                        },
                        {
                          id: 'VIDEO_CALL' as const,
                          label: pickLang(language, 'लाइव वीडियो कॉल', 'Live Video Call', 'Live Video Call'),
                          badge: 'Camera',
                          color: '#F43F5E',
                        },
                      ]
                    : []),
                ]
              ).map((mOpt) => {
                const isAct = aiEngineMode === mOpt.id;
                return (
                  <TouchableOpacity
                    key={mOpt.id}
                    style={[styles.popoverItemRow, isAct && { backgroundColor: 'rgba(250, 204, 21, 0.1)', borderRadius: 10 }]}
                    onPress={() => {
                      setShowModeDropdown(false);
                      if (mOpt.id === 'STUDIO_3D' && onOpen3DVideoStudio) {
                        const photo = activeSitePhotoBase64 || pendingPhotoBase64 || undefined;
                        onClose();
                        onOpen3DVideoStudio(photo, inputText.trim() || sceneContextPrompt || undefined, 'photo');
                        return;
                      }
                      if (mOpt.id === 'VIDEO_CALL' && onOpen3DVideoStudio) {
                        const photo = activeSitePhotoBase64 || pendingPhotoBase64 || undefined;
                        onClose();
                        onOpen3DVideoStudio(photo, inputText.trim() || sceneContextPrompt || undefined, 'video_call');
                        return;
                      }
                      setAiEngineMode(mOpt.id);
                    }}
                    activeOpacity={0.82}
                  >
                    <View style={[styles.modeDot, { backgroundColor: mOpt.color }]} />
                    <Text style={[styles.popoverItemTitle, { flex: 1 }]}>{mOpt.label}</Text>
                    <Text style={styles.modeBadgeChip}>{mOpt.badge}</Text>
                    {isAct && <Ionicons name="checkmark" size={16} color="#FACC15" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Clean ChatGPT / Gemini 2-Row Card Composer */}
          <View style={styles.geminiComposerShell}>
            <TextInput
              style={styles.composerInput}
              value={inputText}
              onChangeText={setInputText}
              placeholder={
                isListening
                  ? pickLang(language, 'सुन रहा हूँ, बोलें...', 'Listening...', 'Sun raha hoon...')
                  : aiEngineMode === 'COST_BOQ'
                  ? pickLang(language, 'काम का साइज या बजट लिखें (जैसे: 12x10 कमरा पेंट व टाइल्स खर्च)...', 'Enter room size or budget for cost BOQ...', 'Size ya budget likhein...')
                  : aiEngineMode === 'PHOTO_DOCTOR'
                  ? pickLang(language, '+ से फोटो डालें या समस्या बताएं...', 'Attach photo via + or describe issue...', '+ se photo lagayein ya problem likhein...')
                  : aiEngineMode === 'CREATE_IMAGE'
                  ? pickLang(language, 'कैसा डिज़ाइन या रंग बनाना है लिखें...', 'Describe the visual design or color style...', 'Kaisa design banana hai likhein...')
                  : pickLang(language, 'SETU AI से पूछें — काम, रेट, फोटो या 3D...', 'Ask SETU AI — repair, cost, photo or 3D...', 'SETU AI se poochein — kaam, rate, photo ya 3D...')
              }
              placeholderTextColor="#94A3B8"
              multiline
              maxLength={400}
              onFocus={() => {
                setShowPlusMenu(false);
                setShowModeDropdown(false);
              }}
              onKeyPress={(e: any) => {
                if (Platform.OS === 'web' && e?.nativeEvent?.key === 'Enter' && !e?.nativeEvent?.shiftKey) {
                  e.preventDefault?.();
                  handleSendMessage();
                }
              }}
              onSubmitEditing={() => handleSendMessage()}
            />

            <View style={styles.composerToolRow}>
              <View style={styles.composerLeftTools}>
                <TouchableOpacity
                  style={[styles.plusCircleBtn, showPlusMenu && { backgroundColor: '#FACC15' }]}
                  onPress={() => {
                    setShowModeDropdown(false);
                    setShowPlusMenu((v) => !v);
                  }}
                  activeOpacity={0.82}
                  accessibilityLabel="AI Tools and Media Menu"
                >
                  <Ionicons name={showPlusMenu ? 'close' : 'add'} size={20} color={showPlusMenu ? '#0F172A' : '#E2E8F0'} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modeSelectorPill, showModeDropdown && { borderColor: '#FACC15', backgroundColor: '#1E293B' }]}
                  onPress={() => {
                    setShowPlusMenu(false);
                    setShowModeDropdown((v) => !v);
                  }}
                  activeOpacity={0.82}
                  accessibilityLabel="Switch SETU AI Mode"
                >
                  <SetuIcon name="sparkles" size={13} color="#FACC15" animated="sparkle" />
                  <Text style={styles.modeSelectorText} numberOfLines={1}>
                    {aiEngineMode === 'PHOTO_DOCTOR'
                      ? pickLang(language, 'फोटो डॉक्टर', 'Photo Doctor', 'Photo Doctor')
                      : aiEngineMode === 'COST_BOQ'
                      ? pickLang(language, 'खर्च व रेट', 'Cost BOQ', 'Cost BOQ')
                      : aiEngineMode === 'CREATE_IMAGE'
                      ? pickLang(language, 'AI इमेज', 'Create Image', 'AI Image')
                      : pickLang(language, 'SETU स्मार्ट AI', 'SETU Smart AI', 'SETU Smart AI')}
                  </Text>
                  <Ionicons name={showModeDropdown ? 'chevron-up' : 'chevron-down'} size={13} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              <View style={styles.composerRightTools}>
                <TouchableOpacity
                  style={[styles.mediaIconBtn, isListening && styles.micListeningBtn]}
                  onPress={handleVoiceInput}
                  activeOpacity={0.8}
                  accessibilityLabel="Voice"
                >
                  <Ionicons
                    name={isListening ? 'mic' : 'mic-outline'}
                    size={19}
                    color={isListening ? '#FFFFFF' : '#FACC15'}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.sendBtn,
                    (!inputText.trim() && !pendingPhotoUri) || isLoading ? styles.sendBtnDisabled : null,
                  ]}
                  onPress={() => handleSendMessage()}
                  disabled={(!inputText.trim() && !pendingPhotoUri) || isLoading}
                  activeOpacity={0.85}
                >
                  <Ionicons name="arrow-up" size={18} color="#0F172A" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
          </KeyboardAvoidingView>
        </View>

      {FEATURE_FLAGS.ENABLE_GUIDED_VIDEO_CAPTURE && (
        <GuidedVideoCaptureModal
          visible={showGuidedCapture}
          onClose={() => setShowGuidedCapture(false)}
          language={language}
          onComplete={(captured) => {
            const first = captured[0]?.media;
            if (first) {
              setPendingPhotoUri(first.uri);
              setPendingPhotoBase64(first.base64 || first.uri);
              setInputText((prev) =>
                prev.trim()
                  ? prev
                  : isEn
                  ? `Captured ${captured.length} guided room angle(s). Suggest layout & material.`
                  : `${captured.length} गाइडेड एंगल फोटो लिए गए हैं। इस जगह के लिए सही डिज़ाइन व अनुमान बताएं।`
              );
            }
          }}
        />
      )}

      {FEATURE_FLAGS.ENABLE_INTERACTIVE_2D_3D_PLANNER && (
        <InteractiveSpacePlannerModal
          visible={showSpacePlanner}
          onClose={() => setShowSpacePlanner(false)}
          language={language}
          onApplyLayout={(summaryPrompt) => {
            setInputText(summaryPrompt);
          }}
        />
      )}
    </FullPageOverlay>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    maxWidth: '100%',
    overflow: 'hidden',
    backgroundColor: '#020617',
  },
  header: {
    flexDirection: 'column',
    gap: 7,
    paddingTop: Platform.OS === 'ios' ? 48 : 12,
    paddingBottom: 10,
    paddingHorizontal: 12,
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  headerLogoBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
    flexShrink: 0,
  },
  headerLogoImg: {
    width: '100%',
    height: '100%',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    minWidth: 0,
    flexWrap: 'wrap',
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  expertPill: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    flexShrink: 0,
  },
  expertPillText: {
    color: '#FBBF24',
    fontSize: 9.5,
    fontWeight: '800',
  },
  headerSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  headerLocChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    maxWidth: 195,
    flexShrink: 1,
  },
  headerLocText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '700',
    flexShrink: 1,
  },
  headerBudgetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 10,
    flexShrink: 1,
  },
  headerBudgetChipActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: '#10B981',
  },
  headerBudgetText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '700',
  },
  headerBudgetTextActive: {
    color: '#34D399',
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  voiceToggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
  },
  voiceToggleChipActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderColor: '#F59E0B',
  },
  voiceToggleChipMuted: {
    backgroundColor: '#1E293B',
    borderColor: '#334155',
  },
  voiceToggleText: {
    fontSize: 10,
    fontWeight: '800',
  },
  iconCircleBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetDrawer: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    gap: 8,
  },
  budgetDrawerLabel: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
  },
  budgetPillsRow: {
    flexDirection: 'row',
    gap: 7,
  },
  budgetPresetPill: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  budgetPresetPillActive: {
    backgroundColor: '#065F46',
    borderColor: '#10B981',
  },
  budgetPresetText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
  },
  budgetPresetTextActive: {
    color: '#A7F3D0',
    fontWeight: '900',
  },
  customBudgetRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  customBudgetInput: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: '#FFFFFF',
    fontSize: 12,
  },
  budgetDoneBtn: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9,
  },
  budgetDoneText: {
    color: '#0F172A',
    fontSize: 11.5,
    fontWeight: '900',
  },
  chatScroll: {
    flex: 1,
  },
  chatContent: {
    padding: 14,
    paddingBottom: 24,
  },
  welcomeWrap: {
    alignItems: 'center',
    paddingTop: 22,
    paddingHorizontal: 10,
  },
  welcomeAvatar: {
    width: 68,
    height: 68,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#F59E0B',
    marginBottom: 12,
  },
  welcomeAvatarImg: {
    width: '100%',
    height: '100%',
  },
  welcomeTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '900',
    marginBottom: 7,
  },
  welcomeSub: {
    color: '#94A3B8',
    fontSize: 12.5,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 12,
  },
  welcomeVoiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 16,
  },
  welcomeVoiceBtnText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '900',
  },
  starterStack: {
    width: '100%',
    gap: 9,
  },
  starterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 13,
  },
  starterIcon: {
    fontSize: 17,
  },
  starterText: {
    flex: 1,
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
  userMsgRow: {
    alignItems: 'flex-end',
    marginBottom: 14,
  },
  userBubble: {
    maxWidth: '84%',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 16,
    borderBottomRightRadius: 4,
    padding: 10,
  },
  userAttachedThumb: {
    width: 210,
    height: 145,
    borderRadius: 10,
    marginBottom: 6,
  },
  userMsgText: {
    color: '#F8FAFC',
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
  },
  assistantMsgRow: {
    alignItems: 'flex-start',
    marginBottom: 18,
    width: '100%',
  },
  assistantHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 5,
  },
  miniSetuBadge: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  miniSetuText: {
    color: '#0F172A',
    fontSize: 10,
    fontWeight: '900',
  },
  ttsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  ttsText: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
  },
  assistantCard: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 16,
    borderTopLeftRadius: 4,
    padding: 12,
  },
  hazardBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DC2626',
    padding: 9,
    borderRadius: 10,
    marginBottom: 8,
  },
  hazardText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  assistantText: {
    color: '#F1F5F9',
    fontSize: 13.5,
    lineHeight: 20.5,
    fontWeight: '500',
  },
  quoteCtaCard: {
    backgroundColor: 'rgba(6, 78, 59, 0.45)',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 12,
    padding: 11,
    marginTop: 10,
    gap: 7,
  },
  quoteCtaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quoteCtaTitle: {
    color: '#A7F3D0',
    fontSize: 12.5,
    fontWeight: '900',
  },
  quoteCtaSub: {
    color: '#D1FAE5',
    fontSize: 11,
    lineHeight: 16,
  },
  inlineBudgetRow: {
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
  },
  inlineBudgetInput: {
    flex: 1,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#047857',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
    color: '#FFFFFF',
    fontSize: 12,
  },
  inlineLocBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 8,
    maxWidth: 125,
  },
  inlineLocText: {
    color: '#FBBF24',
    fontSize: 11,
    fontWeight: '700',
  },
  getQuoteFinalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#34D399',
    paddingVertical: 10,
    borderRadius: 10,
  },
  getQuoteFinalText: {
    color: '#022C22',
    fontSize: 12.5,
    fontWeight: '900',
  },
  quoteCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 11,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  quoteHeader: {
    marginBottom: 8,
  },
  quoteTitle: {
    color: '#FBBF24',
    fontSize: 13,
    fontWeight: '900',
  },
  quoteMeta: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  quoteItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: '#334155',
  },
  quoteItemName: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '700',
  },
  quoteItemSub: {
    color: '#94A3B8',
    fontSize: 10.5,
  },
  quoteItemPrice: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 8,
  },
  quoteDivider: {
    height: 1,
    backgroundColor: '#475569',
    marginVertical: 7,
  },
  quoteGrandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    paddingTop: 6,
  },
  quoteGrandLabel: {
    color: '#F59E0B',
    fontSize: 13,
    fontWeight: '900',
  },
  quoteGrandVal: {
    color: '#F59E0B',
    fontSize: 16,
    fontWeight: '900',
  },
  waShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#16A34A',
    paddingVertical: 8,
    borderRadius: 9,
    marginTop: 9,
  },
  waShareText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  upsellBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: 10,
    padding: 9,
    marginTop: 10,
  },
  upsellText: {
    flex: 1,
    color: '#FDE68A',
    fontSize: 11.5,
    lineHeight: 16.5,
    fontWeight: '700',
  },
  matStrip: {
    marginTop: 10,
  },
  stripHeading: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6,
  },
  matChipCard: {
    width: 165,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    padding: 8,
  },
  matChipName: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  matChipPrice: {
    color: '#34D399',
    fontSize: 11.5,
    fontWeight: '900',
    marginTop: 2,
  },
  matChipStore: {
    color: '#94A3B8',
    fontSize: 9.5,
    marginTop: 2,
  },
  proMatchCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  matchedProBanner: {
    color: '#38BDF8',
    fontSize: 10.5,
    fontWeight: '800',
    marginBottom: 7,
  },
  proInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 8,
  },
  proAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#334155',
  },
  proName: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  proMeta: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 1,
  },
  proActionsRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  bookNowBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  bookNowText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '900',
  },
  seeAllProsBtn: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#475569',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  seeAllProsText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
  },
  quickRepliesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  quickReplyPill: {
    backgroundColor: '#1E1B4B',
    borderWidth: 1,
    borderColor: '#6366F1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  quickReplyQuotePill: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  quickReplyText: {
    color: '#E0E7FF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  loadingText: {
    color: '#FBBF24',
    fontSize: 12.5,
    fontWeight: '700',
  },
  composerWrap: {
    backgroundColor: '#0F172A',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: Platform.select({
      web: 'max(12px, env(safe-area-inset-bottom, 12px))' as any,
      ios: 24,
      default: 12,
    }),
  },
  pendingPhotoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1E293B',
    borderRadius: 10,
    padding: 6,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  pendingThumb: {
    width: 36,
    height: 36,
    borderRadius: 6,
  },
  pendingPhotoLabel: {
    flex: 1,
    color: '#FBBF24',
    fontSize: 11,
    fontWeight: '700',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E293B',
    borderRadius: 22,
    paddingHorizontal: 6,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#334155',
  },
  geminiComposerShell: {
    backgroundColor: '#1E293B',
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    gap: 6,
  },
  composerToolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  composerLeftTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  composerRightTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  plusCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSelectorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: 185,
  },
  modeSelectorText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  popoverCard: {
    backgroundColor: '#151F32',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.24)',
    padding: 10,
    marginBottom: 8,
    gap: 4,
    ...Platform.select({
      web: {
        boxShadow: '0 -12px 32px rgba(2, 6, 23, 0.55)',
      },
    }),
  },
  popoverHeading: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  popoverItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 10,
  },
  popoverIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popoverItemTitle: {
    color: '#F1F5F9',
    fontSize: 13,
    fontWeight: '800',
  },
  popoverItemSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 1,
  },
  modeDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  modeBadgeChip: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
    backgroundColor: '#0F172A',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  mediaIconBtn: {
    width: 30,
    height: 34,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micListeningBtn: {
    backgroundColor: '#EF4444',
  },
  composerInput: {
    width: '100%',
    minWidth: 0,
    color: '#FFFFFF',
    fontSize: 13.5,
    lineHeight: 19,
    minHeight: 38,
    maxHeight: 96,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeMicaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 10,
    paddingVertical: 8,
    marginTop: 8,
  },
  changeMicaText: {
    color: '#FBBF24',
    fontSize: 11.5,
    fontWeight: '900',
  },
  sendBtnDisabled: {
    backgroundColor: '#475569',
    opacity: 0.6,
  },
  projectDrawer: {
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 6,
  },
  projectDrawerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  projectDrawerTitle: {
    color: '#38BDF8',
    fontSize: 11.5,
    fontWeight: '900',
  },
  projNewBtn: {
    backgroundColor: '#0284C7',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  projNewText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  projBtnSmall: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  projBtnSmallText: {
    color: '#FDE68A',
    fontSize: 10,
    fontWeight: '800',
  },
  projRenameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  projRenameInput: {
    flex: 1,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 7,
    color: '#FFFFFF',
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  projItemPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  projItemPillActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  projItemText: {
    color: '#E2E8F0',
    fontSize: 10.5,
    fontWeight: '700',
  },
  diagCard: {
    backgroundColor: '#172554',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 11,
    padding: 10,
    marginTop: 8,
    gap: 4,
  },
  diagHdr: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 2,
  },
  diagTitle: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '900',
  },
  diagInspectBadge: {
    backgroundColor: '#7F1D1D',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  diagInspectText: {
    color: '#FECACA',
    fontSize: 9.5,
    fontWeight: '800',
  },
  diagLine: {
    color: '#F1F5F9',
    fontSize: 11,
    lineHeight: 16,
  },
  diagBold: {
    color: '#FDE68A',
    fontWeight: '800',
  },
  diagMuted: {
    color: '#CBD5E1',
    fontSize: 10.5,
    lineHeight: 15,
  },
  diagBasis: {
    color: '#6EE7B7',
    fontSize: 9.5,
    fontWeight: '700',
    marginTop: 2,
  },
  diagPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 5,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 8,
    paddingVertical: 6,
  },
  diagPhotoBtnText: {
    color: '#FDE68A',
    fontSize: 10.5,
    fontWeight: '800',
  },
  cancelReqBtn: {
    backgroundColor: '#7F1D1D',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
    marginLeft: 'auto',
  },
  cancelReqText: {
    color: '#FECACA',
    fontSize: 10.5,
    fontWeight: '800',
  },
  activePhotoCard: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 8,
    marginBottom: 6,
    gap: 6,
  },
  pendingThumbLarge: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#475569',
  },
  photoActionMiniRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  photoMiniBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  photoMiniBtnText: {
    color: '#E2E8F0',
    fontSize: 10,
    fontWeight: '700',
  },
  zoneProtectWrap: {
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingTop: 5,
  },
  zoneMiniLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
    marginRight: 2,
  },
  zoneChipBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  zoneChipBtnActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  zoneChipText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '700',
  },
  protChipBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  protChipBtnActive: {
    backgroundColor: '#6EE7B7',
    borderColor: '#10B981',
  },
  protChipText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '700',
  },
  customProtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
  },
  customProtInput: {
    flex: 1,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 7,
    color: '#FFFFFF',
    fontSize: 10.5,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
});
