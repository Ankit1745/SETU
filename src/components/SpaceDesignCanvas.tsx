import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Platform,
  Share,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ShowroomProjectType } from '../data/supplierShowroom';
import { showAppAlert } from '../utils/appAlert';
import { DesignVersion } from '../utils/aiProjectStore';

export interface SetuVisualPlan {
  designType: ShowroomProjectType | 'bedroom' | 'repair_fix';
  title: string;
  finishLabel: string;
  dimensionsLabel: string;
  afterCaption?: string;
  selectedMaterialNames?: string[];
}

interface SpaceDesignCanvasProps {
  userPhotoUri?: string;
  renderedImageUri?: string | null;
  lastGoodImageUri?: string | null;
  isEditingPhoto?: boolean;
  isTextRender?: boolean;
  engineBadge?: string | null;
  inPhotoEditError?: string | null;
  onRetryInPhotoEdit?: () => void;
  visualPlan: SetuVisualPlan;
  language?: string;
  onRegenerateAngle?: () => void;
  userFeedback?: 'like' | 'dislike' | null;
  onFeedback?: (rating: 'like' | 'dislike', comment?: string) => void;
  onQuickChangeStyle?: (instruction: string) => void;
  designVersions?: DesignVersion[];
  currentVersionIdx?: number;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onSelectVersion?: (index: number) => void;
  onApproveVersion?: (versionId?: string) => void;
  onSaveProject?: () => void;
  approvedVersionId?: string;
  targetZone?: string;
  protectedObjects?: string[];
}

function isSafeMediaUri(uri?: string | null): boolean {
  if (!uri || typeof uri !== 'string') return false;
  const trimmed = uri.trim().toLowerCase();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('file://')
  );
}

export const SpaceDesignCanvas: React.FC<SpaceDesignCanvasProps> = ({
  userPhotoUri,
  renderedImageUri,
  lastGoodImageUri = null,
  isEditingPhoto = false,
  isTextRender = false,
  engineBadge = null,
  inPhotoEditError = null,
  onRetryInPhotoEdit,
  visualPlan,
  language = 'hi',
  onRegenerateAngle,
  userFeedback = null,
  onFeedback,
  onQuickChangeStyle,
  designVersions = [],
  currentVersionIdx = -1,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onSelectVersion,
  onApproveVersion,
  onSaveProject,
  approvedVersionId = '',
  targetZone = '',
  protectedObjects = [],
}) => {
  const isEn = language === 'en';
  const [viewMode, setViewMode] = useState<'after' | 'before' | 'slider' | '3d'>('after');
  const [prevRenderedProp, setPrevRenderedProp] = useState<string | null | undefined>(renderedImageUri);
  const [loadedUri, setLoadedUri] = useState<string | null>(null);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const [showChangeOptions, setShowChangeOptions] = useState<boolean>(false);
  const [isFullscreenOpen, setIsFullscreenOpen] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  // Full uncropped original aspect ratio (never crop walls, windows, sink or objects)
  const [aspectRatio, setAspectRatio] = useState<number>(4 / 3);
  const [stageWidth, setStageWidth] = useState<number>(340);
  const [sliderPct, setSliderPct] = useState<number>(50);

  // Fullscreen zoom & pan state
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragOrigin, setDragOrigin] = useState<{ px: number; py: number; bx: number; by: number }>({
    px: 0,
    py: 0,
    bx: 0,
    by: 0,
  });

  if (renderedImageUri !== prevRenderedProp) {
    setPrevRenderedProp(renderedImageUri);
    if (renderedImageUri && viewMode === 'before') {
      setViewMode('after');
    }
  }

  const safeRenderedUri = isSafeMediaUri(renderedImageUri) ? renderedImageUri! : null;
  const safeLastGoodUri = isSafeMediaUri(lastGoodImageUri) ? lastGoodImageUri! : null;
  const safeUserPhotoUri = isSafeMediaUri(userPhotoUri) ? userPhotoUri : undefined;

  const hasImgError = !!(safeRenderedUri && failedUri === safeRenderedUri);
  const hasNewRender = Boolean(safeRenderedUri && !hasImgError);
  // Keep last good image (never swap in unrelated stock room photos)
  const afterUri = hasNewRender
    ? safeRenderedUri!
    : safeLastGoodUri || safeUserPhotoUri || '';
  const activeImageUri = viewMode === 'before' && safeUserPhotoUri ? safeUserPhotoUri : afterUri;

  const isImgLoading = !!(
    isEditingPhoto ||
    (safeRenderedUri &&
      viewMode === 'after' &&
      !hasImgError &&
      loadedUri !== safeRenderedUri)
  );

  // Honest media-kind label distinguishing edited photos vs concept sketches vs 3D interactive view
  const currentVersionObj =
    currentVersionIdx >= 0 && currentVersionIdx < designVersions.length
      ? designVersions[currentVersionIdx]
      : null;

  const activeKindLabel =
    viewMode === '3d'
      ? isEn ? '3D View (Interactive Schematic)' : '3D लेआउट व्यू (स्कीमैटिक)'
      : viewMode === 'before'
      ? isEn ? 'Original Photo' : 'असली फोटो (Original)'
      : currentVersionObj?.kind === 'original'
      ? isEn ? 'Original Photo' : 'असली फोटो (Original)'
      : safeUserPhotoUri && hasNewRender
      ? isEn ? 'Edited Photo (Same Room)' : 'फ़ोटो एडिट (इसी कमरे में)'
      : safeUserPhotoUri && !hasNewRender && safeLastGoodUri && safeLastGoodUri !== safeUserPhotoUri
      ? isEn ? 'Last Good Edited Photo' : 'पिछला सही फ़ोटो एडिट'
      : isTextRender || !safeUserPhotoUri
      ? isEn ? 'Concept Sketch / AI Render' : 'कॉन्सेप्ट रेंडर (अनुमानित)'
      : isEn ? 'Original Photo Preserved' : 'असली फोटो सुरक्षित';

  const measureAndApplyAspect = (natW?: number, natH?: number) => {
    if (natW && natH && natW > 10 && natH > 10) {
      const nextRatio = Math.max(0.55, Math.min(2.25, natW / natH));
      setAspectRatio(nextRatio);
    }
  };

  const updateSliderFromX = (locX?: number) => {
    if (typeof locX === 'number' && stageWidth > 40) {
      const pct = Math.max(8, Math.min(92, Math.round((locX / stageWidth) * 100)));
      setSliderPct(pct);
    }
  };

  const handleDownloadDesign = async () => {
    const uriToSave = activeImageUri;
    if (!uriToSave || isDownloading) return;
    setIsDownloading(true);
    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const cleanTitle = String(visualPlan?.title || 'SETU-Design')
          .replace(/[^a-zA-Z0-9\u0900-\u097F_-]+/g, '-')
          .slice(0, 32);
        const filename = `SETU-Design-${cleanTitle || 'Room'}.png`;
        const triggerAnchor = (href: string) => {
          const link = document.createElement('a');
          link.href = href;
          link.download = filename;
          link.rel = 'noopener';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        };
        const exported = await new Promise<boolean>((resolve) => {
          try {
            const ImgCtor = (window as any).Image;
            if (!ImgCtor) return resolve(false);
            const imgEl = new ImgCtor();
            if (!uriToSave.startsWith('data:') && !uriToSave.startsWith('blob:')) {
              imgEl.crossOrigin = 'anonymous';
            }
            imgEl.onload = () => {
              try {
                const canvas = document.createElement('canvas');
                canvas.width = imgEl.naturalWidth || 1024;
                canvas.height = imgEl.naturalHeight || 768;
                const ctx = canvas.getContext('2d');
                if (!ctx) return resolve(false);
                ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
                canvas.toBlob(
                  (blob) => {
                    if (!blob) return resolve(false);
                    const objUrl = URL.createObjectURL(blob);
                    triggerAnchor(objUrl);
                    setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
                    resolve(true);
                  },
                  'image/png',
                  1.0
                );
              } catch {
                resolve(false);
              }
            };
            imgEl.onerror = () => resolve(false);
            imgEl.src = uriToSave;
          } catch {
            resolve(false);
          }
        });
        if (!exported) triggerAnchor(uriToSave);
        showAppAlert(
          isEn ? 'Design Downloaded' : 'फोटो डाउनलोड हो गई!',
          isEn ? 'Your full design image has been saved.' : 'आपकी साफ़ पूरी डिज़ाइन फोटो डिवाइस में सेव हो गई है।'
        );
      } else {
        await Share.share({
          title: `SETU Design — ${visualPlan?.title || ''}`,
          url: uriToSave,
          message: `SETU Design (${visualPlan?.title || ''})${uriToSave.startsWith('http') ? `: ${uriToSave}` : ''}`,
        });
      }
    } catch {
      showAppAlert(
        isEn ? 'Save Option' : 'फोटो सेव विकल्प',
        isEn ? 'Tap Fullscreen to save.' : 'फ़ोटो को फुल-स्क्रीन खोलकर सेव करें।'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const hasBeforeAndAfter = Boolean(safeUserPhotoUri && afterUri && safeUserPhotoUri !== afterUri);
  const stageHeightPx = Math.max(190, Math.round(stageWidth / Math.max(0.55, aspectRatio)));

  return (
    <View style={styles.container}>
      {/* Top Mode & Honest Stage Label Header (outside image) */}
      <View style={styles.topHeaderBar}>
        <View style={styles.kindBadge}>
          <Text style={styles.kindBadgeText}>{activeKindLabel}</Text>
        </View>
        {engineBadge && viewMode === 'after' && hasNewRender ? (
          <View style={styles.engineChip}>
            <Text style={styles.engineChipText} numberOfLines={1}>
              ⚡ {String(engineBadge).replace(/\s*\([^)]*\)\s*$/, '').trim()}
            </Text>
          </View>
        ) : null}
      </View>

      {/* After / Before / Slider / 3D Switcher */}
      <View style={styles.topToggleBar}>
        <TouchableOpacity
          style={[styles.toggleBtn, viewMode === 'after' && styles.toggleBtnActive]}
          onPress={() => setViewMode('after')}
          activeOpacity={0.85}
        >
          <Ionicons name="sparkles" size={12} color={viewMode === 'after' ? '#0F172A' : '#94A3B8'} />
          <Text style={[styles.toggleText, viewMode === 'after' && styles.toggleTextActive]}>
            {safeUserPhotoUri ? (isEn ? 'Edited' : 'एडिट') : isEn ? 'Design' : 'डिज़ाइन'}
          </Text>
        </TouchableOpacity>

        {safeUserPhotoUri ? (
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'before' && styles.toggleBtnActive]}
            onPress={() => setViewMode('before')}
            activeOpacity={0.85}
          >
            <Ionicons name="camera" size={12} color={viewMode === 'before' ? '#0F172A' : '#94A3B8'} />
            <Text style={[styles.toggleText, viewMode === 'before' && styles.toggleTextActive]}>
              {isEn ? 'Original' : 'असली'}
            </Text>
          </TouchableOpacity>
        ) : null}

        {hasBeforeAndAfter ? (
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'slider' && styles.toggleBtnActive]}
            onPress={() => setViewMode('slider')}
            activeOpacity={0.85}
          >
            <Ionicons name="swap-horizontal" size={12} color={viewMode === 'slider' ? '#0F172A' : '#94A3B8'} />
            <Text style={[styles.toggleText, viewMode === 'slider' && styles.toggleTextActive]}>
              {isEn ? 'Slider' : 'स्लाइडर'}
            </Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={[styles.toggleBtn, viewMode === '3d' && styles.toggleBtnActive]}
          onPress={() => setViewMode('3d')}
          activeOpacity={0.85}
        >
          <Ionicons name="cube-outline" size={12} color={viewMode === '3d' ? '#0F172A' : '#94A3B8'} />
          <Text style={[styles.toggleText, viewMode === '3d' && styles.toggleTextActive]}>
            {isEn ? '3D View' : '3D लेआउट'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Pure Uncropped Visual Stage (100% original aspectRatio, contain, zero overlay text) */}
      <View
        style={[styles.stageContainer, { aspectRatio }]}
        onLayout={(e) => {
          const w = e.nativeEvent?.layout?.width;
          if (w && w > 80) setStageWidth(w);
        }}
      >
        {viewMode === '3d' ? (
          <View style={styles.schematicBox}>
            <Text style={styles.schematicTag}>📐 Interactive 3D Zone View (Conceptual Schematic)</Text>
            <View style={styles.schematicRoom}>
              <View style={[styles.schematicZone, targetZone?.toLowerCase().includes('left') && styles.schematicZoneActive]}>
                <Text style={styles.schematicZoneText}>
                  {isEn ? 'LEFT ZONE' : 'बायाँ हिस्सा'}
                  {targetZone?.toLowerCase().includes('left') ? `\n✓ ${visualPlan.title}` : ''}
                </Text>
              </View>
              <View style={[styles.schematicZone, targetZone?.toLowerCase().includes('center') && styles.schematicZoneActive]}>
                <Text style={styles.schematicZoneText}>
                  {isEn ? 'CENTER' : 'मध्य भाग'}
                  {protectedObjects.length > 0 ? `\n🛡️ ${protectedObjects.slice(0, 2).join(', ')}` : ''}
                </Text>
              </View>
              <View style={[styles.schematicZone, targetZone?.toLowerCase().includes('right') && styles.schematicZoneActive]}>
                <Text style={styles.schematicZoneText}>{isEn ? 'RIGHT ZONE' : 'दायाँ हिस्सा'}</Text>
              </View>
            </View>
            <Text style={styles.schematicDim}>
              📏 {visualPlan.dimensionsLabel} ({isEn ? 'Approx — Contractor verified before fabrication' : 'अनुमानित माप'})
            </Text>
          </View>
        ) : viewMode === 'slider' && hasBeforeAndAfter ? (
          <View
            style={{ width: '100%', height: stageHeightPx, position: 'relative' }}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={(e: any) => updateSliderFromX(e?.nativeEvent?.locationX)}
            onResponderMove={(e: any) => updateSliderFromX(e?.nativeEvent?.locationX)}
          >
            {/* Bottom full-size After (Edited) layer */}
            <Image
              source={{ uri: afterUri }}
              style={{ width: stageWidth, height: stageHeightPx }}
              resizeMode="contain"
            />
            {/* Top clipped Before (Original) layer at exact same aligned bounds */}
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                bottom: 0,
                width: `${sliderPct}%`,
                overflow: 'hidden',
                borderRightWidth: 2,
                borderRightColor: '#FBBF24',
              }}
            >
              <Image
                source={{ uri: safeUserPhotoUri! }}
                style={{ width: stageWidth, height: stageHeightPx }}
                resizeMode="contain"
              />
            </View>
            <View style={[styles.sliderHandleBadge, { left: `${sliderPct}%` }]}>
              <Text style={styles.sliderHandleText}>◀ {sliderPct}% ▶</Text>
            </View>
          </View>
        ) : activeImageUri ? (
          <TouchableOpacity
            activeOpacity={0.95}
            style={{ width: '100%', height: '100%' }}
            onPress={() => {
              setZoomScale(1);
              setPanOffset({ x: 0, y: 0 });
              setIsFullscreenOpen(true);
            }}
          >
            <Image
              source={{ uri: activeImageUri }}
              style={styles.realPhoto}
              resizeMode="contain"
              onLoad={(ev: any) => {
                const src = ev?.nativeEvent?.source;
                const tgt = ev?.nativeEvent?.target;
                measureAndApplyAspect(src?.width || tgt?.naturalWidth, src?.height || tgt?.naturalHeight);
                if (viewMode === 'after' && safeRenderedUri) {
                  setLoadedUri(safeRenderedUri);
                }
              }}
              onError={() => {
                if (viewMode === 'after' && safeRenderedUri) {
                  setFailedUri(safeRenderedUri);
                }
              }}
            />
          </TouchableOpacity>
        ) : (
          <View style={styles.emptyStageBox}>
            <Ionicons name="image-outline" size={32} color="#64748B" />
            <Text style={styles.emptyStageText}>
              {isEn ? 'Design preview unavailable — upload photo or retry render.' : 'प्रीव्यू अभी उपलब्ध नहीं — फोटो भेजें या पुनः प्रयास करें।'}
            </Text>
          </View>
        )}

        {isImgLoading && viewMode !== '3d' && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#F59E0B" />
            <Text style={styles.loadingRenderText}>
              {isEditingPhoto
                ? isTextRender || !safeUserPhotoUri
                  ? isEn
                    ? 'Creating concept render from selected materials...'
                    : 'चुने हुए कच्चे माल से कॉन्सेप्ट डिज़ाइन तैयार हो रहा है...'
                  : isEn
                    ? 'Editing inside your photo while keeping protected objects intact...'
                    : 'आपकी असली फोटो के अंदर एडिटिंग चल रही है (मौजूदा वस्तुएं सुरक्षित)...'
                : isEn
                  ? 'Loading image...'
                  : 'फोटो लोड हो रही है...'}
            </Text>
          </View>
        )}
      </View>

      {/* Accessible Slider Step Bar */}
      {viewMode === 'slider' && hasBeforeAndAfter && (
        <View style={styles.sliderControlsBar}>
          <TouchableOpacity style={styles.sliderStepBtn} onPress={() => setSliderPct((p) => Math.max(10, p - 10))}>
            <Text style={styles.sliderStepText}>◀ -10%</Text>
          </TouchableOpacity>
          <Text style={styles.sliderCompareInfo}>
            {isEn ? `Original ${sliderPct}% | Edited ${100 - sliderPct}%` : `असली ${sliderPct}% | एडिट ${100 - sliderPct}%`}
          </Text>
          <TouchableOpacity style={styles.sliderStepBtn} onPress={() => setSliderPct((p) => Math.min(90, p + 10))}>
            <Text style={styles.sliderStepText}>+10% ▶</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Error / Provider Unavailable Notice (OUTSIDE image, preserves last good image!) */}
      {!isImgLoading && inPhotoEditError && !hasNewRender ? (
        <View style={styles.errorBannerOutside}>
          <Ionicons name="alert-circle" size={18} color="#FBBF24" />
          <View style={{ flex: 1 }}>
            <Text style={styles.errorBannerText}>
              {inPhotoEditError === 'QUOTA_EXCEEDED'
                ? isEn
                  ? 'Free in-photo edit provider quota reached. Last good photo preserved cleanly.'
                  : 'फ्री इन-फोटो एडिटिंग प्रदाता कोटा पूरा हुआ — आपकी पिछली सही फोटो सुरक्षित रखी गई है।'
                : inPhotoEditError}
            </Text>
          </View>
          {onRetryInPhotoEdit ? (
            <TouchableOpacity style={styles.retryEditBtn} onPress={onRetryInPhotoEdit} activeOpacity={0.85}>
              <Ionicons name="refresh" size={12} color="#0F172A" />
              <Text style={styles.retryEditText}>{isEn ? 'Retry' : 'पुनः प्रयास'}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* Captions STRICTLY OUTSIDE the image */}
      <View style={styles.captionFooterOutside}>
        <Text style={styles.captionTitle}>
          📐 {visualPlan.title} • {visualPlan.dimensionsLabel} ({isEn ? 'Approx' : 'अनुमानित'})
        </Text>
        <Text style={styles.captionSub}>
          🎨 {visualPlan.finishLabel}{visualPlan.afterCaption ? ` — ${visualPlan.afterCaption}` : ''}
        </Text>
        {targetZone || protectedObjects.length > 0 ? (
          <Text style={styles.zoneMetaText}>
            {targetZone ? `📍 Zone: ${targetZone}  ` : ''}
            {protectedObjects.length > 0 ? `🛡️ Protected: ${protectedObjects.join(', ')}` : ''}
          </Text>
        ) : null}
      </View>

      {/* Version Strip + Undo / Redo / Approve / Save */}
      {(designVersions.length > 0 || onUndo || onRedo || onApproveVersion || onSaveProject) && (
        <View style={styles.versionStrip}>
          <View style={styles.undoRedoRow}>
            {onUndo ? (
              <TouchableOpacity
                style={[styles.verActionBtn, !canUndo && styles.verActionBtnDisabled]}
                onPress={onUndo}
                disabled={!canUndo}
                accessibilityLabel="Undo design edit"
              >
                <Ionicons name="arrow-undo" size={13} color={canUndo ? '#F8FAFC' : '#64748B'} />
                <Text style={[styles.verActionText, !canUndo && { color: '#64748B' }]}>
                  {isEn ? 'Undo' : 'पिछला (Undo)'}
                </Text>
              </TouchableOpacity>
            ) : null}
            {onRedo ? (
              <TouchableOpacity
                style={[styles.verActionBtn, !canRedo && styles.verActionBtnDisabled]}
                onPress={onRedo}
                disabled={!canRedo}
                accessibilityLabel="Redo design edit"
              >
                <Ionicons name="arrow-redo" size={13} color={canRedo ? '#F8FAFC' : '#64748B'} />
                <Text style={[styles.verActionText, !canRedo && { color: '#64748B' }]}>
                  {isEn ? 'Redo' : 'आगे (Redo)'}
                </Text>
              </TouchableOpacity>
            ) : null}
            {onApproveVersion ? (
              <TouchableOpacity
                style={[
                  styles.verActionBtn,
                  currentVersionObj && approvedVersionId === currentVersionObj.id && styles.verActionBtnApproved,
                ]}
                onPress={() => onApproveVersion(currentVersionObj?.id)}
              >
                <Ionicons name="checkmark-done" size={13} color="#34D399" />
                <Text style={[styles.verActionText, { color: '#6EE7B7' }]}>
                  {currentVersionObj && approvedVersionId === currentVersionObj.id
                    ? isEn ? 'Approved ✓' : 'पक्का (Approved ✓)'
                    : isEn ? 'Approve' : 'डिज़ाइन पसंद करें'}
                </Text>
              </TouchableOpacity>
            ) : null}
            {onSaveProject ? (
              <TouchableOpacity style={styles.verActionBtn} onPress={onSaveProject}>
                <Ionicons name="bookmark-outline" size={13} color="#FDE68A" />
                <Text style={[styles.verActionText, { color: '#FDE68A' }]}>{isEn ? 'Save' : 'सेव'}</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {designVersions.length > 0 && onSelectVersion ? (
            <View style={styles.versionPillsRow}>
              {designVersions.map((ver, vIdx) => {
                const isActiveVer = vIdx === currentVersionIdx;
                const isAppr = approvedVersionId === ver.id;
                return (
                  <TouchableOpacity
                    key={ver.id}
                    style={[styles.versionChip, isActiveVer && styles.versionChipActive]}
                    onPress={() => onSelectVersion(vIdx)}
                  >
                    <Text style={[styles.versionChipText, isActiveVer && styles.versionChipTextActive]}>
                      {ver.label}{isAppr ? ' ★' : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
        </View>
      )}

      {/* Primary Action Bar */}
      {!isImgLoading && (
        <View style={styles.bottomActionStrip}>
          <TouchableOpacity
            style={styles.downloadPrimaryBtn}
            onPress={handleDownloadDesign}
            disabled={isDownloading || !activeImageUri}
            activeOpacity={0.88}
          >
            <Ionicons name="cloud-download-outline" size={14} color="#0F172A" />
            <Text style={styles.downloadPrimaryText}>
              {isDownloading
                ? isEn ? 'Saving...' : 'सेव हो रहा...'
                : isEn ? 'Download' : 'डाउनलोड'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.zoomSecondaryBtn}
            onPress={() => {
              setZoomScale(1);
              setPanOffset({ x: 0, y: 0 });
              setIsFullscreenOpen(true);
            }}
            activeOpacity={0.88}
          >
            <Ionicons name="scan-outline" size={14} color="#FDE68A" />
            <Text style={styles.zoomSecondaryText}>
              {isEn ? 'Full View / Zoom' : 'बड़ा / ज़ूम'}
            </Text>
          </TouchableOpacity>

          {onRegenerateAngle ? (
            <TouchableOpacity style={styles.zoomSecondaryBtn} onPress={onRegenerateAngle} activeOpacity={0.88}>
              <Ionicons name="refresh" size={14} color="#E2E8F0" />
              <Text style={[styles.zoomSecondaryText, { color: '#E2E8F0' }]}>
                {isEn ? 'New Look' : 'नया लुक'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      {/* Fullscreen Zoom & Pan Lightbox */}
      <Modal
        visible={isFullscreenOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsFullscreenOpen(false)}
      >
        <View style={styles.lightboxBackdrop}>
          <View style={styles.lightboxHeader}>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <TouchableOpacity
                style={[styles.lightboxTab, viewMode === 'after' && styles.lightboxTabActive]}
                onPress={() => setViewMode('after')}
              >
                <Text style={[styles.lightboxTabText, viewMode === 'after' && { color: '#0F172A' }]}>
                  ✨ {isEn ? 'Edited' : 'नया डिज़ाइन'}
                </Text>
              </TouchableOpacity>
              {safeUserPhotoUri ? (
                <TouchableOpacity
                  style={[styles.lightboxTab, viewMode === 'before' && styles.lightboxTabActive]}
                  onPress={() => setViewMode('before')}
                >
                  <Text style={[styles.lightboxTabText, viewMode === 'before' && { color: '#0F172A' }]}>
                    📷 {isEn ? 'Original' : 'असली फोटो'}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={styles.lightboxTab}
                onPress={() => {
                  const nextZ = Math.max(1, Number((zoomScale - 0.5).toFixed(1)));
                  setZoomScale(nextZ);
                  if (nextZ === 1) setPanOffset({ x: 0, y: 0 });
                }}
              >
                <Text style={styles.lightboxTabText}>－</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.lightboxTab}
                onPress={() => setZoomScale((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
              >
                <Text style={styles.lightboxTabText}>＋ ({zoomScale}x)</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TouchableOpacity style={styles.lightboxSaveBtn} onPress={handleDownloadDesign}>
                <Ionicons name="download-outline" size={16} color="#0F172A" />
                <Text style={{ color: '#0F172A', fontSize: 12, fontWeight: '900' }}>
                  {isEn ? 'Download' : 'डाउनलोड'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.lightboxCloseBtn} onPress={() => setIsFullscreenOpen(false)}>
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          <View
            style={styles.lightboxImageWrap}
            onStartShouldSetResponder={() => zoomScale > 1}
            onMoveShouldSetResponder={() => zoomScale > 1}
            onResponderGrant={(e: any) =>
              setDragOrigin({
                px: Number(e?.nativeEvent?.pageX || 0),
                py: Number(e?.nativeEvent?.pageY || 0),
                bx: panOffset.x,
                by: panOffset.y,
              })
            }
            onResponderMove={(e: any) =>
              setPanOffset({
                x: Math.max(-240, Math.min(240, dragOrigin.bx + (Number(e?.nativeEvent?.pageX || 0) - dragOrigin.px))),
                y: Math.max(-200, Math.min(200, dragOrigin.by + (Number(e?.nativeEvent?.pageY || 0) - dragOrigin.py))),
              })
            }
          >
            {activeImageUri ? (
              <Image
                source={{ uri: activeImageUri }}
                style={[
                  styles.lightboxImage,
                  {
                    transform: [
                      { translateX: panOffset.x },
                      { translateY: panOffset.y },
                      { scale: zoomScale },
                    ],
                  },
                ]}
                resizeMode="contain"
              />
            ) : null}
          </View>

          <View style={styles.lightboxFooter}>
            <Text style={styles.captionTitle}>
              📐 {visualPlan.title} • {visualPlan.dimensionsLabel} ({isEn ? 'Drag to pan when zoomed' : 'ज़ूम करने पर फोटो खिसकाकर देखें'})
            </Text>
            <Text style={styles.captionSub}>{visualPlan.finishLabel}</Text>
          </View>
        </View>
      </Modal>

      {/* Customer Design Satisfaction Strip */}
      {!isImgLoading && onFeedback ? (
        <View style={{ paddingHorizontal: 10, paddingVertical: 8, backgroundColor: '#020617', borderTopWidth: 1, borderTopColor: '#1E293B' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <Text style={{ color: '#94A3B8', fontSize: 10.5, fontWeight: '700' }}>
              {isEn ? 'How does this look?' : 'क्या यह डिज़ाइन सही है?'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                onPress={() => {
                  setShowChangeOptions(false);
                  onFeedback('like');
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: userFeedback === 'like' ? '#065F46' : '#1E293B',
                  borderWidth: 1,
                  borderColor: userFeedback === 'like' ? '#10B981' : '#334155',
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 12,
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' }}>👍 {isEn ? 'Like' : 'पसंद आया'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setShowChangeOptions((v) => !v);
                  onFeedback('dislike');
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: showChangeOptions ? '#78350F' : '#1E293B',
                  borderWidth: 1,
                  borderColor: showChangeOptions ? '#F59E0B' : '#334155',
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 12,
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' }}>🎨 {isEn ? 'Adjust' : 'बदलाव'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {showChangeOptions && onQuickChangeStyle ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {[
                {
                  label: isEn ? '🌿 Sage-Green Doors' : '🌿 सेज-ग्रीन पल्ले (सिर्फ रंग)',
                  cmd: isEn ? 'Make the cabinet doors sage green only' : 'केवल दरवाजों/पल्लों का रंग सेज-ग्रीन कर दो (बाकी डिज़ाइन वही रखो)',
                },
                {
                  label: isEn ? '🪵 Walnut Finish' : '🪵 डार्क वॉलनट लुक',
                  cmd: isEn ? 'Change finish color to dark walnut wood only' : 'केवल लकड़ी का रंग डार्क वॉलनट कर दो',
                },
                {
                  label: isEn ? '✨ Bright & Simple' : '✨ सिंपल और ब्राइट लुक',
                  cmd: isEn ? 'Keep geometry intact with bright minimal cream finish' : 'डिज़ाइन वही रखकर साफ क्रीम फिनिश दिखाओ',
                },
              ].map((opt, oIdx) => (
                <TouchableOpacity
                  key={oIdx}
                  onPress={() => {
                    setShowChangeOptions(false);
                    onQuickChangeStyle(opt.cmd);
                  }}
                  style={{
                    backgroundColor: '#1E293B',
                    borderWidth: 1,
                    borderColor: '#475569',
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                    borderRadius: 8,
                  }}
                >
                  <Text style={{ color: '#FDE68A', fontSize: 10, fontWeight: '700' }}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
    marginTop: 10,
    marginBottom: 6,
  },
  topHeaderBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 6,
    backgroundColor: '#0F172A',
  },
  kindBadge: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  kindBadgeText: {
    color: '#FDE68A',
    fontSize: 10,
    fontWeight: '900',
  },
  engineChip: {
    backgroundColor: 'rgba(6, 78, 59, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.4)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    maxWidth: '100%',
  },
  engineChipText: {
    color: '#6EE7B7',
    fontSize: 9.5,
    fontWeight: '800',
  },
  topToggleBar: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    padding: 4,
    gap: 4,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: 8,
  },
  toggleBtnActive: {
    backgroundColor: '#F59E0B',
  },
  toggleText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  toggleTextActive: {
    color: '#0F172A',
    fontWeight: '900',
  },
  stageContainer: {
    width: '100%',
    position: 'relative',
    backgroundColor: '#020617',
    alignItems: 'center',
    justifyContent: 'center',
  },
  realPhoto: {
    width: '100%',
    height: '100%',
  },
  emptyStageBox: {
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyStageText: {
    color: '#94A3B8',
    fontSize: 11.5,
    textAlign: 'center',
  },
  schematicBox: {
    width: '100%',
    height: '100%',
    padding: 12,
    justifyContent: 'space-between',
    backgroundColor: '#0B1325',
  },
  schematicTag: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '800',
  },
  schematicRoom: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    marginVertical: 10,
  },
  schematicZone: {
    flex: 1,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#475569',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    backgroundColor: '#111C35',
  },
  schematicZoneActive: {
    borderStyle: 'solid',
    borderColor: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
  },
  schematicZoneText: {
    color: '#E2E8F0',
    fontSize: 10.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  schematicDim: {
    color: '#FDE68A',
    fontSize: 10.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  sliderHandleBadge: {
    position: 'absolute',
    top: '44%',
    marginLeft: -32,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  sliderHandleText: {
    color: '#0F172A',
    fontSize: 10,
    fontWeight: '900',
  },
  sliderControlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#1E293B',
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  sliderStepBtn: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  sliderStepText: {
    color: '#FDE68A',
    fontSize: 10,
    fontWeight: '800',
  },
  sliderCompareInfo: {
    color: '#E2E8F0',
    fontSize: 10.5,
    fontWeight: '700',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 10,
    zIndex: 8,
  },
  loadingRenderText: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorBannerOutside: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1E1B18',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#D97706',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  errorBannerText: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 15,
  },
  retryEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryEditText: {
    color: '#0F172A',
    fontSize: 11,
    fontWeight: '900',
  },
  captionFooterOutside: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  captionTitle: {
    color: '#F8FAFC',
    fontSize: 11.5,
    fontWeight: '800',
  },
  captionSub: {
    color: '#94A3B8',
    fontSize: 10.5,
    marginTop: 2,
    lineHeight: 15,
  },
  zoneMetaText: {
    color: '#6EE7B7',
    fontSize: 10,
    marginTop: 4,
    fontWeight: '700',
  },
  versionStrip: {
    backgroundColor: '#0B1325',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    gap: 6,
  },
  undoRedoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  verActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  verActionBtnDisabled: {
    opacity: 0.45,
  },
  verActionBtnApproved: {
    backgroundColor: 'rgba(6, 95, 70, 0.5)',
    borderColor: '#10B981',
  },
  verActionText: {
    color: '#F8FAFC',
    fontSize: 10.5,
    fontWeight: '800',
  },
  versionPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  versionChip: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  versionChipActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  versionChipText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '700',
  },
  versionChipTextActive: {
    color: '#0F172A',
    fontWeight: '900',
  },
  bottomActionStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#0B1325',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  downloadPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#34D399',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  downloadPrimaryText: {
    color: '#0F172A',
    fontSize: 11.5,
    fontWeight: '900',
  },
  zoomSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  zoomSecondaryText: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '800',
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.96)',
    justifyContent: 'space-between',
    paddingTop: 18,
    paddingBottom: 20,
    paddingHorizontal: 14,
  },
  lightboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  lightboxTab: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  lightboxTabActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  lightboxTabText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '800',
  },
  lightboxSaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#34D399',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  lightboxCloseBtn: {
    backgroundColor: '#334155',
    padding: 7,
    borderRadius: 18,
  },
  lightboxImageWrap: {
    flex: 1,
    marginVertical: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#020617',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightboxImage: {
    width: '100%',
    height: '100%',
  },
  lightboxFooter: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
});
