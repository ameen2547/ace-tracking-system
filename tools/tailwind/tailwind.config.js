// Tailwind v3 config used to pre-compile ace_tailwind.html.
// Content = every Apps Script page + Code.gs, so any class written in HTML or
// JS strings is kept. Re-run tools/tailwind/build.sh after changing classes.
module.exports = {
  content: ['../../*.html', '!../../ace_tailwind.html', '../../Code.gs'],
  theme: { extend: {} },
  plugins: []
};
