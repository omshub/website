'use client';

import { useState, useEffect, useRef } from 'react';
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
  useMantineTheme,
  Menu,
  Avatar,
  UnstyledButton,
  Container,
  Kbd,
  Divider,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { spotlight } from '@mantine/spotlight';
import {
  IconSun,
  IconMoon,
  IconDeviceDesktop,
  IconChevronDown,
  IconLogout,
  IconFileText,
  IconListCheck,
  IconSearch,
  IconBook,
  IconClock,
  IconCalendar,
  IconInfoCircle,
  IconUser,
  IconCheck,
  IconTable,
} from '@tabler/icons-react';
import { useAuth } from '@/context/AuthContext';
import { usePrivatePlanAccess } from '@/context/PrivatePlanAccess';
import { useMenu } from '@/context/MenuContext';
import { GT_COLORS } from '@/lib/theme';
import { studentResourceLinks } from './studentResourceLinks';
import tools from './StudentTools.module.css';

const navLinks = [
  { label: 'Recents', href: '/recents', icon: IconClock },
  { label: 'Schedule', href: '/schedule', icon: IconCalendar },
  { label: 'Compare', href: '/compare', icon: IconTable },
  ...studentResourceLinks,
  { label: 'About', href: '/about', icon: IconInfoCircle },
];

const themeChoices = [
  { value: 'auto', label: 'System', icon: IconDeviceDesktop },
  { value: 'light', label: 'Light', icon: IconSun },
  { value: 'dark', label: 'Dark', icon: IconMoon },
] as const;

export function NavBarMantine() {
  const pathname = usePathname();
  const [drawerOpened, { toggle: toggleDrawer, close: closeDrawer }] =
    useDisclosure(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);
  const drawerBody = useRef<HTMLDivElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const signInButton = useRef<HTMLButtonElement>(null);
  const dialogObserver = useRef<ResizeObserver | null>(null);
  const { breakpoints } = useMantineTheme();
  const desktop = useMediaQuery(`(min-width: ${breakpoints.lg})`);
  const [mounted, setMounted] = useState(false);
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  const currentTheme = mounted
    ? themeChoices.find(({ value }) => value === colorScheme)
    : undefined;
  const ThemeGlyph = currentTheme?.icon ?? IconSun;

  // Prevent hydration mismatch by only rendering theme-dependent UI after mount
  useEffect(() => {
    setMounted(true);
  }, []);

  const authContext = useAuth();
  const privatePlans = usePrivatePlanAccess();
  const user = authContext?.user;
  const loading = authContext?.loading;
  const logout = authContext?.logout;

  // Helper to get user display values from Supabase user metadata
  const displayName =
    user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
  const photoURL = user?.user_metadata?.avatar_url || null;

  const { handleLoginOpen } = useMenu();

  useEffect(() => {
    if (!desktop || !drawerOpened) return;
    const active = document.activeElement;
    closeDrawer();
    if (
      active === document.body ||
      active === menuButton.current ||
      drawerBody.current?.closest('[role="dialog"]')?.contains(active)
    ) {
      firstLink.current?.focus({ preventScroll: true });
    }
  }, [closeDrawer, desktop, drawerOpened]);

  useEffect(() => () => dialogObserver.current?.disconnect(), []);

  function openDialog(action: 'search' | 'sign-in') {
    const button =
      action === 'search' ? searchButton.current : signInButton.current;
    const menu = menuButton.current;
    if (button && menu) {
      const trigger = drawerOpened ? menu : button;
      const alternate = drawerOpened ? button : menu;
      trigger.focus({ preventScroll: true });

      // If a resize hides the opener, Mantine cannot return focus on dismissal.
      trigger.addEventListener(
        'blur',
        ({ relatedTarget }) => {
          if (!(relatedTarget instanceof HTMLElement)) return;
          const dialog = relatedTarget.closest('[role="dialog"]');
          if (!dialog) return;
          dialogObserver.current?.disconnect();
          const observer = new ResizeObserver(() => {
            if (dialog.isConnected) return;
            observer.disconnect();
            if (
              document.activeElement === document.body &&
              !trigger.getClientRects().length
            ) {
              alternate.focus({ preventScroll: true });
            }
          });
          dialogObserver.current = observer;
          observer.observe(dialog);
        },
        { once: true },
      );
    }
    closeDrawer();
    if (action === 'search') spotlight.open();
    else handleLoginOpen();
  }

  return (
    <Box
      component='header'
      style={{
        backgroundColor: GT_COLORS.navy,
        borderBottom: `1px solid ${GT_COLORS.techGold}20`,
        position: 'sticky',
        top: 0,
        zIndex: 100,
      }}
    >
      <Container size='xl' className={tools.frame}>
        <Group
          h='var(--site-header-height)'
          justify='space-between'
          wrap='nowrap'
        >
          {/* Logo and Nav Links */}
          <Group gap='lg' wrap='nowrap'>
            <SiteLink href='/' style={{ textDecoration: 'none' }}>
              <Group gap='xs' wrap='nowrap'>
                <IconBook size={28} color='#d8b975' aria-hidden />
                <Text size='xl' fw={700} c='white'>
                  <Text
                    component='span'
                    style={{ color: GT_COLORS.techGold }}
                    inherit
                  >
                    OMS
                  </Text>
                  Hub
                </Text>
              </Group>
            </SiteLink>

            {/* Desktop Navigation */}
            <Group
              gap={4}
              visibleFrom='lg'
              component='nav'
              aria-label='Main'
              wrap='nowrap'
              className={tools.mainNav}
              onBlur={(event) => {
                if (
                  !event.relatedTarget &&
                  !event.currentTarget.getClientRects().length
                ) {
                  menuButton.current?.focus({ preventScroll: true });
                }
              }}
            >
              {navLinks.map((link, index) => (
                <Button
                  key={link.href}
                  component={SiteLink}
                  ref={index === 0 ? firstLink : undefined}
                  href={link.href}
                  aria-current={pathname === link.href ? 'page' : undefined}
                  variant='subtle'
                  size='sm'
                  px='xs'
                  fw={600}
                  className={tools.navLink}
                >
                  {link.label}
                </Button>
              ))}
            </Group>
          </Group>

          {/* Right Side Actions */}
          <Group
            gap='sm'
            visibleFrom='sm'
            wrap='nowrap'
            className={tools.headerActions}
          >
            {/* Search Button */}
            <Button
              ref={searchButton}
              className={tools.search}
              aria-keyshortcuts='Control+K Meta+K /'
              variant='default'
              leftSection={<IconSearch size={16} aria-hidden />}
              rightSection={
                <Group gap={4} className={tools.searchShortcut} aria-hidden>
                  <Kbd
                    size='xs'
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.15)',
                      color: 'white',
                      border: 'none',
                    }}
                  >
                    ⌘
                  </Kbd>
                  <Kbd
                    size='xs'
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.15)',
                      color: 'white',
                      border: 'none',
                    }}
                  >
                    K
                  </Kbd>
                </Group>
              }
              onClick={() => openDialog('search')}
            >
              Search courses
            </Button>

            <Menu shadow='md' width={160} position='bottom-end' radius='md'>
              <Menu.Target>
                <ActionIcon
                  variant='subtle'
                  title='Change theme'
                  aria-label='Change theme'
                  className={tools.theme}
                  styles={{ root: { color: 'white' } }}
                >
                  <ThemeGlyph size={18} aria-hidden />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>Theme</Menu.Label>
                {themeChoices.map(({ value, label, icon: Icon }) => {
                  const selected = currentTheme?.value === value;
                  return (
                    <Menu.Item
                      key={value}
                      leftSection={<Icon size={16} aria-hidden />}
                      rightSection={
                        selected ? <IconCheck size={14} aria-hidden /> : null
                      }
                      aria-label={selected ? `${label}, current theme` : label}
                      onClick={() => setColorScheme(value)}
                    >
                      {label}
                    </Menu.Item>
                  );
                })}
              </Menu.Dropdown>
            </Menu>

            {!loading && (
              <>
                {!user ? (
                  <Button
                    variant='filled'
                    size='sm'
                    ref={signInButton}
                    onClick={() => openDialog('sign-in')}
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
                  <Menu
                    shadow='lg'
                    width={220}
                    position='bottom-end'
                    radius='md'
                  >
                    <Menu.Target>
                      <UnstyledButton aria-label='Account menu'>
                        <Group gap='xs'>
                          <Avatar
                            src={photoURL}
                            alt={displayName}
                            radius='xl'
                            size={36}
                            style={{
                              border: `2px solid ${GT_COLORS.techGold}`,
                            }}
                            imageProps={{ referrerPolicy: 'no-referrer' }}
                          />
                          <IconChevronDown
                            size={14}
                            color='rgba(255,255,255,0.7)'
                          />
                        </Group>
                      </UnstyledButton>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Label>
                        <Text size='sm' fw={600} truncate>
                          {displayName}
                        </Text>
                        <Text size='xs' c='dimmed' truncate>
                          {user?.email}
                        </Text>
                      </Menu.Label>
                      <Menu.Divider />
                      {privatePlans && !user.is_anonymous && (
                        <Menu.Item
                          leftSection={<IconListCheck size={16} aria-hidden />}
                          component={SiteLink}
                          href="/planner#saved"
                        >
                          My Plans
                        </Menu.Item>
                      )}
                      <Menu.Item
                        leftSection={<IconFileText size={16} />}
                        component={SiteLink}
                        href='/user/reviews'
                      >
                        My Reviews
                      </Menu.Item>
                      <Menu.Divider />
                      <Menu.Item
                        color='red'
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
            ref={menuButton}
            opened={drawerOpened}
            onClick={toggleDrawer}
            hiddenFrom='lg'
            color='white'
            size='sm'
            aria-expanded={drawerOpened}
            aria-label={
              drawerOpened ? 'Close navigation menu' : 'Open navigation menu'
            }
          />
        </Group>
      </Container>

      {/* Mobile Drawer */}
      <Drawer
        opened={drawerOpened}
        onClose={closeDrawer}
        size={384}
        padding='lg'
        closeButtonProps={{ 'aria-label': 'Close menu' }}
        attributes={{ header: { role: 'presentation' } }}
        classNames={{
          content: tools.drawer,
          header: tools.drawerHeader,
          title: tools.drawerTitle,
          close: tools.close,
        }}
        title='Navigation'
        hiddenFrom='lg'
        zIndex={1000}
      >
        <Stack ref={drawerBody} gap='xs'>
          {/* Search */}
          <Button
            variant='subtle'
            color='gray'
            className={tools.drawerLink}
            leftSection={<IconSearch size={18} aria-hidden />}
            onClick={() => openDialog('search')}
            fullWidth
            size='md'
            justify='flex-start'
          >
            Search courses
          </Button>

          <Divider />

          {/* Navigation Links */}
          {navLinks.map((link) => (
            <Button
              key={link.href}
              component={SiteLink}
              href={link.href}
              aria-current={pathname === link.href ? 'page' : undefined}
              variant='subtle'
              color='gray'
              fullWidth
              justify='flex-start'
              size='md'
              className={tools.drawerLink}
              leftSection={<link.icon size={18} aria-hidden />}
              onClick={closeDrawer}
            >
              {link.label}
            </Button>
          ))}

          <Divider />

          {/* Actions */}
          <Stack gap='xs'>
            <Text size='sm' fw={600} c='var(--st-ink)'>
              Theme
            </Text>
            <Group gap='xs' role='group' aria-label='Theme'>
              {themeChoices.map(({ value, label, icon: Icon }) => {
                const selected = currentTheme?.value === value;
                return (
                  <ActionIcon
                    key={value}
                    variant={selected ? 'filled' : 'light'}
                    color={selected ? 'blue' : 'gray'}
                    onClick={() => setColorScheme(value)}
                    size='lg'
                    title={`${label} theme`}
                    aria-label={`${label} theme`}
                    aria-pressed={selected}
                  >
                    <Icon size={18} aria-hidden />
                  </ActionIcon>
                );
              })}
            </Group>
          </Stack>

          <Divider />

          {/* Auth */}
          {!loading && !user && (
            <Button
              variant='filled'
              size='md'
              onClick={() => openDialog('sign-in')}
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
            <Stack gap='xs'>
              <Group
                gap='sm'
                p='xs'
                style={{
                  backgroundColor: 'var(--mantine-color-default)',
                  borderRadius: 8,
                }}
              >
                <Avatar
                  src={photoURL}
                  alt={displayName}
                  radius='xl'
                  size='md'
                  imageProps={{ referrerPolicy: 'no-referrer' }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Text size='sm' fw={600} truncate>
                    {displayName}
                  </Text>
                  <Text size='xs' c='dimmed' truncate>
                    {user?.email}
                  </Text>
                </div>
              </Group>
              {privatePlans && !user.is_anonymous && (
                <Button
                  component={SiteLink}
                  href="/planner#saved"
                  variant="light"
                  c="var(--mantine-color-text)"
                  h={44}
                  leftSection={<IconListCheck size={18} aria-hidden />}
                  fullWidth
                  justify="flex-start"
                  onClick={closeDrawer}
                >
                  My Plans
                </Button>
              )}
              <Button
                component={SiteLink}
                href='/user/reviews'
                variant='light'
                leftSection={<IconFileText size={18} />}
                fullWidth
                justify='flex-start'
                onClick={closeDrawer}
              >
                My Reviews
              </Button>
              <Button
                variant='light'
                color='red'
                leftSection={<IconLogout size={18} />}
                fullWidth
                justify='flex-start'
                onClick={() => {
                  logout?.();
                  closeDrawer();
                }}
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
