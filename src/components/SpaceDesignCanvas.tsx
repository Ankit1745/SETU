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
import { Ionicons } from '@expo/vector-icons';
import { ShowroomProjectType } from '../data/supplierShowroom';
import { showAppAlert } from '../utils/appAlert';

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
}

const FALLBACK_REAL_RENDERS: Record<string, string> = {
  bed: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=900&q=80',
  bedroom: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=900&q=80',
  kitchen: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=900&q=80',
  wardrobe: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=900&q=80',
  tv_unit_living: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=80',
  door_window: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=900&q=80',
  house: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=80',
  tiles_flooring: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80',
  false_ceiling: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=80',
  bathroom: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=900&q=80',
  painting: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=900&q=80',
  electrical: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=80',
  iron_gate: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80',
  custom: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=80',
  repair_fix: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=900&q=80',
};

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
}) => {
  const [viewMode, setViewMode] = useState<'after' | 'before'>('after');
  const [prevRenderedProp, setPrevRenderedProp] = useState<string | null | undefined>(renderedImageUri);
  const [loadedUri, setLoadedUri] = useState<string | null>(null);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const [renderRetryNonce, setRenderRetryNonce] = useState<number>(0);
  const [showChangeOptions, setShowChangeOptions] = useState<boolean>(false);
  const [isFullscreenOpen, setIsFullscreenOpen] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  if (renderedImageUri !== prevRenderedProp) {
    setPrevRenderedProp(renderedImageUri);
    if (renderedImageUri && viewMode === 'before') {
      setViewMode('after');
    }
  }

  const isEn = language === 'en';
  const retrySep = renderedImageUri?.includes('?') ? '&' : '?';
  const safeRenderedUri = isSafeMediaUri(renderedImageUri)
    ? renderedImageUri! +
      (renderRetryNonce > 0 && !renderedImageUri!.startsWith('data:')
        ? `${retrySep}retry=${renderRetryNonce}`
        : '')
    : null;
  const safeUserPhotoUri = isSafeMediaUri(userPhotoUri) ? userPhotoUri : undefined;

  const hasImgError = !!(safeRenderedUri && failedUri === safeRenderedUri);
  const isInPlaceDataImg = !!(safeRenderedUri && safeRenderedUri.startsWith('data:image/'));
  const isWatermarkSource = !!(safeRenderedUri && safeRenderedUri.toLowerCase().includes('pollinations.ai'));
  const isBusyFallback = inPhotoEditError === 'RENDER_BUSY_FALLBACK';
  const isImgLoading = !!(
    isEditingPhoto ||
    (safeRenderedUri &&
      viewMode === 'after' &&
      !hasImgError &&
      loadedUri !== safeRenderedUri)
  );

  // Never disguise the user's unedited raw messy photo as a finished "SETU Real Design"
  const fallbackPhoto = FALLBACK_REAL_RENDERS[visualPlan.designType] || FALLBACK_REAL_RENDERS.custom;
  const hasRealAiDesign = Boolean(safeRenderedUri && !hasImgError);
  const afterUri = hasRealAiDesign ? safeRenderedUri! : (safeUserPhotoUri && isEditingPhoto ? safeUserPhotoUri : fallbackPhoto);
  const activeImageUri = viewMode === 'before' && safeUserPhotoUri ? safeUserPhotoUri : afterUri;

  const handleDownloadDesign = async () => {
    const uriToSave = viewMode === 'before' && safeUserPhotoUri ? safeUserPhotoUri : afterUri;
    if (!uriToSave || isDownloading) return;
    setIsDownloading(true);
    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const cleanTitle = String(visualPlan?.title || 'SETU-Design')
          .replace(/[^a-zA-Z0-9\u0900-\u097F_-]+/g, '-')
          .slice(0, 32);
        const filename = `SETU-HD-${cleanTitle || 'Design'}.png`;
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
                canvas.height = imgEl.naturalHeight || 680;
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
          isEn ? 'Your HD SETU design image has been saved.' : 'आपकी साफ़ HD डिज़ाइन फोटो आपके डिवाइस में सेव हो गई है।'
        );
      } else {
        await Share.share({
          title: `SETU HD Design — ${visualPlan?.title || ''}`,
          url: uriToSave,
          message: `SETU HD Design (${visualPlan?.title || ''})${uriToSave.startsWith('http') ? `: ${uriToSave}` : ''}`,
        });
      }
    } catch {
      showAppAlert(
        isEn ? 'Save Option' : 'फोटो सेव विकल्प',
        isEn ? 'Tap Fullscreen or press and hold the photo to save.' : 'फ़ोटो को फुल-स्क्रीन खोलकर या दबाए रखकर सेव करें।'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Before / After Toggle */}
      <View style={styles.topToggleBar}>
        <TouchableOpacity
          style={[styles.toggleBtn, viewMode === 'after' && styles.toggleBtnActive]}
          onPress={() => setViewMode('after')}
          activeOpacity={0.85}
        >
          <Ionicons
            name="sparkles"
            size={13}
            color={viewMode === 'after' ? '#0F172A' : '#94A3B8'}
          />
          <Text style={[styles.toggleText, viewMode === 'after' && styles.toggleTextActive]}>
            {isEn ? 'SETU HD Design' : 'SETU साफ़ HD डिज़ाइन'}
          </Text>
        </TouchableOpacity>

        {safeUserPhotoUri ? (
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'before' && styles.toggleBtnActive]}
            onPress={() => setViewMode('before')}
            activeOpacity={0.85}
          >
            <Ionicons
              name="camera"
              size={13}
              color={viewMode === 'before' ? '#0F172A' : '#94A3B8'}
            />
            <Text style={[styles.toggleText, viewMode === 'before' && styles.toggleTextActive]}>
              {isEn ? 'Your Original Photo' : 'आपकी असली फोटो'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Pure Photorealistic Visual Frame */}
      <View style={styles.stageContainer}>
        <TouchableOpacity
          activeOpacity={0.95}
          style={{ width: '100%', height: '100%' }}
          onPress={() => setIsFullscreenOpen(true)}
        >
          <Image
            source={{ uri: activeImageUri }}
            style={[
              styles.realPhoto,
              viewMode === 'after' && isWatermarkSource && !isInPlaceDataImg && !hasImgError
                ? styles.cropWatermarkEdge
                : null,
            ]}
            resizeMode="cover"
            onLoad={() => {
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

        {hasImgError && !isEditingPhoto && viewMode === 'after' ? (
          <TouchableOpacity
            style={styles.retryRenderPill}
            onPress={() => {
              setFailedUri(null);
              setRenderRetryNonce((n) => n + 1);
            }}
            activeOpacity={0.85}
          >
            <Ionicons name="refresh" size={12} color="#0F172A" />
            <Text style={styles.retryRenderPillText}>
              {isEn ? 'Reload AI Render' : 'AI मॉडल पुनः लोड करें'}
            </Text>
          </TouchableOpacity>
        ) : null}

        {isImgLoading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#F59E0B" />
            <Text style={styles.loadingRenderText}>
              {isEditingPhoto
                ? isTextRender || !safeUserPhotoUri
                  ? isEn
                    ? 'Creating HD interior render from your selected raw materials (8-12s)...'
                    : 'आपके चुने हुए कच्चे माल से HD डिज़ाइन मॉडल तैयार हो रहा है (8-12s)...'
                  : isEn
                    ? 'Building your design right inside your photo (15-25s)...'
                    : 'आपके चुने हुए कच्चे माल से आपकी असली फोटो में मॉडल बन रहा है (15-25s)...'
                : isEn
                  ? 'Rendering photorealistic design...'
                  : 'SETU बिल्कुल असली मॉडल तैयार कर रहा है...'}
            </Text>
          </View>
        )}

        {!isImgLoading && isBusyFallback && !safeRenderedUri && viewMode === 'after' ? (
          <TouchableOpacity
            style={styles.retryRenderPill}
            onPress={onRegenerateAngle || onRetryInPhotoEdit}
            activeOpacity={0.88}
          >
            <Ionicons name="refresh" size={12} color="#0F172A" />
            <Text style={styles.retryRenderPillText}>
              {isEn ? 'Sample Preview • Tap to Render HD' : 'सैंपल प्रीव्यू • AI HD बनाने के लिए दबाएं'}
            </Text>
          </TouchableOpacity>
        ) : null}

        {!isImgLoading && inPhotoEditError && !isBusyFallback && !safeRenderedUri && viewMode === 'after' ? (
          <View style={styles.quotaBannerOverlay}>
            <Ionicons name="alert-circle" size={20} color="#FBBF24" />
            <Text style={styles.quotaBannerText}>
              {inPhotoEditError === 'QUOTA_EXCEEDED'
                ? isEn
                  ? 'Free GPU in-photo edit daily quota reached for this IP. Your original photo is preserved cleanly.'
                  : 'आज का फ़्री इन-फोटो 3D एडिटिंग GPU कोटा पूरा हो गया है — आपकी असली फोटो सुरक्षित रखी गई है।'
                : inPhotoEditError}
            </Text>
            {onRetryInPhotoEdit ? (
              <TouchableOpacity
                style={styles.retryEditBtn}
                onPress={onRetryInPhotoEdit}
                activeOpacity={0.85}
              >
                <Ionicons name="refresh" size={13} color="#0F172A" />
                <Text style={styles.retryEditText}>
                  {isEn ? 'Retry Photo Edit' : 'पुनः प्रयास करें'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {engineBadge && viewMode === 'after' && !isImgLoading ? (
          <View
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              backgroundColor: 'rgba(15, 23, 42, 0.85)',
              borderWidth: 1,
              borderColor: 'rgba(52, 211, 153, 0.45)',
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 12,
              zIndex: 9,
              maxWidth: '58%',
            }}
          >
            <Text style={{ color: '#6EE7B7', fontSize: 9.5, fontWeight: '800' }} numberOfLines={1}>
              ⚡ {engineBadge}
            </Text>
          </View>
        ) : null}

        {!isImgLoading && viewMode === 'after' ? (
          <View style={styles.topRightActionsRow}>
            <TouchableOpacity
              style={styles.iconActionBtn}
              onPress={() => setIsFullscreenOpen(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="expand-outline" size={13} color="#FFFFFF" />
              <Text style={styles.regenText}>{isEn ? 'Zoom' : 'बड़ा देखें'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.iconActionBtn, { backgroundColor: 'rgba(6, 95, 70, 0.92)', borderColor: '#34D399' }]}
              onPress={handleDownloadDesign}
              disabled={isDownloading}
              activeOpacity={0.85}
            >
              <Ionicons name={isDownloading ? 'hourglass-outline' : 'download-outline'} size={13} color="#FFFFFF" />
              <Text style={styles.regenText}>{isEn ? 'Save HD' : 'डाउनलोड'}</Text>
            </TouchableOpacity>
            {onRegenerateAngle ? (
              <TouchableOpacity
                style={styles.iconActionBtn}
                onPress={onRegenerateAngle}
                activeOpacity={0.85}
              >
                <Ionicons name="refresh" size={12} color="#FFFFFF" />
                <Text style={styles.regenText}>
                  {isEn ? 'Fresh Style' : 'नया लुक'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        <View style={styles.captionOverlay}>
          <Text style={styles.captionTitle} numberOfLines={1}>
            📐 {visualPlan.dimensionsLabel} • {visualPlan.finishLabel}
          </Text>
          {visualPlan.afterCaption ? (
            <Text style={styles.captionSub} numberOfLines={2}>
              {visualPlan.afterCaption}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Dedicated Action Bar for Download, Before/After Compare & Zoom */}
      {!isImgLoading && (
        <View style={styles.bottomActionStrip}>
          <TouchableOpacity
            style={styles.downloadPrimaryBtn}
            onPress={handleDownloadDesign}
            disabled={isDownloading}
            activeOpacity={0.88}
          >
            <Ionicons name="cloud-download-outline" size={14} color="#0F172A" />
            <Text style={styles.downloadPrimaryText}>
              {isDownloading
                ? isEn ? 'Saving...' : 'सेव हो रहा...'
                : isEn ? 'Download HD Design' : 'HD फोटो डाउनलोड करें'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.zoomSecondaryBtn}
            onPress={() => setIsFullscreenOpen(true)}
            activeOpacity={0.88}
          >
            <Ionicons name="scan-outline" size={14} color="#FDE68A" />
            <Text style={styles.zoomSecondaryText}>
              {isEn ? 'Full View' : 'पूरी स्क्रीन में देखें'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Fullscreen HD Lightbox Modal with Toggle & Download */}
      <Modal
        visible={isFullscreenOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsFullscreenOpen(false)}
      >
        <View style={styles.lightboxBackdrop}>
          <View style={styles.lightboxHeader}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[styles.lightboxTab, viewMode === 'after' && styles.lightboxTabActive]}
                onPress={() => setViewMode('after')}
              >
                <Text style={[styles.lightboxTabText, viewMode === 'after' && { color: '#0F172A' }]}>
                  ✨ {isEn ? 'HD Design' : 'नया HD डिज़ाइन'}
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
          <View style={styles.lightboxImageWrap}>
            <Image source={{ uri: activeImageUri }} style={styles.lightboxImage} resizeMode="contain" />
          </View>
          <View style={styles.lightboxFooter}>
            <Text style={styles.captionTitle}>
              📐 {visualPlan.title} • {visualPlan.dimensionsLabel}
            </Text>
            <Text style={styles.captionSub}>{visualPlan.finishLabel}</Text>
          </View>
        </View>
      </Modal>

      {/* Customer-First Listening & Self-Learning Feedback Bar */}
      {(onFeedback || onQuickChangeStyle) && !isImgLoading ? (
        <View
          style={{
            backgroundColor: '#0F172A',
            borderTopWidth: 1,
            borderTopColor: '#1E293B',
            paddingHorizontal: 10,
            paddingVertical: 8,
            gap: 6,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            <Text style={{ color: '#CBD5E1', fontSize: 10.5, fontWeight: '700' }}>
              {userFeedback === 'like'
                ? isEn ? '✓ Saved to your preferences!' : '✓ आपकी पसंद AI ने सीख ली है!'
                : isEn ? 'Like this look or want changes?' : 'क्या यह डिज़ाइन आपकी पसंद के अनुसार है?'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {onFeedback ? (
                <TouchableOpacity
                  onPress={() => {
                    setShowChangeOptions(false);
                    onFeedback('like');
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 9,
                    paddingVertical: 4.5,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: userFeedback === 'like' ? '#22C55E' : '#334155',
                    backgroundColor: userFeedback === 'like' ? '#064E3B' : '#1E293B',
                  }}
                  activeOpacity={0.85}
                >
                  <Ionicons name="thumbs-up" size={12} color={userFeedback === 'like' ? '#4ADE80' : '#CBD5E1'} />
                  <Text style={{ color: userFeedback === 'like' ? '#A7F3D0' : '#E2E8F0', fontSize: 10.5, fontWeight: '800' }}>
                    {isEn ? 'Love It' : 'पसंद आया'}
                  </Text>
                </TouchableOpacity>
              ) : null}
              {onFeedback || onQuickChangeStyle ? (
                <TouchableOpacity
                  onPress={() => {
                    setShowChangeOptions((v) => !v);
                    if (onFeedback && userFeedback !== 'dislike') onFeedback('dislike');
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 9,
                    paddingVertical: 4.5,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: showChangeOptions || userFeedback === 'dislike' ? '#F59E0B' : '#334155',
                    backgroundColor: showChangeOptions || userFeedback === 'dislike' ? '#451A03' : '#1E293B',
                  }}
                  activeOpacity={0.85}
                >
                  <Ionicons name="options" size={12} color={showChangeOptions ? '#FBBF24' : '#CBD5E1'} />
                  <Text style={{ color: showChangeOptions ? '#FDE68A' : '#E2E8F0', fontSize: 10.5, fontWeight: '800' }}>
                    {isEn ? 'Change Style' : 'बदलाव बताएं'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {showChangeOptions && onQuickChangeStyle ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
              {[
                { label: isEn ? '🎨 Lighter / White Color' : '🎨 हल्का / सफ़ेद रंग करें', cmd: 'मुझे डार्क रंग नहीं चाहिए — इसे हल्के सफ़ेद/क्रीम और नेचुरल टीक रंग में दिखाओ' },
                { label: isEn ? '✨ Simpler & Clean' : '✨ ज़्यादा सिंपल व क्लीन रखें', cmd: 'यह डिज़ाइन थोड़ा भारी लग रहा है — मुझे सिंपल, सादा और मिनिमल लुक चाहिए' },
                { label: isEn ? '💰 Lower Budget' : '💰 सस्ता / कम बजट में दिखाएं', cmd: 'मेरा बजट कम है — इस डिज़ाइन को सबसे किफ़ायती कच्चे माल और कम खर्च में बनाकर दिखाओ' },
                { label: isEn ? '💎 Royal / Modern' : '💎 थोड़ा और मॉडर्न / लक्ज़री', cmd: 'इसे थोड़ा और मॉडर्न, लग्ज़री और वार्म LED लाइटिंग के साथ दिखाओ' },
              ].map((opt, idx) => (
                <TouchableOpacity
                  key={idx}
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
                  activeOpacity={0.85}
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
    gap: 5,
    paddingVertical: 7,
    borderRadius: 8,
  },
  toggleBtnActive: {
    backgroundColor: '#F59E0B',
  },
  toggleText: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '700',
  },
  toggleTextActive: {
    color: '#0F172A',
    fontWeight: '900',
  },
  stageContainer: {
    width: '100%',
    height: 310,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#020617',
  },
  realPhoto: {
    width: '100%',
    height: '100%',
  },
  cropWatermarkEdge: {
    height: '112%',
    marginTop: '-2%',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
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
  regenBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
    zIndex: 9,
  },
  regenText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  captionOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.88)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    zIndex: 10,
  },
  captionTitle: {
    color: '#FBBF24',
    fontSize: 11,
    fontWeight: '900',
  },
  captionSub: {
    color: '#E2E8F0',
    fontSize: 10,
    marginTop: 2,
    fontWeight: '600',
  },
  quotaBannerOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    gap: 8,
    zIndex: 11,
  },
  quotaBannerText: {
    color: '#FDE68A',
    fontSize: 11.5,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 16,
  },
  retryEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  retryEditText: {
    color: '#0F172A',
    fontSize: 11.5,
    fontWeight: '900',
  },
  retryRenderPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    zIndex: 9,
  },
  retryRenderPillText: {
    color: '#0F172A',
    fontSize: 10.5,
    fontWeight: '900',
  },
  topRightActionsRow: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 9,
  },
  iconActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
  },
  bottomActionStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#0B1325',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  downloadPrimaryBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#34D399',
    paddingVertical: 8,
    paddingHorizontal: 10,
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
    gap: 5,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    paddingVertical: 8,
    paddingHorizontal: 10,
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
    paddingHorizontal: 12,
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
