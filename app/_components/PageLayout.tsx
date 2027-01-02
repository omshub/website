import { Container } from '@mantine/core';
import type { ComponentProps, ReactNode } from 'react';
import PageIntro from './PageIntro';

type PageLayoutProps = Omit<ComponentProps<typeof PageIntro>, 'children'> & {
  size?: 'md' | 'lg' | 'xl';
  children: ReactNode;
};

export default function PageLayout({
  size = 'lg',
  children,
  ...intro
}: PageLayoutProps) {
  return (
    <>
      <PageIntro {...intro} />
      <Container size={size} py='xl' className='print:max-w-none print:p-0'>
        {children}
      </Container>
    </>
  );
}
