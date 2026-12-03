import {
  Flame,
  Smile,
  Heart,
  Ghost,
  Sparkles,
  Compass,
  Star,
  Cpu,
  Film,
  Clapperboard,
} from 'lucide-react';

const ICON_MAP = {
  Flame,
  Smile,
  Theater: Clapperboard,
  Heart,
  Ghost,
  Sparkles,
  Compass,
  Star,
  Cpu,
  Film,
  Clapperboard,
};

export function CategoryIcon({ name, className = 'h-5 w-5', style }) {
  const Icon = ICON_MAP[name] || Film;
  return <Icon className={className} style={style} />;
}
