import type { NextConfig } from 'next';

const config: NextConfig = {
  // Los datos sincronizados y los anuncios se leen del disco en el servidor.
  outputFileTracingIncludes: {
    '/*': ['./public/**/*.{png,svg,PNG,SVG,webp,jpg,jpeg,WEBP,JPG,JPEG}', './data/fvf/season.json', './content/anuncios/**/*.md'],
  },
};

export default config;
