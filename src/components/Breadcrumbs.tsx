'use client';

import SiteLink from './SiteLink';
import { Breadcrumbs as MantineBreadcrumbs, Anchor, Text, Container, Box } from '@mantine/core';
import { IconChevronRight, IconHome } from '@tabler/icons-react';
import tools from './StudentTools.module.css';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  showHome?: boolean;
}

export default function Breadcrumbs({ items, showHome = true }: BreadcrumbsProps) {
  const allItems: BreadcrumbItem[] = showHome
    ? [{ label: 'Home', href: '/' }, ...items]
    : items;

  return (
    <Box className={tools.trail}>
      <Container size="xl" className={tools.frame}>
        <MantineBreadcrumbs
          role="navigation"
          aria-label="Breadcrumb"
          separator={
            <IconChevronRight
              size={14}
              color="var(--st-muted)"
              aria-hidden
            />
          }
        >
          {allItems.map((item, index) => {
            const isLast = index === allItems.length - 1;
            const isHome = index === 0 && showHome;

            if (isLast) {
              return (
                <Text
                  key={item.label}
                  size="sm"
                  aria-current="page"
                  c="var(--st-ink)"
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
                size="sm"
                c="var(--st-link)"
                style={{ display: 'flex', alignItems: 'center', gap: 4 }}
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
