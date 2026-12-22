export function cardPath(pathname: string): string {
  const bare = pathname.replace(/\/+$/, '');
  return `/og${bare === '' ? '/index' : bare}.jpg`;
}
