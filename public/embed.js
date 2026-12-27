// Works out what a shared link is. Used by the page and by the server, so only these sites are accepted.
const SITES = { 'avfc.co.uk': 'Aston Villa', 'bbc.co.uk': 'BBC', 'bbc.com': 'BBC', 'skysports.com': 'Sky Sports', 'premierleague.com': 'Premier League', 'uefa.com': 'UEFA', 'facebook.com': 'Facebook', 'reddit.com': 'Reddit', 'flickr.com': 'Flickr', 'threads.com': 'Threads', 'threads.net': 'Threads', 'bsky.app': 'Bluesky', 'gettyimages.co.uk': 'Getty Images', 'gettyimages.com': 'Getty Images', 'imago-images.com': 'Imago', 'birminghammail.co.uk': 'Birmingham Mail', 'chelseafc.com': 'Chelsea FC' };
export const siteNames = 'X, Instagram, YouTube, TikTok, Facebook, Reddit, Flickr, Threads, Bluesky, avfc.co.uk, BBC or Sky Sports';
export function link(raw) {
  let u; try { u = new URL(String(raw).trim()); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port || u.href.length > 400) return null;
  const h = u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, ''), p = u.pathname; let m;
  if (h === 'x.com' || h === 'twitter.com') return (m = p.match(/^\/(\w{1,15})\/status\/(\d{5,25})/)) ? { site: 'X', kind: 'x', url: `https://x.com/${m[1]}/status/${m[2]}`, src: `https://platform.twitter.com/embed/Tweet.html?dnt=true&theme=dark&id=${m[2]}` } : null;
  if (h === 'instagram.com') return (m = p.match(/^\/(?:[\w.]+\/)?(p|reel)\/([\w-]{5,20})/)) ? { site: 'Instagram', kind: 'ig', url: `https://www.instagram.com/${m[1]}/${m[2]}/`, src: `https://www.instagram.com/${m[1]}/${m[2]}/embed/` } : null;
  if (h === 'youtube.com' || h === 'youtu.be') { const id = h === 'youtu.be' ? p.slice(1) : p === '/watch' ? u.searchParams.get('v') : p.match(/^\/(?:shorts|live)\/([\w-]+)/)?.[1]; return /^[\w-]{11}$/.test(id || '') ? { site: 'YouTube', kind: 'yt', url: `https://www.youtube.com/watch?v=${id}`, src: `https://www.youtube-nocookie.com/embed/${id}` } : null; }
  if (h === 'tiktok.com') return (m = p.match(/^\/(@[\w.]+)\/(?:video|photo)\/(\d{10,25})/)) ? { site: 'TikTok', kind: 'tt', url: `https://www.tiktok.com/${m[1]}/video/${m[2]}`, src: `https://www.tiktok.com/embed/v2/${m[2]}` } : null;
  const s = Object.keys(SITES).find(k => h === k || h.endsWith('.' + k));
  return s && p.length > 1 ? { site: SITES[s], kind: 'link', url: u.origin + p + (h.endsWith('facebook.com') ? u.search : '') } : null;
}
// How long a post is. A web address counts as 23 characters, however long it is.
export const MAX = 280, size = t => [...String(t).replace(/https?:\/\/\S+/g, 'x'.repeat(23))].length;
