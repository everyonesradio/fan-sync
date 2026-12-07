// ** React/Next.js Imports
import Head from "next/head";

type Props = {
  title?: string;
  description?: string;
  image?: string;
  path?: string;
  noindex?: boolean;
};

const BASE = process.env.NEXT_PUBLIC_BASE_URL ?? "";

const Meta = ({
  title,
  description = "Pick any artist. Make your fan license. Share it everywhere.",
  image,
  path,
  noindex,
}: Props) => {
  const full = title
    ? `${title} · FanSync`
    : "FanSync · Fan licenses for any artist";
  return (
    <Head>
      <title>{full}</title>
      <meta name='description' content={description} />
      <meta
        name='viewport'
        content='width=device-width, initial-scale=1, viewport-fit=cover'
      />
      <meta name='theme-color' content='#0B0B08' />
      <link rel='icon' href='/favicon.ico' />
      <meta property='og:title' content={full} />
      <meta property='og:description' content={description} />
      <meta property='og:site_name' content='FanSync' />
      {path && <meta property='og:url' content={`${BASE}${path}`} />}
      {image && <meta property='og:image' content={image} />}
      {image && <meta property='og:image:width' content='1200' />}
      {image && <meta property='og:image:height' content='630' />}
      <meta
        name='twitter:card'
        content={image ? "summary_large_image" : "summary"}
      />
      {image && <meta name='twitter:image' content={image} />}
      {noindex && <meta name='robots' content='noindex' />}
    </Head>
  );
};

export default Meta;
