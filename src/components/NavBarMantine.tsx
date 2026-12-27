'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import SiteLink from './SiteLink';
import {
  Group,
  Button,
  Text,
  Box,
  Burger,
  Drawer,
  Stack,
  ActionIcon,
  useMantineColorScheme,
  Menu,
  Avatar,
  UnstyledButton,
  Container,
  Kbd,
  Divider,
  ThemeIcon,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { spotlight } from '@mantine/spotlight';
import {
  IconSun,
  IconMoon,
  IconDeviceDesktop,
  IconBrandGithub,
  IconChevronDown,
  IconLogout,
  IconFileText,
  IconSearch,
  IconBook,
  IconClock,
  IconCalendar,
  IconInfoCircle,
  IconUser,
  IconCheck,
  IconExternalLink,
  IconBug,
  IconSparkles,
  IconTable,
  IconFlag,
} from '@tabler/icons-react';
import { useAuth } from '@/context/AuthContext';
import { useMenu } from '@/context/MenuContext';
import { GT_COLORS } from '@/lib/theme';
import { studentResourceLinks, useStudentResourcePage } from './studentResourceLinks';

const navLinks = [
  { label: 'Recents', href: '/recents', icon: IconClock },
  { label: 'Schedule', href: '/schedule', icon: IconCalendar },
  ...studentResourceLinks,
  { label: 'About', href: '/about', icon: IconInfoCircle },
];

export function NavBarMantine() {
  const localOnly = useStudentResourcePage();
  const pathname = usePathname();
  const [drawerOpened, { toggle: toggleDrawer, close: closeDrawer }] = useDisclosure(false);
  const [mounted, setMounted] = useState(false);
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  // Get the current theme icon based on color scheme
  const getThemeIcon = () => {
    if (!mounted) return <IconSun size={18} />;
    if (colorScheme === 'auto') return <IconDeviceDesktop size={18} />;
    if (colorScheme === 'dark') return <IconMoon size={18} />;
    return <IconSun size={18} />;
  };

  // Prevent hydration mismatch by only rendering theme-dependent UI after mount
  useEffect(() => {
    setMounted(true);
  }, []);

  const authContext = useAuth();
  const user = authContext?.user;
  const loading = authContext?.loading;
  const logout = authContext?.logout;

  // Helper to get user display values from Supabase user metadata
  const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
  const photoURL = user?.user_metadata?.avatar_url || null;

  const { handleLoginOpen } = useMenu();

  return (
    <Box
      component="header"
      style={{
        backgroundColor: GT_COLORS.navy,
        borderBottom: `1px solid ${GT_COLORS.techGold}20`,
        position: 'sticky',
        top: 0,
        zIndex: 100,
      }}
    >
      <Container size={localOnly ? 1152 : 'xl'}>
        <Group h={64} justify="space-between" wrap="nowrap">
          {/* Logo and Nav Links */}
          <Group gap="lg" wrap="nowrap">
            <SiteLink href="/" style={{ textDecoration: 'none' }}>
              <Group gap="xs">
                <ThemeIcon
                  size={36}
                  radius="md"
                  variant="gradient"
                  gradient={{ from: GT_COLORS.techGold, to: GT_COLORS.buzzGold }}
                >
                  <IconBook size={20} color={GT_COLORS.navy} />
                </ThemeIcon>
                <Text size="xl" fw={700} c="white">
                  <Text component="span" style={{ color: GT_COLORS.techGold }} inherit>OMS</Text>Hub
                </Text>
              </Group>
            </SiteLink>

            {/* Desktop Navigation */}
            <Group gap={4} visibleFrom="lg" component="nav" aria-label="Main" wrap="nowrap">
              {navLinks.map((link) => (
                <Button
                  key={link.href}
                  component={SiteLink}
                  href={link.href}
                  aria-current={pathname === link.href ? 'page' : undefined}
                  variant="subtle"
                  size="sm"
                  h={44}
                  px="xs"
                  fw={600}
                  styles={{
                    root: {
                      color: 'rgba(255,255,255,0.85)',
                      boxShadow: pathname === link.href ? `inset 0 -3px ${GT_COLORS.techGold}` : undefined,
                      '&:hover': {
                        backgroundColor: 'rgba(255,255,255,0.1)',
                        color: 'white',
                      },
                    },
                  }}
                >
                  {link.label}
                </Button>
              ))}
            </Group>
          </Group>

          {/* Right Side Actions */}
          <Group gap="sm" visibleFrom="sm">
            {/* Search Button */}
            <Button
              variant="default"
              leftSection={<IconSearch size={14} />}
              rightSection={
                <Group gap={4}>
                  <Kbd size="xs" style={{ backgroundColor: 'rgba(255,255,255,0.15)', color: 'white', border: 'none' }}>⌘</Kbd>
                  <Kbd size="xs" style={{ backgroundColor: 'rgba(255,255,255,0.15)', color: 'white', border: 'none' }}>K</Kbd>
                </Group>
              }
              onClick={() => spotlight.open()}
              styles={{
                root: {
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  borderColor: 'rgba(255,255,255,0.15)',
                  color: 'rgba(255,255,255,0.7)',
                  '&:hover': {
                    backgroundColor: 'rgba(255,255,255,0.12)',
                    borderColor: 'rgba(255,255,255,0.25)',
                  },
                },
              }}
            >
              Search courses...
            </Button>

            <Divider orientation="vertical" color="rgba(255,255,255,0.15)" h={24} style={{ alignSelf: 'center' }} />

            {!localOnly && <Menu shadow="md" width={220} position="bottom-end" radius="md">
              <Menu.Target>
                <ActionIcon
                  variant="subtle"
                  title="GitHub"
                  styles={{
                    root: {
                      color: 'rgba(255,255,255,0.7)',
                      '&:hover': {
                        backgroundColor: 'rgba(255,255,255,0.1)',
                        color: 'white',
                      },
                    },
                  }}
                >
                  <IconBrandGithub size={18} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>GitHub</Menu.Label>
                <Menu.Item
                  leftSection={<IconExternalLink size={16} />}
                  component="a"
                  href="https://github.com/omshub/website/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View Repository
                </Menu.Item>
                <Menu.Divider />
                <Menu.Label>Open an Issue</Menu.Label>
                <Menu.Item
                  leftSection={<IconBug size={16} />}
                  component="a"
                  href="https://github.com/omshub/website/issues/new?template=bug_report.yml"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Report a Bug
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconSparkles size={16} />}
                  component="a"
                  href="https://github.com/omshub/website/issues/new?template=feature_request.yml"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Request a Feature
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconTable size={16} />}
                  component="a"
                  href="https://github.com/omshub/website/issues/new?template=course_data.yml"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Report Course Data Issue
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconFlag size={16} />}
                  component="a"
                  href="https://github.com/omshub/website/issues/new?template=flag_review.yml"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Flag Inappropriate Review
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>}

            <Menu shadow="md" width={160} position="bottom-end" radius="md">
              <Menu.Target>
                <ActionIcon
                  variant="subtle"
                  title="Change theme"
                  styles={{
                    root: {
                      color: 'rgba(255,255,255,0.7)',
                      '&:hover': {
                        backgroundColor: 'rgba(255,255,255,0.1)',
                        color: 'white',
                      },
                    },
                  }}
                >
                  {getThemeIcon()}
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>Theme</Menu.Label>
                <Menu.Item
                  leftSection={<IconDeviceDesktop size={16} />}
                  rightSection={colorScheme === 'auto' && mounted ? <IconCheck size={14} /> : null}
                  onClick={() => setColorScheme('auto')}
                >
                  System
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconSun size={16} />}
                  rightSection={colorScheme === 'light' && mounted ? <IconCheck size={14} /> : null}
                  onClick={() => setColorScheme('light')}
                >
                  Light
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconMoon size={16} />}
                  rightSection={colorScheme === 'dark' && mounted ? <IconCheck size={14} /> : null}
                  onClick={() => setColorScheme('dark')}
                >
                  Dark
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>

            {!loading && (
              <>
                {!user ? (
                  <Button
                    variant="filled"
                    size="sm"
                    onClick={handleLoginOpen}
                    leftSection={<IconUser size={16} />}
                    styles={{
                      root: {
                        backgroundColor: GT_COLORS.techGold,
                        color: GT_COLORS.navy,
                        '&:hover': {
                          backgroundColor: GT_COLORS.buzzGold,
                        },
                      },
                    }}
                  >
                    Sign In
                  </Button>
                ) : (
                  <Menu shadow="lg" width={220} position="bottom-end" radius="md">
                    <Menu.Target>
                      <UnstyledButton>
                        <Group gap="xs">
                          <Avatar
                            src={photoURL}
                            alt={displayName}
                            radius="xl"
                            size={36}
                            style={{ border: `2px solid ${GT_COLORS.techGold}` }}
                            imageProps={{ referrerPolicy: 'no-referrer' }}
                          />
                          <IconChevronDown size={14} color="rgba(255,255,255,0.7)" />
                        </Group>
                      </UnstyledButton>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Label>
                        <Text size="sm" fw={600} truncate>
                          {displayName}
                        </Text>
                        <Text size="xs" c="dimmed" truncate>
                          {user?.email}
                        </Text>
                      </Menu.Label>
                      <Menu.Divider />
                      <Menu.Item
                        leftSection={<IconFileText size={16} />}
                        component={SiteLink}
                        href="/user/reviews"
                      >
                        My Reviews
                      </Menu.Item>
                      <Menu.Divider />
                      <Menu.Item
                        color="red"
                        leftSection={<IconLogout size={16} />}
                        onClick={() => logout?.()}
                      >
                        Sign Out
                      </Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                )}
              </>
            )}
          </Group>

          {/* Mobile Menu Button */}
          <Burger
            opened={drawerOpened}
            onClick={toggleDrawer}
            hiddenFrom="lg"
            color="white"
            size="sm"
            aria-label={drawerOpened ? 'Close navigation menu' : 'Open navigation menu'}
          />
        </Group>
      </Container>

      {/* Mobile Drawer */}
      <Drawer
        opened={drawerOpened}
        onClose={closeDrawer}
        size="100%"
        padding="lg"
        title={
          <Group gap="xs">
            <ThemeIcon
              size={32}
              radius="md"
              variant="gradient"
              gradient={{ from: GT_COLORS.techGold, to: GT_COLORS.buzzGold }}
            >
              <IconBook size={18} color={GT_COLORS.navy} />
            </ThemeIcon>
            <Text size="xl" fw={700}>
              <Text component="span" style={{ color: GT_COLORS.techGold }} inherit>OMS</Text>Hub
            </Text>
          </Group>
        }
        hiddenFrom="lg"
        zIndex={1000}
        styles={{
          header: {
            borderBottom: `1px solid var(--mantine-color-gray-2)`,
          },
        }}
      >
        <Stack gap="xs">
          {/* Search */}
          <Button
            variant="subtle"
            color="gray"
            leftSection={<IconSearch size={18} />}
            onClick={() => { spotlight.open(); closeDrawer(); }}
            fullWidth
            size="md"
            justify="flex-start"
          >
            Search courses...
          </Button>

          <Divider />

          {/* Navigation Links */}
          {navLinks.map((link) => (
            <Button
              key={link.href}
              component={SiteLink}
              href={link.href}
              aria-current={pathname === link.href ? 'page' : undefined}
              variant="subtle"
              color="gray"
              fullWidth
              justify="flex-start"
              size="md"
              leftSection={<link.icon size={18} />}
              onClick={closeDrawer}
            >
              {link.label}
            </Button>
          ))}

          <Divider />

          {/* Actions */}
          <Stack gap="xs">
            <Text size="sm" fw={500} c="dimmed">Theme</Text>
            <Group gap="xs">
              <ActionIcon
                variant={colorScheme === 'auto' && mounted ? 'filled' : 'light'}
                color={colorScheme === 'auto' && mounted ? 'blue' : 'gray'}
                onClick={() => setColorScheme('auto')}
                size="lg"
                title="System theme"
              >
                <IconDeviceDesktop size={18} />
              </ActionIcon>
              <ActionIcon
                variant={colorScheme === 'light' && mounted ? 'filled' : 'light'}
                color={colorScheme === 'light' && mounted ? 'blue' : 'gray'}
                onClick={() => setColorScheme('light')}
                size="lg"
                title="Light theme"
              >
                <IconSun size={18} />
              </ActionIcon>
              <ActionIcon
                variant={colorScheme === 'dark' && mounted ? 'filled' : 'light'}
                color={colorScheme === 'dark' && mounted ? 'blue' : 'gray'}
                onClick={() => setColorScheme('dark')}
                size="lg"
                title="Dark theme"
              >
                <IconMoon size={18} />
              </ActionIcon>
            </Group>
          </Stack>

          <Divider />

          {!localOnly && <Stack gap="xs">
            <Text size="sm" fw={500} c="dimmed">GitHub</Text>
            <Button
              variant="subtle"
              color="gray"
              component="a"
              href="https://github.com/omshub/website/"
              target="_blank"
              rel="noopener noreferrer"
              fullWidth
              justify="flex-start"
              size="md"
              leftSection={<IconExternalLink size={18} />}
            >
              View Repository
            </Button>
            <Button
              variant="subtle"
              color="gray"
              component="a"
              href="https://github.com/omshub/website/issues/new?template=bug_report.yml"
              target="_blank"
              rel="noopener noreferrer"
              fullWidth
              justify="flex-start"
              size="md"
              leftSection={<IconBug size={18} />}
            >
              Report a Bug
            </Button>
            <Button
              variant="subtle"
              color="gray"
              component="a"
              href="https://github.com/omshub/website/issues/new?template=feature_request.yml"
              target="_blank"
              rel="noopener noreferrer"
              fullWidth
              justify="flex-start"
              size="md"
              leftSection={<IconSparkles size={18} />}
            >
              Request a Feature
            </Button>
            <Button
              variant="subtle"
              color="gray"
              component="a"
              href="https://github.com/omshub/website/issues/new?template=course_data.yml"
              target="_blank"
              rel="noopener noreferrer"
              fullWidth
              justify="flex-start"
              size="md"
              leftSection={<IconTable size={18} />}
            >
              Report Course Data Issue
            </Button>
            <Button
              variant="subtle"
              color="gray"
              component="a"
              href="https://github.com/omshub/website/issues/new?template=flag_review.yml"
              target="_blank"
              rel="noopener noreferrer"
              fullWidth
              justify="flex-start"
              size="md"
              leftSection={<IconFlag size={18} />}
            >
              Flag Inappropriate Review
            </Button>
            <Divider />
          </Stack>}

          {/* Auth */}
          {!loading && !user && (
            <Button
              variant="filled"
              size="md"
              onClick={() => { handleLoginOpen(); closeDrawer(); }}
              leftSection={<IconUser size={18} />}
              style={{
                backgroundColor: GT_COLORS.techGold,
                color: GT_COLORS.navy,
              }}
            >
              Sign In
            </Button>
          )}

          {!loading && user && (
            <Stack gap="xs">
              <Group gap="sm" p="xs" style={{ backgroundColor: 'var(--mantine-color-default)', borderRadius: 8 }}>
                <Avatar
                  src={photoURL}
                  alt={displayName}
                  radius="xl"
                  size="md"
                  imageProps={{ referrerPolicy: 'no-referrer' }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Text size="sm" fw={600} truncate>
                    {displayName}
                  </Text>
                  <Text size="xs" c="dimmed" truncate>
                    {user?.email}
                  </Text>
                </div>
              </Group>
              <Button
                component={SiteLink}
                href="/user/reviews"
                variant="light"
                leftSection={<IconFileText size={18} />}
                fullWidth
                justify="flex-start"
                onClick={closeDrawer}
              >
                My Reviews
              </Button>
              <Button
                variant="light"
                color="red"
                leftSection={<IconLogout size={18} />}
                fullWidth
                justify="flex-start"
                onClick={() => { logout?.(); closeDrawer(); }}
              >
                Sign Out
              </Button>
            </Stack>
          )}
        </Stack>
      </Drawer>

    </Box>
  );
}
