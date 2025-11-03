import 'dotenv/config';
import localtunnel from 'localtunnel';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function openTunnelOnceWithTimeout(port, subdomain, timeoutMs = 10000) {
  // Try to establish the tunnel, but give up after timeoutMs so we can retry
  // This helps in environments where loca.lt is blocked or stalls.
  return Promise.race([
    (async () => {
      const tunnel = await localtunnel({ port, subdomain });
      // eslint-disable-next-line no-console
      console.log('Public URL:', tunnel.url);
      // eslint-disable-next-line no-console
      console.log('Set APP_URL to this value for Shopify OAuth redirect.');
      return tunnel;
    })(),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Tunnel connect timeout')), timeoutMs)),
  ]);
}

async function main() {
  const port = Number(process.env.PORT || 3000);
  const subdomain = process.env.TUNNEL_SUBDOMAIN || undefined; // optional stable dev subdomain

  // Graceful shutdown
  let exiting = false;
  process.on('SIGINT', () => {
    exiting = true;
    // eslint-disable-next-line no-console
    console.log('Shutting down tunnel...');
    process.exit(0);
  });

  while (!exiting) {
    try {
      // eslint-disable-next-line no-console
      console.log('Connecting localtunnel to port', port, subdomain ? `(subdomain: ${subdomain})` : '');
      const tunnel = await openTunnelOnceWithTimeout(port, subdomain, 10000);
      await new Promise((resolve) => tunnel.on('close', resolve));
      // eslint-disable-next-line no-console
      console.warn('Tunnel closed; reconnecting in 2000ms...');
      await sleep(2000);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Tunnel error:', err?.message || err);
      // Common causes: corporate firewall/DNS blocking loca.lt, or subdomain in use
      // We retry after a short delay.
      await sleep(2000);
    }
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Fatal tunnel error', err);
  process.exit(1);
});


