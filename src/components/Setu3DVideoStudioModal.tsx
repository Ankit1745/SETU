import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import { Language, pickLang } from '../i18n/translations';
import { ApiService } from '../services/api';
import { SetuIcon } from './SetuIcon';
import { FullPageOverlay } from './FullPageOverlay';
import { pushBackHandler, removeBackHandler } from '../utils/webBackHandler';
import { showAppToast } from '../utils/appAlert';
import { pickImageFromGallery, capturePhotoFromCamera } from '../utils/mediaPicker';
import { useResponsive } from '../hooks/useResponsive';
import { triggerSetuBuzz } from '../utils/soundHaptics';
import { useTheme } from '../theme/ThemeContext';
import {
  playExclusiveAudioUri,
  speakSetuVoice,
  stopSetuVoicePlayback,
} from '../utils/setuVoice';
import {
  buildDeterministicBlueprintShared,
  inferDetectedSpaceFromPrompt,
} from '../../shared/studioSceneBuilder';
import {
  animateStudioItemGroup,
  buildRealisticStudioItemMesh,
  clamp01,
  getStudioActiveStepAtTime,
  getStudioSeekTimeForStep,
  getStudioStepStartSec,
  getStudioTotalDurationSec,
} from './studio3DMeshFactory';
import {
  createStudioEnvironmentMap,
  createStudioPbrPack,
  disposeStudioPbrPack,
} from './studio3DTextures';

interface Setu3DVideoStudioModalProps {
  visible: boolean;
  onClose: () => void;
  language: Language;
  currentLocation?: string;
  initialPhotoBase64?: string;
  initialPrompt?: string;
  initialSourceMode?: 'photo' | 'video_call' | 'size';
  onPostDesignAsJob?: (prefill: { title: string; description: string; budget: number; categoryId?: string }) => void;
}

type StudioSourceMode = 'photo' | 'video_call' | 'size';
type StudioModelMode = 'plot_to_home' | 'room_interior';

function formatInrCompact(amount: number): string {
  const val = Math.max(0, Math.round(Number(amount) || 0));
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)} Lakh`;
  return `₹${val.toLocaleString('en-IN')}`;
}

export const Setu3DVideoStudioModal: React.FC<Setu3DVideoStudioModalProps> = ({
  visible,
  onClose,
  language,
  currentLocation = 'Bhopal',
  initialPhotoBase64,
  initialPrompt,
  initialSourceMode,
  onPostDesignAsJob,
}) => {
  const { isSplitDesktop } = useResponsive();
  const [sourceMode, setSourceMode] = useState<StudioSourceMode>(initialSourceMode || 'photo');
  const [mode, setMode] = useState<StudioModelMode>('room_interior');
  const [unitMode, setUnitMode] = useState<'ft' | 'm'>('ft');
  const [widthInput, setWidthInput] = useState('12');
  const [lengthInput, setLengthInput] = useState('14');
  const [facing] = useState<'East' | 'West' | 'North' | 'South'>('East');
  const [floors, setFloors] = useState(2);
  const [frontShops, setFrontShops] = useState(0);
  const [hasGarden] = useState(true);
  const [hasParking] = useState(true);
  const [roomType, setRoomType] = useState<string>('living_room');
  const [style] = useState('Modern Indian');

  const [sitePhotoUri, setSitePhotoUri] = useState<string>(initialPhotoBase64 || '');
  const [photoCompareMode, setPhotoCompareMode] = useState<'off' | 'split' | 'overlay'>('off');
  const [focusedItemIdx, setFocusedItemIdx] = useState<number | null>(null);
  const [userGoalText, setUserGoalText] = useState<string>(initialPrompt || '');
  const [isMicListening, setIsMicListening] = useState(false);

  // Live Video Call Camera states
  const [isVideoCallLive, setIsVideoCallLive] = useState(false);
  const [videoCallError, setVideoCallError] = useState('');
  const videoElRef = useRef<any>(null);
  const mediaStreamRef = useRef<any>(null);

  // Playback & Interactive Step state
  const [isNightMode, setIsNightMode] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeStepView, setActiveStepView] = useState<number>(10); // 1..totalSteps (dynamic 10-14)
  const [timelineSec, setTimelineSec] = useState(26);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [exportProgressPct, setExportProgressPct] = useState(0);
  const [voiceActive, setVoiceActive] = useState(true);
  const [blueprint, setBlueprint] = useState<any>(null);
  const [engineBadge, setEngineBadge] = useState('SETU Vision 3D');
  const [photoMatchedFlag, setPhotoMatchedFlag] = useState(false);
  const [ttsAudioUri, setTtsAudioUri] = useState<string | null>(null);
  const [webGlFailed, setWebGlFailed] = useState<boolean>(Platform.OS !== 'web');

  const canvasMountRef = useRef<any>(null);
  const fallbackCanvasRef = useRef<any>(null);
  const photoImgRef = useRef<any>(null);
  const manualSizeEditedRef = useRef(false);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const threeStateRef = useRef<any>(null);
  const timelineRef = useRef<number>(26);
  const isPlayingRef = useRef<boolean>(true);
  const activeStepRef = useRef<number>(10);
  const totalStepsRef = useRef<number>(10);
  const isNightRef = useRef<boolean>(false);
  const orbitYawRef = useRef<number>(0.84);
  const orbitPitchRef = useRef<number>(0.56);
  const orbitZoomRef = useRef<number>(1.0);
  const targetFocusRef = useRef<{ x: number; y: number; z: number; zoom: number } | null>(null);
  const voiceActiveRef = useRef<boolean>(true);
  const activeAudioElRef = useRef<any>(null);
  const { colors, isDark } = useTheme();
  const narrationSeqRef = useRef<number>(0);

  const widthFt = Math.max(6, Math.min(80, Math.round((Number(widthInput) || 12) * (unitMode === 'm' ? 3.28084 : 1))));
  const lengthFt = Math.max(6, Math.min(120, Math.round((Number(lengthInput) || 14) * (unitMode === 'm' ? 3.28084 : 1))));
  const totalStepsCount = Math.max(4, Math.min(14, (blueprint?.buildSteps || []).length || 10));

  useEffect(() => {
    totalStepsRef.current = totalStepsCount;
  }, [totalStepsCount]);

  useEffect(() => {
    voiceActiveRef.current = voiceActive;
  }, [voiceActive]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    isNightRef.current = isNightMode;
  }, [isNightMode]);

  useEffect(() => {
    activeStepRef.current = activeStepView;
  }, [activeStepView]);

  useEffect(() => {
    if (!visible) return;
    const unreg = pushBackHandler(
      'ai_video_studio',
      () => {
        onClose();
        return true;
      },
      'ai-video'
    );
    return () => {
      unreg();
      removeBackHandler('ai_video_studio');
    };
  }, [visible, onClose]);

  const stopCameraStream = useCallback(() => {
    try {
      if (mediaStreamRef.current && typeof mediaStreamRef.current.getTracks === 'function') {
        mediaStreamRef.current.getTracks().forEach((tr: any) => tr.stop());
      }
    } catch (err) {
      if (__DEV__) console.warn('[SETU 3D] Camera track cleanup failed:', err);
    }
    mediaStreamRef.current = null;
    if (videoElRef.current) {
      try {
        videoElRef.current.srcObject = null;
      } catch (err) {
        if (__DEV__) console.warn('[SETU 3D] Video element reset failed:', err);
      }
    }
    setIsVideoCallLive(false);
  }, []);

  const stopNarrationAudio = useCallback(() => {
    narrationSeqRef.current += 1;
    if (ttsAbortRef.current) {
      try {
        ttsAbortRef.current.abort();
      } catch (err) {
        if (__DEV__) console.warn('[SETU 3D] TTS abort ignored:', err);
      }
      ttsAbortRef.current = null;
    }
    try {
      if (activeAudioElRef.current) {
        activeAudioElRef.current.pause();
        activeAudioElRef.current = null;
      }
      stopSetuVoicePlayback();
    } catch (err) {
      if (__DEV__) console.warn('[SETU 3D] Audio stop failed:', err);
    }
  }, []);

  const genSeqRef = useRef(0);
  const fallbackStudioParamsRef = useRef<Record<string, any>>({
    mode,
    widthFt,
    lengthFt,
    facing,
    floors,
    frontShops,
    hasGarden,
    hasParking,
    roomType,
    style,
    language,
    userPrompt: userGoalText,
  });
  useEffect(() => {
    fallbackStudioParamsRef.current = {
      mode,
      widthFt,
      lengthFt,
      facing,
      floors,
      frontShops,
      hasGarden,
      hasParking,
      roomType,
      style,
      language,
      userPrompt: userGoalText,
    };
  }, [
    mode,
    widthFt,
    lengthFt,
    facing,
    floors,
    frontShops,
    hasGarden,
    hasParking,
    roomType,
    style,
    language,
    userGoalText,
  ]);

  const playNarrationForScript = useCallback(async (scriptText: string) => {
    if (!voiceActive || !scriptText || Platform.OS !== 'web') return;
    stopNarrationAudio();
    const mySeq = narrationSeqRef.current;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    ttsAbortRef.current = ctrl;
    try {
      const res = await ApiService.synthesizeTtsAudio(scriptText, language, 'male', ctrl?.signal);
      if (mySeq !== narrationSeqRef.current || ctrl?.signal?.aborted) return;
      if (res?.audioDataUri) {
        setTtsAudioUri(res.audioDataUri);
        const ok = await playExclusiveAudioUri(res.audioDataUri);
        if (ok) return;
      }
    } catch (err) {
      if (ctrl?.signal?.aborted) return;
      if (__DEV__) console.warn('[SETU 3D] Server TTS unavailable, falling back to browser voice:', err);
    } finally {
      if (ttsAbortRef.current === ctrl) ttsAbortRef.current = null;
    }
    if (mySeq !== narrationSeqRef.current) return;
    await speakSetuVoice({ text: scriptText, language });
  }, [voiceActive, language, stopNarrationAudio]);

  const generateForCurrentInputs = useCallback(async (opts?: {
    photoOverride?: string;
    promptOverride?: string;
    modeOverride?: 'plot_to_home' | 'room_interior';
    roomTypeOverride?: string;
    widthOverride?: string;
    lengthOverride?: string;
    autoPlay?: boolean;
  }) => {
    const myGenSeq = ++genSeqRef.current;
    const imgToSend = opts?.photoOverride !== undefined ? opts.photoOverride : sitePhotoUri;
    const promptToSend = (opts?.promptOverride !== undefined ? opts.promptOverride : userGoalText).trim();
    const shouldPlay = opts?.autoPlay !== false;

    const parsedW = opts?.widthOverride !== undefined ? parseFloat(opts.widthOverride) : NaN;
    const parsedL = opts?.lengthOverride !== undefined ? parseFloat(opts.lengthOverride) : NaN;
    const hasExplicitOverrideDims = opts?.widthOverride !== undefined || opts?.lengthOverride !== undefined;
    const promptDimsMatch = !hasExplicitOverrideDims
      ? promptToSend.match(/(\d{1,2}(?:\.\d+)?)\s*(?:x|×|\*|by)\s*(\d{1,3}(?:\.\d+)?)/i)
      : null;
    const promptW = promptDimsMatch ? Number(promptDimsMatch[1]) : NaN;
    const promptL = promptDimsMatch ? Number(promptDimsMatch[2]) : NaN;
    const hasValidPromptDims =
      Number.isFinite(promptW) && promptW >= 6 && promptW <= 80 &&
      Number.isFinite(promptL) && promptL >= 6 && promptL <= 120;
    if (hasValidPromptDims) {
      manualSizeEditedRef.current = false;
      setWidthInput(String(Math.round(promptW)));
      setLengthInput(String(Math.round(promptL)));
    }
    const effectiveWidthFt = Number.isFinite(parsedW) && parsedW >= 6
      ? Math.min(80, parsedW)
      : hasValidPromptDims
      ? Math.round(promptW)
      : widthFt;
    const effectiveLengthFt = Number.isFinite(parsedL) && parsedL >= 6
      ? Math.min(120, parsedL)
      : hasValidPromptDims
      ? Math.round(promptL)
      : lengthFt;
    const shouldLockDims = hasExplicitOverrideDims || (manualSizeEditedRef.current && !hasValidPromptDims);
    const effectiveRoomType = opts?.roomTypeOverride ?? roomType;

    const baseMode = opts?.modeOverride ?? (imgToSend ? 'room_interior' : mode);
    const detectedSpace = inferDetectedSpaceFromPrompt({
      mode: baseMode,
      userPrompt: promptToSend,
      roomType: effectiveRoomType,
      widthFt: effectiveWidthFt,
      lengthFt: effectiveLengthFt,
      floors,
      frontShops,
    });
    const effectiveMode: 'plot_to_home' | 'room_interior' = opts?.modeOverride
      ? opts.modeOverride
      : detectedSpace === 'plot_to_home'
      ? 'plot_to_home'
      : 'room_interior';

    if (!opts?.modeOverride && effectiveMode !== mode) {
      setMode(effectiveMode);
    }
    if (!opts?.roomTypeOverride && promptToSend && detectedSpace !== effectiveRoomType) {
      setRoomType(detectedSpace);
    }

    const cityClean = String(currentLocation || 'Bhopal').split(',')[0].replace(/•.*$/, '').trim() || 'Bhopal';
    const requestPayload = {
      mode: effectiveMode,
      widthFt: effectiveWidthFt,
      lengthFt: effectiveLengthFt,
      lockDimensions: shouldLockDims,
      facing,
      floors,
      frontShops,
      hasGarden,
      hasParking,
      roomType: effectiveRoomType,
      style,
      language,
      city: cityClean,
      imageBase64: imgToSend || undefined,
      userPrompt: promptToSend || undefined,
    };

    const instantBp = buildDeterministicBlueprintShared(requestPayload);
    if (instantBp) {
      setBlueprint(instantBp);
      setPhotoMatchedFlag(false);
      setEngineBadge('SETU Spatial 3D');
      if (shouldPlay) {
        timelineRef.current = 0.2;
        setTimelineSec(0.2);
        setActiveStepView(1);
        setIsPlaying(true);
        orbitYawRef.current = 0.72;
        orbitPitchRef.current = 0.54;
      }
    }

    setIsGenerating(true);
    try {
      const res = await ApiService.generateStudioBlueprint(requestPayload);
      if (myGenSeq !== genSeqRef.current) return;

      if (res?.success && res.blueprint) {
        setBlueprint(res.blueprint);
        setPhotoMatchedFlag(Boolean(res.photoMatched));
        setEngineBadge(res.engine || 'SETU Vision 3D');
        if (!shouldLockDims) {
          if (res.blueprint?.dimensions?.widthFt) setWidthInput(String(res.blueprint.dimensions.widthFt));
          if (res.blueprint?.dimensions?.lengthFt) setLengthInput(String(res.blueprint.dimensions.lengthFt));
        }

        if (shouldPlay) {
          if (res.photoMatched || !instantBp || res.blueprint.detectedSpace !== instantBp.detectedSpace) {
            timelineRef.current = 0.2;
            setTimelineSec(0.2);
            setActiveStepView(1);
            setIsPlaying(true);
            orbitYawRef.current = 0.72;
            orbitPitchRef.current = 0.54;
          }
          const obsNote = res.blueprint.spaceCalculation?.summaryHi || res.blueprint.photoObservation || '';
          const speakLine =
            (res.blueprint.photoObservation ? `${res.blueprint.photoObservation} ` : `${obsNote} `) +
            (res.blueprint.narrationScript?.full || '');
          if (speakLine.trim()) void playNarrationForScript(speakLine.trim());
        }
      } else if (shouldPlay && instantBp?.narrationScript?.full) {
        void playNarrationForScript(instantBp.narrationScript.full);
      }
    } catch {
      if (myGenSeq !== genSeqRef.current) return;
      if (instantBp) {
        setEngineBadge('SETU Local 3D');
        if (shouldPlay && instantBp.narrationScript?.full) {
          void playNarrationForScript(instantBp.narrationScript.full);
        }
      } else {
      showAppToast(
        pickLang(language, 'त्रुटि', 'Error', 'Error'),
        pickLang(language, '3D मॉडल बनाने में समस्या आई।', 'Could not build 3D model right now.', '3D model banane me samasya aayi.'),
        'error'
      );
      }
    } finally {
      if (myGenSeq === genSeqRef.current) {
        setIsGenerating(false);
      }
    }
  }, [
    sitePhotoUri, userGoalText, mode, widthFt, lengthFt, facing, floors, frontShops,
    hasGarden, hasParking, roomType, style, language, currentLocation, playNarrationForScript,
  ]);

  // Load user's uploaded photo into an HTMLImageElement for backdrop compositing in 3D & 2D Canvas Timelapse
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !sitePhotoUri) {
      photoImgRef.current = null;
      return;
    }
    const img = new (window as any).Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      photoImgRef.current = img;
    };
    img.onerror = () => {
      photoImgRef.current = null;
    };
    img.src = sitePhotoUri;
  }, [sitePhotoUri]);

  const handleStartLiveVideoCall = useCallback(async () => {
    setSourceMode('video_call');
    setVideoCallError('');
    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setVideoCallError(
        pickLang(
          language,
          'इस डिवाइस में लाइव कैमरा उपलब्ध नहीं है — कृपया "फोटो लें" बटन उपयोग करें।',
          'Live browser camera unavailable — please use Upload / Snap Photo above.',
          'Live camera support nahi hai — upar Photo upload use karein.'
        )
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      mediaStreamRef.current = stream;
      setIsVideoCallLive(true);
      setTimeout(() => {
        if (videoElRef.current) {
          videoElRef.current.srcObject = stream;
          void videoElRef.current.play().catch(() => {});
        }
      }, 60);
    } catch (err: any) {
      setVideoCallError(
        err?.message ||
          pickLang(
            language,
            'कैमरा अनुमति नहीं मिली। कृपया ब्राउज़र में कैमरा Allow करें या फोटो अपलोड करें।',
            'Camera permission denied. Allow camera access or upload a photo.',
            'Camera allow karein ya photo upload karein.'
          )
      );
    }
  }, [language]);

  // Sync incoming photo/prompt from SETU AI Studio chat if passed (reset stale photo when opened clean)
  useEffect(() => {
    if (!visible) {
      stopNarrationAudio();
      const closeTimer = setTimeout(() => {
        stopCameraStream();
      }, 0);
      return () => clearTimeout(closeTimer);
    }
    const timer = setTimeout(() => {
      if (initialSourceMode === 'video_call') {
        void handleStartLiveVideoCall();
        return;
      }
      if (initialPhotoBase64) {
        setSitePhotoUri(initialPhotoBase64);
        setUserGoalText(initialPrompt || '');
        setSourceMode(initialSourceMode || 'photo');
        void generateForCurrentInputs({ photoOverride: initialPhotoBase64, promptOverride: initialPrompt || '', autoPlay: true });
      } else if (initialPrompt) {
        setSitePhotoUri('');
        setUserGoalText(initialPrompt);
        setSourceMode(initialSourceMode || 'size');
        void generateForCurrentInputs({ photoOverride: '', promptOverride: initialPrompt, autoPlay: true });
      } else {
        setSitePhotoUri('');
        setUserGoalText('');
        if (initialSourceMode) setSourceMode(initialSourceMode);
        void generateForCurrentInputs({ photoOverride: '', promptOverride: '', autoPlay: true });
      }
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialPhotoBase64, initialPrompt, initialSourceMode]);

  const handlePickPhoto = async (useCamera: boolean) => {
    const picked = useCamera ? await capturePhotoFromCamera() : await pickImageFromGallery();
    if (picked) {
      const uri = picked.base64 || picked.uri;
      setSitePhotoUri(uri);
      setSourceMode('photo');
      void generateForCurrentInputs({ photoOverride: uri, autoPlay: true });
    }
  };

  const handleCaptureVideoFrameAndBuild = () => {
    const vid = videoElRef.current;
    if (!vid || typeof document === 'undefined') return;
    const vw = vid.videoWidth || 640;
    const vh = vid.videoHeight || 480;
    const scale = Math.min(1, 896 / Math.max(vw, vh));
    const c = document.createElement('canvas');
    c.width = Math.max(160, Math.round(vw * scale));
    c.height = Math.max(120, Math.round(vh * scale));
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, c.width, c.height);
    const frameUri = c.toDataURL('image/jpeg', 0.8);
    setSitePhotoUri(frameUri);
    stopCameraStream();
    setSourceMode('photo');
    void generateForCurrentInputs({ photoOverride: frameUri, autoPlay: true });
  };

  const handleVoiceGoalInput = () => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      showAppToast('Voice Input', 'Please type your requirement in the box.', 'info');
      return;
    }
    try {
      const rec = new SR();
      rec.lang = language === 'en' ? 'en-IN' : 'hi-IN';
      rec.interimResults = false;
      setIsMicListening(true);
      rec.onresult = (ev: any) => {
        const txt = String(ev?.results?.[0]?.[0]?.transcript || '').trim();
        if (txt) {
          setUserGoalText(txt);
          void generateForCurrentInputs({ promptOverride: txt, autoPlay: true });
        }
      };
      rec.onerror = () => setIsMicListening(false);
      rec.onend = () => setIsMicListening(false);
      rec.start();
    } catch {
      setIsMicListening(false);
    }
  };

  // Build & Render High-Quality PBR Three.js 3D Scene from blueprint.sceneItems3D
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') {
      const t = setTimeout(() => setWebGlFailed(true), 0);
      return () => clearTimeout(t);
    }

    let disposed = false;
    let animId = 0;
    let renderer: any = null;
    let resizeObs: any = null;
    let cleanupListeners: (() => void) | null = null;
    let initTimer: any = null;
    let pbrPack: any = null;
    let envMapDay: any = null;
    let envMapNight: any = null;

    initTimer = setTimeout(async () => {
      const hostEl = canvasMountRef.current;
      if (!hostEl || disposed) return;
      try {
        const THREE = await import('three');
        if (disposed) return;

        while (hostEl.firstChild) hostEl.removeChild(hostEl.firstChild);

        const widthPx = Math.max(300, hostEl.clientWidth || 640);
        const heightPx = Math.max(300, hostEl.clientHeight || 400);

        const scene = new THREE.Scene();

        const camera = new THREE.PerspectiveCamera(35, widthPx / heightPx, 0.2, 450);
        renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
        setWebGlFailed(false);
        renderer.setSize(widthPx, heightPx);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        if (THREE.ACESFilmicToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = isNightRef.current ? 1.06 : 1.1;
        if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.borderRadius = '14px';
        renderer.domElement.style.touchAction = 'none';
        hostEl.appendChild(renderer.domElement);

        // Rich procedural PBR textures + studio IBL environment reflections (zero external fetches)
        pbrPack = createStudioPbrPack(THREE, isNightRef.current);
        envMapDay = createStudioEnvironmentMap(THREE, renderer, false);
        envMapNight = createStudioEnvironmentMap(THREE, renderer, true);

        scene.background = (isNightRef.current ? pbrPack.texBackdropNight : pbrPack.texBackdropDay) || new THREE.Color(isNightRef.current ? '#0B1120' : '#EEF2F7');
        if (envMapDay || envMapNight) {
          scene.environment = isNightRef.current ? envMapNight : envMapDay;
        }

        // Dynamic studio 3-point + warm accent lighting scaled to plot/BHK size
        const liveW = Number(fallbackStudioParamsRef.current?.widthFt) || 12;
        const liveL = Number(fallbackStudioParamsRef.current?.lengthFt) || 14;
        const dimW = Number(blueprint?.dimensions?.widthFt) || liveW;
        const dimL = Number(blueprint?.dimensions?.lengthFt) || liveL;
        const maxSpan = Math.max(dimW, dimL);
        const shadowBound = Math.max(26, maxSpan * 0.85);
        scene.fog = new THREE.Fog(isNightRef.current ? 0x0b1120 : 0xeef2f7, maxSpan * 2.1, maxSpan * 5.8);

        const hemi = new THREE.HemisphereLight(
          isNightRef.current ? 0x8ea9d9 : 0xfffdf8,
          isNightRef.current ? 0x1e1b18 : 0x9aa5b1,
          isNightRef.current ? 0.55 : 1.05
        );
        scene.add(hemi);

        const sun = new THREE.DirectionalLight(isNightRef.current ? 0xbdd7ff : 0xfff4e0, isNightRef.current ? 0.55 : 2.15);
        sun.position.set(maxSpan * 1.15, maxSpan * 1.55, maxSpan * 1.2);
        sun.castShadow = true;
        sun.shadow.mapSize.width = 2048;
        sun.shadow.mapSize.height = 2048;
        sun.shadow.camera.left = -shadowBound;
        sun.shadow.camera.right = shadowBound;
        sun.shadow.camera.top = shadowBound;
        sun.shadow.camera.bottom = -shadowBound;
        sun.shadow.camera.near = 1;
        sun.shadow.camera.far = Math.max(120, maxSpan * 3.8);
        sun.shadow.bias = -0.0003;
        sun.shadow.normalBias = 0.045;
        sun.shadow.radius = 2.4;
        scene.add(sun);

        // Cool architectural rim light to separate silhouettes cleanly
        const rimLight = new THREE.DirectionalLight(0xdbeafe, isNightRef.current ? 0.45 : 0.78);
        rimLight.position.set(-maxSpan * 1.2, maxSpan * 0.9, -maxSpan * 0.8);
        scene.add(rimLight);

        // Subtle warm interior key bounce (dramatic golden glow in Evening mode)
        const warmLight1 = new THREE.PointLight(0xffcb74, isNightRef.current ? 4.4 : 0.65, maxSpan * 2.2, 1.4);
        warmLight1.position.set(0, 7.6, 0);
        scene.add(warmLight1);

        // Seamless gallery cyclorama floor receiving soft PCF shadows (no harsh raw wireframe grid)
        const matPlatform = new THREE.MeshStandardMaterial({
          color: isNightRef.current ? 0x0f172a : 0xedf2f7,
          roughness: 0.92,
          metalness: 0.02,
          envMapIntensity: 0.25,
        });
        const ground = new THREE.Mesh(new THREE.CircleGeometry(Math.max(95, maxSpan * 4.5), 64), matPlatform);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.24;
        ground.receiveShadow = true;
        scene.add(ground);

        // Subtle architectural scale ring around plinth
        const ringGeo = new THREE.RingGeometry(maxSpan * 0.78, maxSpan * 0.8, 64);
        const ringMat = new THREE.MeshBasicMaterial({
          color: isNightRef.current ? 0x334155 : 0xcbd5e1,
          transparent: true,
          opacity: isNightRef.current ? 0.35 : 0.45,
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = -0.22;
        scene.add(ring);

      const maxStepsInData = Math.max(
        totalStepsRef.current || 10,
        Array.isArray(blueprint?.buildSteps) ? blueprint.buildSteps.length : 10
      );
      const stepGroups: Record<number, any[]> = {};
      for (let st = 1; st <= maxStepsInData; st += 1) {
        stepGroups[st] = [];
      }
      const sceneList = Array.isArray(blueprint?.sceneItems3D) && blueprint.sceneItems3D.length > 0
        ? blueprint.sceneItems3D
        : (buildDeterministicBlueprintShared(fallbackStudioParamsRef.current)?.sceneItems3D || []);

      // Build sculpted multi-mesh architectural Group per scene item via studio3DMeshFactory
      sceneList.forEach((it: any) => {
        const sStep = Math.max(1, Math.min(maxStepsInData, Math.round(Number(it.step) || 2)));
        if (!stepGroups[sStep]) stepGroups[sStep] = [];
        const grp = buildRealisticStudioItemMesh(THREE, it, {
          ...pbrPack,
          isNight: isNightRef.current,
        });

        grp.position.set(Number(it.x) || 0, Number(it.y) || 0, Number(it.z) || 0);
        grp.rotation.y = Number(it.rotY) || 0;
        const withinStepIdx = stepGroups[sStep].length;
        grp.userData = {
          targetY: Number(it.y) || 0,
          step: sStep,
          itemType: it.type,
          locked: Boolean(it.locked || sStep === 1),
          staggerDelay: Math.min(1.4, withinStepIdx * 0.22),
        };
        scene.add(grp);
        stepGroups[sStep].push(grp);
      });

      // Smooth damped pointer drag 360° orbit + wheel zoom
      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      let smoothYaw = orbitYawRef.current;
      let smoothPitch = orbitPitchRef.current;
      let smoothZoom = orbitZoomRef.current;
      let smoothTargetX = 0;
      let smoothTargetY = 3.1;
      let smoothTargetZ = 0;
      const dom = renderer.domElement;
      const onDown = (e: PointerEvent) => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
      };
      const onMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        orbitYawRef.current -= dx * 0.0085;
        orbitPitchRef.current = Math.max(0.16, Math.min(1.12, orbitPitchRef.current + dy * 0.0075));
      };
      const onUp = () => {
        dragging = false;
      };
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        orbitZoomRef.current = Math.max(0.62, Math.min(1.65, orbitZoomRef.current + e.deltaY * 0.0008));
      };
      dom.addEventListener('pointerdown', onDown);
      dom.addEventListener('wheel', onWheel, { passive: false });
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);

      if (typeof (window as any).ResizeObserver !== 'undefined') {
        resizeObs = new (window as any).ResizeObserver(() => {
          if (!hostEl || !renderer) return;
          const nw = Math.max(280, hostEl.clientWidth || 640);
          const nh = Math.max(280, hostEl.clientHeight || 400);
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh);
        });
        resizeObs.observe(hostEl);
      }

      threeStateRef.current = { renderer, scene, camera };
      let lastTick = performance.now();
      let lastUiSyncMs = 0;
      let prevNight = isNightRef.current;
      const renderLoop = (now: number) => {
        if (disposed) return;
        const dt = Math.min(0.08, (now - lastTick) / 1000);
        lastTick = now;

        if (isPlayingRef.current) {
          const totalDur = getStudioTotalDurationSec(totalStepsRef.current);
          timelineRef.current += dt;
          if (timelineRef.current > totalDur) timelineRef.current = 0;
          const tVal = Number(timelineRef.current.toFixed(1));
          const autoStep = getStudioActiveStepAtTime(tVal, totalStepsRef.current);
          if (autoStep !== activeStepRef.current) {
            lastUiSyncMs = now;
            setTimelineSec(tVal);
            setActiveStepView(autoStep);
            if (!voiceActiveRef.current) triggerSetuBuzz('chat_quote', { eventId: `3d_webgl_${autoStep}_${Math.floor(Date.now() / 4000)}` });
          } else if (now - lastUiSyncMs >= 240) {
            lastUiSyncMs = now;
            setTimelineSec(tVal);
          }
        }

        const curStepLimit = isPlayingRef.current
          ? getStudioActiveStepAtTime(timelineRef.current, totalStepsRef.current)
          : activeStepRef.current;

        const night = isNightRef.current;
        if (night !== prevNight) {
          prevNight = night;
          scene.background = (night ? pbrPack.texBackdropNight : pbrPack.texBackdropDay) || new THREE.Color(night ? '#0B1120' : '#EEF2F7');
          if (envMapDay || envMapNight) scene.environment = night ? envMapNight : envMapDay;
          if (scene.fog) scene.fog.color.setHex(night ? 0x0b1120 : 0xeef2f7);
          matPlatform.color.setHex(night ? 0x0f172a : 0xedf2f7);
          ringMat.color.setHex(night ? 0x334155 : 0xcbd5e1);
          hemi.color.setHex(night ? 0x8ea9d9 : 0xfffdf8);
          hemi.groundColor.setHex(night ? 0x1e1b18 : 0x9aa5b1);
          hemi.intensity = night ? 0.55 : 1.05;
          sun.color.setHex(night ? 0xbdd7ff : 0xfff4e0);
          sun.intensity = night ? 0.55 : 2.15;
          rimLight.intensity = night ? 0.45 : 0.78;
          warmLight1.intensity = night ? 4.4 : 0.65;
          renderer.toneMappingExposure = night ? 1.06 : 1.1;
        }

        if (isPlayingRef.current && !dragging) {
          if (blueprint?.mode === 'plot_to_home') {
            orbitYawRef.current += dt * 0.18;
          } else {
            // Smooth gallery cutaway sweep (0.42..1.12 rad)
            const sway = 0.77 + Math.sin(timelineRef.current * 0.18) * 0.35;
            orbitYawRef.current += (sway - orbitYawRef.current) * Math.min(1, dt * 2.5);
          }
        }
        const damp = Math.min(1, dt * 8.0);
        const focusTarget = targetFocusRef.current;
        const desiredZoom = focusTarget ? focusTarget.zoom : orbitZoomRef.current;
        const desiredTX = focusTarget ? focusTarget.x : 0;
        const desiredTY = focusTarget ? focusTarget.y : 3.1;
        const desiredTZ = focusTarget ? focusTarget.z : 0;
        smoothYaw += (orbitYawRef.current - smoothYaw) * damp;
        smoothPitch += (orbitPitchRef.current - smoothPitch) * damp;
        smoothZoom += (desiredZoom - smoothZoom) * damp;
        smoothTargetX += (desiredTX - smoothTargetX) * damp;
        smoothTargetY += (desiredTY - smoothTargetY) * damp;
        smoothTargetZ += (desiredTZ - smoothTargetZ) * damp;

        const radius = Math.max(22.5, maxSpan * 1.68) * smoothZoom;
        const camX = smoothTargetX + Math.cos(smoothYaw) * radius * Math.cos(smoothPitch * 0.42);
        const camY = Math.max(3.6, smoothTargetY + radius * Math.sin(smoothPitch));
        const camZ = smoothTargetZ + Math.sin(smoothYaw) * radius * Math.cos(smoothPitch * 0.42);
        camera.position.set(camX, camY, camZ);
        camera.lookAt(smoothTargetX, smoothTargetY, smoothTargetZ);

        const isPlotView = blueprint?.mode === 'plot_to_home';
        const isMultiRoomInterior = /^apartment_/.test(String(blueprint?.detectedSpace || ''));
        const orderedStepNums = Object.keys(stepGroups).map(Number).sort((a, b) => a - b);
        orderedStepNums.forEach((stepNum) => {
          const list = stepGroups[stepNum] || [];
          const baseStart = getStudioStepStartSec(stepNum);
          list.forEach((grp) => {
            const isLockedShell = Boolean(grp.userData.locked || stepNum === 1);
            const itType = String(grp.userData.itemType || '');
            const isOuterWallOrOpening = /^wall_|^door$|^window$|^shop_shutter$|^column$/.test(itType);
            const camDot = grp.position.x * camX + grp.position.z * camZ;
            const isRoofCover = (itType === 'roof_slab' || itType === 'ceiling_frame') && grp.userData.targetY >= 7.2 && camY > 5.2;
            const cutawayHidden = isPlotView
              ? (isRoofCover && (camY > maxSpan * 0.42 || curStepLimit <= 8))
              : ((isOuterWallOrOpening && !isMultiRoomInterior && camDot > 1.5) ||
                 (isOuterWallOrOpening && isMultiRoomInterior && camDot > maxSpan * 2.2) ||
                 isRoofCover);
            if (cutawayHidden) {
              grp.visible = false;
              return;
            }
            const thresholdT = isPlayingRef.current ? baseStart + (grp.userData.staggerDelay || 0) * 0.55 : 0;
            let revealP = 0;
            if (isLockedShell) {
              revealP = 1;
            } else if (!isPlayingRef.current) {
              revealP = stepNum <= curStepLimit ? 1 : 0;
            } else if (stepNum < curStepLimit) {
              revealP = 1;
            } else if (stepNum === curStepLimit) {
              revealP = clamp01((timelineRef.current - thresholdT) / 1.55);
            }
            animateStudioItemGroup(grp, revealP, grp.userData.targetY, night);
          });
        });

        renderer.render(scene, camera);
        animId = requestAnimationFrame(renderLoop);
      };
      animId = requestAnimationFrame(renderLoop);

      cleanupListeners = () => {
        dom.removeEventListener('pointerdown', onDown);
        dom.removeEventListener('wheel', onWheel);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      } catch {
        if (!disposed) setWebGlFailed(true);
      }
    }, 80);

    return () => {
      disposed = true;
      if (initTimer) clearTimeout(initTimer);
      if (cleanupListeners) cleanupListeners();
      cancelAnimationFrame(animId);
      if (resizeObs) resizeObs.disconnect();
      disposeStudioPbrPack(pbrPack);
      if (envMapDay && typeof envMapDay.dispose === 'function') envMapDay.dispose();
      if (envMapNight && typeof envMapNight.dispose === 'function') envMapNight.dispose();
      if (renderer) renderer.dispose();
    };
  }, [visible, blueprint]);

  // Animated 2D Isometric Architectural Timelapse Canvas (plays smoothly when WebGL is unavailable & powers video export fallback)
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined' || !webGlFailed) return;
    let disposed = false;
    let rafId = 0;
    let lastTs = performance.now();

    const drawIsoBox = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      bw: number,
      bh: number,
      bd: number,
      topCol: string,
      leftCol: string,
      rightCol: string,
      dropOffsetPx = 0
    ) => {
      const y = cy - dropOffsetPx;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, y - bh);
      ctx.lineTo(cx + bw * 0.6, y - bh - bd * 0.32);
      ctx.lineTo(cx, y - bh - bd * 0.64);
      ctx.lineTo(cx - bw * 0.6, y - bh - bd * 0.32);
      ctx.closePath();
      ctx.fillStyle = topCol;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - bw * 0.6, y - bh - bd * 0.32);
      ctx.lineTo(cx, y - bh);
      ctx.lineTo(cx, y);
      ctx.lineTo(cx - bw * 0.6, y - bd * 0.32);
      ctx.closePath();
      ctx.fillStyle = leftCol;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx, y - bh);
      ctx.lineTo(cx + bw * 0.6, y - bh - bd * 0.32);
      ctx.lineTo(cx + bw * 0.6, y - bd * 0.32);
      ctx.lineTo(cx, y);
      ctx.closePath();
      ctx.fillStyle = rightCol;
      ctx.fill();
      ctx.restore();
    };

    const renderFallbackLoop = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      if (isPlayingRef.current) {
        const totalDur = getStudioTotalDurationSec(totalStepsRef.current);
        timelineRef.current += dt;
        if (timelineRef.current > totalDur) timelineRef.current = 0;
        const tVal = Number(timelineRef.current.toFixed(1));
        setTimelineSec(tVal);
        const autoStep = getStudioActiveStepAtTime(tVal, totalStepsRef.current);
        if (autoStep !== activeStepRef.current) {
          setActiveStepView(autoStep);
          if (!voiceActive) triggerSetuBuzz('chat_quote', { eventId: `3d_2d_${autoStep}_${Math.floor(Date.now() / 4000)}` });
        }
      }

      const c = fallbackCanvasRef.current as HTMLCanvasElement | null;
      if (c) {
        const w = c.width || 720;
        const h = c.height || 440;
        const ctx = c.getContext('2d');
        if (ctx) {
          const night = isNightRef.current;
          const t = isPlayingRef.current ? timelineRef.current : getStudioSeekTimeForStep(activeStepRef.current, totalStepsRef.current);
          const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
          const easeOut = (p: number) => 1 - Math.pow(1 - clamp01(p), 3);

          // Sky / Studio gradient
          const sky = ctx.createLinearGradient(0, 0, 0, h);
          sky.addColorStop(0, night ? '#090D16' : '#E2E8F0');
          sky.addColorStop(1, night ? '#1E293B' : '#F8FAFC');
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, w, h);

          // Composite user's real photo backdrop inside the room/plot frame when uploaded
          const bgImg = photoImgRef.current as HTMLImageElement | null;
          if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
            ctx.save();
            ctx.globalAlpha = night ? 0.34 : 0.45;
            const scale = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
            const dw = bgImg.naturalWidth * scale;
            const dh = bgImg.naturalHeight * scale;
            ctx.drawImage(bgImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
            ctx.fillStyle = night ? 'rgba(9,13,22,0.45)' : 'rgba(248,250,252,0.35)';
            ctx.fillRect(0, 0, w, h);
            ctx.restore();
          }

          const ox = w * 0.5;
          const oy = h * 0.78;
          const pal = blueprint?.palette || {};

          // STEP 1 (0-5s): Foundation slab + Floor grid + Left & Back perimeter walls
          const p1 = easeOut(t / 2.2);
          const drop1 = (1 - p1) * 40;
          drawIsoBox(
            ctx, ox, oy, 310, 14, 210,
            night ? '#334155' : (pal.floorHex || '#F8FAFC'),
            '#94A3B8', '#64748B', drop1
          );
          // Floor tile grid lines
          ctx.save();
          ctx.strokeStyle = night ? 'rgba(148,163,184,0.22)' : 'rgba(100,116,139,0.22)';
          ctx.lineWidth = 1;
          for (let i = -3; i <= 3; i++) {
            ctx.beginPath();
            ctx.moveTo(ox + i * 26, oy - 14 - drop1);
            ctx.lineTo(ox + i * 26 + 90, oy - 75 - drop1);
            ctx.stroke();
          }
          ctx.restore();

          // Perimeter Back & Side Walls rise piece-by-piece
          const wallP = easeOut((t - 1.2) / 2.5);
          if (wallP > 0.02) {
            const wh = Math.round(175 * wallP);
            drawIsoBox(ctx, ox - 92, oy - 14, 154, wh, 16, '#E2E8F0', night ? '#334155' : '#CBD5E1', night ? '#1E293B' : '#94A3B8');
            drawIsoBox(ctx, ox + 92, oy - 14, 154, wh, 16, '#E2E8F0', night ? '#475569' : '#E2E8F0', night ? '#334155' : '#CBD5E1');
          }

          // STEP 2 (5-11s): Mode-Adaptive Structural Frame (Mezzanine + Floating Stairs OR Plot Commercial Shutters + Units)
          if (t >= 5) {
            if (mode === 'plot_to_home') {
              const s2 = easeOut((t - 5) / 2.8);
              const fh = Math.round(68 * s2);
              // Front commercial shop bays + rear 2-story block
              drawIsoBox(ctx, ox - 85, oy - 14, 90, fh, 64, '#F1F5F9', '#CBD5E1', '#94A3B8');
              if (frontShops >= 1) {
                drawIsoBox(ctx, ox - 85, oy - 14, 60, Math.round(fh * 0.72), 8, '#334155', '#1E293B', '#0F172A');
              }
              if (frontShops >= 2) {
                drawIsoBox(ctx, ox + 75, oy - 14, 90, fh, 64, '#F1F5F9', '#CBD5E1', '#94A3B8');
              }
              const rearP = easeOut((t - 7.4) / 2.8);
              if (rearP > 0.02) {
                const rh = Math.round((floors >= 2 ? 128 : 74) * rearP);
                drawIsoBox(ctx, ox + 10, oy - 84, 130, rh, 85, '#FFFFFF', '#E2E8F0', '#CBD5E1');
              }
            } else {
              // Room Interior: Mezzanine Loft Deck + Floating Wood Stairs plank by plank + Railing
              const mezP = easeOut((t - 5) / 2.0);
              drawIsoBox(ctx, ox + 30, oy - 102, 130, 12, 110, '#F8FAFC', '#CBD5E1', '#94A3B8', (1 - mezP) * 55);
              for (let st = 0; st < 6; st++) {
                const stP = easeOut((t - (6.0 + st * 0.42)) / 0.8);
                if (stP > 0.02) {
                  drawIsoBox(
                    ctx,
                    ox - 108 + st * 14,
                    oy - 22 - st * 14,
                    44,
                    6,
                    18,
                    '#D97706',
                    '#92400E',
                    '#78350F',
                    (1 - stP) * 24
                  );
                }
              }
              const railP = easeOut((t - 9.2) / 1.4);
              if (railP > 0.02) {
                drawIsoBox(ctx, ox + 28, oy - 114, 126, Math.round(22 * railP), 4, '#334155', '#1E293B', '#0F172A');
              }
            }
          }

          // STEP 3 (11-17s): Cabinetry / Modular Kitchen / Wardrobe / Sofa / Bed Assembly
          if (t >= 11) {
            const goalLower = `${userGoalText} ${blueprint?.detectedSpace || ''}`.toLowerCase();
            const isKitchen = /kitchen|रसोई|किचन/.test(goalLower);
            const isBed = /bed|अलमारी|wardrobe|bedroom/.test(goalLower);
            const pCab = easeOut((t - 11) / 2.2);
            if (isKitchen || !isBed) {
              // Modular Counter + Wardrobe / Display Units
              drawIsoBox(ctx, ox + 55, oy - 22, 95, 42, 42, '#F1F5F9', pal.cabinetHex || '#334155', '#1E293B', (1 - pCab) * 45);
            }
            const pMain = easeOut((t - 12.8) / 2.2);
            if (pMain > 0.02) {
              if (isBed) {
                drawIsoBox(ctx, ox - 10, oy - 22, 92, 24, 72, '#FFFFFF', '#92400E', '#78350F', (1 - pMain) * 45);
                drawIsoBox(ctx, ox + 58, oy - 22, 48, 86, 36, '#E2E8F0', '#92400E', '#78350F', (1 - pMain) * 45);
              } else {
                // Curved Lounge Sofa + Coffee Table + Rug
                drawIsoBox(ctx, ox - 6, oy - 18, 96, 26, 48, '#F8FAFC', '#CBD5E1', '#94A3B8', (1 - pMain) * 40);
                drawIsoBox(ctx, ox - 8, oy - 16, 46, 12, 32, '#93C5FD', '#334155', '#1E293B', (1 - pMain) * 30);
              }
            }
          }

          // STEP 4 (17-24s): Warm Dusk LEDs, Pendant Glow, Greenery & Final Reveal
          if (t >= 17) {
            const p4 = easeOut((t - 17) / 2.5);
            // Warm ceiling/wall sconce lights
            const glowAlpha = (night ? 0.85 : 0.45) * p4;
            const grd = ctx.createRadialGradient(ox, oy - 140, 4, ox, oy - 140, 120);
            grd.addColorStop(0, `rgba(251, 191, 36, ${glowAlpha})`);
            grd.addColorStop(1, 'rgba(251, 191, 36, 0)');
            ctx.fillStyle = grd;
            ctx.fillRect(ox - 130, oy - 260, 260, 240);

            // Potted Indoor Plants
            ctx.save();
            ctx.globalAlpha = p4;
            drawIsoBox(ctx, ox - 122, oy - 20, 16, 18, 16, '#EA580C', '#C2410C', '#9A3412');
            ctx.fillStyle = '#16A34A';
            ctx.beginPath();
            ctx.arc(ox - 122, oy - 48, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Dimension watermark pill at bottom
          const activeStep2d = getStudioActiveStepAtTime(t, totalStepsRef.current);
          ctx.fillStyle = 'rgba(15,23,42,0.82)';
          ctx.fillRect(14, h - 40, 260, 26);
          ctx.fillStyle = '#FACC15';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText(`Step ${activeStep2d} / ${totalStepsRef.current} • ${widthFt}×${lengthFt} ft (Locked)`, 24, h - 23);
        }
      }

      rafId = requestAnimationFrame(renderFallbackLoop);
    };

    rafId = requestAnimationFrame(renderFallbackLoop);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
    };
  }, [visible, webGlFailed, blueprint, widthFt, lengthFt, floors, frontShops, mode, userGoalText, voiceActive]);

  const standardTotal = blueprint?.boqTiers?.[1]?.totalCost || widthFt * lengthFt * 1120;
  const activeStepObj = (blueprint?.buildSteps || []).find((s: any) => s.step === activeStepView) || blueprint?.buildSteps?.[0];
  const matchedCostStep = (blueprint?.costSteps || []).find((cs: any) => cs.step === activeStepView);
  const progressRatio = Math.min(1, activeStepView / totalStepsCount);
  const liveTickingCost = matchedCostStep?.cumulativeCost ?? Math.round(standardTotal * progressRatio);

  const handleSelectStep = (stepNum: number) => {
    setIsPlaying(false);
    setActiveStepView(stepNum);
    timelineRef.current = getStudioSeekTimeForStep(stepNum, totalStepsCount);
    setTimelineSec(timelineRef.current);
    const st = (blueprint?.buildSteps || []).find((s: any) => s.step === stepNum);
    if (st?.voiceLine && voiceActive) {
      void playNarrationForScript(st.voiceLine);
    }
  };

  // Client-side ₹0 9:16 Reels / WhatsApp Video Export (works on BOTH Three.js WebGL & 2D Architectural Canvas)
  const handleExportReelsVideo = async () => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof document === 'undefined') {
      showAppToast('Web Browser Export', 'Switch to mobile/desktop web view to export video.', 'info');
      return;
    }
    const activeSrcCanvas: HTMLCanvasElement | null =
      threeStateRef.current?.renderer?.domElement || fallbackCanvasRef.current || null;
    if (!activeSrcCanvas) {
      showAppToast('Canvas Initializing', 'Please wait a moment while the 3D scene prepares.', 'info');
      return;
    }
    const MR = (window as any).MediaRecorder;
    if (!MR) {
      showAppToast('Video Export', 'MediaRecorder is not supported in this browser.', 'warning');
      return;
    }

    setIsExportingVideo(true);
    setExportProgressPct(5);
    try {
      stopNarrationAudio();
      const outCanvas = document.createElement('canvas');
      outCanvas.width = 540;
      outCanvas.height = 960;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) throw new Error('2D context unavailable');

      timelineRef.current = 0;
      setTimelineSec(0);
      setIsPlaying(true);

      const stream = outCanvas.captureStream(30);
      let audioCtx: any = null;
      let audioEl: HTMLAudioElement | null = null;
      if (ttsAudioUri) {
        try {
          const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
          audioCtx = new AC();
          if (audioCtx?.state === 'suspended') {
            await audioCtx.resume().catch(() => {});
          }
          audioEl = new Audio(ttsAudioUri);
          await new Promise<void>((resMeta) => {
            let done = false;
            const finishMeta = () => {
              if (!done) {
                done = true;
                resMeta();
              }
            };
            audioEl!.onloadedmetadata = finishMeta;
            setTimeout(finishMeta, 600);
          });
          const srcNode = audioCtx.createMediaElementSource(audioEl);
          const dest = audioCtx.createMediaStreamDestination();
          srcNode.connect(dest);
          srcNode.connect(audioCtx.destination);
          dest.stream.getAudioTracks().forEach((tr: MediaStreamTrack) => stream.addTrack(tr));
          void audioEl.play().catch(() => {});
        } catch (err) {
          if (__DEV__) console.warn('[SETU 3D] Export audio mux skipped:', err);
        }
      }

      const chunks: BlobPart[] = [];
      const candidates = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      const mime = candidates.find((c) => MR.isTypeSupported(c)) || 'video/webm';
      const isMp4 = mime.includes('mp4');
      const recorder = new MR(stream, { mimeType: mime, videoBitsPerSecond: 2200000 });
      recorder.ondataavailable = (ev: any) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: isMp4 ? 'video/mp4' : 'video/webm' }));
      });

      const exportSteps = Math.max(4, totalStepsRef.current || 10);
      const exportMaxT = Math.max(10, getStudioTotalDurationSec(exportSteps) - 0.5);
      const audioDurMs = audioEl && Number.isFinite(audioEl.duration) && audioEl.duration > 3 ? Math.round(audioEl.duration * 1000) : 0;
      const recordMs = Math.min(24000, Math.max(10500, audioDurMs, Math.round(exportMaxT * 650)));

      recorder.start(200);
      const started = performance.now();
      let lastExportUiMs = -999;

      await new Promise<void>((resolve) => {
        const drawFrame = () => {
          const elapsed = performance.now() - started;
          const p = Math.min(1, elapsed / recordMs);
          timelineRef.current = p * exportMaxT;
          if (elapsed - lastExportUiMs >= 220 || p >= 1) {
            lastExportUiMs = elapsed;
            setExportProgressPct(Math.max(5, Math.round(p * 95)));
            setTimelineSec(Number((p * exportMaxT).toFixed(1)));
          }

          ctx.fillStyle = '#0F172A';
          ctx.fillRect(0, 0, 540, 960);

          ctx.fillStyle = '#EAB308';
          ctx.fillRect(20, 26, 12, 34);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 24px sans-serif';
          ctx.fillText('SETU AI 3D STUDIO', 44, 52);
          ctx.fillStyle = '#94A3B8';
          ctx.font = '15px sans-serif';
          ctx.fillText(`${widthFt}x${lengthFt} ft • Step ${Math.min(exportSteps, Math.floor(p * exportSteps) + 1)}/${exportSteps} Build`, 44, 76);

          const srcW = Math.max(1, activeSrcCanvas.width || 640);
          const srcH = Math.max(1, activeSrcCanvas.height || 400);
          const aspect = srcW / srcH;
          const drawH = 520;
          const drawW = Math.min(516, drawH * aspect);
          ctx.drawImage(activeSrcCanvas, (540 - drawW) / 2, 128, drawW, drawH);

          // Progress bar inside Reel frame
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(24, 672, 492, 10);
          ctx.fillStyle = '#EAB308';
          ctx.fillRect(24, 672, Math.round(492 * p), 10);

          ctx.fillStyle = 'rgba(15,23,42,0.94)';
          ctx.fillRect(24, 705, 492, 126);
          ctx.strokeStyle = '#EAB308';
          ctx.lineWidth = 2;
          ctx.strokeRect(24, 705, 492, 126);
          ctx.fillStyle = '#FACC15';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillText('ESTIMATED PROJECT BUDGET', 42, 738);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 34px sans-serif';
          ctx.fillText(formatInrCompact(Math.round(standardTotal * Math.min(1, p * 1.1))), 42, 784);
          ctx.fillStyle = '#22C55E';
          ctx.font = 'bold 15px sans-serif';
          ctx.fillText('✓ Built with SETU Vision 3D • Aadhaar Verified Pros', 42, 814);

          if (elapsed < recordMs) requestAnimationFrame(drawFrame);
          else resolve();
        };
        requestAnimationFrame(drawFrame);
      });

      recorder.stop();
      const blob = await donePromise;
      setExportProgressPct(100);
      if (audioEl) audioEl.pause();
      if (audioCtx) void audioCtx.close().catch(() => {});

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SETU-3D-Timelapse-${widthFt}x${lengthFt}.${isMp4 ? 'mp4' : 'webm'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      triggerSetuBuzz('account_success', { eventId: `video_export_${Date.now()}` });
      showAppToast(
        pickLang(language, 'वीडियो डाउनलोड तैयार', '9:16 Video Downloaded', 'Video Download Ho Gaya'),
        pickLang(language, 'WhatsApp पर शेयर करने के लिए वीडियो सेव हो गया।', 'Video clip saved to Downloads.', 'WhatsApp share ke liye ready.'),
        'success'
      );
    } catch (err: any) {
      showAppToast('Export Error', err?.message || 'Could not export video', 'error');
    } finally {
      setIsExportingVideo(false);
      setExportProgressPct(0);
    }
  };

  return (
    <FullPageOverlay visible={visible} onRequestClose={onClose} zIndex={99990} backgroundColor={colors.bg}>
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        {/* Top Bar */}
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.cardBorder }]}>
          <View style={styles.headerLeft}>
            <View style={styles.brandIcon}>
              <SetuIcon name="video" size={18} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
                {pickLang(language, 'SETU AI 3D डिज़ाइन व वीडियो कॉल स्टूडियो', 'SETU Photo & Video Call 3D Studio', 'SETU Photo & Video 3D Studio')}
              </Text>
              <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
                {engineBadge} {photoMatchedFlag ? '• Photo Matched' : ''}
              </Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <TouchableOpacity
              style={[styles.headerPillBtn, isDark && { backgroundColor: colors.surfaceAlt }]}
              onPress={() => {
                const next = !voiceActive;
                setVoiceActive(next);
                if (!next) stopNarrationAudio();
              }}
            >
              <SetuIcon name={voiceActive ? 'volume' : 'volume-x'} size={15} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close 3D Studio">
              <SetuIcon name="x" size={18} color="#0F172A" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          <View style={[styles.studioGrid, isSplitDesktop && styles.studioGridDesktop]}>
            {/* LEFT PANEL: PHOTO UPLOAD, LIVE VIDEO CALL OR QUICK SIZE */}
            <View style={[styles.controlsPanel, isSplitDesktop && styles.controlsPanelDesktop, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
              {/* 3 Big Clear Visual Source Tabs */}
              <View style={[styles.sourceTabsRow, { backgroundColor: colors.surfaceAlt }]}>
                <TouchableOpacity
                  style={[styles.sourceTab, sourceMode === 'photo' && styles.sourceTabActive]}
                  onPress={() => {
                    stopCameraStream();
                    setSourceMode('photo');
                  }}
                >
                  <SetuIcon name="camera" size={15} color={sourceMode === 'photo' ? '#FFFFFF' : colors.text} />
                  <Text style={[styles.sourceTabText, { color: colors.textSecondary }, sourceMode === 'photo' && styles.sourceTabTextActive]}>
                    {pickLang(language, 'फोटो से', 'By Photo', 'Photo Se')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.sourceTab, sourceMode === 'video_call' && styles.sourceTabActive]}
                  onPress={() => void handleStartLiveVideoCall()}
                >
                  <SetuIcon name="video" size={15} color={sourceMode === 'video_call' ? '#FFFFFF' : colors.text} />
                  <Text style={[styles.sourceTabText, { color: colors.textSecondary }, sourceMode === 'video_call' && styles.sourceTabTextActive]}>
                    {pickLang(language, 'वीडियो कॉल', 'Video Call', 'Video Call')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.sourceTab, sourceMode === 'size' && styles.sourceTabActive]}
                  onPress={() => {
                    stopCameraStream();
                    setSourceMode('size');
                  }}
                >
                  <SetuIcon name="layers" size={15} color={sourceMode === 'size' ? '#FFFFFF' : colors.text} />
                  <Text style={[styles.sourceTabText, { color: colors.textSecondary }, sourceMode === 'size' && styles.sourceTabTextActive]}>
                    {pickLang(language, 'साइज से', 'By Size', 'Size Se')}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* SOURCE A: UPLOAD OR TAKE PHOTO */}
              {sourceMode === 'photo' && (
                <View style={styles.photoBox}>
                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    {pickLang(
                      language,
                      '1. अपने कमरे, दुकान या प्लॉट की फोटो दें:',
                      '1. Upload or take a photo of your space:',
                      '1. Apne room, dukan ya plot ki photo dein:'
                    )}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                    <TouchableOpacity style={styles.bigPhotoBtn} onPress={() => void handlePickPhoto(false)}>
                      <SetuIcon name="camera" size={16} color="#FFFFFF" />
                      <Text style={styles.bigPhotoBtnText}>
                        {pickLang(language, 'गैलरी से फोटो चुनें', 'Choose Photo', 'Photo Upload Karein')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.bigPhotoBtn, { backgroundColor: '#0F172A' }]}
                      onPress={() => void handleStartLiveVideoCall()}
                    >
                      <SetuIcon name="video" size={16} color="#FFFFFF" />
                      <Text style={styles.bigPhotoBtnText}>
                        {pickLang(language, 'लाइव कैमरा', 'Live Video', 'Live Camera')}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {sitePhotoUri ? (
                    <View style={styles.photoPreviewWrap}>
                      <Image source={{ uri: sitePhotoUri }} style={styles.photoPreviewImg} resizeMode="cover" />
                      <TouchableOpacity
                        style={styles.removePhotoBtn}
                        onPress={() => {
                          setSitePhotoUri('');
                          setPhotoCompareMode('off');
                        }}
                      >
                        <SetuIcon name="x" size={14} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  ) : null}

                  {/* Compact Live Room Size Adjuster (Adjust real photo dimensions anytime) */}
                  <View style={{ marginTop: 8, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.cardBorder, backgroundColor: colors.surfaceAlt, gap: 6 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.text }}>
                        {pickLang(language, 'असली जगह का साइज (बदलें):', 'Exact Space Size (Adjust):', 'Asli Size (Adjust Karein):')}
                      </Text>
                      <TouchableOpacity onPress={() => setUnitMode((u) => (u === 'ft' ? 'm' : 'ft'))}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#2563EB' }}>
                          {unitMode === 'ft' ? 'ft ⇄ m' : 'm ⇄ ft'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '700' }}>W</Text>
                        <TouchableOpacity
                          onPress={() => {
                            const nextW = String(Math.max(6, Math.round((Number(widthInput) || 12) - 1)));
                            manualSizeEditedRef.current = true;
                            setWidthInput(nextW);
                            void generateForCurrentInputs({ widthOverride: nextW, autoPlay: false });
                          }}
                          style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '900', color: colors.text }}>-</Text>
                        </TouchableOpacity>
                        <TextInput
                          style={[styles.input, { flex: 1, minWidth: 42, paddingVertical: 5, paddingHorizontal: 6, textAlign: 'center', backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
                          keyboardType="numeric"
                          value={widthInput}
                          onChangeText={(v) => {
                            manualSizeEditedRef.current = true;
                            setWidthInput(v.replace(/[^0-9.]/g, ''));
                          }}
                          onBlur={() => void generateForCurrentInputs({ widthOverride: widthInput, autoPlay: false })}
                        />
                        <TouchableOpacity
                          onPress={() => {
                            const nextW = String(Math.min(80, Math.round((Number(widthInput) || 12) + 1)));
                            manualSizeEditedRef.current = true;
                            setWidthInput(nextW);
                            void generateForCurrentInputs({ widthOverride: nextW, autoPlay: false });
                          }}
                          style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '900', color: colors.text }}>+</Text>
                        </TouchableOpacity>
                      </View>
                      <Text style={{ color: colors.textMuted, fontWeight: '800' }}>×</Text>
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '700' }}>L</Text>
                        <TouchableOpacity
                          onPress={() => {
                            const nextL = String(Math.max(6, Math.round((Number(lengthInput) || 14) - 1)));
                            manualSizeEditedRef.current = true;
                            setLengthInput(nextL);
                            void generateForCurrentInputs({ lengthOverride: nextL, autoPlay: false });
                          }}
                          style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '900', color: colors.text }}>-</Text>
                        </TouchableOpacity>
                        <TextInput
                          style={[styles.input, { flex: 1, minWidth: 42, paddingVertical: 5, paddingHorizontal: 6, textAlign: 'center', backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
                          keyboardType="numeric"
                          value={lengthInput}
                          onChangeText={(v) => {
                            manualSizeEditedRef.current = true;
                            setLengthInput(v.replace(/[^0-9.]/g, ''));
                          }}
                          onBlur={() => void generateForCurrentInputs({ lengthOverride: lengthInput, autoPlay: false })}
                        />
                        <TouchableOpacity
                          onPress={() => {
                            const nextL = String(Math.min(120, Math.round((Number(lengthInput) || 14) + 1)));
                            manualSizeEditedRef.current = true;
                            setLengthInput(nextL);
                            void generateForCurrentInputs({ lengthOverride: nextL, autoPlay: false });
                          }}
                          style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '900', color: colors.text }}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              )}

              {/* SOURCE B: LIVE VIDEO CALL CAMERA STREAM */}
              {sourceMode === 'video_call' && (
                <View style={[styles.videoCallCard, isDark && { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }]}>
                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    {pickLang(
                      language,
                      'कैमरा उस दीवार, कमरे या दुकान पर दिखाएं जहाँ काम करवाना है:',
                      'Point live camera at the wall, room, or shop:',
                      'Camera us jagah par dikhayein jahan kaam karwana hai:'
                    )}
                  </Text>
                  {Platform.OS === 'web' && isVideoCallLive ? (
                    <View style={styles.liveVideoBox}>
                      <video
                        ref={videoElRef}
                        autoPlay
                        playsInline
                        muted
                        style={{ width: '100%', height: 210, objectFit: 'cover', borderRadius: 12, backgroundColor: '#000' }}
                      />
                      <TouchableOpacity
                        style={styles.captureFrameBtn}
                        onPress={handleCaptureVideoFrameAndBuild}
                      >
                        <SetuIcon name="sparkles" size={16} color="#FFFFFF" />
                        <Text style={styles.captureFrameText}>
                          {pickLang(language, 'यही सीन 3D में बनाएं (Step-by-Step)', 'Build 3D from This Live View', 'Is Scene Ka 3D Banao')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={{ gap: 8 }}>
                      {videoCallError ? (
                        <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '700' }}>{videoCallError}</Text>
                      ) : null}
                      <TouchableOpacity style={styles.bigPhotoBtn} onPress={() => void handlePickPhoto(true)}>
                        <SetuIcon name="camera" size={16} color="#FFFFFF" />
                        <Text style={styles.bigPhotoBtnText}>
                          {pickLang(language, 'डिवाइस कैमरा से फोटो लें', 'Capture via Camera', 'Camera Se Photo Lein')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {/* SOURCE C: QUICK PRESET SIZES */}
              {sourceMode === 'size' && (
                <View style={{ marginBottom: 10 }}>
                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    {pickLang(language, '1-क्लिक आसान साइज चुनें:', 'Tap Quick Room / Plot Size:', '1-Tap Size Chunein:')}
                  </Text>
                  <View style={styles.presetsGrid}>
                    {[
                      { label: pickLang(language, '2BHK घर (28×34)', '2BHK House (28×34)', '2BHK Flat (28×34)'), w: '28', l: '34', m: 'room_interior' as const, r: 'apartment_2bhk' },
                      { label: pickLang(language, 'दुकान (10×8 ft)', 'Shop (10×8)', 'Dukaan (10×8)'), w: '10', l: '8', m: 'room_interior' as const, r: 'shop_counter' },
                      { label: pickLang(language, 'किचन (12×10 ft)', 'Kitchen (12×10)', 'Kitchen (12×10)'), w: '12', l: '10', m: 'room_interior' as const, r: 'modular_kitchen' },
                      { label: pickLang(language, 'बेडरूम (12×14 ft)', 'Bedroom (12×14)', 'Bedroom (12×14)'), w: '12', l: '14', m: 'room_interior' as const, r: 'master_bedroom' },
                      { label: pickLang(language, 'घर प्लॉट (25×40 ft)', 'Plot House (25×40)', 'Plot House (25×40)'), w: '25', l: '40', m: 'plot_to_home' as const, r: 'living_room' },
                    ].map((pr, i) => (
                      <TouchableOpacity
                        key={i}
                        style={[styles.presetBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }]}
                        onPress={() => {
                          manualSizeEditedRef.current = true;
                          setMode(pr.m);
                          setRoomType(pr.r);
                          setWidthInput(pr.w);
                          setLengthInput(pr.l);
                          setUserGoalText(pr.label);
                          void generateForCurrentInputs({
                            modeOverride: pr.m,
                            roomTypeOverride: pr.r,
                            widthOverride: pr.w,
                            lengthOverride: pr.l,
                            promptOverride: pr.label,
                            autoPlay: true,
                          });
                        }}
                      >
                        <Text style={[styles.presetBtnText, { color: colors.text }]}>{pr.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={[styles.rowGap, { marginTop: 8, alignItems: 'flex-end' }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Width ({unitMode})</Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
                        placeholderTextColor={colors.textMuted}
                        keyboardType="numeric"
                        value={widthInput}
                        onChangeText={(v) => {
                          manualSizeEditedRef.current = true;
                          setWidthInput(v.replace(/[^0-9.]/g, ''));
                        }}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Length ({unitMode})</Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
                        placeholderTextColor={colors.textMuted}
                        keyboardType="numeric"
                        value={lengthInput}
                        onChangeText={(v) => {
                          manualSizeEditedRef.current = true;
                          setLengthInput(v.replace(/[^0-9.]/g, ''));
                        }}
                      />
                    </View>
                    <TouchableOpacity
                      style={[styles.presetBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder, paddingVertical: 10, paddingHorizontal: 10, marginBottom: 1 }]}
                      onPress={() => setUnitMode((u) => (u === 'ft' ? 'm' : 'ft'))}
                    >
                      <Text style={[styles.presetBtnText, { color: colors.text }]}>{unitMode === 'ft' ? 'ft ⇄ m' : 'm ⇄ ft'}</Text>
                    </TouchableOpacity>
                  </View>
                  {mode === 'plot_to_home' && (
                    <View style={[styles.rowGap, { marginTop: 6 }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>{pickLang(language, 'मंजिल', 'Floors', 'Floors')}</Text>
                        <View style={styles.rowGap}>
                          {[1, 2, 3].map((f) => (
                            <TouchableOpacity
                              key={f}
                              style={[styles.numChip, { backgroundColor: colors.surfaceAlt }, floors === f && styles.numChipActive]}
                              onPress={() => setFloors(f)}
                            >
                              <Text style={[styles.numChipText, { color: colors.textSecondary }, floors === f && { color: '#FFF' }]}>{f}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>{pickLang(language, 'दुकानें', 'Shops', 'Shops')}</Text>
                        <View style={styles.rowGap}>
                          {[0, 1, 2].map((s) => (
                            <TouchableOpacity
                              key={s}
                              style={[styles.numChip, { backgroundColor: colors.surfaceAlt }, frontShops === s && styles.numChipActive]}
                              onPress={() => setFrontShops(s)}
                            >
                              <Text style={[styles.numChipText, { color: colors.textSecondary }, frontShops === s && { color: '#FFF' }]}>{s}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    </View>
                  )}
                </View>
              )}

              {/* Simple What Do You Want Built? (Voice / 1-Tap Chips / Input) */}
              <Text style={[styles.sectionHeading, { color: colors.text }]}>
                {pickLang(
                  language,
                  '2. यहाँ क्या बनवाना है? (बोलें या लिखें):',
                  '2. What do you want built here?',
                  '2. Yahan kya banwana hai? (Bolein ya Likhein):'
                )}
              </Text>
              <View style={styles.goalRow}>
                <TextInput
                  style={[styles.input, { flex: 1, backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
                  placeholderTextColor={colors.textMuted}
                  placeholder={pickLang(
                    language,
                    'जैसे: यहाँ मॉड्यूलर किचन या अलमारी बनानी है...',
                    'e.g. Build modular wardrobe & glass counter...',
                    'Jaise: Yahan almirah ya kitchen banwani hai...'
                  )}
                  value={userGoalText}
                  onChangeText={setUserGoalText}
                />
                <TouchableOpacity
                  style={[styles.micBtn, isMicListening && { backgroundColor: '#DC2626' }]}
                  onPress={handleVoiceGoalInput}
                >
                  <SetuIcon name="mic" size={17} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <View style={styles.quickGoalChips}>
                {[
                  { label: pickLang(language, '2BHK घर डिज़ाइन', '2BHK Home', '2BHK House'), q: 'Build modern 2BHK house with 2 bedrooms, bathroom, living hall and modular kitchen' },
                  { label: pickLang(language, 'अलमारी बनाएं', 'Wardrobe', 'Almirah Banao'), q: 'Build modern 3-door sliding wardrobe with warm lights' },
                  { label: pickLang(language, 'मॉड्यूलर किचन', 'Kitchen', 'Modular Kitchen'), q: 'Build modular kitchen with granite counter and upper cabinets' },
                  { label: pickLang(language, 'दुकान रैक/काउंटर', 'Shop Counter', 'Dukaan Counter'), q: 'Modern shop counter with bright LED glass display racks' },
                  { label: pickLang(language, 'लिविंग रूम', 'Living Room', 'Living Room'), q: 'Modern living room with L-sofa, TV panel and ceiling LEDs' },
                ].map((ch, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.goalChip, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }]}
                    onPress={() => {
                      setUserGoalText(ch.q);
                      void generateForCurrentInputs({ promptOverride: ch.q, autoPlay: true });
                    }}
                  >
                    <Text style={[styles.goalChipText, { color: colors.text }]}>{ch.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={[styles.generateBtn, { backgroundColor: colors.goldCta }]}
                onPress={() => void generateForCurrentInputs({ autoPlay: true })}
                disabled={isGenerating}
              >
                {isGenerating ? (
                  <ActivityIndicator size="small" color={colors.goldCtaText} />
                ) : (
                  <View style={styles.btnRow}>
                    <SetuIcon name="sparkles" size={16} color={colors.goldCtaText} />
                    <Text style={[styles.generateBtnText, { color: colors.goldCtaText }]}>
                      {sitePhotoUri
                        ? pickLang(language, 'मेरी फोटो से Step-by-Step 3D बनाएं', 'Build 3D from My Photo', 'Meri Photo Se 3D Banao')
                        : pickLang(language, 'Step-by-Step 3D मॉडल बनाएं', 'Generate Step-by-Step 3D', 'Step-by-Step 3D Banao')}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* RIGHT PANEL: 3D STAGE + STEP-BY-STEP TIMELINE + BUDGET + ACTIONS */}
            <View style={[styles.stagePanel, isSplitDesktop && styles.stagePanelDesktop]}>
              {/* What AI Saw in Photo Insight */}
              {blueprint?.photoObservation ? (
                <View style={styles.aiInsightCard}>
                  <SetuIcon name="sparkles" size={16} color="#EA580C" />
                  <Text style={styles.aiInsightText}>{blueprint.photoObservation}</Text>
                </View>
              ) : null}

              {/* Clean Header & Live Cost Strip ABOVE Canvas (zero overlap with 3D model) */}
              <View style={[styles.hudBarAboveCanvas, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
                <View style={styles.hudBarLeft}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={[styles.hudBarTitle, { color: colors.text }]}>SETU 3D • {widthFt}×{lengthFt} ft</Text>
                    <View style={{ backgroundColor: '#16A34A', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                      <Text style={{ fontSize: 10, fontWeight: '900', color: '#FFFFFF' }}>
                        {totalStepsCount} {pickLang(language, 'चरण', 'STEPS', 'STEPS')}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.hudBarSub, { color: colors.textMuted }]} numberOfLines={2}>
                    {blueprint?.spaceCalculation
                      ? pickLang(
                          language,
                          blueprint.spaceCalculation.summaryHi || 'जगह व दीवार लॉक',
                          blueprint.spaceCalculation.summaryEn || 'Walls & clearance locked',
                          blueprint.spaceCalculation.summaryHing || 'Walls & space locked'
                        )
                      : pickLang(language, '360° घुमाने के लिए टच/ड्रैग करें', 'Drag anywhere to rotate 360°', '360° ghumane ke liye drag karein')}
                  </Text>
                </View>

                <View style={styles.hudBarCostBox}>
                  <Text style={styles.costLabel}>
                    {pickLang(language, 'अनुमानित बजट', 'ESTIMATED COST', 'ESTIMATED COST')}
                  </Text>
                  <Text style={styles.costValue}>{formatInrCompact(liveTickingCost)}</Text>
                </View>
              </View>

              {/* 3D WebGL Canvas + Clean Building Step Pill */}
              <View style={[styles.canvasCard, isSplitDesktop && { height: 520 }]}>
                <View ref={canvasMountRef} style={styles.canvasMount} />
                {webGlFailed && Platform.OS === 'web' && (
                  <View
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 14,
                      overflow: 'hidden',
                    }}
                  >
                    {React.createElement('canvas', {
                      ref: fallbackCanvasRef,
                      width: 720,
                      height: 440,
                      style: {
                        width: '100%',
                        height: '100%',
                        display: 'block',
                        borderRadius: 14,
                      },
                    })}
                  </View>
                )}

                {/* Clear Active-Step Live Pill (shows exact piece building now) */}
                <View style={styles.activeBuildFloatPill}>
                  <Text style={styles.activeBuildFloatText} numberOfLines={1}>
                    {(() => {
                      const itemsNow = (blueprint?.sceneItems3D || [])
                        .filter((it: any) => Number(it.step) === activeStepView)
                        .map((it: any) => it.label)
                        .filter(Boolean)
                        .slice(0, 2);
                      const fallbackTitle = activeStepObj?.title || `Step ${activeStepView}`;
                      const itemSummary = itemsNow.length > 0 ? itemsNow.join(' + ') : fallbackTitle;
                      return pickLang(
                        language,
                        `चरण ${activeStepView}/${totalStepsCount}: ${itemSummary}`,
                        `Step ${activeStepView}/${totalStepsCount}: ${itemSummary}`,
                        `Step ${activeStepView}/${totalStepsCount}: ${itemSummary}`
                      );
                    })()}
                  </Text>
                </View>

                {/* Real Photo Compare / Overlay inside 3D Viewport */}
                {sitePhotoUri && photoCompareMode === 'overlay' ? (
                  <View pointerEvents="none" style={{ position: 'absolute', inset: 0, opacity: 0.42, borderRadius: 14, overflow: 'hidden' }}>
                    <Image source={{ uri: sitePhotoUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  </View>
                ) : null}
                {sitePhotoUri && photoCompareMode === 'split' ? (
                  <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '48%', borderRightWidth: 2, borderRightColor: '#EAB308', borderTopLeftRadius: 14, borderBottomLeftRadius: 14, overflow: 'hidden', backgroundColor: '#0F172A' }}>
                    <Image source={{ uri: sitePhotoUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                    <View style={{ position: 'absolute', top: 10, left: 10, backgroundColor: 'rgba(15,23,42,0.82)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                      <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
                        {pickLang(language, 'आपकी असली फोटो', 'REAL PHOTO', 'REAL PHOTO')}
                      </Text>
                    </View>
                  </View>
                ) : null}

                {sitePhotoUri ? (
                  <TouchableOpacity
                    style={[styles.overlayLightBtn, { right: 126, backgroundColor: photoCompareMode !== 'off' ? '#EA580C' : 'rgba(15,23,42,0.8)' }]}
                    onPress={() => setPhotoCompareMode((m) => (m === 'off' ? 'split' : m === 'split' ? 'overlay' : 'off'))}
                  >
                    <SetuIcon name="camera" size={14} color="#FFFFFF" />
                    <Text style={styles.overlayBtnText}>
                      {photoCompareMode === 'off'
                        ? pickLang(language, 'फोटो तुलना', 'Compare Photo', 'Compare')
                        : photoCompareMode === 'split'
                        ? pickLang(language, 'ओवरले मोड', 'Overlay View', 'Overlay')
                        : pickLang(language, 'सिर्फ 3D', '3D Only', '3D Only')}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  style={styles.overlayLightBtn}
                  onPress={() => setIsNightMode(!isNightMode)}
                >
                  <SetuIcon name={isNightMode ? 'sun' : 'moon'} size={15} color="#FFFFFF" />
                  <Text style={styles.overlayBtnText}>
                    {isNightMode
                      ? pickLang(language, 'दिन की रोशनी', 'Daylight', 'Day Light')
                      : pickLang(language, 'शाम की लाइट', 'Warm Lights', 'Night Lights')}
                  </Text>
                </TouchableOpacity>

                {/* Smooth Continuous Timeline Progress Scrubber */}
                <View style={styles.timelineProgressTrack}>
                  <View
                    style={[
                      styles.timelineProgressFill,
                      {
                        width: `${Math.min(
                          100,
                          Math.max(4, Math.round((timelineSec / Math.max(1, getStudioTotalDurationSec(totalStepsCount))) * 100))
                        )}%` as any,
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Adaptive Step 1 -> N Interactive Step Pills */}
              <View style={[styles.stepperCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
                <View style={styles.stepperHeader}>
                  <TouchableOpacity
                    style={[styles.playPauseBtn, isPlaying && { backgroundColor: '#EA580C' }]}
                    onPress={() => {
                      if (!isPlaying && timelineRef.current >= getStudioTotalDurationSec(totalStepsCount) - 1.5) {
                        timelineRef.current = 0;
                        setTimelineSec(0);
                      }
                      setIsPlaying(!isPlaying);
                    }}
                  >
                    <SetuIcon name={isPlaying ? 'pause' : 'play'} size={14} color="#FFFFFF" />
                    <Text style={styles.playPauseText}>
                      {isPlaying
                        ? pickLang(language, 'रोकें', 'Pause', 'Pause')
                        : pickLang(language, 'ऑटो चलाएं', 'Play All', 'Play All')}
                    </Text>
                  </TouchableOpacity>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={styles.stepButtonsRow}>
                    {Array.from({ length: totalStepsCount }, (_, idx) => idx + 1).map((st) => {
                      const active = activeStepView === st;
                      const done = st < activeStepView;
                      return (
                        <TouchableOpacity
                          key={st}
                          style={[
                            styles.stepPill,
                            active && styles.stepPillActive,
                            done && styles.stepPillDone,
                          ]}
                          onPress={() => handleSelectStep(st)}
                        >
                          <Text style={[styles.stepPillText, (active || done) && { color: '#FFFFFF' }]}>
                            {st === 1 ? `1 Lock` : `Step ${st}`}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Interactive Section Inspector (Zoom straight onto any built furniture / section) */}
                {(() => {
                  const inspectables = (blueprint?.sceneItems3D || [])
                    .map((it: any, idx: number) => ({ it, idx }))
                    .filter(({ it }: { it: any }) => !it?.locked && !/^(floor|wall_back|wall_left|wall_right|cove_light|joist_beam|roof_slab)$/.test(String(it?.type || '')));
                  if (inspectables.length === 0) return null;
                  const activeInspect = focusedItemIdx !== null ? inspectables.find((e: any) => e.idx === focusedItemIdx) : null;
                  return (
                    <View style={{ marginTop: 8, gap: 6 }}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
                        <TouchableOpacity
                          onPress={() => {
                            setFocusedItemIdx(null);
                            targetFocusRef.current = null;
                          }}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 999,
                            backgroundColor: focusedItemIdx === null ? '#0F172A' : colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: focusedItemIdx === null ? '#0F172A' : colors.cardBorder,
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: focusedItemIdx === null ? '#FFFFFF' : colors.text }}>
                            {pickLang(language, 'पूरा कमरा', 'Full Room', 'Full Room')}
                          </Text>
                        </TouchableOpacity>
                        {inspectables.map(({ it, idx }: { it: any; idx: number }) => {
                          const isSel = focusedItemIdx === idx;
                          return (
                            <TouchableOpacity
                              key={`sec_${idx}`}
                              onPress={() => {
                                setFocusedItemIdx(idx);
                                setIsPlaying(false);
                                const targetStep = Math.max(1, Math.min(totalStepsCount, Number(it.step) || totalStepsCount));
                                setActiveStepView(targetStep);
                                timelineRef.current = getStudioSeekTimeForStep(targetStep, totalStepsCount);
                                setTimelineSec(timelineRef.current);
                                targetFocusRef.current = {
                                  x: Number(it.x) || 0,
                                  y: Math.max(1.2, (Number(it.y) || 0) + (Number(it.h) || 2) * 0.45),
                                  z: Number(it.z) || 0,
                                  zoom: 0.56,
                                };
                              }}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 999,
                                backgroundColor: isSel ? '#EA580C' : colors.surfaceAlt,
                                borderWidth: 1,
                                borderColor: isSel ? '#EA580C' : colors.cardBorder,
                              }}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '800', color: isSel ? '#FFFFFF' : colors.text }}>
                                {it.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                      {activeInspect ? (
                        <View style={{ backgroundColor: isDark ? '#1E293B' : '#FFF7ED', borderWidth: 1, borderColor: isDark ? 'rgba(234,88,12,0.45)' : '#FED7AA', borderRadius: 10, padding: 9, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12, fontWeight: '900', color: colors.text }}>
                              {activeInspect.it.label}
                            </Text>
                            <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                              {pickLang(language, 'साइज:', 'Size:', 'Size:')} {Number(activeInspect.it.w || 0).toFixed(1)} × {Number(activeInspect.it.d || 0).toFixed(1)} × {Number(activeInspect.it.h || 0).toFixed(1)} ft • Step {activeInspect.it.step}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => {
                              setFocusedItemIdx(null);
                              targetFocusRef.current = null;
                            }}
                            style={{ backgroundColor: '#0F172A', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                              {pickLang(language, 'रीसेट', 'Reset', 'Reset')}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </View>
                  );
                })()}

                {activeStepObj ? (
                  <View style={[styles.stepDetailBox, isDark && { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <Text style={[styles.stepDetailTitle, isDark && { color: colors.text }]}>{activeStepObj.title}</Text>
                      <TouchableOpacity
                        style={styles.speakStepBtn}
                        onPress={() => void playNarrationForScript(activeStepObj.voiceLine || activeStepObj.instruction)}
                      >
                        <SetuIcon name="volume" size={14} color="#EA580C" />
                        <Text style={styles.speakStepText}>{pickLang(language, 'सुनें', 'Listen', 'Sunein')}</Text>
                      </TouchableOpacity>
                    </View>
                    {activeStepObj.instruction &&
                    activeStepObj.instruction.trim().toLowerCase() !==
                      String(activeStepObj.title || '').replace(/^\d+\.\s*/, '').trim().toLowerCase() ? (
                      <Text style={[styles.stepDetailDesc, isDark && { color: colors.textSecondary }]}>{activeStepObj.instruction}</Text>
                    ) : null}
                    {activeStepObj.materials ? (
                      <Text style={styles.stepMaterials}>
                        {pickLang(language, 'सामान:', 'Materials:', 'Saaman:')} {activeStepObj.materials}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </View>

              {/* Video Download & Post Job Action Buttons */}
              <View style={styles.actionBarRow}>
                <TouchableOpacity
                  style={styles.downloadVideoBtn}
                  onPress={handleExportReelsVideo}
                  disabled={isExportingVideo}
                >
                  {isExportingVideo ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.actionBtnText}>{exportProgressPct}%</Text>
                    </View>
                  ) : (
                    <>
                      <SetuIcon name="download" size={15} color="#FFFFFF" />
                      <Text style={styles.actionBtnText}>
                        {pickLang(language, 'वीडियो सेव करें (9:16)', 'Save 9:16 Video', 'Video Download')}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                {onPostDesignAsJob && (
                  <TouchableOpacity
                    style={styles.postJobCta}
                    onPress={() => {
                      const titleStr = userGoalText.trim()
                        ? userGoalText.trim()
                        : `${widthFt}x${lengthFt} ft ${String(blueprint?.detectedSpace || roomType).replace(/_/g, ' ')}`;
                      onPostDesignAsJob({
                        title: titleStr,
                        description: blueprint?.photoObservation || titleStr,
                        budget: standardTotal,
                        categoryId: mode === 'plot_to_home' ? 'mason' : 'carpenter',
                      });
                    }}
                  >
                    <SetuIcon name="send" size={15} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>
                      {pickLang(language, 'इस काम का कारीगर बुलाएं', 'Hire Pros for This Design', 'Is Kaam Ke Karigar Bulao')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Simple 3 Budget Cards */}
              {Array.isArray(blueprint?.boqTiers) && (
                <View style={[styles.tiersWrap, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    {pickLang(language, 'अनुमानित बजट विकल्प:', 'Estimated Budget Options:', 'Budget Options:')}
                  </Text>
                  <View style={styles.tiersRow}>
                    {blueprint.boqTiers.map((tier: any, idx: number) => (
                      <View key={tier.id} style={[styles.tierCard, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }, idx === 1 && styles.tierCardHighlight, idx === 1 && isDark && { backgroundColor: '#2A1D12' }]}>
                        <Text style={[styles.tierLabel, { color: colors.textMuted }]}>{tier.label}</Text>
                        <Text style={[styles.tierPrice, { color: colors.text }]}>{formatInrCompact(tier.totalCost)}</Text>
                        <Text style={[styles.tierSpec, { color: colors.textMuted }]} numberOfLines={2}>
                          {(tier.highlights || []).slice(0, 2).join(' • ')}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      </View>
    </FullPageOverlay>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  brandIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EA580C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerPillBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  closeBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
  },
  scrollBody: {
    padding: 12,
    paddingBottom: 42,
  },
  studioGrid: {
    width: '100%',
    maxWidth: 1200,
    alignSelf: 'center',
    gap: 14,
  },
  studioGridDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  controlsPanel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  controlsPanelDesktop: {
    width: 370,
  },
  stagePanel: {
    flex: 1,
    gap: 12,
  },
  stagePanelDesktop: {
    minWidth: 0,
  },
  sourceTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 11,
    padding: 4,
    gap: 4,
    marginBottom: 12,
  },
  sourceTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 8,
  },
  sourceTabActive: {
    backgroundColor: '#0F172A',
  },
  sourceTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  sourceTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 7,
  },
  photoBox: {
    marginBottom: 12,
  },
  bigPhotoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EA580C',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  bigPhotoBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  photoPreviewWrap: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#EA580C',
  },
  photoPreviewImg: {
    width: '100%',
    height: 160,
    backgroundColor: '#0F172A',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(15,23,42,0.8)',
    borderRadius: 99,
    padding: 6,
  },
  videoCallCard: {
    marginBottom: 12,
    backgroundColor: '#FFF7ED',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  liveVideoBox: {
    gap: 8,
  },
  captureFrameBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#059669',
    paddingVertical: 11,
    borderRadius: 10,
  },
  captureFrameText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetBtn: {
    flexGrow: 1,
    minWidth: '46%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 9,
    paddingVertical: 9,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  presetBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  rowGap: {
    flexDirection: 'row',
    gap: 8,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  numChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  numChipActive: {
    backgroundColor: '#0F172A',
  },
  numChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
  },
  goalRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  micBtn: {
    width: 42,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickGoalChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  goalChip: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  goalChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  generateBtn: {
    backgroundColor: '#EA580C',
    paddingVertical: 13,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  generateBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  aiInsightCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFF7ED',
    borderColor: '#FED7AA',
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
  },
  aiInsightText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
    color: '#9A3412',
  },
  canvasCard: {
    position: 'relative',
    width: '100%',
    height: 410,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  hudBarAboveCanvas: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  hudBarLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  hudBarTitle: {
    color: '#0F172A',
    fontSize: 13.5,
    fontWeight: '900',
  },
  hudBarSub: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '600',
  },
  hudBarCostBox: {
    flexShrink: 0,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'flex-end',
  },
  activeBuildFloatPill: {
    position: 'absolute',
    bottom: 12,
    left: 10,
    maxWidth: '62%',
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
  },
  activeBuildFloatText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  timelineProgressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
  },
  timelineProgressFill: {
    height: 4,
    backgroundColor: '#EAB308',
  },
  canvasMount: {
    width: '100%',
    height: '100%',
  },
  overlayTopRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    pointerEvents: 'none',
  },
  overlayTopLeft: {
    flex: 1,
    minWidth: 0,
    backgroundColor: 'rgba(15,23,42,0.78)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  hudTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  hudSub: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '600',
  },
  overlayCostCard: {
    flexShrink: 0,
    backgroundColor: 'rgba(15,23,42,0.88)',
    borderColor: '#EA580C',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: 'flex-end',
  },
  costLabel: {
    color: '#FDBA74',
    fontSize: 9,
    fontWeight: '800',
  },
  costValue: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  overlayLightBtn: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15,23,42,0.84)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 99,
  },
  overlayBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  stepperCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  stepperHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  playPauseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  playPauseText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  stepButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 6,
  },
  stepPill: {
    minWidth: 58,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  stepPillActive: {
    backgroundColor: '#EA580C',
  },
  stepPillDone: {
    backgroundColor: '#059669',
  },
  stepPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#334155',
  },
  stepDetailBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  stepDetailTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  speakStepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  speakStepText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EA580C',
  },
  stepDetailDesc: {
    fontSize: 12.5,
    color: '#334155',
    lineHeight: 18,
  },
  stepMaterials: {
    fontSize: 11.5,
    color: '#059669',
    fontWeight: '700',
    marginTop: 2,
  },
  actionBarRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  downloadVideoBtn: {
    flex: 1,
    minWidth: 160,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    paddingVertical: 12,
    borderRadius: 11,
  },
  postJobCta: {
    flex: 1,
    minWidth: 180,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingVertical: 12,
    borderRadius: 11,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  tiersWrap: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tiersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tierCard: {
    flexGrow: 1,
    minWidth: '30%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    padding: 10,
  },
  tierCardHighlight: {
    borderColor: '#EA580C',
    backgroundColor: '#FFF7ED',
  },
  tierLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  tierPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    marginVertical: 2,
  },
  tierSpec: {
    fontSize: 10.5,
    color: '#64748B',
    lineHeight: 14,
  },
});
