'use client';

import SiteLink from './SiteLink';
import {
  Breadcrumbs as MantineBreadcrumbs,
  Anchor,
  Text,
  Container,
  Box,
} from '@mantine/core';
import { IconChevronRight, IconHome } from '@tabler/icons-react';
import { studentTools as tools } from '@/components/studentTools';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  showHome?: boolean;
}

export default function Breadcrumbs({
  items,
  showHome = true,
}: BreadcrumbsProps) {
  const allItems: BreadcrumbItem[] = showHome
    ? [{ label: 'Home', href: '/' }, ...items]
    : items;

  return (
    <Box
      className={`${tools.scope} print:in-[body:has(main[data-student-resource])]:hidden`}
    >
      <Container size='xl' className={tools.frame}>
        <MantineBreadcrumbs
          role='navigation'
          aria-label='Breadcrumb'
          separator={
            <IconChevronRight size={14} className='text-st-muted' aria-hidden />
          }
        >
          {allItems.map((item, index) => {
            const isLast = index === allItems.length - 1;
            const isHome = index === 0 && showHome;

            if (isLast) {
              return (
                <Text
                  key={item.label}
                  size='sm'
                  aria-current='page'
                  className='text-st-ink'
                  fw={600}
                >
                  {item.label}
                </Text>
              );
            }

            return (
              <Anchor
                key={item.label}
                component={SiteLink}
                href={item.href || '/'}
                size='sm'
                className='inline-flex min-h-11 items-center gap-1 text-st-link! underline-offset-[0.2em]'
              >
                {isHome && <IconHome size={14} aria-hidden />}
                {item.label}
              </Anchor>
            );
          })}
        </MantineBreadcrumbs>
      </Container>
    </Box>
  );
}
