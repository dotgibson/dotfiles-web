// /digest/rss.xml — the monthly digest as an RSS 2.0 feed, one item per published month.
// Hand-rolled rather than adding @astrojs/rss for a dozen lines of XML.
import type { APIRoute } from 'astro';
import { digests, headline, monthName } from '../../lib/digest';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const abs = (p: string) => new URL(`${base}${p}`, site ?? 'https://dotgibson.github.io').href;
  const items = digests
    .map((d) => {
      const url = abs(`/digest/${d.month}`);
      // Published on the 1st of the following month, when the workflow runs.
      const pub = new Date(d.window.to).toUTCString();
      return `    <item>
      <title>${esc(`dotgibson fleet — ${monthName(d.month)}`)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${pub}</pubDate>
      <description>${esc(headline(d))}</description>
    </item>`;
    })
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>dotgibson fleet — monthly digest</title>
    <link>${abs('/digest')}</link>
    <description>What shipped across the dotgibson dotfiles fleet each month.</description>
    <language>en-us</language>
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
