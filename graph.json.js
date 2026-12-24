/** /mindmap/<lang>.json, written as a file in the build. */
import graphs from "virtual:astro-oakmap";

export const prerender = true;
export const getStaticPaths = () =>
  Object.keys(graphs).map(lang => ({ params: { lang } }));

export const GET = ({ params }) =>
  graphs[params.lang]
    ? Response.json(graphs[params.lang])
    : new Response(null, { status: 404 });
