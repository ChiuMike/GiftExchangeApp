export const PHONE_QUERY = '(max-width: 639px)';

export const subscribePhoneWidth = (onChange: () => void) => {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
export const isPhoneWidth = () => window.matchMedia(PHONE_QUERY).matches;
