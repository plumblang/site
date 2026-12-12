import type { APIRoute } from 'astro';
import { docSlug, guides } from '../../../config/docs';
import { SITE } from '../../../config/site';

export async function getStaticPaths() {
  return (await guides()).flatMap(({ params, docs, prefix, ref }) =>
    docs.map((entry) => ({
      params: { ...params, slug: docSlug(entry.id) },
      props: { entry, prefix, ref },
    })),
  );
}

export const GET: APIRoute = async ({ props }) => {
  const { entry, prefix, ref } = props;
  const intro = `[Plumb ${ref}](${SITE.url}${prefix}) · Run \`plumb doc quickstart\` for the installed guide.`;
  const markdown = `# ${entry.data.title}\n\n${intro}\n\n${entry.body?.trim() ?? ''}\n`;
  return new Response(markdown, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
