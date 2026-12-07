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

interface Setu3DVideoStudioModalProps {
  visible: boolean;
  onClose: () => void;
  language: Language;
  currentLocation?: string;
  initialPhotoBase64?: string;
  initialPrompt?: string;
  onPostDesignAsJob?: (prefill: { title: string; description: string; budget: number; categoryId?: string }) => void;
}

type StudioSourceMode = 'photo' | 'video_call' | 'size';
type StudioModelMode = 'plot_to_home' | 'room_interior';

function formatInrCompact(amount: number): string {
  const val = Math.max(0, Math.round(Number(amount) || 0));
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)} Lakh`;
  return `₹${val.toLocaleString('en-IN')}`;
}

function makeCanvasTexture(THREE: any, kind: 'tile' | 'wood' | 'plaster' | 'fabric', baseHex: string) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (kind === 'tile') {
    ctx.strokeStyle = 'rgba(100,116,139,0.28)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 40; i++) {
      ctx.fillRect((i * 53) % 250, (i * 97) % 250, 12, 2);
    }
  } else if (kind === 'wood') {
    ctx.fillStyle = 'rgba(40,18,5,0.18)';
    for (let y = 0; y < 256; y += 8) {
      ctx.fillRect(0, y, 256, (y % 24 === 0 ? 2 : 1));
    }
    ctx.strokeStyle = 'rgba(255,220,180,0.12)';
    ctx.lineWidth = 1.5;
    for (let y = 4; y < 256; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + 3);
      ctx.stroke();
    }
  } else if (kind === 'fabric') {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let y = 0; y < 256; y += 6) {
      ctx.fillRect(0, y, 256, 1);
    }
    for (let x = 0; x < 256; x += 6) {
      ctx.fillRect(x, 0, 1, 256);
    }
  } else {
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.03)';
      ctx.fillRect((i * 37) % 252, (i * 71) % 252, 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Setu3DVideoStudioModal: React.FC<Setu3DVideoStudioModalProps> = ({
  visible,
  onClose,
  language,
  currentLocation = 'Bhopal',
  initialPhotoBase64,
  initialPrompt,
  onPostDesignAsJob,
}) => {
  const { isSplitDesktop } = useResponsive();
  const [sourceMode, setSourceMode] = useState<StudioSourceMode>(initialPhotoBase64 ? 'photo' : 'photo');
  const [mode, setMode] = useState<StudioModelMode>('room_interior');
  const [unitMode, setUnitMode] = useState<'ft' | 'm'>('ft');
  const [widthInput, setWidthInput] = useState('12');
  const [lengthInput, setLengthInput] = useState('14');
  const [facing] = useState<'East' | 'West' | 'North' | 'South'>('East');
  const [floors, setFloors] = useState(2);
  const [frontShops, setFrontShops] = useState(1);
  const [hasGarden] = useState(true);
  const [hasParking] = useState(true);
  const [roomType, setRoomType] = useState<string>('living_room');
  const [style] = useState('Modern Indian');

  const [sitePhotoUri, setSitePhotoUri] = useState<string>(initialPhotoBase64 || '');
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
  const [activeStepView, setActiveStepView] = useState<number>(4); // 1..4
  const [timelineSec, setTimelineSec] = useState(22);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [voiceActive, setVoiceActive] = useState(true);
  const [blueprint, setBlueprint] = useState<any>(null);
  const [engineBadge, setEngineBadge] = useState('SETU Vision 3D');
  const [photoMatchedFlag, setPhotoMatchedFlag] = useState(false);
  const [ttsAudioUri, setTtsAudioUri] = useState<string | null>(null);
  const [webGlFailed, setWebGlFailed] = useState<boolean>(Platform.OS !== 'web');

  const canvasMountRef = useRef<any>(null);
  const threeStateRef = useRef<any>(null);
  const timelineRef = useRef<number>(22);
  const isPlayingRef = useRef<boolean>(true);
  const activeStepRef = useRef<number>(4);
  const isNightRef = useRef<boolean>(false);
  const orbitYawRef = useRef<number>(0.62);
  const orbitPitchRef = useRef<number>(0.42);
  const audioCtxRef = useRef<any>(null);
  const activeAudioElRef = useRef<any>(null);

  const widthFt = Math.max(8, Math.min(80, Math.round((Number(widthInput) || 12) * (unitMode === 'm' ? 3.28084 : 1))));
  const lengthFt = Math.max(8, Math.min(100, Math.round((Number(lengthInput) || 14) * (unitMode === 'm' ? 3.28084 : 1))));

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
    } catch {}
    mediaStreamRef.current = null;
    if (videoElRef.current) {
      try {
        videoElRef.current.srcObject = null;
      } catch {}
    }
    setIsVideoCallLive(false);
  }, []);

  const stopNarrationAudio = useCallback(() => {
    try {
      if (activeAudioElRef.current) {
        activeAudioElRef.current.pause();
        activeAudioElRef.current = null;
      }
      if (Platform.OS === 'web' && typeof window !== 'undefined' && (window as any).speechSynthesis) {
        (window as any).speechSynthesis.cancel();
      }
    } catch {}
  }, []);

  const playNarrationForScript = useCallback(async (scriptText: string) => {
    if (!voiceActive || !scriptText || Platform.OS !== 'web') return;
    stopNarrationAudio();
    try {
      const res = await ApiService.synthesizeTtsAudio(scriptText, language, 'male');
      if (res?.audioDataUri) {
        setTtsAudioUri(res.audioDataUri);
        const audio = new Audio(res.audioDataUri);
        activeAudioElRef.current = audio;
        void audio.play().catch(() => {});
        return;
      }
    } catch {}
    try {
      const synth = (window as any).speechSynthesis;
      if (synth) {
        const u = new (window as any).SpeechSynthesisUtterance(scriptText);
        u.lang = language === 'en' ? 'en-IN' : 'hi-IN';
        u.rate = 1.02;
        synth.speak(u);
      }
    } catch {}
  }, [voiceActive, language, stopNarrationAudio]);

  const generateForCurrentInputs = useCallback(async (opts?: { photoOverride?: string; promptOverride?: string; autoPlay?: boolean }) => {
    const imgToSend = opts?.photoOverride !== undefined ? opts.photoOverride : sitePhotoUri;
    const promptToSend = (opts?.promptOverride !== undefined ? opts.promptOverride : userGoalText).trim();
    const shouldPlay = opts?.autoPlay !== false;

    setIsGenerating(true);
    try {
      const cityClean = String(currentLocation || 'Bhopal').split(',')[0].replace(/•.*$/, '').trim() || 'Bhopal';
      const res = await ApiService.generateStudioBlueprint({
        mode: imgToSend ? 'room_interior' : mode,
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
        city: cityClean,
        imageBase64: imgToSend || undefined,
        userPrompt: promptToSend || undefined,
      });

      if (res?.success && res.blueprint) {
        setBlueprint(res.blueprint);
        setPhotoMatchedFlag(Boolean(res.photoMatched));
        setEngineBadge(res.engine || 'SETU Vision 3D');
        if (res.blueprint?.dimensions?.widthFt) setWidthInput(String(res.blueprint.dimensions.widthFt));
        if (res.blueprint?.dimensions?.lengthFt) setLengthInput(String(res.blueprint.dimensions.lengthFt));

        if (shouldPlay) {
          timelineRef.current = 0.2;
          setTimelineSec(0.2);
          setActiveStepView(1);
          setIsPlaying(true);
          const speakLine =
            (res.blueprint.photoObservation ? `${res.blueprint.photoObservation} ` : '') +
            (res.blueprint.narrationScript?.full || '');
          if (speakLine.trim()) void playNarrationForScript(speakLine.trim());
        }
      }
    } catch {
      showAppToast(
        pickLang(language, 'त्रुटि', 'Error', 'Error'),
        pickLang(language, '3D मॉडल बनाने में समस्या आई।', 'Could not build 3D model right now.', '3D model banane me samasya aayi.'),
        'error'
      );
    } finally {
      setIsGenerating(false);
    }
  }, [
    sitePhotoUri, userGoalText, mode, widthFt, lengthFt, facing, floors, frontShops,
    hasGarden, hasParking, roomType, style, language, currentLocation, playNarrationForScript,
  ]);

  // Sync incoming photo/prompt from SETU AI Studio chat if passed
  useEffect(() => {
    if (!visible) {
      stopNarrationAudio();
      const closeTimer = setTimeout(() => {
        stopCameraStream();
      }, 0);
      return () => clearTimeout(closeTimer);
    }
    const timer = setTimeout(() => {
      if (initialPhotoBase64) {
        setSitePhotoUri(initialPhotoBase64);
        if (initialPrompt) setUserGoalText(initialPrompt);
        setSourceMode('photo');
        void generateForCurrentInputs({ photoOverride: initialPhotoBase64, promptOverride: initialPrompt || '', autoPlay: true });
      } else if (!blueprint) {
        void generateForCurrentInputs({ autoPlay: false });
      }
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialPhotoBase64]);

  const handlePickPhoto = async (useCamera: boolean) => {
    const picked = useCamera ? await capturePhotoFromCamera() : await pickImageFromGallery();
    if (picked) {
      const uri = picked.base64 || picked.uri;
      setSitePhotoUri(uri);
      setSourceMode('photo');
      void generateForCurrentInputs({ photoOverride: uri, autoPlay: true });
    }
  };

  const handleStartLiveVideoCall = async () => {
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
        scene.background = new THREE.Color(isNightRef.current ? '#0B1120' : '#E2E8F0');

        const camera = new THREE.PerspectiveCamera(42, widthPx / heightPx, 0.1, 450);
        renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        setWebGlFailed(false);
      renderer.setSize(widthPx, heightPx);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.ACESFilmicToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.borderRadius = '14px';
      renderer.domElement.style.touchAction = 'none';
      hostEl.appendChild(renderer.domElement);

      // 3-Point Studio Lighting + Warm Ceiling Glow
      const hemi = new THREE.HemisphereLight(0xffffff, 0x475569, isNightRef.current ? 0.42 : 0.95);
      scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xfffbeb, isNightRef.current ? 0.35 : 1.45);
      sun.position.set(22, 34, 24);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 2048;
      sun.shadow.mapSize.height = 2048;
      sun.shadow.bias = -0.0004;
      scene.add(sun);

      const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.45);
      fillLight.position.set(-20, 14, 18);
      scene.add(fillLight);

      const warmLight1 = new THREE.PointLight(0xffb74d, isNightRef.current ? 3.2 : 0.45, 36);
      warmLight1.position.set(0, 8.5, 0);
      scene.add(warmLight1);

      const pal = blueprint?.palette || {};
      const tileTex = makeCanvasTexture(THREE, 'tile', pal.floorHex || '#F1F5F9');
      const woodTex = makeCanvasTexture(THREE, 'wood', pal.cabinetHex || '#92400E');
      const plasterTex = makeCanvasTexture(THREE, 'plaster', pal.wallHex || '#F8FAFC');
      const fabricTex = makeCanvasTexture(THREE, 'fabric', '#3B82F6');

      const matPlatform = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.92 });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), matPlatform);
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.04;
      ground.receiveShadow = true;
      scene.add(ground);

      const grid = new THREE.GridHelper(60, 30, 0x94a3b8, 0xcbd5e1);
      grid.position.y = -0.01;
      scene.add(grid);

      const makeMat = (kind: string, hex: string) => {
        const col = new THREE.Color(hex || '#CBD5E1');
        if (kind === 'window' || kind === 'glass_shelf') {
          return new THREE.MeshPhysicalMaterial({
            color: col,
            transparent: true,
            opacity: 0.48,
            roughness: 0.08,
            metalness: 0.15,
            reflectivity: 0.9,
          });
        }
        if (kind === 'cove_light') {
          return new THREE.MeshStandardMaterial({
            color: 0xfef08a,
            emissive: 0xf59e0b,
            emissiveIntensity: 1.9,
            roughness: 0.2,
          });
        }
        if (kind === 'floor') {
          return new THREE.MeshStandardMaterial({ map: tileTex, color: col, roughness: 0.22, metalness: 0.06 });
        }
        if (['wardrobe', 'cabinet_base', 'cabinet_upper', 'bed', 'tv_unit', 'staircase', 'dining_table'].includes(kind)) {
          return new THREE.MeshStandardMaterial({ map: woodTex, color: col, roughness: 0.42, metalness: 0.08 });
        }
        if (kind === 'sofa') {
          return new THREE.MeshStandardMaterial({ map: fabricTex, color: col, roughness: 0.85 });
        }
        if (kind === 'shop_shutter' || kind === 'column' || kind === 'roof_slab') {
          return new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.25 });
        }
        return new THREE.MeshStandardMaterial({ map: plasterTex, color: col, roughness: 0.68 });
      };

      const stepGroups: Record<number, any[]> = { 1: [], 2: [], 3: [], 4: [] };
      const sceneList = Array.isArray(blueprint?.sceneItems3D) && blueprint.sceneItems3D.length > 0
        ? blueprint.sceneItems3D
        : [
            { type: 'floor', x: 0, y: 0, z: 0, w: widthFt, h: 0.6, d: lengthFt, colorHex: '#F1F5F9', step: 1 },
            { type: 'wall_back', x: 0, y: 0.6, z: -lengthFt / 2, w: widthFt, h: 10, d: 0.7, colorHex: '#F8FAFC', step: 1 },
            { type: 'wall_left', x: -widthFt / 2, y: 0.6, z: 0, w: 0.7, h: 10, d: lengthFt, colorHex: '#E2E8F0', step: 1 },
            { type: 'sofa', x: 0, y: 0.6, z: 2, w: 7, h: 2.8, d: 3.2, colorHex: '#2563EB', step: 3 },
          ];

      // Build detailed multi-part Group per scene item
      sceneList.forEach((it: any) => {
        const sStep = [1, 2, 3, 4].includes(Number(it.step)) ? Number(it.step) : 2;
        const grp = new THREE.Group();
        const mat = makeMat(it.type, it.colorHex);
        const w = Number(it.w) || 2;
        const h = Number(it.h) || 2;
        const d = Number(it.d) || 1.5;

        if (it.type === 'bed') {
          // Headboard + base + white mattress + 2 pillows
          const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.42, d), mat);
          base.position.y = h * 0.21;
          const head = new THREE.Mesh(new THREE.BoxGeometry(w, h * 1.45, 0.35), mat);
          head.position.set(0, h * 0.72, -d / 2 + 0.18);
          const mattressMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
          const mattress = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, h * 0.35, d * 0.92), mattressMat);
          mattress.position.set(0, h * 0.56, 0.1);
          const pillowMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
          const p1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, h * 0.22, d * 0.2), pillowMat);
          p1.position.set(-w * 0.22, h * 0.8, -d * 0.3);
          const p2 = p1.clone();
          p2.position.x = w * 0.22;
          grp.add(base, head, mattress, p1, p2);
        } else if (it.type === 'sofa') {
          // Seat + back + left/right arms + dark rug underneath
          const rug = new THREE.Mesh(
            new THREE.BoxGeometry(w * 1.25, 0.08, d * 1.65),
            new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.92 })
          );
          rug.position.set(0, 0.04, 0.4);
          const seat = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.46, d), mat);
          seat.position.y = h * 0.28;
          const back = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.58, d * 0.26), mat);
          back.position.set(0, h * 0.74, -d * 0.36);
          const armL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.1, h * 0.65, d), mat);
          armL.position.set(-w * 0.45, h * 0.4, 0);
          const armR = armL.clone();
          armR.position.x = w * 0.45;
          grp.add(rug, seat, back, armL, armR);
        } else if (it.type === 'wardrobe' || it.type === 'cabinet_upper' || it.type === 'cabinet_base') {
          const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
          box.position.y = h / 2;
          const handleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });
          const doorStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, h * 0.86, 0.05), handleMat);
          doorStrip.position.set(-w * 0.05, h / 2, d / 2 + 0.03);
          const doorStrip2 = doorStrip.clone();
          doorStrip2.position.x = w * 0.05;
          grp.add(box, doorStrip, doorStrip2);
        } else if (it.type === 'glass_shelf') {
          // 3 horizontal illuminated glass tiers + metal side uprights
          const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
          const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, d), frameMat);
          leftP.position.set(-w / 2 + 0.07, h / 2, 0);
          const rightP = leftP.clone();
          rightP.position.x = w / 2 - 0.07;
          grp.add(leftP, rightP);
          for (let sh = 1; sh <= 3; sh++) {
            const shelf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.1, d * 0.94), mat);
            shelf.position.y = (h * sh) / 3.2;
            grp.add(shelf);
          }
        } else if (it.type === 'plant') {
          const potMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.6 });
          const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 });
          const pot = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.32, w * 0.22, h * 0.32, 12), potMat);
          pot.position.y = h * 0.16;
          const l1 = new THREE.Mesh(new THREE.DodecahedronGeometry(w * 0.42), leafMat);
          l1.position.y = h * 0.58;
          const l2 = new THREE.Mesh(new THREE.DodecahedronGeometry(w * 0.3), leafMat);
          l2.position.set(w * 0.18, h * 0.82, 0.1);
          grp.add(pot, l1, l2);
        } else {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
          mesh.position.y = h / 2;
          grp.add(mesh);
        }

        grp.traverse((child: any) => {
          if (child.isMesh) {
            child.castShadow = it.type !== 'floor';
            child.receiveShadow = true;
          }
        });

        grp.position.set(Number(it.x) || 0, Number(it.y) || 0, Number(it.z) || 0);
        grp.userData = { targetY: Number(it.y) || 0, step: sStep, itemType: it.type };
        scene.add(grp);
        stepGroups[sStep].push(grp);
      });

      // Pointer drag 360 orbit controls
      let dragging = false;
      let lastX = 0;
      let lastY = 0;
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
        orbitYawRef.current -= dx * 0.01;
        orbitPitchRef.current = Math.max(0.14, Math.min(1.18, orbitPitchRef.current + dy * 0.008));
      };
      const onUp = () => {
        dragging = false;
      };
      dom.addEventListener('pointerdown', onDown);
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
      const dimW = Number(blueprint?.dimensions?.widthFt) || widthFt;
      const dimL = Number(blueprint?.dimensions?.lengthFt) || lengthFt;
      const maxSpan = Math.max(dimW, dimL);

      let lastTick = performance.now();
      const renderLoop = (now: number) => {
        if (disposed) return;
        const dt = Math.min(0.08, (now - lastTick) / 1000);
        lastTick = now;

        if (isPlayingRef.current) {
          timelineRef.current += dt;
          if (timelineRef.current > 24) timelineRef.current = 0;
          const tVal = Number(timelineRef.current.toFixed(1));
          setTimelineSec(tVal);
          const autoStep = tVal < 5 ? 1 : tVal < 11 ? 2 : tVal < 17 ? 3 : 4;
          if (autoStep !== activeStepRef.current) {
            setActiveStepView(autoStep);
          }
        }

        const curStepLimit = isPlayingRef.current
          ? (timelineRef.current < 5 ? 1 : timelineRef.current < 11 ? 2 : timelineRef.current < 17 ? 3 : 4)
          : activeStepRef.current;

        const night = isNightRef.current;
        scene.background = new THREE.Color(night ? '#0B1120' : '#E2E8F0');
        hemi.intensity = night ? 0.38 : 0.95;
        sun.intensity = night ? 0.35 : 1.45;
        warmLight1.intensity = night ? 3.5 : 0.45;

        [1, 2, 3, 4].forEach((stepNum) => {
          const list = stepGroups[stepNum] || [];
          list.forEach((grp) => {
            const visibleNow = stepNum <= curStepLimit;
            grp.visible = visibleNow;
            if (visibleNow) {
              grp.position.y += (grp.userData.targetY - grp.position.y) * 0.16;
            } else {
              grp.position.y = grp.userData.targetY + 5;
            }
          });
        });

        if (isPlayingRef.current && !dragging) {
          orbitYawRef.current += dt * 0.28;
        }
        const radius = Math.max(18, maxSpan * 1.38);
        camera.position.set(
          Math.cos(orbitYawRef.current) * radius * Math.cos(orbitPitchRef.current * 0.42),
          Math.max(4.5, radius * Math.sin(orbitPitchRef.current)),
          Math.sin(orbitYawRef.current) * radius * Math.cos(orbitPitchRef.current * 0.42)
        );
        camera.lookAt(0, 3.8, 0);

        renderer.render(scene, camera);
        animId = requestAnimationFrame(renderLoop);
      };
      animId = requestAnimationFrame(renderLoop);

      cleanupListeners = () => {
        dom.removeEventListener('pointerdown', onDown);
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
      if (renderer) renderer.dispose();
    };
  }, [visible, blueprint, widthFt, lengthFt]);

  const standardTotal = blueprint?.boqTiers?.[1]?.totalCost || widthFt * lengthFt * 1120;
  const activeStepObj = (blueprint?.buildSteps || []).find((s: any) => s.step === activeStepView) || blueprint?.buildSteps?.[0];
  const progressRatio = Math.min(1, activeStepView / 4);
  const liveTickingCost = Math.round(standardTotal * progressRatio);

  const handleSelectStep = (stepNum: number) => {
    setIsPlaying(false);
    setActiveStepView(stepNum);
    timelineRef.current = stepNum === 1 ? 3 : stepNum === 2 ? 9 : stepNum === 3 ? 15 : 22;
    setTimelineSec(timelineRef.current);
    const st = (blueprint?.buildSteps || []).find((s: any) => s.step === stepNum);
    if (st?.voiceLine && voiceActive) {
      void playNarrationForScript(st.voiceLine);
    }
  };

  // Client-side ₹0 9:16 Reels / WhatsApp Video Export
  const handleExportReelsVideo = async () => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !threeStateRef.current?.renderer?.domElement) {
      showAppToast('Web Browser Required', '9:16 video export works inside browser.', 'info');
      return;
    }
    const MR = (window as any).MediaRecorder;
    if (!MR) {
      showAppToast('Video Export', 'MediaRecorder is not supported in this browser.', 'warning');
      return;
    }

    setIsExportingVideo(true);
    try {
      const srcCanvas: HTMLCanvasElement = threeStateRef.current.renderer.domElement;
      const outCanvas = document.createElement('canvas');
      outCanvas.width = 540;
      outCanvas.height = 960;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) throw new Error('2D context unavailable');

      timelineRef.current = 0;
      setTimelineSec(0);
      setIsPlaying(true);

      const stream = outCanvas.captureStream(24);
      let audioCtx: any = null;
      let audioEl: HTMLAudioElement | null = null;
      if (ttsAudioUri) {
        try {
          const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
          audioCtx = new AC();
          audioEl = new Audio(ttsAudioUri);
          const srcNode = audioCtx.createMediaElementSource(audioEl);
          const dest = audioCtx.createMediaStreamDestination();
          srcNode.connect(dest);
          srcNode.connect(audioCtx.destination);
          dest.stream.getAudioTracks().forEach((tr: MediaStreamTrack) => stream.addTrack(tr));
          void audioEl.play().catch(() => {});
        } catch {}
      }

      const chunks: BlobPart[] = [];
      const mime = MR.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const recorder = new MR(stream, { mimeType: mime, videoBitsPerSecond: 1800000 });
      recorder.ondataavailable = (ev: any) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });

      recorder.start(250);
      const recordMs = 6000;
      const started = performance.now();

      await new Promise<void>((resolve) => {
        const drawFrame = () => {
          const elapsed = performance.now() - started;
          const p = Math.min(1, elapsed / recordMs);
          timelineRef.current = p * 23;
          setTimelineSec(Number((p * 23).toFixed(1)));

          ctx.fillStyle = '#0F172A';
          ctx.fillRect(0, 0, 540, 960);

          ctx.fillStyle = '#EA580C';
          ctx.fillRect(20, 26, 12, 34);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 24px sans-serif';
          ctx.fillText('SETU AI 3D STUDIO', 44, 52);
          ctx.fillStyle = '#94A3B8';
          ctx.font = '15px sans-serif';
          ctx.fillText(`${widthFt}x${lengthFt} ft • Step-by-Step 3D`, 44, 76);

          const aspect = srcCanvas.width / Math.max(1, srcCanvas.height);
          const drawH = 560;
          const drawW = drawH * aspect;
          ctx.drawImage(srcCanvas, (540 - drawW) / 2, 120, drawW, drawH);

          ctx.fillStyle = 'rgba(15,23,42,0.92)';
          ctx.fillRect(24, 715, 492, 118);
          ctx.strokeStyle = '#EA580C';
          ctx.lineWidth = 2;
          ctx.strokeRect(24, 715, 492, 118);
          ctx.fillStyle = '#FDBA74';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillText('ESTIMATED BUDGET', 42, 746);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 34px sans-serif';
          ctx.fillText(formatInrCompact(Math.round(standardTotal * Math.min(1, p * 1.1))), 42, 792);
          ctx.fillStyle = '#34D399';
          ctx.font = 'bold 15px sans-serif';
          ctx.fillText('Built with SETU Vision AI • Verified Pros', 42, 820);

          if (elapsed < recordMs) requestAnimationFrame(drawFrame);
          else resolve();
        };
        requestAnimationFrame(drawFrame);
      });

      recorder.stop();
      const blob = await donePromise;
      if (audioEl) audioEl.pause();
      if (audioCtx) void audioCtx.close().catch(() => {});

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SETU-3D-${widthFt}x${lengthFt}.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      showAppToast(
        pickLang(language, 'वीडियो डाउनलोड तैयार', '9:16 Video Downloaded', 'Video Download Ho Gaya'),
        pickLang(language, 'WhatsApp पर शेयर करने के लिए वीडियो सेव हो गया।', 'Video clip saved.', 'WhatsApp share ke liye ready.'),
        'success'
      );
    } catch (err: any) {
      showAppToast('Export Error', err?.message || 'Could not export video', 'error');
    } finally {
      setIsExportingVideo(false);
    }
  };

  return (
    <FullPageOverlay visible={visible} onRequestClose={onClose} zIndex={99990} backgroundColor="#F8FAFC">
      <View style={styles.root}>
        {/* Top Bar */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.brandIcon}>
              <SetuIcon name="video" size={18} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {pickLang(language, 'SETU AI 3D डिज़ाइन व वीडियो कॉल स्टूडियो', 'SETU Photo & Video Call 3D Studio', 'SETU Photo & Video 3D Studio')}
              </Text>
              <Text style={styles.headerSub} numberOfLines={1}>
                {engineBadge} {photoMatchedFlag ? '• Photo Matched' : ''}
              </Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.headerPillBtn}
              onPress={() => {
                const next = !voiceActive;
                setVoiceActive(next);
                if (!next) stopNarrationAudio();
              }}
            >
              <SetuIcon name={voiceActive ? 'volume' : 'volume-x'} size={15} color="#0F172A" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close 3D Studio">
              <SetuIcon name="x" size={18} color="#0F172A" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          <View style={[styles.studioGrid, isSplitDesktop && styles.studioGridDesktop]}>
            {/* LEFT PANEL: PHOTO UPLOAD, LIVE VIDEO CALL OR QUICK SIZE */}
            <View style={[styles.controlsPanel, isSplitDesktop && styles.controlsPanelDesktop]}>
              {/* 3 Big Clear Visual Source Tabs */}
              <View style={styles.sourceTabsRow}>
                <TouchableOpacity
                  style={[styles.sourceTab, sourceMode === 'photo' && styles.sourceTabActive]}
                  onPress={() => {
                    stopCameraStream();
                    setSourceMode('photo');
                  }}
                >
                  <SetuIcon name="camera" size={15} color={sourceMode === 'photo' ? '#FFFFFF' : '#0F172A'} />
                  <Text style={[styles.sourceTabText, sourceMode === 'photo' && styles.sourceTabTextActive]}>
                    {pickLang(language, 'फोटो से', 'By Photo', 'Photo Se')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.sourceTab, sourceMode === 'video_call' && styles.sourceTabActive]}
                  onPress={() => void handleStartLiveVideoCall()}
                >
                  <SetuIcon name="video" size={15} color={sourceMode === 'video_call' ? '#FFFFFF' : '#0F172A'} />
                  <Text style={[styles.sourceTabText, sourceMode === 'video_call' && styles.sourceTabTextActive]}>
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
                  <SetuIcon name="layers" size={15} color={sourceMode === 'size' ? '#FFFFFF' : '#0F172A'} />
                  <Text style={[styles.sourceTabText, sourceMode === 'size' && styles.sourceTabTextActive]}>
                    {pickLang(language, 'साइज से', 'By Size', 'Size Se')}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* SOURCE A: UPLOAD OR TAKE PHOTO */}
              {sourceMode === 'photo' && (
                <View style={styles.photoBox}>
                  <Text style={styles.sectionHeading}>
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
                        onPress={() => setSitePhotoUri('')}
                      >
                        <SetuIcon name="x" size={14} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              )}

              {/* SOURCE B: LIVE VIDEO CALL CAMERA STREAM */}
              {sourceMode === 'video_call' && (
                <View style={styles.videoCallCard}>
                  <Text style={styles.sectionHeading}>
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
                  <Text style={styles.sectionHeading}>
                    {pickLang(language, '1-क्लिक आसान साइज चुनें:', 'Tap Quick Room / Plot Size:', '1-Tap Size Chunein:')}
                  </Text>
                  <View style={styles.presetsGrid}>
                    {[
                      { label: pickLang(language, 'दुकान (10×8 ft)', 'Shop (10×8)', 'Dukaan (10×8)'), w: '10', l: '8', m: 'room_interior' as const, r: 'shop_counter' },
                      { label: pickLang(language, 'किचन (12×10 ft)', 'Kitchen (12×10)', 'Kitchen (12×10)'), w: '12', l: '10', m: 'room_interior' as const, r: 'modular_kitchen' },
                      { label: pickLang(language, 'बेडरूम (12×14 ft)', 'Bedroom (12×14)', 'Bedroom (12×14)'), w: '12', l: '14', m: 'room_interior' as const, r: 'master_bedroom' },
                      { label: pickLang(language, 'घर प्लॉट (25×40 ft)', 'Plot House (25×40)', 'Plot House (25×40)'), w: '25', l: '40', m: 'plot_to_home' as const, r: 'living_room' },
                    ].map((pr, i) => (
                      <TouchableOpacity
                        key={i}
                        style={styles.presetBtn}
                        onPress={() => {
                          setMode(pr.m);
                          setRoomType(pr.r);
                          setWidthInput(pr.w);
                          setLengthInput(pr.l);
                          setUserGoalText(pr.label);
                        }}
                      >
                        <Text style={styles.presetBtnText}>{pr.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={[styles.rowGap, { marginTop: 8 }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fieldLabel}>Width ({unitMode})</Text>
                      <TextInput
                        style={styles.input}
                        keyboardType="numeric"
                        value={widthInput}
                        onChangeText={(v) => setWidthInput(v.replace(/[^0-9.]/g, ''))}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fieldLabel}>Length ({unitMode})</Text>
                      <TextInput
                        style={styles.input}
                        keyboardType="numeric"
                        value={lengthInput}
                        onChangeText={(v) => setLengthInput(v.replace(/[^0-9.]/g, ''))}
                      />
                    </View>
                  </View>
                  {mode === 'plot_to_home' && (
                    <View style={[styles.rowGap, { marginTop: 6 }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.fieldLabel}>{pickLang(language, 'मंजिल', 'Floors', 'Floors')}</Text>
                        <View style={styles.rowGap}>
                          {[1, 2, 3].map((f) => (
                            <TouchableOpacity
                              key={f}
                              style={[styles.numChip, floors === f && styles.numChipActive]}
                              onPress={() => setFloors(f)}
                            >
                              <Text style={[styles.numChipText, floors === f && { color: '#FFF' }]}>{f}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.fieldLabel}>{pickLang(language, 'दुकानें', 'Shops', 'Shops')}</Text>
                        <View style={styles.rowGap}>
                          {[0, 1, 2].map((s) => (
                            <TouchableOpacity
                              key={s}
                              style={[styles.numChip, frontShops === s && styles.numChipActive]}
                              onPress={() => setFrontShops(s)}
                            >
                              <Text style={[styles.numChipText, frontShops === s && { color: '#FFF' }]}>{s}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    </View>
                  )}
                </View>
              )}

              {/* Simple What Do You Want Built? (Voice / 1-Tap Chips / Input) */}
              <Text style={styles.sectionHeading}>
                {pickLang(
                  language,
                  '2. यहाँ क्या बनवाना है? (बोलें या लिखें):',
                  '2. What do you want built here?',
                  '2. Yahan kya banwana hai? (Bolein ya Likhein):'
                )}
              </Text>
              <View style={styles.goalRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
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
                  { label: pickLang(language, 'अलमारी बनाएं', 'Wardrobe', 'Almirah Banao'), q: 'Build modern 3-door sliding wardrobe with warm lights' },
                  { label: pickLang(language, 'मॉड्यूलर किचन', 'Kitchen', 'Modular Kitchen'), q: 'Build modular kitchen with granite counter and upper cabinets' },
                  { label: pickLang(language, 'दुकान रैक/काउंटर', 'Shop Counter', 'Dukaan Counter'), q: 'Modern shop counter with bright LED glass display racks' },
                  { label: pickLang(language, 'लिविंग रूम', 'Living Room', 'Living Room'), q: 'Modern living room with L-sofa, TV panel and ceiling LEDs' },
                ].map((ch, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.goalChip}
                    onPress={() => {
                      setUserGoalText(ch.q);
                      void generateForCurrentInputs({ promptOverride: ch.q, autoPlay: true });
                    }}
                  >
                    <Text style={styles.goalChipText}>{ch.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={styles.generateBtn}
                onPress={() => void generateForCurrentInputs({ autoPlay: true })}
                disabled={isGenerating}
              >
                {isGenerating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <View style={styles.btnRow}>
                    <SetuIcon name="sparkles" size={16} color="#FFFFFF" />
                    <Text style={styles.generateBtnText}>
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

              {/* 3D WebGL Canvas + Clean 2D Architectural Fallback */}
              <View style={[styles.canvasCard, isSplitDesktop && { height: 430 }]}>
                <View ref={canvasMountRef} style={styles.canvasMount} />
                {webGlFailed && (
                  <View
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: '#F1F5F9',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 20,
                      borderRadius: 14,
                    }}
                  >
                    <View
                      style={{
                        width: '90%',
                        maxWidth: 380,
                        borderWidth: 2,
                        borderColor: '#0F172A',
                        borderStyle: 'dashed',
                        borderRadius: 14,
                        backgroundColor: '#FFFFFF',
                        padding: 16,
                        gap: 8,
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '900', color: '#0F172A', textAlign: 'center' }}>
                        📐 SETU 2D Blueprint Preview (3D Beta) • {widthFt} × {lengthFt} ft
                      </Text>
                      <Text style={{ fontSize: 11.5, color: '#475569', textAlign: 'center', lineHeight: 16 }}>
                        {(blueprint?.buildSteps?.[activeStepView - 1]?.titleHi) ||
                          pickLang(language, 'आर्किटेक्चरल लेआउट व स्टेप-बाय-स्टेप अनुमान तैयार है', 'Architectural layout & phased estimate ready', 'Architectural layout & step estimate ready')}
                      </Text>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingTop: 6 }}>
                        <View style={{ backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}>
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#1D4ED8' }}>Step {activeStepView}/4</Text>
                        </View>
                        <View style={{ backgroundColor: '#ECFDF5', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}>
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#047857' }}>{formatInrCompact(liveTickingCost)}</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                )}

                <View style={styles.overlayTopLeft}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.hudTitle}>SETU 3D • {widthFt}×{lengthFt} ft</Text>
                    <View style={{ backgroundColor: '#F59E0B', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6 }}>
                      <Text style={{ fontSize: 9, fontWeight: '900', color: '#0F172A' }}>BETA</Text>
                    </View>
                  </View>
                  <Text style={styles.hudSub}>
                    {pickLang(language, '360° घुमाने के लिए टच/ड्रैग करें', 'Drag anywhere to rotate 360°', '360° ghumane ke liye drag karein')}
                  </Text>
                </View>

                <View style={styles.overlayCostCard}>
                  <Text style={styles.costLabel}>
                    {pickLang(language, 'अनुमानित बजट', 'ESTIMATED COST', 'ESTIMATED COST')}
                  </Text>
                  <Text style={styles.costValue}>{formatInrCompact(liveTickingCost)}</Text>
                </View>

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
              </View>

              {/* Step 1 -> 2 -> 3 -> 4 Interactive Step Pills */}
              <View style={styles.stepperCard}>
                <View style={styles.stepperHeader}>
                  <TouchableOpacity
                    style={[styles.playPauseBtn, isPlaying && { backgroundColor: '#EA580C' }]}
                    onPress={() => {
                      if (!isPlaying && timelineRef.current >= 23) {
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

                  <View style={styles.stepButtonsRow}>
                    {[1, 2, 3, 4].map((st) => {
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
                            Step {st}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {activeStepObj ? (
                  <View style={styles.stepDetailBox}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <Text style={styles.stepDetailTitle}>{activeStepObj.title}</Text>
                      <TouchableOpacity
                        style={styles.speakStepBtn}
                        onPress={() => void playNarrationForScript(activeStepObj.voiceLine || activeStepObj.instruction)}
                      >
                        <SetuIcon name="volume" size={14} color="#EA580C" />
                        <Text style={styles.speakStepText}>{pickLang(language, 'सुनें', 'Listen', 'Sunein')}</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.stepDetailDesc}>{activeStepObj.instruction}</Text>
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
                    <ActivityIndicator size="small" color="#FFFFFF" />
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
                <View style={styles.tiersWrap}>
                  <Text style={styles.sectionHeading}>
                    {pickLang(language, 'अनुमानित बजट विकल्प:', 'Estimated Budget Options:', 'Budget Options:')}
                  </Text>
                  <View style={styles.tiersRow}>
                    {blueprint.boqTiers.map((tier: any, idx: number) => (
                      <View key={tier.id} style={[styles.tierCard, idx === 1 && styles.tierCardHighlight]}>
                        <Text style={styles.tierLabel}>{tier.label}</Text>
                        <Text style={styles.tierPrice}>{formatInrCompact(tier.totalCost)}</Text>
                        <Text style={styles.tierSpec} numberOfLines={2}>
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
    height: 330,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  canvasMount: {
    width: '100%',
    height: '100%',
  },
  overlayTopLeft: {
    position: 'absolute',
    top: 10,
    left: 10,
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
    position: 'absolute',
    top: 10,
    right: 10,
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
    flex: 1,
    gap: 6,
  },
  stepPill: {
    flex: 1,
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
