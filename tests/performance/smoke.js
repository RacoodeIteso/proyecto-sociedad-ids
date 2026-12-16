import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  vus: 2,
  duration: '30s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
  },
};

// Public, database-free routes only. API routes need auth or a live database,
// which the placeholder environment used in CI does not provide.
const PUBLIC_PATHS = ['/', '/landingpage'];

export default function () {
  for (const path of PUBLIC_PATHS) {
    const res = http.get(`${BASE_URL}${path}`);
    check(res, {
      [`${path} responds 200`]: (r) => r.status === 200,
    });
  }

  sleep(1);
}
