import React, { useEffect, useRef, useState } from 'react';
import { OnstoodRichText } from './components/OnstoodRichText';
import OnstoodWordmark from './components/OnstoodWordmark';
import { supabase } from './lib/supabase';
import { trackFunnelEvent } from './lib/analytics';
import { buildOnstoodPath, parseOnstoodRoute } from './lib/routing';
import { claimStoredReferral } from './lib/referrals';
import {
  fmtDate,
  safeDate,
  safeDay,
  safeMonth
} from './utils/formatters';
import Avatar from './components/Avatar';
import NotificationBell from './components/NotificationBell';
import Post from './components/feed/Post';
import HomePage from './components/feed/HomePage';
import PhotoViewer from './components/PhotoViewer';
import {
  ProfileContentTabs,
  ProfileMediaGallery,
  ProfileTimeline
} from './components/profile/ProfileContent';
import Friends from './components/network/Friends';
import { MiniChat, PostOffice } from './components/messages/Messages';
import AI from './components/ai/AI';
import { MyProfile, ProfileEditor } from './components/profile/ProfileScreens';
import { Auth, ResetPassword, GoogleAccountType } from './components/auth/AuthScreens';
import { Calendar, Tasks, Documents } from './components/productivity/Productivity';
import Courses from './components/learning/Courses';
import Career from './components/career/Career';
import SettingsPage, { AdminMfaGate } from './components/settings/SettingsPage';
import AdminControlCenter from './components/admin/AdminControlCenter';
import { OnlineConnections, SocialLayerPanel } from './components/social/SocialPanels';
import AppNavigation from './components/AppNavigation';
import {
  Stat,
  Page,
  CourseTypeBadge
} from './components/ui';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  AlertTriangle,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  FileText,
  FolderOpen,
  Heart,
  Home,
  LogOut,
  Mail,
  MessageCircle,
  Paperclip,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Database,
  Globe2,
  LockKeyhole,
  Monitor,
  Settings,
  ShieldCheck,
  X
} from 'lucide-react';
import './styles.css';

// Restore a deep link after static hosts (including GitHub Pages) route it
// through public/404.html. This runs before React reads window.location.
try {
  if (window.location.pathname === '/') {
    const params = new URLSearchParams(window.location.search);
    const authNext = params.get('next');
    const pendingPath = window.sessionStorage.getItem('onstood.pendingPath');
    const targetPath =
      authNext && authNext.startsWith('/') && !authNext.startsWith('//')
        ? authNext
        : pendingPath;

    if (targetPath && targetPath.startsWith('/') && !targetPath.startsWith('//')) {
      window.sessionStorage.removeItem('onstood.pendingPath');
      window.history.replaceState(window.history.state || {}, '', targetPath);
    }
  }
} catch {}


const ONSTOOD_SEO = {
  title: 'ONSTOOD — AI-Powered Student & Academic Platform',
  description:
    'ONSTOOD connects students, knowledge and AI in one academic platform. Learn, research, collaborate, manage documents and access intelligent tools built for student life.',
  url: 'https://onstood.com/',
  siteName: 'ONSTOOD'
};

function upsertMeta(name, content, attribute = 'name') {
  if (!content) return;
  let node = document.head.querySelector(`meta[${attribute}="${name}"]`);
  if (!node) {
    node = document.createElement('meta');
    node.setAttribute(attribute, name);
    document.head.appendChild(node);
  }
  node.setAttribute('content', content);
}

function upsertLink(rel, href) {
  let node = document.head.querySelector(`link[rel="${rel}"]`);
  if (!node) {
    node = document.createElement('link');
    node.setAttribute('rel', rel);
    document.head.appendChild(node);
  }
  node.setAttribute('href', href);
}

function installOnstoodSeo() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const url = new URL(window.location.href);
  const sensitiveParams = [
    'token_hash',
    'code',
    'access_token',
    'refresh_token',
    'error_description'
  ];
  const isSensitiveAuthUrl =
    sensitiveParams.some(key => url.searchParams.has(key)) ||
    /type=(?:recovery|signup|email)/i.test(url.search);

  document.documentElement.lang = 'en';
  document.title = ONSTOOD_SEO.title;

  upsertMeta('description', ONSTOOD_SEO.description);
  upsertMeta('application-name', ONSTOOD_SEO.siteName);
  upsertMeta('theme-color', '#ffffff');
  upsertMeta('referrer', 'strict-origin-when-cross-origin');
  upsertMeta(
    'robots',
    isSensitiveAuthUrl
      ? 'noindex, nofollow, noarchive, nosnippet'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  );
  upsertMeta(
    'googlebot',
    isSensitiveAuthUrl
      ? 'noindex, nofollow, noarchive, nosnippet'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  );

  upsertMeta('og:type', 'website', 'property');
  upsertMeta('og:site_name', ONSTOOD_SEO.siteName, 'property');
  upsertMeta('og:title', ONSTOOD_SEO.title, 'property');
  upsertMeta('og:description', ONSTOOD_SEO.description, 'property');
  upsertMeta('og:url', ONSTOOD_SEO.url, 'property');
  upsertMeta('twitter:card', 'summary');
  upsertMeta('twitter:title', ONSTOOD_SEO.title);
  upsertMeta('twitter:description', ONSTOOD_SEO.description);

  upsertLink('canonical', ONSTOOD_SEO.url);

  const schemaId = 'onstood-structured-data';
  let schema = document.getElementById(schemaId);
  if (!schema) {
    schema = document.createElement('script');
    schema.id = schemaId;
    schema.type = 'application/ld+json';
    document.head.appendChild(schema);
  }

  schema.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${ONSTOOD_SEO.url}#organization`,
        name: ONSTOOD_SEO.siteName,
        url: ONSTOOD_SEO.url,
        description: ONSTOOD_SEO.description
      },
      {
        '@type': 'WebSite',
        '@id': `${ONSTOOD_SEO.url}#website`,
        url: ONSTOOD_SEO.url,
        name: ONSTOOD_SEO.siteName,
        description: ONSTOOD_SEO.description,
        publisher: {
          '@id': `${ONSTOOD_SEO.url}#organization`
        },
        inLanguage: 'en'
      }
    ]
  });
}

installOnstoodSeo();

// ONSTOOD_STAGE: LIBRARY-AI-CREATOR-2026-09-04
const ONSTOOD_BUILD = 'V34-SEO-BRAND-ENTITY';
const ONSTOOD_SIDEBAR_TIPS = [
  {
    id: 'advanced-exam-revision',
    eyebrow: 'DID YOU KNOW?',
    title: 'Prepare a deeper exam revision.',
    text:
      'Advanced ONSTOOD AI is designed for deeper exam preparation with key topics, likely questions and a structured revision plan.',
    actionLabel: 'Open ONSTOOD AI',
    section: 'ai'
  },
  {
    id: 'select-and-ask',
    eyebrow: 'QUICK STUDY TRICK',
    title: 'Select text. Ask ONSTOOD.',
    text:
      'Select text inside ONSTOOD and send it to the ONSTOOD study flow without copying and retyping it.',
    actionLabel: 'Open ONSTOOD AI',
    section: 'ai'
  },
  {
    id: 'ai-history',
    eyebrow: 'KEEP YOUR WORK',
    title: 'Your AI history is one click away.',
    text:
      'ONSTOOD AI opens with a clean chat. Use History only when you want to reopen an earlier conversation.',
    actionLabel: 'Open ONSTOOD AI',
    section: 'ai'
  },
  {
    id: 'calendar-tasks',
    eyebrow: 'STAY ORGANIZED',
    title: 'Plan the date, then the work.',
    text:
      'Keep exams and important dates in Calendar, then organize the preparation with Tasks.',
    actionLabel: 'Open Calendar',
    section: 'calendar'
  },
  {
    id: 'documents',
    eyebrow: 'YOUR STUDY LIBRARY',
    title: 'Keep your study material together.',
    text:
      'Store documents in ONSTOOD and choose whether they stay private, are shared with connections, or are contributed to ONSTOOD Knowledge.',
    actionLabel: 'Open Documents',
    section: 'docs'
  },
  {
    id: 'global-knowledge',
    eyebrow: 'ONSTOOD KNOWLEDGE',
    title: 'Your notes can help students worldwide.',
    text:
      'When you explicitly contribute supported study material to ONSTOOD Knowledge, its searchable knowledge can help students inside ONSTOOD while remaining unavailable to external AI knowledge bases.',
    actionLabel: 'Open Documents',
    section: 'docs'
  },
  {
    id: 'multilingual-ai',
    eyebrow: 'STUDY IN YOUR LANGUAGE',
    title: 'ONSTOOD AI speaks 50+ languages.',
    text:
      'Ask questions and receive explanations in more than 50 languages. ONSTOOD AI follows the language you use so study support can feel natural wherever you are.',
    actionLabel: 'Open ONSTOOD AI',
    section: 'ai'
  },
  {
    id: 'knowledge-growth',
    eyebrow: 'DID YOU KNOW?',
    title: 'Our academic knowledge keeps growing.',
    text:
      'ONSTOOD academic knowledge grows with licensed academic records and eligible study material contributed by students.',
    actionLabel: 'Open Documents',
    section: 'docs'
  }
];

console.log('%cOopss, only for developers!', 'font-size:28px;font-weight:900;color:#6558ff;');
console.log('%cThis area is intended for ONSTOOD developers. Never paste code here that someone sent you — it could compromise your ONSTOOD account.', 'font-size:13px;font-weight:600;color:#64748b;');
console.info(`ONSTOOD ${ONSTOOD_BUILD} loaded`);


/* =========================================================
   SUPABASE
   ========================================================= */



/* =========================================================
   NAVIGATION
   ========================================================= */

const NAV = [
  ['home', 'Home', Home],
  ['friends', 'Network', Users],
  ['messages', 'Messages', Mail],
  ['calendar', 'Calendar', CalendarDays],
  ['tasks', 'Tasks', CheckCircle2],
  ['docs', 'OnStood Library', FolderOpen],
  ['courses', 'Courses', BookOpen],
  ['jobs', 'Career', BriefcaseBusiness],
  ['ai', 'ONSTOOD AI', Sparkles],
  ['profile', 'Profile', CircleUserRound],
  ['settings', 'Settings', Settings]
];

const EMPLOYER_NAV = [
  ['jobs', 'Career', BriefcaseBusiness],
  ['messages', 'Messages', Mail],
  ['profile', 'Company Profile', CircleUserRound],
  ['settings', 'Settings', Settings]
];

const VALID_SECTIONS = new Set([
  ...NAV.map(([id]) => id),
  'admin'
]);

const NOTIFICATION_SECTION_BY_KIND = {
  friend_request: 'friends',
  message: 'messages',
  message_mention: 'messages',
  chat_request: 'messages',
  direct_post: 'messages',
  calendar: 'calendar',
  calendar_reminder: 'calendar',
  task: 'tasks',
  task_reminder: 'tasks',
  document: 'docs',
  course: 'courses',
  job: 'jobs',
  job_match: 'jobs',
  post_like: 'home',
  post_comment: 'home',
  comment_reply: 'home',
  comment_like: 'home'
};

const NOTIFICATION_KINDS_BY_SECTION = {
  friends: ['friend_request'],
  messages: ['message', 'message_mention', 'chat_request', 'direct_post'],
  calendar: ['calendar', 'calendar_reminder'],
  tasks: ['task', 'task_reminder'],
  docs: ['document'],
  courses: ['course'],
  jobs: ['job', 'job_match'],
  home: ['post_like', 'post_comment', 'comment_reply', 'comment_like']
};

function getInitialSection() {
  try {
    const saved = window.sessionStorage.getItem('onstood.activeSection');
    return VALID_SECTIONS.has(saved) ? saved : 'home';
  } catch {
    return 'home';
  }
}


/* =========================================================
   HELPERS
   ========================================================= */



















   /* 
   =========================================================
   AUTH
   ========================================================= */



    /* 
   =========================================================
   RESET PASSWORD
   ========================================================= 
   */




   /* 
   =========================================================
   APP
   ========================================================= 
   */




class SectionErrorBoundary extends React.Component {

  constructor(props) {
    super(props);

    this.state = {
      hasError: false,
      message: ''
    };
  }


  static getDerivedStateFromError(error) {

    return {
      hasError: true,
      message:
        error?.message ||
        'Unknown rendering error'
    };

  }


  componentDidCatch(
    error,
    info
  ) {

    console.error(
      'ONSTOOD section render error:',
      error,
      info
    );

  }


  componentDidUpdate(
    previousProps
  ) {

    if (
      previousProps.sectionKey !==
      this.props.sectionKey &&
      this.state.hasError
    ) {

      this.setState({
        hasError: false,
        message: ''
      });

    }

  }


  render() {

    if (this.state.hasError) {

      return (
        <div className="card empty">

          <AlertTriangle
            size={28}
          />

          <h3>
            This section could not be displayed.
          </h3>

          <p>
            <OnstoodWordmark /> kept the rest of the application running.
          </p>

          <small className="muted">
            {
              this.state.message
            }
          </small>

        </div>
      );

    }


    return this.props.children;

  }

}


function App({ session }) {

  const initialRouteRef = useRef(parseOnstoodRoute(window.location.pathname));
  const initialRoute = initialRouteRef.current;
  const [section, setSection] = useState(() => initialRoute.section || getInitialSection());
  const [requestedProfileId, setRequestedProfileId] = useState(initialRoute.profileId || null);
  const [requestedCourseId, setRequestedCourseId] = useState(initialRoute.courseId || null);
  const [requestedDocumentId, setRequestedDocumentId] = useState(initialRoute.documentId || null);
  const [requestedPostId, setRequestedPostId] = useState(initialRoute.postId || null);
  const applyingBrowserRouteRef = useRef(false);

  function clearDeepLinkTargets(except = null) {
    if (except !== 'profile') setRequestedProfileId(null);
    if (except !== 'course') setRequestedCourseId(null);
    if (except !== 'document') setRequestedDocumentId(null);
    if (except !== 'post') setRequestedPostId(null);
  }

  function openMemberProfile(userId) {
    if (!userId || userId === profile?.id) {
      clearDeepLinkTargets();
      setSection('profile');
      return;
    }
    clearDeepLinkTargets('profile');
    setRequestedProfileId(userId);
    setSection('friends');
  }

  const [profile, setProfile] = useState(null);

  useEffect(() => {
    if (profile?.id && requestedProfileId === profile.id) {
      setRequestedProfileId(null);
      setSection('profile');
    }
  }, [profile?.id, requestedProfileId]);
  const [sidebarTipIndex, setSidebarTipIndex] =
    useState(0);
  const [sidebarTipExpanded, setSidebarTipExpanded] =
    useState(false);
  const [mobileHomeTipVisible, setMobileHomeTipVisible] = useState(false);
  const [sidebarTipPaused, setSidebarTipPaused] =
    useState(false);

  const [knowledgeStats, setKnowledgeStats] =
    useState({
      academic_records: 0,
      user_contributors: 0,
      total_records: 0,
      indexed: 0,
      reference_only: 0
    });

  useEffect(() => {
    let active = true;
    const CACHE_KEY = 'onstood:knowledge-stats:v1';
    const CACHE_TTL = 10 * 60 * 1000;

    function applyKnowledgeStats(data) {
      if (!active || !data) return;
      setKnowledgeStats({
        academic_records: Number(data.academic_records || 0),
        user_contributors: Number(data.user_contributors || 0),
        total_records: Number(data.total_records || 0),
        indexed: Number(data.indexed || 0),
        reference_only: Number(data.reference_only || 0)
      });
    }

    function readCachedKnowledgeStats() {
      try {
        const cached = JSON.parse(window.localStorage.getItem(CACHE_KEY) || 'null');
        if (cached?.data) applyKnowledgeStats(cached.data);
        return cached;
      } catch {
        return null;
      }
    }

    async function loadKnowledgeStats(force = false) {
      const cached = readCachedKnowledgeStats();
      if (!force && cached?.savedAt && Date.now() - cached.savedAt < CACHE_TTL) return;

      const { data, error } = await supabase.rpc('onstood_public_knowledge_stats');
      if (!active || error || !data) return;

      applyKnowledgeStats(data);
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data }));
      } catch {
        // Storage can be unavailable in private/restricted browser modes.
      }
    }

    loadKnowledgeStats();

    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') loadKnowledgeStats();
    }
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  const sidebarTipBase =
    ONSTOOD_SIDEBAR_TIPS[sidebarTipIndex] ||
    ONSTOOD_SIDEBAR_TIPS[0];

  const sidebarTip =
    sidebarTipBase?.id === 'knowledge-growth'
      ? {
          ...sidebarTipBase,
          title:
            knowledgeStats.total_records > 0
              ? `${knowledgeStats.total_records.toLocaleString()} total knowledge records and growing.`
              : 'Our academic knowledge keeps growing.',
          text:
            knowledgeStats.total_records > 0
              ? `ONSTOOD currently has ${knowledgeStats.total_records.toLocaleString()} total knowledge records — indexed academic knowledge, reference-only academic discovery, and eligible student contributions — and this number keeps growing.`
              : 'ONSTOOD Knowledge keeps growing through indexed academic knowledge, reference-only academic discovery, and eligible student contributions.'
        }
      : sidebarTipBase;

  function moveSidebarTip(direction) {
    setSidebarTipExpanded(false);
    setSidebarTipIndex(current => {
      const total = ONSTOOD_SIDEBAR_TIPS.length;
      return (current + direction + total) % total;
    });
  }

  useEffect(() => {
    const timer = window.setInterval(() => {
      setMobileHomeTipVisible(current => !current);
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (sidebarTipPaused || sidebarTipExpanded) {
      return;
    }

    const timer = window.setInterval(() => {
      setSidebarTipIndex(current =>
        (current + 1) % ONSTOOD_SIDEBAR_TIPS.length
      );
    }, 30000);

    return () => window.clearInterval(timer);
  }, [sidebarTipPaused, sidebarTipExpanded]);

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const [globalSelectionAction, setGlobalSelectionAction] =
    useState(null);

  const [globalAiAccess, setGlobalAiAccess] =
    useState({
      loaded: false,
      plan_code: 'free',
      standard_left: 0,
      advanced_left: 0
    });

  const [externalAiAsk, setExternalAiAsk] =
    useState(null);

  const globalSelectionToolbarRef =
    useRef(null);

  const [notifications, setNotifications] = useState([]);
  const [notificationCounts, setNotificationCounts] = useState({});
  const [showNotifications, setShowNotifications] = useState(false);
  const [showMessageNotifications, setShowMessageNotifications] = useState(false);
  const [notificationTarget, setNotificationTarget] = useState(() =>
    initialRoute.postId
      ? { postId: initialRoute.postId, commentId: null, kind: 'deep_link', nonce: Date.now() }
      : null
  );


  const [adminRole, setAdminRole] =
    useState(null);

  const [adminRoleLoading, setAdminRoleLoading] =
    useState(true);

  const [onlineUserIds, setOnlineUserIds] =
    useState([]);
  const [chatPresenceOpen, setChatPresenceOpen] =
    useState(false);
  const [messageConversationId, setMessageConversationId] = useState(null);
  const [messageTargetUserId, setMessageTargetUserId] = useState(null);
  const [miniChats, setMiniChats] =
    useState([]);

  const [isMobileViewport, setIsMobileViewport] =
    useState(() =>
      window.matchMedia('(max-width: 1024px)').matches
    );

  const [mobileMoreOpen, setMobileMoreOpen] =
    useState(false);

  useEffect(() => {
    const applyRoute = () => {
      const route = parseOnstoodRoute(window.location.pathname);
      applyingBrowserRouteRef.current = true;

      setRequestedProfileId(route.profileId || null);
      setRequestedCourseId(route.courseId || null);
      setRequestedDocumentId(route.documentId || null);
      setRequestedPostId(route.postId || null);

      if (route.postId) {
        setNotificationTarget({
          postId: route.postId,
          commentId: null,
          kind: 'deep_link',
          nonce: Date.now()
        });
      } else {
        setNotificationTarget(current =>
          current?.kind === 'deep_link' ? null : current
        );
      }

      setSection(route.section || 'home');
    };

    window.addEventListener('popstate', applyRoute);
    return () => window.removeEventListener('popstate', applyRoute);
  }, []);

  useEffect(() => {
    if (section !== 'friends' && requestedProfileId) setRequestedProfileId(null);
    if (section !== 'courses' && requestedCourseId) setRequestedCourseId(null);
    if (section !== 'docs' && requestedDocumentId) setRequestedDocumentId(null);
    if (section !== 'home' && requestedPostId) setRequestedPostId(null);
  }, [section, requestedProfileId, requestedCourseId, requestedDocumentId, requestedPostId]);

  useEffect(() => {
    const nextPath = buildOnstoodPath({
      section,
      profileId: requestedProfileId,
      courseId: requestedCourseId,
      documentId: requestedDocumentId,
      postId: requestedPostId
    });

    if (applyingBrowserRouteRef.current) {
      applyingBrowserRouteRef.current = false;
      return;
    }

    if (window.location.pathname !== nextPath) {
      const nextUrl = `${nextPath}${window.location.search}${window.location.hash}`;
      try {
        window.history.pushState({ onstood_app: true }, '', nextUrl);
      } catch {}
    }
  }, [
    section,
    requestedProfileId,
    requestedCourseId,
    requestedDocumentId,
    requestedPostId
  ]);

  useEffect(() => {
    const media =
      window.matchMedia('(max-width: 1024px)');

    const update = () => {
      setIsMobileViewport(media.matches);

      if (!media.matches) {
        setMobileMoreOpen(false);
      }
    };

    media.addEventListener?.('change', update);

    return () =>
      media.removeEventListener?.('change', update);
  }, []);

  function openMiniChat({
    userId = null,
    conversationId = null
  }) {
    if (!userId && !conversationId) {
      return;
    }

    const mobileNow =
      typeof window !== 'undefined' &&
      window.matchMedia('(max-width: 1024px)').matches;

    if (mobileNow) {
      setMiniChats([]);
      setMessageConversationId(
        conversationId || null
      );
      setMessageTargetUserId(
        conversationId ? null : userId
      );
      setSection('messages');
      return;
    }

    const key =
      conversationId
        ? `conversation:${conversationId}`
        : `user:${userId}`;

    setMiniChats(current => {
      const exists =
        current.some(item => item.key === key);

      if (exists) return current;

      return [
        ...current,
        { key, userId, conversationId }
      ];
    });
  }

  function closeMiniChat(
    key
  ) {
    setMiniChats(current =>
      current.filter(
        item => item.key !== key
      )
    );
  }


  const [overview, setOverview] =
    useState({
      connections: 0,
      upcoming: 0,
      tasks: 0,
      documents: 0
    });

  const [overviewLoading, setOverviewLoading] =
    useState(true);


  const [globalSearch, setGlobalSearch] =
    useState('');

  const [globalResults, setGlobalResults] =
    useState([]);

  const [globalSearchBusy, setGlobalSearchBusy] =
    useState(false);


  const baseNav =
    profile?.account_type === 'employer'
      ? EMPLOYER_NAV
      : NAV;


  const activeNav =
    adminRole
      ? [
          ...baseNav,
          [
            'admin',
            'Admin Control',
            ShieldCheck
          ]
        ]
      : baseNav;


  useEffect(() => {

    const query =
      globalSearch.trim();

    if (query.length < 2) {
      setGlobalResults([]);
      setGlobalSearchBusy(false);
      return;
    }

    let active = true;

    const timer =
      window.setTimeout(
        async () => {

          setGlobalSearchBusy(true);

          const pattern =
            `%${query}%`;

          const requests = [
            supabase
              .from('profiles')
              .select('id,name,surname,university,degree,account_type,company_name')
              .or(
                `name.ilike.${pattern},surname.ilike.${pattern},university.ilike.${pattern},degree.ilike.${pattern},company_name.ilike.${pattern}`
              )
              .limit(6),

            supabase
              .from('courses')
              .select('id,title,description,language,status')
              .or(
                `title.ilike.${pattern},description.ilike.${pattern},language.ilike.${pattern}`
              )
              .limit(6),

            supabase
              .from('career_opportunities')
              .select('id,title,organization,city,country,status')
              .eq('status', 'published')
              .or(
                `title.ilike.${pattern},organization.ilike.${pattern},city.ilike.${pattern},country.ilike.${pattern}`
              )
              .limit(6)
          ];

          if (
            profile?.account_type !==
              'employer'
          ) {
            requests.push(
              supabase
                .from('documents')
                .select('id,file_name,created_at')
                .eq('user_id', profile.id)
                .ilike('file_name', pattern)
                .limit(6)
            );
          }

          const results =
            await Promise.all(
              requests
            );

          if (!active) {
            return;
          }

          const [
            peopleResult,
            coursesResult,
            jobsResult,
            docsResult
          ] = results;

          const merged = [
            ...(peopleResult.data || []).map(
              item => ({
                id: `person-${item.id}`,
                targetId: item.id,
                kind: 'person',
                title:
                  item.account_type === 'employer'
                    ? (
                      item.company_name ||
                      `${item.name || ''} ${item.surname || ''}`.trim()
                    )
                    : `${item.name || ''} ${item.surname || ''}`.trim(),
                subtitle:
                  item.account_type === 'employer'
                    ? 'Employer'
                    : (
                      item.university ||
                      item.degree ||
                      'Student'
                    ),
                section:
                  item.account_type === 'employer'
                    ? 'jobs'
                    : 'friends'
              })
            ),
            ...(coursesResult.data || []).map(
              item => ({
                id: `course-${item.id}`,
                targetId: item.id,
                kind: 'course',
                title: item.title,
                subtitle:
                  item.language ||
                  'Course',
                section: 'courses'
              })
            ),
            ...(jobsResult.data || []).map(
              item => ({
                id: `job-${item.id}`,
                targetId: item.id,
                kind: 'job',
                title: item.title,
                subtitle:
                  [
                    item.organization,
                    item.city,
                    item.country
                  ]
                    .filter(Boolean)
                    .join(' · '),
                section: 'jobs'
              })
            ),
            ...((docsResult?.data || []).map(
              item => ({
                id: `doc-${item.id}`,
                targetId: item.id,
                kind: 'document',
                title: item.file_name,
                subtitle: 'Your document',
                section: 'docs'
              })
            ))
          ];

          setGlobalResults(
            merged.slice(0, 18)
          );
          setGlobalSearchBusy(false);

        },
        280
      );

    return () => {
      active = false;
      window.clearTimeout(timer);
    };

  }, [
    globalSearch,
    profile?.id,
    profile?.account_type
  ]);


  function openGlobalResult(
    item
  ) {
    clearDeepLinkTargets();

    if (item?.kind === 'person' && item.targetId) {
      setRequestedProfileId(item.targetId);
      setSection('friends');
    } else if (item?.kind === 'course' && item.targetId) {
      setRequestedCourseId(item.targetId);
      setSection('courses');
    } else if (item?.kind === 'document' && item.targetId) {
      setRequestedDocumentId(item.targetId);
      setSection('docs');
    } else {
      setSection(item.section);
    }

    setGlobalSearch('');
    setGlobalResults([]);
  }


  useEffect(() => {

    if (
      profile?.account_type === 'employer' &&
      !EMPLOYER_NAV.some(
        ([id]) => id === section
      )
    ) {
      setSection('jobs');
    }

  }, [
    profile?.account_type,
    section
  ]);


  useEffect(() => {
    try {
      window.sessionStorage.setItem('onstood.activeSection', section);
    } catch {
      // Ignore browser storage restrictions.
    }
  }, [section]);


  useEffect(() => {

    let active = true;

    async function initialize() {

      try {

        const user = session?.user;

        if (!user) {
          if (active) {
            setLoading(false);
          }
          return;
        }

        const { data, error } =
          await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .maybeSingle();

        if (error) {
          console.error(
            'Profile load error:',
            error
          );
        }

        if (!data) {

          const metadata =
            user.user_metadata || {};

          const accountType =
            metadata.account_type === 'employer'
              ? 'employer'
              : 'student';

          const newProfile = {
            id: user.id,
            account_type: accountType,
            name:
              metadata.name ||
              (accountType === 'employer'
                ? 'Employer'
                : 'Student'),
            surname: metadata.surname || '',
            university:
              accountType === 'student'
                ? metadata.university || ''
                : '',
            degree:
              accountType === 'student'
                ? metadata.degree || ''
                : '',
            year:
              accountType === 'student'
                ? metadata.year || ''
                : '',
            company_name:
              accountType === 'employer'
                ? metadata.company_name || ''
                : '',
            company_website:
              accountType === 'employer'
                ? metadata.company_website || ''
                : '',
            company_role:
              accountType === 'employer'
                ? metadata.company_role || ''
                : '',
            company_description:
              accountType === 'employer'
                ? metadata.company_description || ''
                : ''
          };

          const {
            data: createdProfile,
            error: createError
          } = await supabase
            .from('profiles')
            .insert(newProfile)
            .select()
            .single();

          if (createError) {

            console.error(
              'Profile creation error:',
              createError
            );

            if (active) {
              setProfile(newProfile);
            }

          } else if (active) {

            setProfile(createdProfile);

          }

        } else if (active) {

          setProfile(data);

        }

        // Referral attribution is isolated from normal profile loading.
        // It only records a valid invite for a newly-created, confirmed account.
        await claimStoredReferral(user);

      } catch (error) {

        console.error(
          'Application initialization error:',
          error
        );

      } finally {

        if (active) {
          setLoading(false);
        }

      }
    }

    initialize();

    return () => {
      active = false;
    };

  }, [session?.user?.id]);


  useEffect(() => {

    if (!session?.user?.id) {
      setAdminRole(null);
      setAdminRoleLoading(false);
      return;
    }


    let active = true;


    async function loadAdminRole() {

      setAdminRoleLoading(true);

      const {
        data,
        error
      } = await supabase
        .from('admin_memberships')
        .select('role,active')
        .eq(
          'user_id',
          session.user.id
        )
        .eq(
          'active',
          true
        )
        .maybeSingle();


      if (!active) {
        return;
      }


      if (error) {

        console.error(
          'Admin membership lookup error:',
          error
        );

        setAdminRole(null);

      } else {

        setAdminRole(
          data?.role || null
        );

      }


      setAdminRoleLoading(false);

    }


    loadAdminRole();


    return () => {
      active = false;
    };

  }, [session?.user?.id]);



  /*
   * =========================================================
   * REAL DASHBOARD OVERVIEW
   * One source of truth for Home + right sidebar.
   * =========================================================
   */

  useEffect(() => {

    if (!profile?.id) {
      return;
    }


    let active = true;


    async function loadOverview() {

      setOverviewLoading(true);


      const now =
        new Date().toISOString();


      const [
        connectionsResult,
        upcomingResult,
        tasksResult,
        documentsResult
      ] = await Promise.all([

        supabase
          .from('friend_requests')
          .select(
            'id',
            {
              count: 'exact',
              head: true
            }
          )
          .eq(
            'status',
            'accepted'
          )
          .or(
            `sender_id.eq.${profile.id},receiver_id.eq.${profile.id}`
          ),

        supabase
          .from('calendar_events')
          .select(
            'id',
            {
              count: 'exact',
              head: true
            }
          )
          .eq(
            'user_id',
            profile.id
          )
          .gte(
            'starts_at',
            now
          ),

        supabase
          .from('tasks')
          .select(
            'id',
            {
              count: 'exact',
              head: true
            }
          )
          .eq(
            'user_id',
            profile.id
          )
          .eq(
            'done',
            false
          ),

        supabase
          .from('documents')
          .select(
            'id',
            {
              count: 'exact',
              head: true
            }
          )
          .eq(
            'user_id',
            profile.id
          )

      ]);


      if (!active) {
        return;
      }


      const results = [
        connectionsResult,
        upcomingResult,
        tasksResult,
        documentsResult
      ];


      const firstError =
        results.find(result =>
          result.error
        )?.error;


      if (firstError) {

        console.error(
          'Dashboard overview error:',
          firstError
        );

      }


      setOverview({
        connections:
          connectionsResult.count || 0,
        upcoming:
          upcomingResult.count || 0,
        tasks:
          tasksResult.count || 0,
        documents:
          documentsResult.count || 0
      });


      setOverviewLoading(false);

    }


    loadOverview();


    return () => {
      active = false;
    };

  }, [
    profile?.id,
    section
  ]);


  /*
   * =========================================================
   * NOTIFICATIONS HELPERS
   * =========================================================
   */

  function getNotificationSection(kind) {
    return NOTIFICATION_SECTION_BY_KIND[kind] || null;
  }


  async function markSectionNotificationsRead(sectionId) {
    const kinds = NOTIFICATION_KINDS_BY_SECTION[sectionId] || [];

    if (kinds.length === 0 || !session?.user?.id) {
      return;
    }

    const readAt = new Date().toISOString();

    const { error } = await supabase
      .from('notifications')
      .update({ read_at: readAt })
      .eq('user_id', session.user.id)
      .in('kind', kinds)
      .is('read_at', null);

    if (error) {
      console.error('Mark notifications read error:', error);
      return;
    }

    setNotificationCounts(current => ({
      ...current,
      [sectionId]: 0
    }));

    setNotifications(current =>
      (Array.isArray(current) ? current : []).map(notification =>
        kinds.includes(notification.kind)
          ? { ...notification, read_at: readAt }
          : notification
      )
    );
  }


  function calculateNotificationCounts(data) {

    const counts = {};
    const list = Array.isArray(data) ? data : [];

    list.forEach(notification => {

      if (notification.read_at) {
        return;
      }

      const section =
        getNotificationSection(
          notification.kind
        );

      if (!section) {
        return;
      }

      counts[section] =
        (counts[section] || 0) + 1;

    });

    return counts;
  }

  // Keep badge counters derived from the notification list itself.
  // This prevents realtime UPDATE events from accidentally treating
  // the counts object as an array (the white-screen crash fixed here).
  useEffect(() => {
    setNotificationCounts(
      calculateNotificationCounts(
        Array.isArray(notifications) ? notifications : []
      )
    );
  }, [notifications]);


  const isChatMessageNotification = notification =>
    notification?.kind === 'message' ||
    notification?.kind === 'message_mention';

  const safeNotifications = Array.isArray(notifications) ? notifications : [];

  const generalNotifications =
    safeNotifications.filter(
      notification =>
        !isChatMessageNotification(notification) &&
        notification?.kind !== 'chat_request_cancelled'
    );

  const unreadNotificationCount =
    generalNotifications.filter(notification =>
      !notification.read_at
    ).length;

  const unreadMessageGroups = (() => {
    const groups = new Map();

    safeNotifications.forEach(notification => {
      if (
        notification.read_at ||
        !isChatMessageNotification(notification)
      ) {
        return;
      }

      const senderId =
        notification?.metadata?.sender_id || null;

      const conversationId =
        notification?.metadata?.conversation_id || null;

      const key =
        senderId ||
        conversationId ||
        notification.id;

      if (!key) {
        return;
      }

      const existing = groups.get(key);

      if (!existing) {
        groups.set(key, {
          key,
          senderId,
          conversationId,
          latest: notification,
          notificationIds:
            notification.id ? [notification.id] : [],
          unreadCount: 1
        });
        return;
      }

      existing.unreadCount += 1;

      if (notification.id) {
        existing.notificationIds.push(notification.id);
      }
    });

    return [...groups.values()];
  })();

  async function markNotificationIdsRead(ids) {
    const cleanIds = [...new Set((ids || []).filter(Boolean))];

    if (!cleanIds.length) {
      return;
    }

    const readAt = new Date().toISOString();

    const { error } = await supabase
      .from('notifications')
      .update({ read_at: readAt })
      .in('id', cleanIds);

    if (error) {
      console.error('Mark message notifications read error:', error);
      return;
    }

    setNotifications(current =>
      (Array.isArray(current) ? current : []).map(notification =>
        cleanIds.includes(notification.id)
          ? { ...notification, read_at: readAt }
          : notification
      )
    );

    setNotificationCounts(current => ({
      ...current,
      messages: Math.max(
        0,
        (current.messages || 0) - cleanIds.length
      )
    }));
  }

  async function markConversationMessageNotificationsRead(
    conversationId
  ) {
    if (!conversationId) {
      return;
    }

    const ids = safeNotifications
      .filter(notification =>
        !notification.read_at &&
        isChatMessageNotification(notification) &&
        notification?.metadata?.conversation_id === conversationId
      )
      .map(notification => notification.id)
      .filter(Boolean);

    await markNotificationIdsRead(ids);
  }

  async function openMessageNotificationGroup(group) {
    if (!group?.latest) {
      return;
    }

    // Close the floating notification UI before changing app state.
    // This avoids a stale overlay/render race while Messages/MiniChat mounts.
    setShowMessageNotifications(false);
    setShowNotifications(false);

    const metadata =
      group.latest?.metadata &&
      typeof group.latest.metadata === 'object'
        ? group.latest.metadata
        : {};

    const userId = group.senderId || metadata.sender_id || null;
    const conversationId =
      group.conversationId || metadata.conversation_id || null;

    try {
      // Navigation should never depend on the database update succeeding.
      // Mark-as-read is best-effort and happens after the destination is safe.
      openMiniChat({ userId, conversationId });
      await markNotificationIdsRead(group.notificationIds);
    } catch (error) {
      console.error('Open message notification error:', error);
      notify('Could not open this notification. Please try again.');
    }
  }

  async function markAllNotificationsRead() {

    if (!session?.user?.id) {
      return;
    }

    const ids = generalNotifications
      .filter(notification => !notification.read_at)
      .map(notification => notification.id)
      .filter(Boolean);

    if (!ids.length) {
      return;
    }

    const readAt = new Date().toISOString();

    const { error } = await supabase
      .from('notifications')
      .update({ read_at: readAt })
      .in('id', ids);

    if (error) {
      notify(error.message);
      return;
    }

    setNotifications(current =>
      (Array.isArray(current) ? current : []).map(notification =>
        ids.includes(notification.id)
          ? {
              ...notification,
              read_at:
                notification.read_at || readAt
            }
          : notification
      )
    );

    setNotificationCounts(current => {
      const next = { ...current };

      generalNotifications.forEach(notification => {
        if (notification.read_at) {
          return;
        }

        const section =
          getNotificationSection(notification.kind);

        if (section) {
          next[section] = Math.max(
            0,
            (next[section] || 0) - 1
          );
        }
      });

      return next;
    });
  }


  async function openNotification(notification) {
    if (!notification || typeof notification !== 'object') {
      return;
    }

    const kind = notification.kind || '';
    const targetSection = getNotificationSection(kind);
    const metadata =
      notification.metadata && typeof notification.metadata === 'object'
        ? notification.metadata
        : {};

    // Close both notification surfaces FIRST. The old flow awaited a Supabase
    // update while the floating panel was still mounted and then changed the
    // active section/chat state. On some navigation paths this could leave the
    // React tree in a broken intermediate state until a browser refresh.
    setShowNotifications(false);
    setShowMessageNotifications(false);

    try {
      // Route first. A temporary database/read-status problem must never make
      // navigation fail or blank the application.
      if (kind === 'message' || kind === 'message_mention') {
        openMiniChat({
          userId: metadata.sender_id || null,
          conversationId: metadata.conversation_id || null
        });
      } else if (kind === 'chat_request') {
        const senderId = metadata.sender_id || null;
        if (senderId) setRequestedProfileId(senderId);
        setSection('friends');
      } else if (['post_like','post_comment','comment_reply','comment_like'].includes(kind)) {
        setNotificationTarget({
          postId: metadata.post_id || null,
          commentId: metadata.comment_id || null,
          kind,
          nonce: Date.now()
        });
        setSection('home');
      } else if (targetSection && VALID_SECTIONS.has(targetSection)) {
        setSection(targetSection);
      }

      if (!notification.read_at && session?.user?.id) {
        const readAt = new Date().toISOString();
        const query = supabase
          .from('notifications')
          .update({ read_at: readAt });

        const { error } = notification.id
          ? await query.eq('id', notification.id)
          : await query
              .eq('user_id', session.user.id)
              .eq('kind', kind)
              .is('read_at', null);

        if (!error) {
          setNotifications(current =>
            (Array.isArray(current) ? current : []).map(item =>
              notification.id && item.id === notification.id
                ? { ...item, read_at: readAt }
                : item
            )
          );

          if (targetSection) {
            setNotificationCounts(current => ({
              ...current,
              [targetSection]: Math.max(0, (current[targetSection] || 0) - 1)
            }));
          }
        } else {
          console.error('Mark notification read error:', error);
        }
      }
    } catch (error) {
      console.error('Open notification error:', error);
      notify('Could not open this notification. Please try again.');
    }
  }


  /*
   * =========================================================
   * LOAD + REALTIME NOTIFICATIONS
   * =========================================================
   */

  useEffect(() => {

    if (!session?.user?.id) {
      return;
    }

    let active = true;

    async function loadNotifications() {

      const {
        data,
        error
      } = await supabase
        .from('notifications')
        .select('*')
        .eq(
          'user_id',
          session.user.id
        )
        .order(
          'created_at',
          {
            ascending: false
          }
        )
        .limit(30);

      if (error) {

        console.error(
          'Notifications load error:',
          error
        );

        return;
      }

      if (!active) {
        return;
      }

      setNotifications(data || []);

      setNotificationCounts(
        calculateNotificationCounts(data)
      );
    }

    loadNotifications();

    const channel =
      supabase
        .channel(
          `notifications-${session.user.id}`
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter:
              `user_id=eq.${session.user.id}`
          },
          payload => {
            const eventType = payload.eventType;
            const notification = payload.new;

            if (eventType === 'UPDATE') {
              if (notification?.kind === 'chat_request_cancelled') {
                setNotifications(current => (Array.isArray(current) ? current : []).filter(item => item.id !== notification.id));
                setNotificationCounts(current => ({
                  ...current,
                  messages: Math.max(0, (current.messages || 0) - 1)
                }));
                return;
              }
              setNotifications(current => {
                const safeCurrent = Array.isArray(current) ? current : [];
                return safeCurrent.map(item =>
                  item.id === notification.id ? notification : item
                );
              });
              return;
            }

            if (eventType !== 'INSERT' || !notification || notification.kind === 'chat_request_cancelled') {
              return;
            }

            setNotifications(current => [notification, ...(Array.isArray(current) ? current : [])]);

            if (!notification.read_at) {
              const section = getNotificationSection(notification.kind);
              if (section) {
                setNotificationCounts(current => ({
                  ...current,
                  [section]: (current[section] || 0) + 1
                }));
              }
            }

            setToast(notification.title || 'New notification');
            window.setTimeout(() => { setToast(''); }, 3200);
          }
        )
        .subscribe();

    return () => {

      active = false;

      supabase.removeChannel(
        channel
      );

    };

  }, [session?.user?.id]);



  /*
   * =========================================================
   * GLOBAL ONLINE PRESENCE
   * One channel for the whole app.
   * =========================================================
   */

  useEffect(() => {

    if (!session?.user?.id || !chatPresenceOpen) {
      setOnlineUserIds([]);
      return;
    }


    const channel =
      supabase.channel(
        'onstood-global-presence',
        {
          config: {
            presence: {
              key: session.user.id
            }
          }
        }
      );


    function syncPresence() {

      const state =
        channel.presenceState();

      const ids =
        Object.values(state)
          .flat()
          .map(item =>
            item?.user_id
          )
          .filter(Boolean);


      setOnlineUserIds(
        [...new Set(ids)]
      );

    }


    channel
      .on(
        'presence',
        {
          event: 'sync'
        },
        syncPresence
      )
      .on(
        'presence',
        {
          event: 'join'
        },
        syncPresence
      )
      .on(
        'presence',
        {
          event: 'leave'
        },
        syncPresence
      )
      .subscribe(
        async status => {

          if (
            status ===
            'SUBSCRIBED'
          ) {

            await channel.track({
              user_id:
                session.user.id,
              online_at:
                new Date()
                  .toISOString()
            });

          }

        }
      );


    return () => {

      supabase.removeChannel(
        channel
      );

    };

  }, [
    session?.user?.id,
    chatPresenceOpen
  ]);


  useEffect(() => {

    if (
      section === 'admin' &&
      !adminRole &&
      !adminRoleLoading
    ) {
      setSection('home');
    }

  }, [
    section,
    adminRole,
    adminRoleLoading
  ]);


  async function logout() {
    await supabase.auth.signOut();
  }


  function notify(message) {

    setToast(message);

    window.setTimeout(() => {
      setToast('');
    }, 2600);
  }


  function clearGlobalBrowserSelection() {
    try {
      window.getSelection?.()?.removeAllRanges?.();
    } catch {}
  }


  async function loadGlobalAiAccess() {
    if (!profile?.id) return;

    const { data, error } =
      await supabase.rpc('get_ai_usage');

    if (error) return;

    const row =
      Array.isArray(data)
        ? data[0]
        : data;

    const standardLimit =
      Number(row?.standard_limit ?? 5);

    const advancedLimit =
      Number(row?.advanced_limit ?? 0);

    const standardUsed =
      Number(row?.standard_used ?? 0);

    const advancedUsed =
      Number(row?.advanced_used ?? 0);

    setGlobalAiAccess({
      loaded: true,
      plan_code:
        row?.plan_code || 'free',
      standard_left:
        Math.max(
          0,
          standardLimit - standardUsed
        ),
      advanced_left:
        Math.max(
          0,
          advancedLimit - advancedUsed
        )
    });
  }


  function openMaterialInAi(
    materialText,
    mode = 'standard'
  ) {
    const cleanText =
      String(
        materialText || ''
      )
        .trim()
        .slice(0, 3000);

    if (!cleanText) {
      return;
    }

    const isAdvanced =
      mode === 'advanced';

    if (
      !isAdvanced &&
      globalAiAccess.loaded &&
      globalAiAccess.standard_left <= 0
    ) {
      notify(
        'Your standard AI allowance is finished.'
      );
      return;
    }

    if (
      isAdvanced &&
      (
        globalAiAccess.plan_code !== 'pro' ||
        globalAiAccess.advanced_left <= 0
      )
    ) {
      notify(
        'Advanced ONSTOOD AI is not active for this account.'
      );
      return;
    }

    setExternalAiAsk({
      id:
        `${Date.now()}-${Math.random()}`,
      text: cleanText,
      mode:
        isAdvanced
          ? 'advanced'
          : 'standard'
    });

    setSection('ai');
  }


  function openGlobalSelectionInAi(
    mode = 'standard'
  ) {
    const selectedText =
      globalSelectionAction?.text;

    if (!selectedText) return;

    const isAdvanced =
      mode === 'advanced';

    if (
      !isAdvanced &&
      globalAiAccess.loaded &&
      globalAiAccess.standard_left <= 0
    ) {
      notify(
        'Your standard AI allowance is finished.'
      );
      return;
    }

    if (
      isAdvanced &&
      (
        globalAiAccess.plan_code !== 'pro' ||
        globalAiAccess.advanced_left <= 0
      )
    ) {
      notify(
        'Advanced ONSTOOD AI is not active for this account.'
      );
      return;
    }

    setExternalAiAsk({
      id:
        `${Date.now()}-${Math.random()}`,
      text:
        selectedText.slice(0, 4000),
      mode:
        isAdvanced
          ? 'advanced'
          : 'standard'
    });

    setGlobalSelectionAction(null);
    clearGlobalBrowserSelection();
    setSection('ai');
  }




  useEffect(() => {
    if (!profile?.id) return;
    loadGlobalAiAccess();
  }, [profile?.id]);


  useEffect(() => {
    let selectionTimer = null;

    function scheduleGlobalSelectionCapture(delay = 24) {
      if (selectionTimer) {
        window.clearTimeout(selectionTimer);
      }

      selectionTimer = window.setTimeout(() => {
        const selection = window.getSelection?.();
        const selectedText = String(
          selection?.toString() || ''
        ).trim();

        if (
          !selection ||
          selection.rangeCount === 0 ||
          !selectedText
        ) {
          setGlobalSelectionAction(null);
          return;
        }

        const range = selection.getRangeAt(0);
        const startNode = range.startContainer;
        const endNode = range.endContainer;
        const startElement =
          startNode?.nodeType === 1
            ? startNode
            : startNode?.parentElement;
        const endElement =
          endNode?.nodeType === 1
            ? endNode
            : endNode?.parentElement;

        const appShell =
          document.querySelector('.app-shell');

        // Accept selections anywhere inside ONSTOOD, including
        // another member's Network/Profile timeline.
        if (
          !appShell ||
          !startElement ||
          !endElement ||
          !appShell.contains(startElement) ||
          !appShell.contains(endElement)
        ) {
          setGlobalSelectionAction(null);
          return;
        }

        if (
          startElement.closest(
            'input, textarea, [contenteditable="true"], .onstood-global-selection-toolbar'
          ) ||
          endElement.closest(
            'input, textarea, [contenteditable="true"], .onstood-global-selection-toolbar'
          )
        ) {
          return;
        }

        const rect = range.getBoundingClientRect();

        if (
          !rect ||
          (!rect.width && !rect.height)
        ) {
          setGlobalSelectionAction(null);
          return;
        }

        const toolbarWidth = Math.min(
          520,
          window.innerWidth - 20
        );

        const safeLeft = Math.max(
          10,
          Math.min(
            window.innerWidth - toolbarWidth - 10,
            rect.left +
              rect.width / 2 -
              toolbarWidth / 2
          )
        );

        const preferredTop = rect.top - 56;
        const safeTop =
          preferredTop >= 10
            ? preferredTop
            : rect.bottom + 10;

        setGlobalSelectionAction({
          text: selectedText.slice(0, 4000),
          left: safeLeft,
          top: safeTop
        });
      }, delay);
    }

    function handleGlobalPointerDown(event) {
      if (
        globalSelectionToolbarRef.current?.contains(
          event.target
        )
      ) {
        return;
      }

      // Do not clear an active selection at pointer-down time.
      // The browser may still be starting a new drag selection,
      // especially inside another user's profile timeline.
      const selection = window.getSelection?.();
      if (
        !selection ||
        !String(selection.toString() || '').trim()
      ) {
        setGlobalSelectionAction(null);
      }
    }

    function handleGlobalKeyDown(event) {
      if (event.key === 'Escape') {
        setGlobalSelectionAction(null);
        clearGlobalBrowserSelection();
      }
    }

    function handleSelectionChange() {
      scheduleGlobalSelectionCapture(45);
    }

    function handlePointerUp() {
      scheduleGlobalSelectionCapture(0);
    }

    document.addEventListener(
      'selectionchange',
      handleSelectionChange
    );
    document.addEventListener(
      'mouseup',
      handlePointerUp
    );
    document.addEventListener(
      'pointerup',
      handlePointerUp
    );
    document.addEventListener(
      'touchend',
      handlePointerUp
    );
    document.addEventListener(
      'keyup',
      handlePointerUp
    );
    document.addEventListener(
      'mousedown',
      handleGlobalPointerDown
    );
    window.addEventListener(
      'keydown',
      handleGlobalKeyDown
    );
    window.addEventListener(
      'scroll',
      () => setGlobalSelectionAction(null),
      true
    );

    return () => {
      if (selectionTimer) {
        window.clearTimeout(selectionTimer);
      }
      document.removeEventListener(
        'selectionchange',
        handleSelectionChange
      );
      document.removeEventListener(
        'mouseup',
        handlePointerUp
      );
      document.removeEventListener(
        'pointerup',
        handlePointerUp
      );
      document.removeEventListener(
        'touchend',
        handlePointerUp
      );
      document.removeEventListener(
        'keyup',
        handlePointerUp
      );
      document.removeEventListener(
        'mousedown',
        handleGlobalPointerDown
      );
      window.removeEventListener(
        'keydown',
        handleGlobalKeyDown
      );
    };
  }, []);


  if (loading) {
    return (
      <div className="loading">
        Loading <OnstoodWordmark />…
      </div>
    );
  }


  if (!profile) {
    return (
      <div className="loading">
        Unable to load your profile.
      </div>
    );
  }


  return (
    <div className="app-shell">

      {/* TOP BAR */}

      <header className="topbar">

        <button
          className="mobile-menu"
          onClick={() => setSection('home')}
        >
          ON
        </button>

        <div className="brand">
          <OnstoodWordmark /><span>.</span>
        </div>

        <div
          className="global-search"
          style={{
            position: 'relative'
          }}
        >
          <Search size={17} />
          <input
            name="global-search"
            placeholder={
              profile.account_type === 'employer'
                ? 'Search talent, jobs, companies…'
                : 'Search students, courses, jobs, documents…'
            }
            value={globalSearch}
            onChange={event =>
              setGlobalSearch(
                event.target.value
              )
            }
          />

          {(globalSearchBusy ||
            globalResults.length > 0) && (
            <div
              className="card"
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                right: 0,
                zIndex: 1000,
                padding: 8,
                maxHeight: 420,
                overflowY: 'auto',
                boxShadow:
                  '0 18px 50px rgba(15,23,42,0.18)'
              }}
            >
              {globalSearchBusy ? (
                <div className="empty compact">
                  Searching <OnstoodWordmark />…
                </div>
              ) : (
                globalResults.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      openGlobalResult(item)
                    }
                    style={{
                      width: '100%',
                      border: 0,
                      background: 'transparent',
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 10,
                      cursor: 'pointer'
                    }}
                  >
                    <b>{<OnstoodRichText>{item.title}</OnstoodRichText>}</b>
                    <small
                      className="muted"
                      style={{
                        display: 'block',
                        marginTop: 3
                      }}
                    >
                      {item.kind.toUpperCase()}
                      {' · '}
                      {item.subtitle}
                    </small>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="top-actions">
<NotificationBell
            show={showNotifications}
            unreadCount={unreadNotificationCount}
            notifications={generalNotifications}
            onToggle={() => {
              setShowMessageNotifications(false);
              setShowNotifications(
                current => !current
              );
            }}
            onClose={() =>
              setShowNotifications(false)
            }
            onMarkAllRead={
              markAllNotificationsRead
            }
            getTargetSection={
              getNotificationSection
            }
            onOpenNotification={
              openNotification
            }
          />

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="icon-btn"
              aria-label="Open message notifications"
              title="Messages"
              aria-expanded={showMessageNotifications}
              onClick={() => {
                setShowNotifications(false);
                setShowMessageNotifications(current => !current);
              }}
              style={{
                position: 'relative'
              }}
            >
              <Mail size={19} />

              {unreadMessageGroups.length > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -6,
                    right: -6,
                    minWidth: 18,
                    height: 18,
                    padding: '0 5px',
                    borderRadius: 999,
                    background: '#ef4444',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 10,
                    fontWeight: 800,
                    lineHeight: 1
                  }}
                >
                  {unreadMessageGroups.length > 99
                    ? '99+'
                    : unreadMessageGroups.length}
                </span>
              )}
            </button>

            {showMessageNotifications && (
              <>
                <button
                  type="button"
                  className="notification-backdrop"
                  aria-label="Close message notifications"
                  onClick={() => setShowMessageNotifications(false)}
                />

                <div
                  role="dialog"
                  aria-label="New messages"
                  className="notification-panel"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 12px)',
                    right: 0,
                    width: 'min(390px, 88vw)',
                    maxHeight: 'min(560px, 72vh)',
                    overflow: 'hidden',
                    background: '#fff',
                    border: '1px solid rgba(15,23,42,0.12)',
                    borderRadius: 16,
                    boxShadow: '0 22px 60px rgba(15,23,42,0.20)',
                    zIndex: 1000
                  }}
                >
                  <div
                    className="notification-panel-head"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '14px 16px',
                      borderBottom: '1px solid rgba(15,23,42,0.08)'
                    }}
                  >
                    <div>
                      <strong>Messages</strong>
                      <div
                        style={{
                          marginTop: 2,
                          fontSize: 12,
                          opacity: 0.65
                        }}
                      >
                        {unreadMessageGroups.length > 0
                          ? `${unreadMessageGroups.length} new ${unreadMessageGroups.length === 1 ? 'conversation' : 'conversations'}`
                          : 'No new messages'}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn subtle"
                      onClick={() => {
                        setShowMessageNotifications(false);
                        setMessageConversationId(null);
                        setMessageTargetUserId(null);
                        setSection('messages');
                      }}
                      style={{
                        padding: '7px 10px',
                        fontSize: 12
                      }}
                    >
                      All messages
                    </button>
                  </div>

                  <div
                    className="notification-list"
                    style={{
                      overflowY: 'auto',
                      maxHeight: 'min(490px, 64vh)'
                    }}
                  >
                    {unreadMessageGroups.length === 0 ? (
                      <div
                        style={{
                          padding: 24,
                          textAlign: 'center',
                          opacity: 0.65
                        }}
                      >
                        No new messages.
                      </div>
                    ) : (
                      unreadMessageGroups.map(group => {
                        const notification = group.latest;
                        const originalTitle =
                          notification.title || 'New message';
                        const title = /^Message from\s+/i.test(originalTitle)
                          ? originalTitle.replace(/^Message from\s+/i, 'New message from ')
                          : originalTitle;

                        return (
                          <button
                            key={group.key}
                            type="button"
                            className="notification-row"
                            onClick={() => openMessageNotificationGroup(group)}
                            style={{
                              width: '100%',
                              border: 0,
                              borderBottom: '1px solid rgba(15,23,42,0.07)',
                              background: 'rgba(59,130,246,0.07)',
                              padding: '13px 16px',
                              display: 'grid',
                              gridTemplateColumns: '10px 1fr auto',
                              gap: 10,
                              textAlign: 'left',
                              cursor: 'pointer',
                              color: 'inherit'
                            }}
                          >
                            <span
                              aria-hidden="true"
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                marginTop: 6,
                                background: '#2563eb'
                              }}
                            />

                            <span>
                              <strong
                                style={{
                                  display: 'block',
                                  fontSize: 13
                                }}
                              >
                                {title}
                              </strong>

                              {(notification.body || notification.message) && (
                                <span
                                  style={{
                                    display: 'block',
                                    marginTop: 3,
                                    fontSize: 12,
                                    lineHeight: 1.4,
                                    opacity: 0.72
                                  }}
                                >
                                  {notification.body || notification.message}
                                </span>
                              )}

                              <small
                                style={{
                                  display: 'block',
                                  marginTop: 5,
                                  opacity: 0.52
                                }}
                              >
                                {group.unreadCount > 1
                                  ? `${group.unreadCount} new messages · `
                                  : ''}
                                {notification.created_at
                                  ? fmtDate(notification.created_at)
                                  : ''}
                              </small>
                            </span>

                            <ChevronRight
                              size={15}
                              style={{
                                marginTop: 3,
                                opacity: 0.45
                              }}
                            />
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}
          </div>


          {profile.account_type !== 'employer' && (

            <button
              className="icon-btn ai-icon"
              onClick={() => setSection('ai')}
            >
              <Sparkles size={19} />
            </button>

          )}

          <button
            className="avatar-button"
            onClick={() => setSection('profile')}
          >
            <Avatar profile={profile} />
          </button>

        </div>

      </header>


      <div className="app-grid">

        {/* SIDEBAR */}

        <AppNavigation
          profile={profile}
          section={section}
          activeNav={activeNav}
          notificationCounts={
            notificationCounts
          }
          mobileMoreOpen={
            mobileMoreOpen
          }
          onSetMobileMoreOpen={
            setMobileMoreOpen
          }
          onNavigate={id => {
            clearDeepLinkTargets();
            setSection(id);
            markSectionNotificationsRead(id);
          }}
          onMobileNavigate={key => {
            clearDeepLinkTargets();
            if (key === 'messages') {
              markSectionNotificationsRead('messages');
              setMessageConversationId(null);
              setMessageTargetUserId(null);
            } else {
              markSectionNotificationsRead(key);
            }
            setSection(key);
          }}
          onProfile={() =>
            setSection('profile')
          }
          onLogout={logout}
          showAdmin={Boolean(adminRole)}
        />



        {/* MAIN */}

        <main className="content">

          <SectionErrorBoundary
            sectionKey={section}
          >

          {profile.account_type !== 'employer' && section === 'home' && (
            <HomePage
              profile={profile}
              go={setSection}
              notify={notify}
              overview={overview}
              overviewLoading={
                overviewLoading
              }
              onOpenProfile={openMemberProfile}
              onAskAiMaterial={
                openMaterialInAi
              }
              aiAccess={
                globalAiAccess
              }
              mobileTip={sidebarTip}
              mobileTipVisible={mobileHomeTipVisible}
              onMobileTipToggle={() => setMobileHomeTipVisible(current => !current)}
              onMobileTipPrevious={() => moveSidebarTip(-1)}
              onMobileTipNext={() => moveSidebarTip(1)}
              notificationTarget={notificationTarget}
              onNotificationTargetHandled={() => setNotificationTarget(null)}
            />
          )}

          {section === 'friends' && (
            <Friends
              profile={profile}
              notify={notify}
              onlineUserIds={onlineUserIds}
              requestedProfileId={requestedProfileId}
              onProfileOpened={personId => {
                clearDeepLinkTargets('profile');
                setRequestedProfileId(personId || null);
              }}
              onProfileClosed={() => {
                setRequestedProfileId(null);
              }}
              onOpenChat={personId => {
                openMiniChat({
                  userId: personId
                });
              }}
            />
          )}

          {!isMobileViewport &&
          miniChats.map(
            (chat, index) => (
              <MiniChat
                key={chat.key}
                profile={profile}
                notify={notify}
                targetUserId={
                  chat.userId
                }
                targetConversationId={
                  chat.conversationId
                }
                onlineUserIds={
                  onlineUserIds
                }
                index={index}
                onClose={() =>
                  closeMiniChat(
                    chat.key
                  )
                }
              />
            )
          )}

          {section === 'messages' && (
            <PostOffice
              profile={profile}
              notify={notify}
              onlineUserIds={onlineUserIds}
              requestedConversationId={messageConversationId}
              requestedUserId={messageTargetUserId}
              onConversationResolved={conversationId => {
                setMessageConversationId(conversationId);
                setMessageTargetUserId(null);
              }}
              onMessagesRead={conversationId =>
                markConversationMessageNotificationsRead(
                  conversationId
                )
              }
              onOpenMiniChat={
                isMobileViewport
                  ? null
                  : (
                      personId,
                      conversationId
                    ) => {
                      openMiniChat({
                        userId: personId,
                        conversationId
                      });
                    }
              }
            />
          )}

          {section === 'calendar' && (
            <Calendar
              profile={profile}
              notify={notify}
            />
          )}

          {section === 'tasks' && (
            <Tasks
              profile={profile}
              notify={notify}
            />
          )}

          {section === 'docs' && (
            <Documents
              profile={profile}
              notify={notify}
              requestedDocumentId={requestedDocumentId}
              onDocumentRouteChange={documentId => {
                clearDeepLinkTargets(documentId ? 'document' : null);
                setRequestedDocumentId(documentId || null);
              }}
            />
          )}

          {section === 'courses' && (
            <Courses
              profile={profile}
              notify={notify}
              requestedCourseId={requestedCourseId}
              onCourseRouteChange={courseId => {
                clearDeepLinkTargets(courseId ? 'course' : null);
                setRequestedCourseId(courseId || null);
              }}
            />
          )}

          {section === 'jobs' && (
            <Career
              profile={profile}
              notify={notify}
            />
          )}

          {section === 'ai' && (
            <AI
              profile={profile}
              externalAsk={
                externalAiAsk
              }
              onExternalAskConsumed={() =>
                setExternalAiAsk(null)
              }
              onUsageChanged={
                loadGlobalAiAccess
              }
            />
          )}

          {section === 'admin' && (
            adminRole ? (
              <AdminMfaGate
                profile={profile}
                role={adminRole}
                notify={notify}
              >
                <AdminControlCenter
                  profile={profile}
                  role={adminRole}
                  notify={notify}
                />
              </AdminMfaGate>
            ) : (
              <div className="empty card">
                <ShieldCheck size={28} />
                <h3>Admin access required.</h3>
              </div>
            )
          )}

          {section === 'settings' && (
            <SettingsPage
              profile={profile}
              setProfile={setProfile}
              notify={notify}
            />
          )}

          {section === 'profile' && (
            <MyProfile
              profile={profile}
              notify={notify}
              onEditProfile={() => setSection('settings')}
            />
          )}

          </SectionErrorBoundary>

        </main>


        {/* RIGHT SIDEBAR */}

        {profile.account_type !== 'employer' && (
        <aside className="rightbar">

          {sidebarTip && (
            <div
              className="card onstood-tips-carousel"
              onMouseEnter={() => setSidebarTipPaused(true)}
              onMouseLeave={() => setSidebarTipPaused(false)}
              style={{
                position: 'relative',
                overflow: 'hidden',
                padding: 16,
                minHeight: sidebarTipExpanded ? 238 : 210,
                border:
                  '1px solid rgba(99,102,241,.16)',
                background:
                  'linear-gradient(145deg, rgba(255,255,255,.99), rgba(245,243,255,.96))',
                transition: 'min-height .22s ease, box-shadow .22s ease',
                boxShadow:
                  '0 10px 28px rgba(79,70,229,.07)'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 9,
                  marginBottom: 12
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7
                  }}
                >
                  <span
                    style={{
                      width: 38,
                      height: 38,
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: 12,
                      background:
                        'linear-gradient(135deg, #5b55ff, #7c6cff)',
                      color: '#fff',
                      boxShadow:
                        '0 8px 20px rgba(91,85,255,.22)'
                    }}
                  >
                    <BookOpen size={19} />
                  </span>

                  <span
                    style={{
                      width: 30,
                      height: 30,
                      display: 'grid',
                      placeItems: 'center',
                      marginLeft: -13,
                      marginTop: 15,
                      borderRadius: 10,
                      background: '#fff',
                      border:
                        '1px solid rgba(99,102,241,.18)',
                      color: '#625bff',
                      boxShadow:
                        '0 5px 14px rgba(15,23,42,.08)'
                    }}
                  >
                    <Sparkles size={14} />
                  </span>

                  <div style={{ marginLeft: 2 }}>
                    <small
                      style={{
                        display: 'block',
                        fontSize: 9.5,
                        fontWeight: 900,
                        letterSpacing: '1px',
                        color: '#6558ff'
                      }}
                    >
                      <OnstoodWordmark />
                    </small>
                    <b
                      style={{
                        display: 'block',
                        fontSize: 13
                      }}
                    >
                      Tips & Tricks
                    </b>
                  </div>
                </div>

                <small
                  className="muted"
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    whiteSpace: 'nowrap'
                  }}
                >
                  {sidebarTipIndex + 1}/{ONSTOOD_SIDEBAR_TIPS.length}
                </small>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSidebarTipExpanded(current => !current)
                }
                style={{
                  width: '100%',
                  padding: 0,
                  border: 0,
                  background: 'transparent',
                  color: 'inherit',
                  textAlign: 'left',
                  cursor: 'pointer'
                }}
                title="Click for a quick explanation"
              >
                <small
                  style={{
                    display: 'block',
                    marginBottom: 5,
                    fontSize: 9.5,
                    fontWeight: 900,
                    letterSpacing: '.8px',
                    opacity: .52
                  }}
                >
                  {sidebarTip.eyebrow}
                </small>

                <h3
                  style={{
                    margin: '0 0 7px',
                    fontSize: 17,
                    lineHeight: 1.2
                  }}
                >
                  {sidebarTip.title}
                </h3>

                <p
                  style={{
                    margin: 0,
                    fontSize: 12.5,
                    lineHeight: 1.5,
                    display: '-webkit-box',
                    WebkitLineClamp: sidebarTipExpanded ? 'unset' : 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden'
                  }}
                >
                  {sidebarTip.text}
                </p>

                <small
                  style={{
                    display: 'block',
                    marginTop: 7,
                    color: '#6558ff',
                    fontWeight: 800,
                    fontSize: 10.5
                  }}
                >
                  {sidebarTipExpanded
                    ? 'Quick explanation open'
                    : 'Click to learn how it works'}
                </small>
              </button>

              {sidebarTipExpanded && (
                <button
                  type="button"
                  onClick={() =>
                    setSection(sidebarTip.section)
                  }
                  style={{
                    marginTop: 10,
                    padding: '7px 10px',
                    border:
                      '1px solid rgba(91,85,255,.18)',
                    borderRadius: 999,
                    background: 'rgba(91,85,255,.08)',
                    color: '#554cff',
                    cursor: 'pointer',
                    fontSize: 11,
                    fontWeight: 900
                  }}
                >
                  {sidebarTip.actionLabel} →
                </button>
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 13,
                  paddingTop: 10,
                  borderTop:
                    '1px solid rgba(99,102,241,.10)'
                }}
              >
                <button
                  type="button"
                  onClick={() => moveSidebarTip(-1)}
                  aria-label="Previous ONSTOOD tip"
                  title="Previous tip"
                  style={{
                    width: 29,
                    height: 29,
                    display: 'grid',
                    placeItems: 'center',
                    border:
                      '1px solid rgba(99,102,241,.15)',
                    borderRadius: 9,
                    background: '#fff',
                    color: '#6558ff',
                    cursor: 'pointer'
                  }}
                >
                  <ChevronLeft size={15} />
                </button>

                <div
                  style={{
                    display: 'flex',
                    gap: 5,
                    alignItems: 'center'
                  }}
                >
                  {ONSTOOD_SIDEBAR_TIPS.map((tip, index) => (
                    <button
                      key={tip.id}
                      type="button"
                      onClick={() => {
                        setSidebarTipIndex(index);
                        setSidebarTipExpanded(false);
                      }}
                      aria-label={`Open tip ${index + 1}`}
                      style={{
                        width: index === sidebarTipIndex ? 14 : 6,
                        height: 6,
                        padding: 0,
                        border: 0,
                        borderRadius: 999,
                        background:
                          index === sidebarTipIndex
                            ? '#6558ff'
                            : 'rgba(100,116,139,.25)',
                        cursor: 'pointer',
                        transition: 'width .2s ease'
                      }}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => moveSidebarTip(1)}
                  aria-label="Next ONSTOOD tip"
                  title="Next tip"
                  style={{
                    width: 29,
                    height: 29,
                    display: 'grid',
                    placeItems: 'center',
                    border:
                      '1px solid rgba(99,102,241,.15)',
                    borderRadius: 9,
                    background: '#fff',
                    color: '#6558ff',
                    cursor: 'pointer'
                  }}
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          )}

          {/*
            Reserved right-sidebar monetization slot.
            Later this can be:
            A) a permanent ad below Tips & Tricks, or
            B) one rotating slot: tip / ad / tip / ad.
            No ad is rendered until we intentionally enable it.
          */}

        </aside>
        )}

      </div>

      {profile.account_type !== 'employer' &&
      !isMobileViewport && (
        <div
          className={`onstood-chat-dock ${chatPresenceOpen ? 'is-open' : 'is-closed'}`}
          style={{
            position: 'fixed',
            right: 18,
            bottom: 18,
            width: chatPresenceOpen ? 'min(280px, calc(100vw - 24px))' : 'auto',
            zIndex: 10040
          }}
        >
          {chatPresenceOpen ? (
            <OnlineConnections
              profile={profile}
              onlineUserIds={onlineUserIds}
              notify={notify}
              onClose={() => {
                setChatPresenceOpen(false);
                setMiniChats([]);
              }}
              onOpenChat={personId => {
                openMiniChat({
                  userId: personId
                });
              }}
            />
          ) : (
            <button
              type="button"
              className="onstood-chat-launcher"
              onClick={() => setChatPresenceOpen(true)}
              title="Open chat and go online"
              aria-label="Open chat and go online"
            >
              <span className="onstood-chat-launcher-icon"><MessageCircle size={18} /></span>
              <span>Chat</span>
              <i aria-hidden="true" />
            </button>
          )}
        </div>
      )}


      <style>{`
          .onstood-wordmark,
          .onstood-wordmark * {
            text-transform: none !important;
          }

        @keyframes onstoodGlobalSelectionFlow {
          0% {
            transform: translateX(-125%);
            opacity: 0;
          }
          14% {
            opacity: .9;
          }
          72% {
            opacity: .58;
          }
          100% {
            transform: translateX(250%);
            opacity: 0;
          }
        }

        @keyframes onstoodGlobalSelectionLed {
          0%, 100% {
            opacity: .5;
            box-shadow:
              0 0 5px rgba(96,165,250,.7),
              0 0 11px rgba(99,102,241,.28);
          }
          50% {
            opacity: 1;
            box-shadow:
              0 0 8px rgba(125,211,252,.95),
              0 0 19px rgba(99,102,241,.55);
          }
        }

        .onstood-global-selection-toolbar {
          position: fixed;
          z-index: 70000;
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px;
          border: 1px solid rgba(148,163,184,.28);
          border-radius: 14px;
          background: rgba(255,255,255,.96);
          backdrop-filter: blur(15px);
          box-shadow:
            0 16px 45px rgba(15,23,42,.18),
            inset 0 1px 0 rgba(255,255,255,.92);
        }

        .onstood-global-selection-chip {
          position: relative;
          overflow: hidden;
          isolation: isolate;
          min-height: 34px;
          padding: 0 11px;
          border-radius: 10px;
          border: 1px solid rgba(99,102,241,.30);
          color: #fff;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: .35px;
          white-space: nowrap;
          cursor: pointer;
          box-shadow:
            inset 0 0 18px rgba(96,165,250,.10),
            0 0 16px rgba(99,102,241,.18);
          transition:
            transform .16s ease,
            box-shadow .16s ease,
            opacity .16s ease;
        }

        .onstood-global-selection-chip.standard {
          background:
            radial-gradient(circle at 72% 50%,rgba(56,189,248,.18),transparent 35%),
            linear-gradient(135deg,#172554,#312e81);
        }

        .onstood-global-selection-chip.advanced {
          background:
            radial-gradient(circle at 70% 50%,rgba(125,211,252,.22),transparent 34%),
            linear-gradient(135deg,#09111f,#202b55);
        }

        .onstood-global-selection-chip:not(:disabled):hover {
          transform: translateY(-1px);
          box-shadow:
            inset 0 0 20px rgba(96,165,250,.14),
            0 0 23px rgba(99,102,241,.32);
        }

        .onstood-global-selection-chip:disabled {
          opacity: .38;
          cursor: default;
          box-shadow: none;
        }

        .onstood-global-selection-flow {
          position: absolute;
          inset: 0 auto 0 0;
          width: 36%;
          z-index: 1;
          background:
            linear-gradient(
              90deg,
              transparent,
              rgba(125,211,252,.28),
              rgba(167,139,250,.30),
              transparent
            );
          animation:
            onstoodGlobalSelectionFlow 1.85s linear infinite;
          pointer-events: none;
        }

        .onstood-global-selection-chip.advanced
        .onstood-global-selection-flow {
          animation-duration: 1.5s;
        }

        .onstood-global-selection-led {
          position: relative;
          z-index: 3;
          display: inline-block;
          width: 6px;
          height: 6px;
          margin-right: 7px;
          border-radius: 999px;
          background: #7dd3fc;
          animation:
            onstoodGlobalSelectionLed 1.35s ease-in-out infinite;
          vertical-align: middle;
        }

        .onstood-global-selection-chip:disabled
        .onstood-global-selection-flow {
          display: none;
        }

        .onstood-global-selection-chip:disabled
        .onstood-global-selection-led {
          background: #64748b;
          animation: none;
          box-shadow: none;
        }

        .onstood-global-selection-label {
          position: relative;
          z-index: 4;
        }

        
        /* =====================================================
           ONSTOOD VISUAL POLISH PASS 1
           Visual consistency only. No feature logic changes.
           ===================================================== */

        :root {
          --onstood-radius-sm: 10px;
          --onstood-radius-md: 14px;
          --onstood-radius-lg: 18px;
          --onstood-shadow-soft:
            0 8px 24px rgba(15,23,42,.06);
          --onstood-shadow-modal:
            0 24px 70px rgba(15,23,42,.18);
        }

        .card {
          border-radius:
            var(--onstood-radius-md);
        }

        .btn {
          min-height: 36px;
          border-radius:
            var(--onstood-radius-sm);
          font-weight: 700;
          transition:
            transform .14s ease,
            box-shadow .14s ease,
            background-color .14s ease,
            border-color .14s ease;
        }

        .btn.primary {
          box-shadow:
            0 5px 14px rgba(79,70,229,.15);
        }

        .icon-btn {
          border-radius:
            var(--onstood-radius-sm);
          transition:
            transform .14s ease,
            background-color .14s ease;
        }

        .btn:active,
        .icon-btn:active {
          transform: translateY(1px);
        }

        input:not([type="file"]),
        textarea,
        select {
          border-radius:
            var(--onstood-radius-sm);
          transition:
            border-color .14s ease,
            box-shadow .14s ease;
        }

        input:not([type="file"]):focus,
        textarea:focus,
        select:focus {
          outline: none;
          box-shadow:
            0 0 0 3px rgba(37,99,235,.10);
        }

        .page-heading h1,
        .page-heading h2,
        .card h2,
        .card h3 {
          letter-spacing: -0.02em;
        }

        .muted {
          line-height: 1.45;
        }

        [role="dialog"] > .card {
          border-radius:
            var(--onstood-radius-lg);
          box-shadow:
            var(--onstood-shadow-modal);
        }

        .conversation-options-menu {
          border-radius:
            var(--onstood-radius-lg) !important;
        }

        .empty {
          border-radius:
            var(--onstood-radius-md);
        }

        
        
        .onstood-network-list-search {
          width: min(320px, 100%);
        }

        .onstood-network-connection-row {
          transition:
            border-color .14s ease,
            box-shadow .14s ease,
            transform .14s ease;
        }

        
        .onstood-document-preview-card {
          border: 1px solid rgba(15,23,42,.09);
          border-radius: 14px;
          background: #fff;
          box-shadow: 0 6px 18px rgba(15,23,42,.045);
          max-width: 100%;
        }

        .onstood-document-preview-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 10px 12px;
          border-top: 1px solid rgba(15,23,42,.07);
          background: rgba(248,250,252,.94);
        }

        .onstood-pdf-preview-shell {
          background: #eef2f7;
          min-height: 220px;
        }

        
        .postoffice-message-scroll {
          scroll-behavior: auto !important;
        }

@media (max-width: 640px) {
          .onstood-document-preview-footer {
            padding: 9px 10px;
          }

          .onstood-document-preview-card iframe {
            height: 260px !important;
          }
        }

@media (hover: hover) and (pointer: fine) {
          .onstood-network-connection-row:hover {
            border-color:
              rgba(37,99,235,.20) !important;
            box-shadow:
              0 8px 22px rgba(15,23,42,.06);
          }
        }

        @media (max-width: 900px) {
          .onstood-home-suggestion-row {
            grid-template-columns:
              repeat(2, minmax(0,1fr))
              !important;
          }
        }

        @media (max-width: 640px) {
          .onstood-network-list-search {
            width: 100%;
            margin-left: 0 !important;
          }

          .onstood-network-connection-fields {
            grid-template-columns:
              minmax(0,1fr) !important;
            gap: 2px !important;
          }

          .onstood-network-connection-row {
            padding:
              11px 12px !important;
          }

          .onstood-home-people-suggestions {
            margin-left: 0;
            margin-right: 0;
          }

          .onstood-home-suggestion-row {
            display: flex !important;
            gap: 8px !important;
            overflow-x: auto;
            scroll-snap-type:
              x proximity;
            padding-bottom: 3px;
            -webkit-overflow-scrolling:
              touch;
          }

          .onstood-home-suggestion-item {
            min-width:
              min(82vw, 310px) !important;
            scroll-snap-align:
              start;
          }
        }

@media (max-width: 620px) {
          .onstood-message-category-grid {
            grid-template-columns:
              minmax(0, 1fr) !important;
          }
        }

@media (hover: hover) and (pointer: fine) {
          .btn:not(:disabled):hover {
            transform: translateY(-1px);
          }

          .card.person:hover {
            box-shadow:
              var(--onstood-shadow-soft);
          }
        }

        @media (max-width: 1024px) {
          .app-grid {
            padding-bottom:
              calc(
                96px +
                env(safe-area-inset-bottom)
              ) !important;
          }

          .page-heading {
            margin-bottom: 14px !important;
          }

          .page-heading h1,
          .page-heading h2 {
            line-height: 1.08 !important;
          }

          [role="dialog"] {
            padding:
              max(12px, env(safe-area-inset-top))
              12px
              max(12px, env(safe-area-inset-bottom))
              !important;
          }

          [role="dialog"] > .card {
            max-height:
              calc(
                100dvh -
                24px -
                env(safe-area-inset-top) -
                env(safe-area-inset-bottom)
              );
            overflow-y: auto;
            overscroll-behavior: contain;
          }

          input:not([type="file"]),
          textarea,
          select {
            font-size: 16px !important;
          }

          .btn {
            min-height: 38px;
          }

          .icon-btn {
            min-width: 36px;
            min-height: 36px;
          }

          .empty {
            padding: 22px 16px;
          }
        }

@media (max-width: 720px) {
          .onstood-global-selection-toolbar {
            max-width: calc(100vw - 16px);
            gap: 4px;
            padding: 5px;
          }

          .onstood-global-selection-chip {
            padding: 0 7px;
            font-size: 9px;
            letter-spacing: .15px;
          }
        }

        .mobile-chat-back {
          display: none !important;
        }


        .mobile-admin-fab { display: none; }

        .mobile-bottom-nav,
        .mobile-more-backdrop {
          display: none;
        }


        .notification-backdrop {
          position: fixed;
          inset: 0;
          z-index: 999;
          border: 0;
          padding: 0;
          margin: 0;
          background: transparent;
        }

        .notification-panel {
          z-index: 1000 !important;
        }

        /* ===================================================
           ONSTOOD RESPONSIVE FOUNDATION
           Desktop: >= 1181px
           Tablet browser: 768px - 1180px
           =================================================== */

        @media (min-width: 1181px) {
          .app-grid {
            min-width: 0;
          }

          .content,
          .sidebar,
          .rightbar {
            min-width: 0;
          }
        }

        @media (min-width: 768px) and (max-width: 1180px) {
          html,
          body,
          #root {
            width: 100%;
            max-width: 100%;
            overflow-x: hidden;
          }

          .app-shell {
            width: 100%;
            max-width: 100vw;
            overflow-x: hidden;
          }

          .topbar {
            width: 100%;
            max-width: 100vw;
            box-sizing: border-box;
            padding-left: 14px !important;
            padding-right: 14px !important;
            gap: 10px !important;
          }

          .topbar .brand {
            flex: 0 0 auto;
          }

          .global-search {
            min-width: 0 !important;
            flex: 1 1 260px !important;
            max-width: none !important;
          }

          .global-search input {
            width: 100% !important;
            min-width: 0 !important;
            box-sizing: border-box !important;
          }

          .top-actions {
            flex: 0 0 auto;
            gap: 5px !important;
          }

          .app-grid {
            display: grid !important;
            grid-template-columns:
              minmax(160px, 190px)
              minmax(0, 1fr) !important;
            gap: 14px !important;
            width: 100% !important;
            max-width: 100vw !important;
            padding-left: 12px !important;
            padding-right: 12px !important;
            box-sizing: border-box !important;
          }

          .sidebar {
            width: auto !important;
            min-width: 0 !important;
            max-width: 190px !important;
          }

          .sidebar .profile-mini {
            min-width: 0 !important;
          }

          .sidebar .profile-mini > div {
            min-width: 0 !important;
          }

          .sidebar .profile-mini b,
          .sidebar .profile-mini small {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }

          .sidebar nav button {
            min-width: 0 !important;
            gap: 8px !important;
            padding-left: 10px !important;
            padding-right: 10px !important;
          }

          .sidebar nav button > span:last-of-type {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }

          .content {
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
            overflow-x: hidden;
          }

          .rightbar {
            display: none !important;
          }

          .hero,
          .card,
          .feed-card,
          .post-card {
            max-width: 100%;
            box-sizing: border-box;
          }

          .hero {
            overflow: hidden;
          }

          .grid2,
          .two-col {
            grid-template-columns:
              repeat(2, minmax(0, 1fr)) !important;
          }

          .people-grid {
            grid-template-columns:
              repeat(2, minmax(0, 1fr)) !important;
          }

          .page-heading {
            gap: 12px !important;
            flex-wrap: wrap !important;
          }

          .page-heading .search-box {
            width: min(100%, 320px) !important;
          }

          .post-card img,
          .post-card video {
            max-width: 100%;
          }

          .onstood-global-selection-toolbar {
            max-width: calc(100vw - 24px);
          }

          .onstood-mini-chat-shell {
            max-width: min(360px, calc(100vw - 24px)) !important;
          }
        }

        @media (min-width: 768px) and (max-width: 900px) {
          .app-grid {
            grid-template-columns:
              150px minmax(0, 1fr) !important;
            gap: 10px !important;
            padding-left: 8px !important;
            padding-right: 8px !important;
          }

          .sidebar {
            max-width: 150px !important;
          }

          .sidebar nav button {
            font-size: 13px !important;
          }

          .sidebar .profile-mini small {
            display: none !important;
          }

          .topbar {
            padding-left: 10px !important;
            padding-right: 10px !important;
          }

          .global-search input {
            font-size: 13px !important;
          }

          .people-grid {
            grid-template-columns:
              minmax(0, 1fr) !important;
          }

          .grid2,
          .two-col {
            grid-template-columns:
              minmax(0, 1fr) !important;
          }
        }


        .onstood-home-mobile-tip { display: none !important; }
        @media (max-width: 1024px) {
          .onstood-home-welcome.mobile-tip-active { display: none !important; }
          .onstood-home-mobile-tip.active { display: grid !important; grid-template-columns: 34px minmax(0,1fr) 34px; align-items: center; gap: 7px; min-height: 150px; }
          .onstood-home-mobile-tip .onstood-mobile-tip-body h3 { margin: 4px 0 7px; font-size: 19px; line-height: 1.15; }
          .onstood-home-mobile-tip .onstood-mobile-tip-body p { margin: 0; font-size: 12px; line-height: 1.38; }
        }

        .onstood-mobile-home-tip { display: none; }
        .onstood-auth-powered-shell { min-height: 100dvh; position: relative; }
        .onstood-auth-powered { position: fixed; left: 0; right: 0; bottom: 7px; z-index: 4; text-align: center; font-size: 9px; font-weight: 700; letter-spacing: .55px; color: rgba(71,85,105,.55); pointer-events: none; }

        @media (max-width: 1024px) {
          .onstood-mobile-home-tip {
            display: grid; grid-template-columns: 32px minmax(0,1fr) 32px; align-items: center;
            gap: 6px; width: 100%; box-sizing: border-box; margin: 0 0 10px; padding: 7px 8px;
            border: 1px solid rgba(99,102,241,.16); border-radius: 15px;
            background: linear-gradient(135deg, rgba(255,255,255,.99), rgba(245,243,255,.97));
            box-shadow: 0 7px 20px rgba(79,70,229,.06);
          }
          .onstood-mobile-tip-arrow { border: 0; background: transparent; font-size: 24px; line-height: 1; opacity: .48; cursor: pointer; }
          .onstood-mobile-tip-body { min-width: 0; border: 0; background: transparent; text-align: left; padding: 0; cursor: pointer; }
          .onstood-mobile-tip-body small { display: block; font-size: 8px; font-weight: 900; letter-spacing: .75px; color: #6558ff; margin-bottom: 2px; }
          .onstood-mobile-tip-body b { display: block; font-size: 12px; line-height: 1.18; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .onstood-mobile-tip-body span { display: block; margin-top: 4px; font-size: 10px; line-height: 1.28; color: #64748b; }
        }

        /* Mobile browser foundation */
        @media (max-width: 1024px) {
          html,
          body,
          #root {
            width: 100%;
            max-width: 100%;
            overflow-x: hidden;
          }

          body {
            -webkit-text-size-adjust: 100%;
          }

          /* Mobile scroll stability: keep the document as the main vertical
             scroller. This avoids Android Chrome getting trapped inside
             nested layout containers while preserving horizontal clipping. */
          html,
          body {
            min-height: 100%;
            height: auto;
            overflow-y: auto !important;
            overscroll-behavior-y: auto !important;
            /* Let Android Chrome own the native one-finger gesture.
               Explicit pan-y here was still being treated as a gesture
               boundary on some mobile layouts. */
            touch-action: auto !important;
            -webkit-overflow-scrolling: touch;
          }

          #root {
            min-height: 100dvh;
            height: auto;
          }

          .app-shell {
            width: 100%;
            max-width: 100vw;
            min-height: 100dvh;
            height: auto;
            overflow-x: hidden;
            overflow-y: visible;
          }

          .app-grid,
          .content {
            height: auto !important;
            min-height: 0;
            overflow-y: visible !important;
            touch-action: auto !important;
            overscroll-behavior-y: auto !important;
          }

          .topbar {
            width: 100%;
            max-width: 100vw;
            box-sizing: border-box;
            padding: 8px 10px !important;
            gap: 7px !important;
          }

          .topbar .brand {
            flex: 0 0 auto;
            font-size: 19px !important;
          }

          .global-search {
            min-width: 0 !important;
            flex: 1 1 auto !important;
            max-width: none !important;
          }

          .global-search input {
            width: 100% !important;
            min-width: 0 !important;
            box-sizing: border-box !important;
            font-size: 13px !important;
          }

          .top-actions {
            flex: 0 0 auto;
            gap: 2px !important;
          }


          /* Mobile notifications */
          .notification-panel {
            position: fixed !important;
            top: 76px !important;
            left: 8px !important;
            right: 8px !important;
            width: auto !important;
            max-width: none !important;
            max-height: calc(100dvh - 96px) !important;
            border-radius: 16px !important;
          }

          .notification-panel-head {
            gap: 8px !important;
            padding: 10px 12px !important;
          }

          .notification-panel-head strong {
            font-size: 14px !important;
          }

          .notification-panel-head .btn {
            padding: 6px 8px !important;
            font-size: 10px !important;
            white-space: nowrap !important;
          }

          .notification-list {
            max-height: calc(100dvh - 154px) !important;
          }

          .notification-row {
            padding: 8px 9px !important;
            gap: 6px !important;
            grid-template-columns: 7px minmax(0,1fr) 14px !important;
          }

          .notification-row strong {
            font-size: 11.5px !important;
            line-height: 1.2 !important;
          }

          .notification-row span {
            font-size: 10.5px !important;
            line-height: 1.25 !important;
          }

          .notification-row small {
            font-size: 9.5px !important;
            margin-top: 2px !important;
          }


          .onstood-post-composer {
            padding: 10px !important;
          }

          .onstood-post-composer textarea {
            font-size: 16px !important;
          }

          .onstood-post-composer .btn,
          .onstood-post-composer select {
            min-height: 40px !important;
          }

          /* Mobile ONSTOOD AI: history becomes a small top strip,
             while the conversation gets the screen. */
          .onstood-ai-workspace {
            display: flex !important;
            flex-direction: column !important;
            min-height: calc(100dvh - 220px) !important;
          }

          .onstood-ai-history {
            width: 100% !important;
            max-width: 100% !important;
            border-right: 0 !important;
            border-bottom: 1px solid rgba(0,0,0,.08) !important;
            padding: 8px 10px !important;
            gap: 6px !important;
            flex: 0 0 auto !important;
          }

          .onstood-ai-history > div:first-child {
            display: none !important;
          }

          .onstood-ai-history > small {
            display: none !important;
          }

          .onstood-ai-history > div:last-child {
            display: flex !important;
            gap: 6px !important;
            overflow-x: auto !important;
            overflow-y: hidden !important;
            max-height: none !important;
            padding-bottom: 2px !important;
            scrollbar-width: none;
          }

          .onstood-ai-history > div:last-child::-webkit-scrollbar {
            display: none;
          }

          .onstood-ai-history > div:last-child button {
            flex: 0 0 auto !important;
            width: auto !important;
            max-width: 190px !important;
            min-width: 120px !important;
            margin: 0 !important;
            padding: 7px 9px !important;
          }

          .onstood-ai-history > div:last-child button b {
            font-size: 11px !important;
          }

          .onstood-ai-history > div:last-child button small {
            font-size: 9px !important;
          }

          .onstood-ai-chat {
            min-height: 0 !important;
            flex: 1 1 auto !important;
          }

          .onstood-ai-messages {
            min-height: 0 !important;
            max-height: none !important;
            flex: 1 1 auto !important;
            overflow-y: auto !important;
            overscroll-behavior: contain;
            padding: 12px !important;
          }

          .onstood-ai-composer-wrap {
            padding: 9px !important;
            background: #fff !important;
            position: sticky !important;
            bottom: 0 !important;
            z-index: 18 !important;
          }

          .onstood-ai-usage-row {
            gap: 5px !important;
            margin-bottom: 6px !important;
          }

          .onstood-ai-usage-row small {
            font-size: 9.5px !important;
          }

          .onstood-ai-composer {
            gap: 6px !important;
          }

          .onstood-ai-composer input {
            min-width: 0 !important;
            font-size: 16px !important;
          }

          .onstood-ai-composer .onstood-advanced-chip {
            width: 118px !important;
            min-width: 118px !important;
            padding: 0 7px !important;
          }

          .onstood-ai-composer .onstood-chip-title {
            font-size: 8px !important;
            letter-spacing: .35px !important;
          }

          .onstood-ai-composer .onstood-chip-count {
            display: none !important;
          }

          .top-actions .icon-btn {
            width: 34px !important;
            height: 34px !important;
          }

          .avatar-button {
            width: 36px !important;
            height: 36px !important;
          }

          .app-grid {
            display: block !important;
            width: 100% !important;
            max-width: 100vw !important;
            padding: 0 10px calc(88px + env(safe-area-inset-bottom)) !important;
            box-sizing: border-box !important;
          }

          .desktop-sidebar {
            display: none !important;
          }

          .mobile-admin-fab {
            display: flex !important;
            position: fixed;
            right: 14px;
            bottom: calc(82px + env(safe-area-inset-bottom));
            z-index: 23990;
            align-items: center;
            gap: 6px;
            border: 1px solid rgba(79,70,229,.22);
            border-radius: 999px;
            padding: 9px 12px;
            background: rgba(255,255,255,.97);
            color: #4338ca;
            box-shadow: 0 10px 30px rgba(15,23,42,.16);
            font-size: 11px;
            font-weight: 900;
          }

          .mobile-bottom-nav {
            position: fixed;
            display: grid !important;
            grid-template-columns: repeat(5, minmax(0, 1fr));
            left: 8px;
            right: 8px;
            bottom: max(8px, env(safe-area-inset-bottom));
            z-index: 24000;
            min-height: 62px;
            padding: 6px 5px;
            border: 1px solid rgba(148,163,184,.22);
            border-radius: 20px;
            background: rgba(255,255,255,.97);
            backdrop-filter: blur(18px);
            box-shadow: 0 14px 40px rgba(15,23,42,.16);
          }

          .mobile-nav-item {
            position: relative;
            border: 0;
            background: transparent;
            min-width: 0;
            min-height: 50px;
            padding: 5px 2px;
            border-radius: 14px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 2px;
            color: #64748b;
            font-size: 10px;
            font-weight: 800;
            cursor: pointer;
          }

          .mobile-nav-item.active {
            color: #4338ca;
            background: rgba(79,70,229,.09);
          }

          .mobile-nav-item span {
            max-width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }

          .mobile-nav-badge {
            position: absolute;
            top: 2px;
            right: 18%;
            min-width: 16px;
            height: 16px;
            padding: 0 4px;
            border-radius: 999px;
            display: grid;
            place-items: center;
            background: #ef4444;
            color: #fff !important;
            font-size: 9px;
            line-height: 1;
            box-shadow: 0 0 0 2px #fff;
          }

          .mobile-more-backdrop {
            position: fixed;
            inset: 0;
            z-index: 25000;
            display: flex !important;
            align-items: flex-end;
            background: rgba(15,23,42,.30);
          }

          .mobile-more-sheet {
            width: 100%;
            max-height: min(68dvh, 520px);
            overflow-y: auto;
            padding:
              8px 14px
              calc(18px + env(safe-area-inset-bottom));
            border-radius: 24px 24px 0 0;
            background: #fff;
            box-shadow: 0 -18px 50px rgba(15,23,42,.18);
          }

          .mobile-more-handle {
            width: 38px;
            height: 4px;
            border-radius: 999px;
            background: rgba(100,116,139,.28);
            margin: 2px auto 10px;
          }

          .mobile-more-title {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            font-size: 17px;
            font-weight: 900;
            padding: 2px 2px 12px;
          }

          .mobile-more-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(0,1fr));
            gap: 9px;
          }

          .mobile-more-grid button {
            border: 1px solid rgba(148,163,184,.20);
            background: rgba(248,250,252,.92);
            border-radius: 15px;
            min-height: 74px;
            padding: 10px 6px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 6px;
            color: #334155;
            font-size: 11px;
            font-weight: 800;
          }

          .content {
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
            overflow-x: hidden !important;
          }

          .rightbar {
            display: none !important;
          }

          .hero,
          .card,
          .feed-card,
          .post-card {
            width: 100% !important;
            max-width: 100% !important;
            min-width: 0 !important;
            box-sizing: border-box !important;
          }

          .hero {
            padding: 18px !important;
            border-radius: 18px !important;
            overflow: hidden !important;
          }

          .hero h1 {
            font-size: clamp(25px, 8vw, 34px) !important;
            line-height: 1.06 !important;
          }

          .page-heading {
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 10px !important;
          }

          .page-heading .search-box,
          .search-box {
            width: 100% !important;
            max-width: 100% !important;
            box-sizing: border-box !important;
          }

          .grid2,
          .two-col,
          .people-grid {
            grid-template-columns: minmax(0, 1fr) !important;
          }

          .post-card img,
          .post-card video,
          .card img,
          .card video {
            max-width: 100% !important;
            height: auto;
          }

          input,
          textarea,
          select,
          button {
            max-width: 100%;
            box-sizing: border-box;
          }

          textarea {
            resize: vertical;
          }

          .onstood-global-selection-toolbar {
            left: 8px !important;
            right: 8px !important;
            width: auto !important;
            max-width: calc(100vw - 16px) !important;
            justify-content: center !important;
            overflow-x: auto !important;
          }

          .onstood-global-selection-chip {
            min-width: max-content;
          }

          .onstood-mini-chat-shell {
            display: none !important;
          }

          .mobile-chat-back {
            display: inline-grid !important;
            place-items: center !important;
            width: 36px !important;
            height: 36px !important;
            flex: 0 0 36px !important;
            font-size: 20px !important;
          }

          .postoffice-layout {
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
          }

          .postoffice-inbox-card {
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
          }

          .postoffice-layout.conversation-open
          .postoffice-inbox-card {
            display: none !important;
          }

          .postoffice-conversation-card {
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
            min-height: 0 !important;
            height: auto !important;
            max-height: none !important;
            border-radius: 16px !important;
            overflow: hidden !important;
          }

          /* The conversation card is rendered only when a real conversation
             or chat-request target is selected. Keep both visible on mobile. */
          .postoffice-conversation-card {
            display: flex !important;
            min-height: 0 !important;
            height:
              var(
                --onstood-mobile-chat-height,
                calc(100dvh - 242px)
              ) !important;
            max-height:
              var(
                --onstood-mobile-chat-height,
                calc(100dvh - 242px)
              ) !important;
            margin-bottom: 0 !important;
            overflow: hidden !important;
          }

          .postoffice-message-scroll {
            flex: 1 1 auto !important;
            min-height: 0 !important;
            overflow-y: auto !important;
            overflow-x: hidden !important;
            overscroll-behavior-y: contain;
            -webkit-overflow-scrolling: touch;
            touch-action: pan-y;
          }

          .postoffice-composer {
            position: relative !important;
            bottom: auto !important;
            z-index: 20 !important;
            flex: 0 0 auto !important;
            background: #fff !important;
            grid-template-columns:
              30px 30px 30px 30px minmax(0,1fr) 36px !important;
            gap: 3px !important;
            padding: 5px 6px !important;
          }

          .postoffice-composer input:not([type="file"]) {
            min-height: 36px !important;
            height: 36px !important;
            font-size: 16px !important;
          }


          /* Conversation options are a bottom sheet on mobile.
             Never let the desktop popup become a thin clipped column. */
          .conversation-options-menu {
            position: fixed !important;
            left: 8px !important;
            right: 8px !important;
            top: auto !important;
            bottom: calc(82px + env(safe-area-inset-bottom)) !important;
            width: auto !important;
            max-width: none !important;
            max-height: min(62dvh, 520px) !important;
            overflow-y: auto !important;
            overflow-x: hidden !important;
            padding: 8px !important;
            border-radius: 18px !important;
            z-index: 32000 !important;
            box-shadow: 0 -14px 46px rgba(15,23,42,.22) !important;
          }

          .conversation-options-menu > button {
            min-height: 42px !important;
            font-size: 14px !important;
          }

          .conversation-label-grid {
            display: grid !important;
            grid-template-columns:
              repeat(2, minmax(0, 1fr)) !important;
            gap: 6px !important;
            padding: 6px 8px 9px !important;
          }

          .conversation-label-grid button {
            width: 100% !important;
            min-width: 0 !important;
            justify-content: center !important;
            font-size: 12px !important;
            min-height: 36px !important;
          }
        }


        @media (max-width: 520px) {
          .topbar {
            padding-left: 8px !important;
            padding-right: 8px !important;
          }

          .topbar .brand {
            font-size: 17px !important;
          }

          .global-search {
            flex-basis: 120px !important;
          }

          .top-actions .icon-btn {
            width: 31px !important;
            height: 31px !important;
          }

          .app-grid {
            padding-left: 8px !important;
            padding-right: 8px !important;
          }

          .hero {
            padding: 15px !important;
          }

          .hero .btn {
            width: 100% !important;
            justify-content: center !important;
          }
        }

        @media (max-width: 390px) {
          .global-search {
            display: none !important;
          }

          .topbar {
            justify-content: space-between !important;
          }
        }

        @media (max-width: 1024px) and (orientation: landscape) {
          .sidebar {
            left: 12px !important;
            right: 12px !important;
          }

          .onstood-mini-chat-shell {
            inset: 48px 10px 70px 10px !important;
          }

          .hero {
            padding-top: 14px !important;
            padding-bottom: 14px !important;
          }
        }

        /* Narrow desktop browsers use the document as the only vertical
           scroller. This avoids Chrome wheel events getting trapped by the
           mobile/tablet overflow rules when the window is resized. */
        @media (max-width: 1180px) and (hover: hover) and (pointer: fine) {
          html,
          body {
            height: auto !important;
            min-height: 100% !important;
            overflow-y: auto !important;
            overscroll-behavior-y: auto !important;
          }

          #root,
          .app-shell,
          .app-grid,
          .content {
            height: auto !important;
            max-height: none !important;
            overflow-y: visible !important;
            overscroll-behavior-y: auto !important;
          }
        }
      `}</style>


      {globalSelectionAction && (
        <div
          ref={
            globalSelectionToolbarRef
          }
          className="onstood-global-selection-toolbar"
          style={{
            left:
              globalSelectionAction.left,
            top:
              globalSelectionAction.top
          }}
          onMouseDown={event =>
            event.preventDefault()
          }
        >
          <button
            type="button"
            className="onstood-global-selection-chip standard"
            disabled={
              globalAiAccess.loaded &&
              globalAiAccess.standard_left <= 0
            }
            onClick={() =>
              openGlobalSelectionInAi(
                'standard'
              )
            }
            title="Ask ONSTOOD AI about selected text"
          >
            <span className="onstood-global-selection-flow" />
            <span className="onstood-global-selection-led" />
            <span className="onstood-global-selection-label">
              ASK <OnstoodWordmark /> AI
            </span>
          </button>

          <button
            type="button"
            className="onstood-global-selection-chip advanced"
            disabled={
              !globalAiAccess.loaded ||
              globalAiAccess.plan_code !== 'pro' ||
              globalAiAccess.advanced_left <= 0
            }
            onClick={() =>
              openGlobalSelectionInAi(
                'advanced'
              )
            }
            title={
              globalAiAccess.plan_code === 'pro'
                ? 'Ask Advanced ONSTOOD AI about selected text'
                : 'Advanced AI requires ONSTOOD PRO'
            }
          >
            <span className="onstood-global-selection-flow" />
            <span className="onstood-global-selection-led" />
            <span className="onstood-global-selection-label">
              ASK ADVANCED <OnstoodWordmark /> AI
            </span>
          </button>
        </div>
      )}


      {toast && (
        <div
          className="toast"
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            top: 14,
            bottom: 'auto',
            left: '50%',
            right: 'auto',
            transform: 'translateX(-50%)',
            zIndex: 50000,
            width: 'max-content',
            maxWidth: 'min(88vw, 440px)',
            height: 'auto',
            minHeight: 0,
            maxHeight: 'none',
            padding: '9px 13px',
            margin: 0,
            borderRadius: 10,
            background: 'rgba(15, 23, 42, 0.96)',
            color: '#fff',
            boxShadow: '0 10px 28px rgba(15,23,42,.24)',
            fontSize: 13,
            lineHeight: 1.35,
            fontWeight: 700,
            textAlign: 'center',
            whiteSpace: 'normal',
            pointerEvents: 'none',
            display: 'block',
            inset: 'auto auto auto 50%'
          }}
        >
          {toast}
        </div>
      )}

    </div>
  );
}


/* =========================================================
   HOME
   ========================================================= */


















/* =========================================================
   NETWORK
   ========================================================= */
















/* =========================================================
   MESSAGES / COMMUNICATION HUB
   Professional direct messaging foundation:
   - accepted connections only
   - private conversations with RLS
   - realtime messages
   - unread state + read receipts
   - online presence
   - typing indicator
   - secure attachments
   ========================================================= */








/* =========================================================
   CALENDAR
   ========================================================= */




/* =========================================================
   TASKS
   ========================================================= */




/* =========================================================
   DOCUMENTS
   ========================================================= */




/* =========================================================
   COURSES
   ========================================================= */







/* =========================================================
   CAREER
   ========================================================= */




/* =========================================================
   AI
   ========================================================= */






/* =========================================================
   PROFILE
   ========================================================= */









/* =========================================================
   SETTINGS & PRIVACY
   ========================================================= */


/* =========================================================
   V21 ADMIN CONTROL CENTER
   ========================================================= */





/* =========================================================
   GOOGLE FIRST-TIME ACCOUNT TYPE
   ========================================================= */




/* =========================================================
   ROOT / AUTH SESSION
   ========================================================= */





class AppCrashBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error'
    };
  }

  componentDidCatch(error, info) {
    console.error('ONSTOOD application render error:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div className="card" style={{ maxWidth: 520, width: '100%', textAlign: 'center' }}>
          <AlertTriangle size={30} />
          <h3 style={{ marginTop: 12 }}>ONSTOOD could not display this view.</h3>
          <p className="muted">Your session is still active. Return to Home without refreshing the browser.</p>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              try { window.sessionStorage.setItem('onstood.activeSection', 'home'); } catch {}
              window.location.assign('/');
            }}
          >
            Return to Home
          </button>
          <small className="muted" style={{ display: 'block', marginTop: 10 }}>
            {this.state.message}
          </small>
        </div>
      </div>
    );
  }
}

function Root() {

  const [session, setSession] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [recoveryMode, setRecoveryMode] =
    useState(() => {
      try {
        const url = new URL(window.location.href);

        return (
          url.pathname === '/reset-password' ||
          url.searchParams.get('onstood_recovery') === '1' ||
          url.searchParams.get('type') === 'recovery' ||
          window.location.hash.includes('type=recovery')
        );
      } catch {
        return false;
      }
    });

  const [recoveryError, setRecoveryError] =
    useState('');

  const [confirmationMode, setConfirmationMode] =
    useState(() => {
      try {
        const url =
          new URL(
            window.location.href
          );

        return (
          url.pathname ===
            '/confirm-signup' ||
          url.searchParams.get(
            'onstood_confirm'
          ) === '1'
        );
      } catch {
        return false;
      }
    });

  const [confirmationStatus, setConfirmationStatus] =
    useState('checking');

  const [confirmationError, setConfirmationError] =
    useState('');

  const [confirmationEmail, setConfirmationEmail] =
    useState('');

  const [confirmationResendBusy, setConfirmationResendBusy] =
    useState(false);

  const [confirmationResendMessage, setConfirmationResendMessage] =
    useState('');

  const [needsAccountType, setNeedsAccountType] =
    useState(false);

  const [profileCheckBusy, setProfileCheckBusy] =
    useState(false);

  // Prevent routine auth/session refresh events (including mobile
  // file-picker returns) from re-running the account gate and
  // unmounting the active App/composer for the same signed-in user.
  const checkedAccountGateUserIdRef =
    useRef(null);


  async function checkAccountType(
    currentSession
  ) {

    const userId =
      currentSession?.user?.id;


    if (!userId) {

      checkedAccountGateUserIdRef.current = null;
      setNeedsAccountType(false);
      return;

    }


    checkedAccountGateUserIdRef.current =
      userId;

    setProfileCheckBusy(true);


    const {
      data,
      error
    } = await supabase
      .from('profiles')
      .select('id, account_type, social_name_edit_used')
      .eq('id', userId)
      .maybeSingle();


    if (error) {

      console.error(
        'Profile role check error:',
        error
      );

      setNeedsAccountType(false);
      setProfileCheckBusy(false);
      return;

    }


    const identityProviders =
      (currentSession?.user?.identities || [])
        .map(identity => identity?.provider)
        .filter(Boolean);

    const primaryProvider =
      currentSession?.user?.app_metadata?.provider ||
      '';

    const isSocialIdentity =
      primaryProvider === 'google' ||
      primaryProvider === 'apple' ||
      identityProviders.includes('google') ||
      identityProviders.includes('apple');

    setNeedsAccountType(
      !data?.account_type ||
      (
        isSocialIdentity &&
        !Boolean(data?.social_name_edit_used)
      )
    );

    setProfileCheckBusy(false);

  }


  function cleanAuthUrl() {
    try {
      window.history.replaceState(
        {},
        document.title,
        '/'
      );
    } catch {}
  }


  async function finishConfirmedSession(
    confirmedSession
  ) {

    if (!confirmedSession) {
      return false;
    }

    const confirmedAt =
      confirmedSession?.user?.email_confirmed_at ||
      confirmedSession?.user?.confirmed_at ||
      null;

    if (!confirmedAt) {
      return false;
    }

    trackFunnelEvent('email_confirmed');
    trackFunnelEvent('first_login');

    setSession(confirmedSession);

    await checkAccountType(
      confirmedSession
    );

    setConfirmationStatus('success');
    setConfirmationError('');
    setConfirmationResendMessage('');

    cleanAuthUrl();
    setConfirmationMode(false);

    return true;
  }


  async function resendSignupConfirmation() {

    const email =
      confirmationEmail
        .trim()
        .toLowerCase();

    if (!email) {
      setConfirmationResendMessage(
        'Enter the same email address you used to create this account.'
      );
      return;
    }

    setConfirmationResendBusy(true);
    setConfirmationResendMessage('');

    try {

      const emailRedirectTo =
        `${window.location.origin}/`;

      const { error } =
        await supabase.auth.resend({
          type: 'signup',
          email,
          options: {
            emailRedirectTo
          }
        });

      if (error) {
        setConfirmationResendMessage(
          error.message ||
          'Could not send a new confirmation email.'
        );
        return;
      }

      setConfirmationResendMessage(
        'A new confirmation email has been sent. Use the newest link in your inbox.'
      );

    } catch (error) {

      setConfirmationResendMessage(
        error?.message ||
        'Could not send a new confirmation email.'
      );

    } finally {

      setConfirmationResendBusy(false);

    }

  }


  useEffect(() => {

    let mounted = true;


    async function start() {

      try {

        const url =
          new URL(window.location.href);

        let tokenHash =
          url.searchParams.get('token_hash');

        // Backward compatibility for ONSTOOD confirmation emails that
        // were generated as ?onstood_confirm=1?token_hash=...&type=email.
        // URLSearchParams cannot see token_hash in that malformed shape,
        // so recover it directly from the raw URL.
        if (!tokenHash) {
          const malformedTokenMatch =
            window.location.href.match(/[?&]token_hash=([^&]+)/);

          if (malformedTokenMatch?.[1]) {
            tokenHash = decodeURIComponent(malformedTokenMatch[1]);
          }
        }

        const emailType =
          url.searchParams.get('type');

        const authCode =
          url.searchParams.get('code');

        const authError =
          url.searchParams.get('error_description') ||
          url.searchParams.get('error');

        if (authError) {

          const readableError =
            decodeURIComponent(
              String(authError).replace(/\+/g, ' ')
            );

          if (recoveryMode) {
            setRecoveryError(readableError);
          }

          if (confirmationMode) {
            setConfirmationStatus('error');
            setConfirmationError(readableError);
          }

        }

        /* =========================
           PASSWORD RECOVERY
           ========================= */

        if (
          url.pathname === '/reset-password' &&
          tokenHash &&
          emailType === 'recovery'
        ) {

          const {
            error: verifyError
          } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: 'recovery'
          });

          if (verifyError) {

            setRecoveryError(
              verifyError.message ||
              'This password reset link is invalid or has expired.'
            );

          } else {

            setRecoveryMode(true);
            setRecoveryError('');

            window.history.replaceState(
              {},
              document.title,
              '/reset-password'
            );

          }

        }

        /* =========================
           EMAIL CONFIRMATION
           Accept every Supabase callback style:
           token_hash, PKCE code, or an already-created session.
           ========================= */

        const isSignupConfirmation =
          url.pathname === '/confirm-signup' ||
          url.searchParams.get('onstood_confirm') === '1' ||
          emailType === 'email' ||
          emailType === 'signup';

        if (isSignupConfirmation) {

          setConfirmationMode(true);
          setConfirmationStatus('checking');
          setConfirmationError('');
          setConfirmationResendMessage('');

          let confirmedSession = null;
          let verificationError = null;

          /* 1) Token-hash confirmation link. */
          if (
            tokenHash &&
            (emailType === 'email' || emailType === 'signup')
          ) {

            const {
              data: confirmationData,
              error: confirmationVerifyError
            } = await supabase.auth.verifyOtp({
              token_hash: tokenHash,
              type: 'email'
            });

            verificationError =
              confirmationVerifyError || null;

            confirmedSession =
              confirmationData?.session || null;

          /* 2) PKCE-style callback. */
          } else if (authCode) {

            const {
              data: exchangeData,
              error: exchangeError
            } = await supabase.auth.exchangeCodeForSession(
              authCode
            );

            verificationError =
              exchangeError || null;

            confirmedSession =
              exchangeData?.session || null;

          }

          /* 3) Some hosted confirmation links create the session
             before our React code runs. Never reject those merely
             because token_hash is absent. */
          if (!confirmedSession) {

            const {
              data: existingData,
              error: existingSessionError
            } = await supabase.auth.getSession();

            if (!existingSessionError) {
              confirmedSession =
                existingData?.session || null;
            }

          }

          const finished =
            await finishConfirmedSession(
              confirmedSession
            );

          if (!finished) {

            setConfirmationStatus('error');
            setConfirmationError(
              verificationError?.message ||
              'This confirmation link is invalid, expired, or has already been replaced by a newer link. If the account is still unconfirmed, request another confirmation email below.'
            );

          }

        }

      } catch (error) {

        console.error(
          'Auth URL handling error:',
          error
        );

        if (confirmationMode) {
          setConfirmationStatus('error');
          setConfirmationError(
            error?.message ||
            'The confirmation link could not be processed.'
          );
        }

      }

      const {
        data,
        error
      } = await supabase.auth.getSession();


      if (error) {
        console.error(
          'Session error:',
          error
        );
      }


      const currentSession =
        data?.session || null;


      if (mounted) {

        setSession(
          currentSession
        );


        if (currentSession) {
          await checkAccountType(
            currentSession
          );
        }


        setLoading(false);

      }

    }


    start();


    const {
      data: authData
    } = supabase.auth.onAuthStateChange(
      (event, newSession) => {

        if (event === 'PASSWORD_RECOVERY') {

          setRecoveryMode(true);

        }

        if (event === 'SIGNED_IN' && newSession?.user?.id) {
          trackFunnelEvent('first_login');
        }


        setSession(newSession);


        if (newSession) {

          const nextUserId =
            newSession?.user?.id ||
            null;

          // Supabase can emit routine session events while an Android
          // native picker is opening/closing. Re-checking the profile
          // gate for the same user can replace <App /> and destroy the
          // selected Photo/Video/Document state. Only gate a user once
          // per signed-in lifecycle; logout clears the marker below.
          if (
            nextUserId &&
            checkedAccountGateUserIdRef.current !==
              nextUserId
          ) {

            setTimeout(() => {
              checkAccountType(
                newSession
              );
            }, 0);

          }

        } else {

          checkedAccountGateUserIdRef.current =
            null;

          setNeedsAccountType(false);

        }

      }
    );


    return () => {

      mounted = false;

      authData.subscription.unsubscribe();

    };

  }, []);


  if (loading) {

    return (
      <div className="loading">
        Starting <OnstoodWordmark />…
      </div>
    );

  }


  if (confirmationMode) {

    return (
      <div className="auth-shell">

        <div className="auth-left">

          <div className="brand huge">
            <OnstoodWordmark /><span>.</span>
          </div>

          <h1>
            {confirmationStatus === 'success'
              ? 'Identity confirmed.'
              : confirmationStatus === 'error'
                ? 'Activation interrupted.'
                : 'Initializing account.'}
          </h1>

          <p>
            {confirmationStatus === 'success'
              ? 'Your email is verified and your ONSTOOD account is active.'
              : confirmationStatus === 'error'
                ? 'The activation link could not be verified.'
                : 'Securely verifying your ONSTOOD activation token…'}
          </p>

          <div className="auth-pills">
            <span>Secure</span>
            <span>Email verified</span>
            <span><OnstoodWordmark /></span>
          </div>

        </div>

        <div className="auth-card">

          <div className="brand">
            <OnstoodWordmark /><span>.</span>
          </div>

          {confirmationStatus === 'checking' && (
            <>
              <h2>Activating your account…</h2>
              <div className="message">
                Verifying your email securely. This should only take a moment.
              </div>
            </>
          )}

          {confirmationStatus === 'success' && (
            <>
              <h2>◈ ACCOUNT ACTIVATED</h2>

              <div className="message success">
                Your email has been confirmed successfully.
                Welcome to <OnstoodWordmark />.
              </div>

              <button
                className="btn primary full"
                onClick={() => {
                  cleanAuthUrl();
                  setConfirmationMode(false);
                }}
              >
                Continue to <OnstoodWordmark />
              </button>
            </>
          )}

          {confirmationStatus === 'error' && (
            <>
              <h2>Activation link unavailable</h2>

              <div className="message">
                {confirmationError}
              </div>

              <p className="muted">
                If this account is still unconfirmed, enter the same email address and <OnstoodWordmark /> will send a fresh confirmation link to that existing account.
              </p>

              <input
                type="email"
                placeholder="Email used to create the account"
                value={confirmationEmail}
                onChange={event =>
                  setConfirmationEmail(
                    event.target.value
                  )
                }
                autoComplete="email"
              />

              {confirmationResendMessage && (
                <div className="message">
                  {confirmationResendMessage}
                </div>
              )}

              <button
                type="button"
                className="btn primary full"
                disabled={confirmationResendBusy}
                onClick={resendSignupConfirmation}
              >
                {confirmationResendBusy
                  ? 'Sending new link…'
                  : 'Send a new confirmation link'}
              </button>

              <button
                type="button"
                className="btn subtle full"
                style={{ marginTop: 10 }}
                onClick={() => {
                  cleanAuthUrl();
                  setConfirmationMode(false);
                  setConfirmationStatus('checking');
                  setConfirmationError('');
                  setConfirmationResendMessage('');
                }}
              >
                Back to sign in
              </button>
            </>
          )}

          <div
            className="muted"
            style={{
              marginTop: 14,
              fontSize: 12
            }}
          >
            Secure account activation powered by <OnstoodWordmark /> Auth.
          </div>

        </div>

      </div>
    );

  }


  if (recoveryMode) {

    if (recoveryError) {

      return (
        <div className="auth-shell">

          <div className="auth-left">

            <div className="brand huge">
              <OnstoodWordmark /><span>.</span>
            </div>

            <h1>
              Reset link
              <br />
              unavailable.
            </h1>

            <p>
              This password reset link is invalid, expired,
              or has already been used.
            </p>

          </div>

          <div className="auth-card">

            <div className="brand">
              <OnstoodWordmark /><span>.</span>
            </div>

            <h2>
              Request a new password reset link
            </h2>

            <div className="message">
              {recoveryError}
            </div>

            <button
              className="btn primary full"
              onClick={() => {
                window.history.replaceState(
                  {},
                  document.title,
                  '/'
                );
                setRecoveryError('');
                setRecoveryMode(false);
              }}
            >
              Back to sign in
            </button>

          </div>

        </div>
      );

    }

    return (
      <ResetPassword
        onDone={async () => {

          const {
            data
          } = await supabase.auth.getSession();

          const activeSession =
            data?.session || null;

          if (activeSession) {

            setSession(activeSession);

            await checkAccountType(
              activeSession
            );

          }

          window.history.replaceState(
            {},
            document.title,
            '/'
          );

          setRecoveryError('');
          setRecoveryMode(false);

        }}
      />
    );

  }


  if (!session) {

    return <Auth onReady={setSession} />;

  }


  if (needsAccountType) {

    return (
      <GoogleAccountType
        session={session}
        onDone={() => {
          setNeedsAccountType(false);
        }}
      />
    );

  }


  return (
    <App
      session={session}
    />
  );

}



/* =========================================================
   START APPLICATION
   ========================================================= */

createRoot(
  document.getElementById('root')
).render(
  <AppCrashBoundary>
    <Root />
  </AppCrashBoundary>
);