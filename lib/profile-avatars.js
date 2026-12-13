export const PROFILE_AVATARS = Array.from({ length: 8 }, (_, index) => `/media/avatars/avatar-${index + 1}.jpeg`);
export const allProfileAvatars = (recent = []) => {
  const uploaded = Array.isArray(recent) ? recent.filter(src => /^\/api\/media\/[\w-]+\.(jpg|png|webp|gif)$/i.test(src)) : [];
  return [...new Set([...PROFILE_AVATARS, ...uploaded])];
};