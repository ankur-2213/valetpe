import fetch from 'cross-fetch';

export async function shopifyAdminFetch({ shop, accessToken, path, method = 'GET', body }) {
  const url = `https://${shop}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      'X-Shopify-Access-Token': accessToken,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}



