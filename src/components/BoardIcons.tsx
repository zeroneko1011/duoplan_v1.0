import {
  Cake,
  Calendar,
  Cloud,
  Coffee,
  Compass,
  Feather,
  Film,
  Heart,
  Moon,
  Music,
  Plane,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Utensils,
} from 'lucide-react';
import type {
  AvatarSymbolKey,
  Category,
  EventIconKey,
} from '../types/board';

const LEGACY_EVENT_EMOJI_MAP: Record<string, EventIconKey> = {
  '📅': 'calendar',
  '💕': 'heart',
  '🎂': 'cake',
  '✈️': 'plane',
  '🍽️': 'utensils',
  '🍽': 'utensils',
  '🎬': 'film',
  '🎡': 'compass',
  '❄️': 'snowflake',
  '❄': 'snowflake',
};

const LEGACY_AVATAR_EMOJI_MAP: Record<string, AvatarSymbolKey> = {
  '❄️': 'snowflake',
  '❄': 'snowflake',
  '🦊': 'sparkles',
  '🐱': 'moon',
  '🐶': 'sun',
  '🐰': 'cloud',
  '🐻': 'coffee',
  '🐧': 'feather',
  '🌸': 'heart',
  '🫧': 'music',
  '⭐': 'star',
};

export function normalizeEventIconKey(value: string): EventIconKey {
  const mapped = LEGACY_EVENT_EMOJI_MAP[value] ?? value;
  switch (mapped) {
    case 'calendar':
    case 'heart':
    case 'cake':
    case 'plane':
    case 'utensils':
    case 'film':
    case 'compass':
    case 'snowflake':
      return mapped;
    default:
      return 'calendar';
  }
}

export function normalizeAvatarSymbolKey(value: string): AvatarSymbolKey {
  const mapped = LEGACY_AVATAR_EMOJI_MAP[value] ?? value;
  switch (mapped) {
    case 'snowflake':
    case 'sparkles':
    case 'moon':
    case 'sun':
    case 'cloud':
    case 'heart':
    case 'star':
    case 'coffee':
    case 'music':
    case 'feather':
      return mapped;
    default:
      return 'snowflake';
  }
}

export function CategoryIcon({
  category,
  className = 'w-3.5 h-3.5',
}: {
  category: Category;
  className?: string;
}) {
  switch (category) {
    case 'eat':
      return <Utensils className={className} strokeWidth={1.75} />;
    case 'go':
      return <Compass className={className} strokeWidth={1.75} />;
    case 'watch':
      return <Film className={className} strokeWidth={1.75} />;
    case 'buy':
      return <ShoppingBag className={className} strokeWidth={1.75} />;
  }
}

export function EventIcon({
  iconKey,
  className = 'w-4 h-4',
}: {
  iconKey: string;
  className?: string;
}) {
  const key = normalizeEventIconKey(iconKey);
  switch (key) {
    case 'calendar':
      return <Calendar className={className} strokeWidth={1.75} />;
    case 'heart':
      return <Heart className={className} strokeWidth={1.75} />;
    case 'cake':
      return <Cake className={className} strokeWidth={1.75} />;
    case 'plane':
      return <Plane className={className} strokeWidth={1.75} />;
    case 'utensils':
      return <Utensils className={className} strokeWidth={1.75} />;
    case 'film':
      return <Film className={className} strokeWidth={1.75} />;
    case 'compass':
      return <Compass className={className} strokeWidth={1.75} />;
    case 'snowflake':
      return <Snowflake className={className} strokeWidth={1.75} />;
  }
}

export function AvatarSymbolIcon({
  symbolKey,
  className = 'w-5 h-5',
}: {
  symbolKey: string;
  className?: string;
}) {
  const key = normalizeAvatarSymbolKey(symbolKey);
  switch (key) {
    case 'snowflake':
      return <Snowflake className={className} strokeWidth={1.75} />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={1.75} />;
    case 'moon':
      return <Moon className={className} strokeWidth={1.75} />;
    case 'sun':
      return <Sun className={className} strokeWidth={1.75} />;
    case 'cloud':
      return <Cloud className={className} strokeWidth={1.75} />;
    case 'heart':
      return <Heart className={className} strokeWidth={1.75} />;
    case 'star':
      return <Star className={className} strokeWidth={1.75} />;
    case 'coffee':
      return <Coffee className={className} strokeWidth={1.75} />;
    case 'music':
      return <Music className={className} strokeWidth={1.75} />;
    case 'feather':
      return <Feather className={className} strokeWidth={1.75} />;
  }
}

export function GeminiSparkIcon({
  className = 'w-4 h-4',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="geminiSparkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4AA3C2" />
          <stop offset="55%" stopColor="#5D8CE0" />
          <stop offset="100%" stopColor="#9A7CE8" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5C12.9 7.8 16.2 11.1 21.5 12C16.2 12.9 12.9 16.2 12 21.5C11.1 16.2 7.8 12.9 2.5 12C7.8 11.1 11.1 7.8 12 2.5Z"
        fill="url(#geminiSparkGrad)"
      />
    </svg>
  );
}
