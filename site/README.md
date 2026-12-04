# PopcornLog landing page

This static site was recovered from the public Cloudflare Pages deployment
because the original project was unavailable. `index.html`, `privacy.html`,
and the referenced image assets are ready to upload as a Pages deployment.

Cloudflare Pages serves `privacy.html` at `/privacy` on its own. Do not add a
`/privacy /privacy.html 200` rule to `_redirects`: combined with the automatic
`.html` stripping it makes `/privacy` redirect to itself in a loop.

Deploy with:

```bash
npx wrangler pages deploy site --project-name popcornlog-site --branch main
```
