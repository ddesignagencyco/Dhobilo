const http = require('node:http');

const port = Number(process.argv[2] ?? 4100);
const prefix = '/api/v1';

const demoVendor = {
  id: 'lhci-vendor',
  businessName: 'Test Dhobi',
  description: null,
  cityId: 1,
  lat: 31.5204,
  lng: 74.3587,
  distanceKm: 1.2,
  ratingAvg: 4.7,
  ratingCount: 12,
  serviceRadiusKm: 8,
  minPrice: '350.00',
  minTurnaroundHours: 24,
  serviceTypes: ['WASH_FOLD'],
};

const slots = {
  date: '2026-11-25',
  timezone: 'Asia/Karachi',
  type: 'pickup',
  slotMinutes: 60,
  capacity: 4,
  slots: [{ start: '10:00', end: '11:00', available: true, remaining: 4 }],
};

const estimate = {
  vendor: { id: demoVendor.id, businessName: demoVendor.businessName, availability: 'OPEN' },
  currency: 'PKR',
  subtotal: '350.00',
  deliveryFee: '99.00',
  discountTotal: '0.00',
  total: '449.00',
  maxTurnaroundHours: 24,
  lines: [
    {
      serviceItemId: 'lhci-item',
      name: 'Wash and Fold',
      nameUr: null,
      serviceType: 'WASH_FOLD',
      qty: 1,
      unitPrice: '350.00',
      lineTotal: '350.00',
      turnaroundHours: 24,
    },
  ],
  warnings: [],
  promo: null,
};

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) });
  res.end(payload);
}

function notFound(res) {
  send(res, 404, { error: { code: 'NOT_FOUND', message: 'Mock API route not found.' } });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  const path = url.pathname;

  if (req.method === 'GET') {
    if (path === `${prefix}/health` || path === `${prefix}/health/ready`) {
      send(res, 200, { status: 'ok' });
      return;
    }

    if (/^\/api\/v1\/vendors\/[^/]+\/slots$/.test(path)) {
      send(res, 200, { data: slots });
      return;
    }

    if (path === `${prefix}/vendors`) {
      send(res, 200, { data: [demoVendor], meta: { nextCursor: null } });
      return;
    }

    if (path === `${prefix}/me/addresses`) {
      send(res, 200, { data: [] });
      return;
    }

    notFound(res);
    return;
  }

  if (req.method !== 'POST') {
    notFound(res);
    return;
  }

  let body;
  try {
    body = await readBody(req);
  } catch {
    send(res, 400, { error: { code: 'VALIDATION_FAILED', message: 'Invalid JSON.' } });
    return;
  }

  if (path === `${prefix}/auth/otp/request`) {
    send(res, 200, { data: { expiresInSeconds: 300 } });
    return;
  }

  if (path === `${prefix}/auth/otp/verify`) {
    const role = typeof body.role === 'string' ? body.role : 'CUSTOMER';
    send(res, 200, {
      data: {
        accessToken: 'e2e-access-token',
        refreshToken: 'e2e-refresh-token',
        expiresIn: 3600,
        user: {
          id: 'e2e-user',
          name: 'Test Customer',
          email: null,
          phone: typeof body.phone === 'string' ? body.phone : '+923001234567',
          role,
          adminRole: null,
          locale: 'EN',
        },
      },
    });
    return;
  }

  if (path === `${prefix}/auth/logout`) {
    send(res, 200, { data: { ok: true } });
    return;
  }

  if (path === `${prefix}/cart/estimate`) {
    send(res, 200, { data: estimate });
    return;
  }

  notFound(res);
});

server.listen(port, '127.0.0.1');
