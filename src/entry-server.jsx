import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import i18n from './i18n';
import App from './App';
import { SEOContext } from './context/SEOContext';
import { getPrerenderRoutes, generateSitemapXml } from './data/routes';

import Home from './pages/Home';
import About from './pages/About';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Gallery from './pages/Gallery';
import Badges from './pages/Badges';
import Contact from './pages/Contact';
import Blog from './pages/Blog';
import Links from './pages/Links';

const ssrPages = {
  Home,
  About,
  Projects,
  ProjectDetail,
  Gallery,
  Badges,
  Contact,
  Blog,
  Links,
};

export { getPrerenderRoutes, generateSitemapXml };

export async function renderRoute(url) {
  const isEnglish = url === '/en' || url.startsWith('/en/');
  const lang = isEnglish ? 'en' : 'tr';

  await i18n.changeLanguage(lang);

  let collectedSeo = null;
  const collectSeo = (meta) => {
    collectedSeo = meta;
  };

  const appHtml = renderToString(
    <React.StrictMode>
      <SEOContext.Provider value={collectSeo}>
        <StaticRouter location={url}>
          <App ssrPages={ssrPages} />
        </StaticRouter>
      </SEOContext.Provider>
    </React.StrictMode>
  );

  return {
    appHtml,
    seoMeta: collectedSeo,
    lang,
  };
}
