'use client';

import SiteLink from './SiteLink';
import { useStudentResourcePage } from './studentResourceLinks';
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
  const studentResource = useStudentResourcePage();
  const allItems: BreadcrumbItem[] = showHome
    ? [{ label: 'Home', href: '/' }, ...items]
    : items;

  return (
    <Box
      className={studentResource ? tools.trail : undefined}
      py={studentResource ? 0 : 'sm'}
      style={
        studentResource
          ? undefined
          : { borderBottom: '1px solid var(--mantine-color-default-border)' }
      }
    >
      <Container size="xl" className={studentResource ? tools.frame : undefined}>
        <MantineBreadcrumbs
          role="navigation"
          aria-label="Breadcrumb"
          separator={
            <IconChevronRight
              size={14}
              color={studentResource ? 'var(--st-muted)' : 'var(--mantine-color-gray-5)'}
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
                  c={studentResource ? 'var(--st-ink)' : 'grayMatter'}
                  fw={studentResource ? 600 : 500}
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
                c={studentResource ? 'var(--st-link)' : 'boldBlue'}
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
