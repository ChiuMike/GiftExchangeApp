import { expect, test } from '@playwright/test';

const NOTICE = '連線中斷，重新連線中…';

test('the host says so while its connection is down, and stops once it is back', async ({ page: host, context }) => {
  // setOffline makes the SDK drop its socket, but WebKit still lets a new WebSocket open while
  // "offline": the route refuses those, as a real cut would.
  let cutOff = false;
  await host.routeWebSocket(/:9000\/\.ws/, (ws) => {
    if (cutOff) void ws.close();
    else ws.connectToServer();
  });
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/);
  await expect(host.getByText(NOTICE)).toHaveCount(0);

  cutOff = true;
  await context.setOffline(true);
  const cut = Date.now();
  await expect(host.getByText(NOTICE)).toBeVisible();
  // below the toolbar, and clear of it
  const toolbar = (await host.getByRole('group', { name: '主持人工具' }).boundingBox())!;
  const pill = (await host.getByText(NOTICE).boundingBox())!;
  expect(pill.y).toBeGreaterThan(toolbar.y + toolbar.height);
  await host.screenshot({ path: `test-results/connection-${test.info().project.name}.png` });
  await host.waitForTimeout(Math.max(0, 3000 - (Date.now() - cut)));

  cutOff = false;
  await context.setOffline(false);
  await expect(host.getByText(NOTICE)).toHaveCount(0, { timeout: 30_000 });
});

// The referee reads the waiting intents once when it starts; a host that could not is not refereeing.
test('the host shows the failure screen when the waiting intents cannot be read', async ({ page: host }) => {
  let refused = 0;
  await host.routeWebSocket(/:9000\/\.ws/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      const frame = String(message);
      // a one-off read (`g`) of the room's intents: answer it as refused instead of passing it on
      if (frame.includes('"a":"g"') && frame.includes('/intents"')) {
        const { d } = JSON.parse(frame) as { d: { r: number } };
        refused++;
        ws.send(JSON.stringify({ t: 'd', d: { r: d.r, b: { s: 'permission_denied', d: 'Permission denied' } } }));
        return;
      }
      server.send(message);
    });
  });
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByText('連不上伺服器，請檢查網路後重新整理')).toBeVisible({ timeout: 15_000 });
  expect(refused).toBeGreaterThan(0);
});
