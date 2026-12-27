import {
  AudioLines, Camera, Cpu, GraduationCap, Laptop, Lightbulb,
  Package, Palette, Presentation, Video, Wrench,
} from 'lucide-react';

const icons = [
  [/photo|camera|dslr/i, Camera],
  [/video|film|cinema/i, Video],
  [/design|art|draw|tablet/i, Palette],
  [/presentation|projector|display/i, Presentation],
  [/audio|sound|record|mic/i, AudioLines],
  [/electronic|arduino|circuit|sensor|lab/i, Cpu],
  [/compute|laptop|pc/i, Laptop],
  [/light|studio/i, Lightbulb],
  [/tool|hardware|wrench/i, Wrench],
  [/faculty|academic/i, GraduationCap],
];

export default function CategoryIcon({ category, size = 16 }) {
  const Icon = icons.find(([pattern]) => pattern.test(category || ''))?.[1] || Package;
  return <Icon className="category-icon" size={size} aria-hidden="true" />;
}
