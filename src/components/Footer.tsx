'use client';

import SiteLink from './SiteLink';
import {
  Container,
  Group,
  Stack,
  Text,
  Anchor,
  Divider,
  Box,
  ActionIcon,
  Button,
  Menu,
  SimpleGrid,
  ThemeIcon,
} from '@mantine/core';
import {
  IconBrandGithub,
  IconChevronDown,
  IconBug,
  IconSparkles,
  IconTable,
  IconFlag,
  IconBrandDiscord,
  IconBrandReddit,
  IconBrandSlack,
  IconMail,
  IconBook,
  IconHeart,
  IconExternalLink,
} from '@tabler/icons-react';
import { SOCIAL_LINKS } from '@/lib/socialLinks';
import { GT_COLORS } from '@/lib/theme';
import {
  studentResourceLinks,
  useStudentResourcePage,
} from './studentResourceLinks';
import { studentTools as tools } from '@/components/studentTools';

interface NavLink {
  label: string;
  href: string;
  external?: boolean;
}

interface NavSection {
  title: string;
  links: NavLink[];
}

const localSections: NavSection[] = [
  {
    title: 'Courses',
    links: [
      { label: 'All Courses', href: '/' },
      { label: 'Course Schedule', href: '/schedule' },
      { label: 'Recent Reviews', href: '/recents' },
    ],
  },
  {
    title: 'Resources',
    links: [
      ...studentResourceLinks,
      { label: 'About OMSHub', href: '/about' },
      { label: 'Privacy Policy', href: '/privacy' },
    ],
  },
];

const navLinks: NavSection[] = [
  ...localSections,
  {
    title: 'Community',
    links: [
      { label: 'GitHub', href: SOCIAL_LINKS.github, external: true },
      { label: 'Discord', href: SOCIAL_LINKS.discord, external: true },
      { label: 'Reddit', href: SOCIAL_LINKS.reddit, external: true },
      { label: 'Slack', href: SOCIAL_LINKS.slack, external: true },
    ],
  },
];

const socialLinks = [
  { icon: IconBrandGithub, href: SOCIAL_LINKS.github, label: 'GitHub' },
  { icon: IconBrandDiscord, href: SOCIAL_LINKS.discord, label: 'Discord' },
  { icon: IconBrandSlack, href: SOCIAL_LINKS.slack, label: 'Slack' },
  { icon: IconBrandReddit, href: SOCIAL_LINKS.reddit, label: 'Reddit' },
  { icon: IconMail, href: SOCIAL_LINKS.email, label: 'Email' },
];

const githubActions = [
  { label: 'View Repository', icon: IconExternalLink, path: '' },
  {
    label: 'Report a Bug',
    icon: IconBug,
    path: 'issues/new?template=bug_report.yml',
  },
  {
    label: 'Request a Feature',
    icon: IconSparkles,
    path: 'issues/new?template=feature_request.yml',
  },
  {
    label: 'Report Course Data Issue',
    icon: IconTable,
    path: 'issues/new?template=course_data.yml',
  },
  {
    label: 'Flag Inappropriate Review',
    icon: IconFlag,
    path: 'issues/new?template=flag_review.yml',
  },
];

function GitHubMenu() {
  return (
    <Menu shadow='md' width={260} position='top' radius='md'>
      <Menu.Target>
        <Button
          variant='outline'
          color='white'
          h={44}
          rightSection={<IconChevronDown size={16} aria-hidden />}
        >
          GitHub &amp; reports
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {githubActions.map(({ label, icon: Icon, path }) => (
          <Menu.Item
            key={label}
            component='a'
            href={`https://github.com/omshub/website/${path}`}
            target='_blank'
            rel='noopener noreferrer'
            leftSection={<Icon size={16} aria-hidden />}
            mih={44}
          >
            {label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}

export default function Footer() {
  const localOnly = useStudentResourcePage();
  const currentYear = new Date().getFullYear();

  return (
    <Box
      component='footer'
      className='border-0 border-t-4 border-solid border-(--mantine-color-techGold-5) bg-(--mantine-color-navy-5) print:in-[body:has(main[data-student-resource])]:hidden'
    >
      <Container
        size='xl'
        className={
          localOnly
            ? `${tools.frame} [&_:focus-visible]:outline-3 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-[#ffd676]`
            : undefined
        }
        py='xl'
      >
        {/* Main Footer Content */}
        <SimpleGrid
          cols={{ base: 1, sm: 2, md: localOnly ? 3 : 4 }}
          spacing='xl'
          mb='xl'
        >
          {/* Brand Section */}
          <Stack gap='md'>
            <Group gap='xs'>
              {localOnly ? (
                <IconBook size={28} color='#d8b975' aria-hidden />
              ) : (
                <ThemeIcon
                  size={40}
                  radius='md'
                  variant='gradient'
                  gradient={{
                    from: GT_COLORS.techGold,
                    to: GT_COLORS.buzzGold,
                  }}
                >
                  <IconBook size={22} color={GT_COLORS.navy} />
                </ThemeIcon>
              )}
              <Text size='xl' fw={700} c='white'>
                <span className='text-(--mantine-color-techGold-5)'>OMS</span>
                Hub
              </Text>
            </Group>
            <Text size='sm' className='max-w-70 text-white/70 leading-[1.6]'>
              Community-driven course reviews for Georgia Tech's Online Master's
              programs. Helping students make informed decisions since 2022.
            </Text>
            {/* Social Icons */}
            {!localOnly && (
              <Group gap='xs' mt='xs'>
                {socialLinks.map((social) => (
                  <ActionIcon
                    key={social.label}
                    component='a'
                    href={social.href}
                    target='_blank'
                    rel='noopener noreferrer'
                    variant='subtle'
                    size='lg'
                    radius='md'
                    aria-label={social.label}
                    className='text-white/60 hover:bg-white/10 hover:text-(--mantine-color-techGold-5)'
                  >
                    <social.icon size={20} stroke={1.5} />
                  </ActionIcon>
                ))}
              </Group>
            )}
            {!localOnly && <GitHubMenu />}
          </Stack>

          {/* Navigation Sections */}
          {(localOnly ? localSections : navLinks).map((section) => (
            <Stack key={section.title} gap='xs'>
              <Text fw={600} c='white' size='sm'>
                {section.title}
              </Text>
              {section.links.map(({ label, href, external }) => (
                <Anchor<'a' | typeof SiteLink>
                  key={label}
                  component={external ? 'a' : SiteLink}
                  href={href}
                  target={external ? '_blank' : undefined}
                  rel={external ? 'noopener noreferrer' : undefined}
                  size='sm'
                  className={`inline-flex items-center gap-1 py-1 text-white/80! transition-colors duration-200 ${localOnly ? 'min-h-11' : 'min-h-6'}`}
                >
                  {label}
                  {external && (
                    <IconExternalLink
                      size={12}
                      className='text-white/40'
                      aria-hidden
                    />
                  )}
                </Anchor>
              ))}
            </Stack>
          ))}
        </SimpleGrid>

        <Divider color={`${GT_COLORS.techGold}30`} mb='md' />

        {/* Bottom Bar */}
        <Group justify='space-between' align='center' wrap='wrap' gap='sm'>
          <Text size='xs' className='text-white/70'>
            &copy; {currentYear} OMSHub. Not affiliated with Georgia Tech.
          </Text>
          <Group gap={4}>
            <Text size='xs' className='text-white/70'>
              Made with
            </Text>
            <IconHeart
              size={14}
              color={GT_COLORS.techGold}
              fill={GT_COLORS.techGold}
            />
            <Text size='xs' className='text-white/70'>
              by the OMSCS community
            </Text>
          </Group>
        </Group>
      </Container>
    </Box>
  );
}
