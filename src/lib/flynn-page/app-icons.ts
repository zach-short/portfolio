// Every picture in this folder is the real icon of an app or a website, named after it: chrome.svg, mail.png.
// A name without a picture keeps the drawn symbol, so an icon can be added later without a change here.
const files = import.meta.glob<string>('/src/assets/flynn-apps/*.{svg,png}', { eager: true, query: '?url', import: 'default' });
const icons = new Map(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]));

export function iconOf(name: string) {
  return icons.get(name.toLowerCase().replace(/ /g, '-'));
}
