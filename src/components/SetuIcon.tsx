import React from 'react';
import { Platform, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Compass,
  Box,
  Download,
  Eye,
  EyeOff,
  FileText,
  Hammer,
  Heart,
  Home,
  Layers,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Moon,
  Pause,
  Phone,
  Play,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Sun,
  Trash2,
  TrendingDown,
  TrendingUp,
  User,
  Video,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';

export type SetuIconName =
  | 'alert'
  | 'arrow-left'
  | 'arrow-right'
  | 'bell'
  | 'briefcase'
  | 'building'
  | 'calendar'
  | 'camera'
  | 'check'
  | 'check-circle'
  | 'chevron-down'
  | 'chevron-right'
  | 'chevron-up'
  | 'clock'
  | 'compass'
  | 'cube'
  | 'download'
  | 'eye'
  | 'eye-off'
  | 'file-text'
  | 'hammer'
  | 'heart'
  | 'home'
  | 'layers'
  | 'lock'
  | 'log-in'
  | 'log-out'
  | 'map-pin'
  | 'message'
  | 'mic'
  | 'mic-off'
  | 'moon'
  | 'pause'
  | 'phone'
  | 'play'
  | 'plus'
  | 'receipt'
  | 'refresh'
  | 'rotate'
  | 'search'
  | 'send'
  | 'shield-check'
  | 'cart'
  | 'sliders'
  | 'sparkles'
  | 'star'
  | 'store'
  | 'sun'
  | 'trash'
  | 'trending-down'
  | 'trending-up'
  | 'user'
  | 'video'
  | 'volume'
  | 'volume-x'
  | 'wrench'
  | 'x'
  | 'zap';

const WEB_ICONS: Record<SetuIconName, React.ComponentType<any>> = {
  alert: AlertTriangle,
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  bell: Bell,
  briefcase: Briefcase,
  building: Building2,
  calendar: Calendar,
  camera: Camera,
  check: Check,
  'check-circle': CheckCircle2,
  'chevron-down': ChevronDown,
  'chevron-right': ChevronRight,
  'chevron-up': ChevronUp,
  clock: Clock,
  compass: Compass,
  cube: Box,
  download: Download,
  eye: Eye,
  'eye-off': EyeOff,
  'file-text': FileText,
  hammer: Hammer,
  heart: Heart,
  home: Home,
  layers: Layers,
  lock: Lock,
  'log-in': LogIn,
  'log-out': LogOut,
  'map-pin': MapPin,
  message: MessageSquare,
  mic: Mic,
  'mic-off': MicOff,
  moon: Moon,
  pause: Pause,
  phone: Phone,
  play: Play,
  plus: Plus,
  receipt: Receipt,
  refresh: RefreshCw,
  rotate: RotateCcw,
  search: Search,
  send: Send,
  'shield-check': ShieldCheck,
  cart: ShoppingCart,
  sliders: SlidersHorizontal,
  sparkles: Sparkles,
  star: Star,
  store: Store,
  sun: Sun,
  trash: Trash2,
  'trending-down': TrendingDown,
  'trending-up': TrendingUp,
  user: User,
  video: Video,
  volume: Volume2,
  'volume-x': VolumeX,
  wrench: Wrench,
  x: X,
  zap: Zap,
};

const NATIVE_FEATHER_FALLBACK: Record<SetuIconName, string> = {
  alert: 'alert-triangle',
  'arrow-left': 'arrow-left',
  'arrow-right': 'arrow-right',
  bell: 'bell',
  briefcase: 'briefcase',
  building: 'layers',
  calendar: 'calendar',
  camera: 'camera',
  check: 'check',
  'check-circle': 'check-circle',
  'chevron-down': 'chevron-down',
  'chevron-right': 'chevron-right',
  'chevron-up': 'chevron-up',
  clock: 'clock',
  compass: 'compass',
  cube: 'box',
  download: 'download',
  eye: 'eye',
  'eye-off': 'eye-off',
  'file-text': 'file-text',
  hammer: 'tool',
  heart: 'heart',
  home: 'home',
  layers: 'layers',
  lock: 'lock',
  'log-in': 'log-in',
  'log-out': 'log-out',
  'map-pin': 'map-pin',
  message: 'message-square',
  mic: 'mic',
  'mic-off': 'mic-off',
  moon: 'moon',
  pause: 'pause',
  phone: 'phone',
  play: 'play',
  plus: 'plus',
  receipt: 'file-text',
  refresh: 'refresh-cw',
  rotate: 'rotate-ccw',
  search: 'search',
  send: 'send',
  'shield-check': 'shield',
  cart: 'shopping-cart',
  sliders: 'sliders',
  sparkles: 'star',
  star: 'star',
  store: 'shopping-bag',
  sun: 'sun',
  trash: 'trash-2',
  'trending-down': 'trending-down',
  'trending-up': 'trending-up',
  user: 'user',
  video: 'video',
  volume: 'volume-2',
  'volume-x': 'volume-x',
  wrench: 'tool',
  x: 'x',
  zap: 'zap',
};

interface SetuIconProps {
  name: SetuIconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  fill?: string;
  animated?: 'sparkle' | 'bolt' | 'pop' | 'theme';
}

export const SetuIcon: React.FC<SetuIconProps> = ({
  name,
  size = 18,
  color = '#0F172A',
  strokeWidth = 2,
  fill = 'none',
  animated,
}) => {
  if (Platform.OS === 'web') {
    const LucideComp = WEB_ICONS[name] || Sparkles;
    if (animated) {
      const animCss =
        animated === 'sparkle'
          ? 'setuSparkleFloat 2.8s ease-in-out infinite'
          : animated === 'bolt'
          ? 'setuBoltPulse 2.1s ease-in-out infinite'
          : animated === 'pop'
          ? 'setuPopIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) forwards'
          : undefined;
      return (
        <View
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            ...(animCss ? ({ animation: animCss } as any) : null),
            ...(animated === 'theme' ? ({ transition: 'transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)' } as any) : null),
          }}
        >
          <LucideComp size={size} color={color} strokeWidth={strokeWidth} fill={fill} />
        </View>
      );
    }
    return <LucideComp size={size} color={color} strokeWidth={strokeWidth} fill={fill} />;
  }
  const featherName = NATIVE_FEATHER_FALLBACK[name] || 'circle';
  const ionName = (
    featherName === 'check-circle' ? 'checkmark-circle-outline' :
    featherName === 'alert-triangle' ? 'warning-outline' :
    featherName === 'x' ? 'close' :
    featherName === 'search' ? 'search' :
    featherName === 'bell' ? 'notifications-outline' :
    featherName === 'map-pin' ? 'location-outline' :
    featherName === 'phone' ? 'call-outline' :
    featherName === 'user' ? 'person-outline' :
    featherName === 'shield' ? 'shield-checkmark-outline' :
    featherName === 'zap' ? 'flash-outline' :
    featherName === 'clock' ? 'time-outline' :
    featherName === 'camera' ? 'camera-outline' :
    featherName === 'video' ? 'videocam-outline' :
    featherName === 'mic' ? 'mic-outline' :
    featherName === 'star' ? 'star-outline' :
    featherName === 'home' ? 'home-outline' :
    featherName === 'settings' ? 'settings-outline' :
    'ellipse-outline'
  ) as any;
  return <Ionicons name={ionName} size={size} color={color} />;
};
