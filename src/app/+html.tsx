import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { Colors } from '@/shared/theme/theme';

const description = 'Gelirin, giderin ve birikimin yaşayan bir köye dönüşür. Köyünü büyüt, bütçeni ejderhanla koru.';

/** Tarayıcıdaki sayfanın iskeleti. Yalnızca yayın hazırlanırken çalışır, uygulamanın kodu değildir. */
export default function Root({ children }: PropsWithChildren) {
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();

  return (
    <html {...htmlAttributes} lang="tr">
      <head>
        <meta charSet="utf-8" />
        {/* `viewport-fit`: ana ekrandan açılınca çentikli telefonda kenarlara kadar çizilir. */}
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>InveStory</title>
        <meta name="description" content={description} />
        <meta property="og:title" content="InveStory" />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
        <meta name="theme-color" content={Colors.light.sky} media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content={Colors.dark.sky} media="(prefers-color-scheme: dark)" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="InveStory" />
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
