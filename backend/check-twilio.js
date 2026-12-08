require('dotenv').config();
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
if (!accountSid || !authToken) {
  console.error('Missing TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN in environment.');
  process.exit(1);
}
const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

async function checkAlerts() {
  try {
    const res = await fetch(`https://monitor.twilio.com/v1/Alerts?PageSize=5`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    const data = await res.json();
    console.log('--- TWILIO ALERTS ---');
    console.log(JSON.stringify(data, null, 2));

    const callsRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls.json?PageSize=3`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    const callsData = await callsRes.json();
    console.log('--- RECENT CALLS ---');
    console.log(JSON.stringify(callsData.calls.map(c => ({
      sid: c.sid,
      status: c.status,
      duration: c.duration,
      date_created: c.date_created,
      to: c.to,
      from: c.from,
    })), null, 2));
  } catch (err) {
    console.error(err);
  }
}

checkAlerts();
