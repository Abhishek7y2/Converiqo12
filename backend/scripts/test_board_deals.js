const http = require('http');

const email = process.env.TEST_EMAIL;
const password = process.env.TEST_PASSWORD;
if (!email || !password) {
  console.error('Set TEST_EMAIL and TEST_PASSWORD env vars to run test_board_deals.js');
  process.exit(1);
}
const loginData = JSON.stringify({ email, password });
const req = http.request({
  hostname: 'localhost',
  port: 8000,
  path: '/api/v1/auth/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(loginData)
  }
}, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const auth = JSON.parse(data);
    const token = auth.access_token;
    const tenantId = auth.tenant_id;

    const bReq = http.request({
      hostname: 'localhost',
      port: 8000,
      path: '/api/v1/pipelines/board',
      method: 'GET',
      headers: {
        'Authorization': 'Bearer ' + token,
        'x-tenant-id': tenantId
      }
    }, (bRes) => {
      let bData = '';
      bRes.on('data', c => bData += c);
      bRes.on('end', () => {
        const parsed = JSON.parse(bData);
        console.log('Board Success:', parsed.success);
        console.log('Total Deals Count:', parsed.data.metrics.totalDeals);
        console.log('Total Revenue:', parsed.data.metrics.totalRevenue);
        for (const s of parsed.data.stages) {
          console.log(`Stage: ${s.name} (${s.code}) -> Deals: ${s.deals.length}, Total: ₹${s.stageTotalAmount}`);
          for (const d of s.deals) {
            console.log(`  * [${d.id}] "${d.title}" (${d.companyName}) ₹${d.amount} v${d.version}`);
          }
        }
      });
    });
    bReq.end();
  });
});
req.write(loginData);
req.end();
