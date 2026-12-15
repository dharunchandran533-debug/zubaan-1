import { motion } from 'motion/react';

interface AnimatedCheckmarkProps {
  size?: number;
  tone?: 'emerald' | 'amber' | 'white';
  className?: string;
}

export function AnimatedCheckmark({
  size = 22,
  tone = 'emerald',
  className = '',
}: AnimatedCheckmarkProps) {
  const strokeColor =
    tone === 'white'
      ? '#FFFFFF'
      : tone === 'amber'
      ? '#B45309'
      : '#047857';
  const bgClass =
    tone === 'white'
      ? 'bg-emerald-600'
      : tone === 'amber'
      ? 'bg-amber-100'
      : 'bg-emerald-100';

  return (
    <motion.span
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 22 }}
      className={`inline-flex items-center justify-center rounded-full shrink-0 ${bgClass} ${className}`}
      style={{ width: size + 8, height: size + 8 }}
      aria-hidden="true"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={strokeColor}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <motion.path
          d="M5 13l4 4L19 7"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.36, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
    </motion.span>
  );
}
