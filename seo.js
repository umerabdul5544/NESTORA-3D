// Everything search engines need that depends on the address of the site: canonical link, share picture, structured
// data, sitemap.xml and robots.txt. The address comes from VITE_SITE_URL (see .env.example); on Vercel it is found by itself.
import { readdirSync } from 'node:fs';

const PERSON = {
  name: 'Abdul Mueed',
  jobTitle: 'MERN Stack Developer',
  description: 'MERN Stack Developer specializing in MongoDB, Express.js, React.js and Node.js.',
  knowsAbout: ['MERN Stack Development', 'MongoDB', 'Express.js', 'React.js', 'Node.js', 'JavaScript', 'HTML5', 'CSS3', 'REST APIs', 'Git', 'GitHub', 'Full-Stack Web Development', 'Responsive Web Design'],
  sameAs: ['https://github.com/umerabdul5544'],          // only real profiles belong here
};
const SHARE = { file: 'poster.jpg', width: '1600', height: '900', alt: 'A black and gold palace at night with a dome, four towers and cars beside a pool, drawn in 3D' };

const siteAddress = (env) => {
  const given = env.VITE_SITE_URL?.trim() || (process.env.VERCEL_PROJECT_PRODUCTION_URL && 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL);
  if (!given) return '';
  const u = URL.canParse(given) ? new URL(given) : null;
  if (!u || !/^https?:$/.test(u.protocol)) throw new Error(`VITE_SITE_URL must be a full address such as https://example.com/, not "${given}"`);
  return u.origin + u.pathname.replace(/\/*$/, '/');
};
const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function seo(env) {
  const site = siteAddress(env), token = env.VITE_GOOGLE_SITE_VERIFICATION?.trim();
  const graph = (description) => ({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Person', '@id': site + '#person', ...PERSON, ...(site && { url: site }) },
      { '@type': 'WebSite', '@id': site + '#website', name: 'Nestora 3D', alternateName: ['Mahal', PERSON.name], description, inLanguage: 'en', ...(site && { url: site, image: site + SHARE.file }), author: { '@id': site + '#person' }, creator: { '@id': site + '#person' }, publisher: { '@id': site + '#person' } },
    ],
  });
  return {
    name: 'seo',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.filename.endsWith('index.html')) return;      // the "not found" page stays out of search
        const meta = (attrs) => ({ tag: 'meta', attrs, injectTo: 'head' }), description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
        const tags = [
          meta({ property: 'og:image', content: (site || './') + SHARE.file }), meta({ property: 'og:image:width', content: SHARE.width }), meta({ property: 'og:image:height', content: SHARE.height }), meta({ property: 'og:image:alt', content: SHARE.alt }),
          meta({ name: 'twitter:image', content: (site || './') + SHARE.file }), meta({ name: 'twitter:image:alt', content: SHARE.alt }),
          { tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(graph(description)).replace(/</g, '\\u003c'), injectTo: 'head' },
        ];
        if (site) tags.push({ tag: 'link', attrs: { rel: 'canonical', href: site }, injectTo: 'head' }, meta({ property: 'og:url', content: site }));
        if (token && !html.includes('google-site-verification')) tags.push(meta({ name: 'google-site-verification', content: token }));
        return tags;
      },
    },
    generateBundle() {
      const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source });
      emit('robots.txt', 'User-agent: *\nAllow: /\n' + (site ? `\nSitemap: ${site}sitemap.xml\n` : ''));
      if (!site) { this.warn('VITE_SITE_URL is not set: this build has no canonical link and no sitemap.xml. Set it in .env before publishing.'); return; }
      const pictures = [SHARE.file, ...readdirSync(new URL('./public/stills/', import.meta.url)).map((f) => 'stills/' + f)];
      emit('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${xml(site)}</loc>
    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>
${pictures.map((f) => `    <image:image><image:loc>${xml(site + f)}</image:loc></image:image>`).join('\n')}
  </url>
</urlset>
`);
    },
  };
}
