import tls from 'node:tls';

function sanitizeHeaderValue(val = '') {
  return String(val || '').replace(/[\r\n]+/g, ' ').trim();
}

function escapeDotStuffing(str = '') {
  return String(str || '')
    .replace(/\r?\n/g, '\r\n')
    .replace(/(^|\r\n)\./g, '$1..');
}

function buildMimeMessage({ from, to, subject, text, html }) {
  const boundary = `tribe_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const cleanFrom = sanitizeHeaderValue(from);
  const cleanTo = sanitizeHeaderValue(to);
  const cleanSubject = sanitizeHeaderValue(subject);
  const encodedSubj = `=?UTF-8?B?${Buffer.from(cleanSubject, 'utf8').toString('base64')}?=`;

  const lines = [
    `From: ${cleanFrom}`,
    `To: ${cleanTo}`,
    `Subject: ${encodedSubj}`,
    'MIME-Version: 1.0',
    html
      ? `Content-Type: multipart/alternative; boundary="${boundary}"`
      : 'Content-Type: text/plain; charset="UTF-8"',
    ''
  ];

  if (html) {
    lines.push(
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(String(text || ''), 'utf8').toString('base64'),
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(String(html || ''), 'utf8').toString('base64'),
      `--${boundary}--`,
      ''
    );
  } else {
    lines.push(escapeDotStuffing(String(text || '')));
  }

  return escapeDotStuffing(lines.join('\r\n'));
}

export function getEmailProviderStatus(env = process.env) {
  const hasResend = Boolean(String(env.RESEND_API_KEY || '').trim());
  const smtpHost = String(env.SMTP_HOST || (env.GMAIL_SMTP_USER ? 'smtp.gmail.com' : '')).trim();
  const smtpUser = String(env.GMAIL_SMTP_USER || env.SMTP_USER || '').trim();
  const smtpPass = String(env.GMAIL_APP_PASSWORD || env.SMTP_PASS || '').replace(/\s+/g, '').trim();
  const hasSmtp = Boolean(smtpHost && smtpUser && smtpPass);
  return {
    configured: hasResend || hasSmtp,
    provider: hasResend ? 'resend' : hasSmtp ? 'smtp' : null,
    smtpHost,
    smtpPort: Number(env.SMTP_PORT || 465),
    smtpUser,
    smtpPass,
    resendKey: String(env.RESEND_API_KEY || '').trim(),
    fromEmail:
      String(env.RESEND_FROM_EMAIL || '').trim() ||
      (smtpUser ? `TRIBE Fitness <${smtpUser}>` : 'TRIBE Fitness <onboarding@resend.dev>')
  };
}

export function sendSmtpTlsEmail({
  host,
  port = 465,
  user,
  pass,
  from,
  to,
  subject,
  text,
  html,
  connectTls = tls.connect,
  timeoutMs = 12000
}) {
  return new Promise((resolve) => {
    let settled = false;
    let socket = null;
    let buffer = '';
    let multiLineAcc = [];
    let currentResolve = null;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      try {
        socket?.destroy();
      } catch {
        // Ignore teardown error
      }
      resolve(result);
    };

    const readReply = () =>
      new Promise((res, rej) => {
        if (settled) return rej(new Error('SMTP closed'));
        currentResolve = { res, rej };
      });

    const flushLines = () => {
      while (true) {
        const idx = buffer.indexOf('\n');
        if (idx === -1) break;
        const rawLine = buffer.slice(0, idx).replace(/\r$/, '');
        buffer = buffer.slice(idx + 1);
        if (!rawLine) continue;
        multiLineAcc.push(rawLine);
        if (/^\d{3} /.test(rawLine)) {
          const code = Number(rawLine.slice(0, 3));
          const fullText = multiLineAcc.join('\n');
          multiLineAcc = [];
          const waiter = currentResolve;
          currentResolve = null;
          if (waiter) waiter.res({ code, text: fullText });
        }
      }
    };

    try {
      socket = connectTls({ host, port, servername: host });
      socket.setTimeout(timeoutMs, () => finish({ sent: false, provider: 'smtp', error: 'SMTP connection timed out' }));
      socket.on('data', (chunk) => {
        buffer += chunk.toString('utf8');
        flushLines();
      });
      socket.on('error', (err) => finish({ sent: false, provider: 'smtp', error: err?.message || 'SMTP socket error' }));
      socket.on('close', () => {
        if (!settled) finish({ sent: false, provider: 'smtp', error: 'SMTP connection closed unexpectedly' });
      });

      const sendCmd = async (cmd, expectedCodes = [250]) => {
        const p = readReply();
        socket.write(`${cmd}\r\n`);
        const reply = await p;
        if (!expectedCodes.includes(reply.code)) {
          throw new Error(`SMTP ${reply.code}: ${reply.text}`);
        }
        return reply;
      };

      (async () => {
        const greet = await readReply();
        if (greet.code !== 220) throw new Error(`SMTP greeting ${greet.code}`);
        await sendCmd('EHLO tribe.fitness', [250]);
        await sendCmd('AUTH LOGIN', [334]);
        await sendCmd(Buffer.from(user, 'utf8').toString('base64'), [334]);
        await sendCmd(Buffer.from(pass, 'utf8').toString('base64'), [235]);
        await sendCmd(`MAIL FROM:<${user}>`, [250]);
        await sendCmd(`RCPT TO:<${sanitizeHeaderValue(to)}>`, [250, 251]);
        await sendCmd('DATA', [354]);
        const mime = buildMimeMessage({ from, to, subject, text, html });
        await sendCmd(`${mime}\r\n.`, [250]);
        try {
          await sendCmd('QUIT', [221, 250]);
        } catch {
          // Ignore quit response
        }
        finish({ sent: true, provider: 'smtp', error: '' });
      })().catch((err) => {
        finish({ sent: false, provider: 'smtp', error: err?.message || 'SMTP delivery failed' });
      });
    } catch (err) {
      finish({ sent: false, provider: 'smtp', error: err?.message || 'SMTP init failed' });
    }
  });
}

export async function sendServerEmail({
  to,
  subject,
  text,
  html = '',
  fetchFn = fetch,
  env = process.env,
  connectTls = tls.connect
}) {
  const cleanTo = sanitizeHeaderValue(to);
  if (!cleanTo) {
    return { sent: false, provider: null, error: 'Missing recipient email address.' };
  }

  const cfg = getEmailProviderStatus(env);
  if (!cfg.configured) {
    return { sent: false, provider: null, error: 'No server email provider configured.' };
  }

  if (cfg.resendKey) {
    try {
      const res = await fetchFn('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: cfg.fromEmail,
          to: [cleanTo],
          subject,
          text,
          ...(html ? { html } : {})
        })
      });
      if (res.ok) {
        return { sent: true, provider: 'resend', error: '' };
      }
      const errBody = await res.json().catch(() => ({}));
      const resendErr = errBody?.message || `Resend HTTP ${res.status}`;
      if (!cfg.smtpUser || !cfg.smtpPass) {
        return { sent: false, provider: 'resend', error: resendErr };
      }
    } catch (err) {
      if (!cfg.smtpUser || !cfg.smtpPass) {
        return { sent: false, provider: 'resend', error: err?.message || 'Resend request failed' };
      }
    }
  }

  if (cfg.smtpUser && cfg.smtpPass) {
    return sendSmtpTlsEmail({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      user: cfg.smtpUser,
      pass: cfg.smtpPass,
      from: cfg.fromEmail,
      to: cleanTo,
      subject,
      text,
      html,
      connectTls
    });
  }

  return { sent: false, provider: null, error: 'Email delivery failed.' };
}
