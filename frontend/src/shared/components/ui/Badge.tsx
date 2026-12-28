import React from 'react';
import { STATUS_COLORS } from '@/shared/utils/constants';

export interface BadgeProps {
  color?: string;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ color = 'gray', children, className = '' }: BadgeProps) {
  const colorClass = STATUS_COLORS[color] || 'bg-gray-100 text-gray-600';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colorClass} ${className}`}
    >
      {children}
    </span>
  );
}

export default Badge;
