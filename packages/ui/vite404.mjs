// Vercel serves 404.html for unmatched paths while keeping the original URL and status.
export default function vite404() {
  return {
    name: 'servora-404',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const html = bundle['index.html'].source
        this.emitFile({ type: 'asset', fileName: '404.html', source: html.replace(/<title>.*?<\/title>/, '<title>Page not found | Servora</title>') })
      },
    },
  }
}
