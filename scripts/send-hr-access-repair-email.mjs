import {readFileSync} from 'node:fs';

const [passwordFile] = process.argv.slice(2);
const apiKey = process.env.BREVO_API_KEY;
const senderEmail = process.env.FEEDBACK_FROM_ADDRESS;
if (!passwordFile || !apiKey || !senderEmail) {
  throw new Error('The temporary-password file and approved Brevo sender are required.');
}

const temporaryPassword = readFileSync(passwordFile, 'utf8').trim();
if (!temporaryPassword) throw new Error('The temporary password is unavailable.');

const response = await fetch('https://api.brevo.com/v3/smtp/email', {
  method: 'POST',
  headers: {
    accept: 'application/json',
    'api-key': apiKey,
    'content-type': 'application/json',
  },
  body: JSON.stringify({
    sender: {name: 'NForce Talent', email: senderEmail},
    to: [{name: 'HR Administrator', email: 'hr@nforceone.com'}],
    subject: 'Your temporary NForce Talent access',
    htmlContent: `
      <div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#202126">
        <h1 style="font-size:26px">NForce Talent account recovery</h1>
        <p>The production HR account has been repaired.</p>
        <p>Sign in at <a href="https://nforce-talent.pages.dev/">nforce-talent.pages.dev</a> using:</p>
        <p><strong>Email:</strong> hr@nforceone.com</p>
        <p><strong>Temporary password:</strong> <code style="font-size:16px">${temporaryPassword}</code></p>
        <p>This password expires in 24 hours. Your first sign-in will require you to choose a new personal password.</p>
        <p>If you did not request this repair, contact the repository owner immediately.</p>
      </div>`,
    textContent: `NForce Talent account recovery\n\nEmail: hr@nforceone.com\nTemporary password: ${temporaryPassword}\n\nSign in at https://nforce-talent.pages.dev/. The temporary password expires in 24 hours and must be changed at first sign-in.`,
  }),
});

if (!response.ok) {
  const body = await response.text();
  throw new Error(`Brevo rejected the HR access email (${response.status}): ${body.slice(0, 300)}`);
}

console.log('Temporary HR access email accepted by Brevo.');
