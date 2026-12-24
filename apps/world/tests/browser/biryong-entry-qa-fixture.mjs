// This module is only imported by isolated browser test samplers. No public flag/query.
export async function enableBiryongEntryForQa(smoke) {
  const origin = new URL(smoke.origin);
  if (origin.protocol !== 'http:' || origin.hostname !== '127.0.0.1') throw new Error('Biryong QA must be isolated loopback');
  await smoke.context.route(url => url.origin === origin.origin && url.pathname === '/src/biryong/biryong-entry-policy.js',
    route => route.fulfill({status:200, contentType:'text/javascript; charset=utf-8', body:'export const BIRYONG_ENTRY_ENABLED = true;'}));
}
