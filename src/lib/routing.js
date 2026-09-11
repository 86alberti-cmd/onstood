const SECTION_TO_PATH = {
  home: '/home',
  friends: '/network',
  messages: '/messages',
  calendar: '/calendar',
  tasks: '/tasks',
  docs: '/library',
  courses: '/courses',
  jobs: '/career',
  ai: '/ai',
  profile: '/profile',
  settings: '/settings',
  admin: '/admin'
};

const PATH_TO_SECTION = Object.fromEntries(
  Object.entries(SECTION_TO_PATH).map(([section, path]) => [path, section])
);

export function parseOnstoodRoute(pathname = '/') {
  const clean = `/${String(pathname || '/')}`
    .replace(/\/+/g, '/')
    .replace(/\/$/, '') || '/';
  const parts = clean.split('/').filter(Boolean);

  if (parts[0] === 'profile' && parts[1]) {
    return { section: 'friends', profileId: decodeURIComponent(parts[1]) };
  }
  if (parts[0] === 'course' && parts[1]) {
    return { section: 'courses', courseId: decodeURIComponent(parts[1]) };
  }
  if (parts[0] === 'document' && parts[1]) {
    return { section: 'docs', documentId: decodeURIComponent(parts[1]) };
  }
  if (parts[0] === 'post' && parts[1]) {
    return { section: 'home', postId: decodeURIComponent(parts[1]) };
  }

  const section = PATH_TO_SECTION[clean];
  return { section: section || null };
}

export function buildOnstoodPath({
  section = 'home',
  profileId = null,
  courseId = null,
  documentId = null,
  postId = null
} = {}) {
  if (profileId) return `/profile/${encodeURIComponent(profileId)}`;
  if (courseId) return `/course/${encodeURIComponent(courseId)}`;
  if (documentId) return `/document/${encodeURIComponent(documentId)}`;
  if (postId) return `/post/${encodeURIComponent(postId)}`;
  return SECTION_TO_PATH[section] || '/home';
}

export function absoluteOnstoodUrl(path) {
  if (typeof window === 'undefined') return path;
  return new URL(path, window.location.origin).toString();
}
