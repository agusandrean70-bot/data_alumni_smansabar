// Vercel Serverless Function: proxy aman ke Google Apps Script
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const gasUrl = process.env.GAS_WEB_APP_URL;
  const secret = process.env.API_SHARED_SECRET;

  if (!gasUrl || !secret) {
    return res.status(500).json({
      success: false,
      error: 'Environment variable GAS_WEB_APP_URL atau API_SHARED_SECRET belum diatur.'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const upstream = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: body.action,
        args: Array.isArray(body.args) ? body.args : [],
        secret
      }),
      redirect: 'follow'
    });

    const text = await upstream.text();
    let payload;
    try {
      payload = JSON.parse(text);
    } catch (_) {
      throw new Error('Respons Google Apps Script bukan JSON. Periksa deployment Web App dan izin akses.');
    }

    if (!payload.success) {
      return res.status(502).json({
        success: false,
        error: payload.error || 'Google Apps Script gagal memproses permintaan.'
      });
    }

    return res.status(200).json(payload);
  } catch (error) {
    return res.status(502).json({
      success: false,
      error: error && error.message ? error.message : 'Gagal menghubungi Google Apps Script.'
    });
  }
};
