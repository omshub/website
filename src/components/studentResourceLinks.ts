import { usePathname } from 'next/navigation';
import {
  IconCurrencyDollar,
  IconFileText,
  IconListCheck,
} from '@tabler/icons-react';

export const studentResourceLinks = [
  { label: 'Planner', href: '/planner', icon: IconListCheck },
  { label: 'Documents', href: '/documents', icon: IconFileText },
  { label: 'Costs', href: '/costs', icon: IconCurrencyDollar },
] as const;

export function useStudentResourcePage() {
  const pathname = usePathname();
  return studentResourceLinks.some(({ href }) => pathname === href);
}
