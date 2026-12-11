// End-to-end API test. Requires the server to be running (npm run dev) against a migrated + seeded database.
//   BASE_URL defaults to http://localhost:4000
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';

const BASE = process.env.BASE_URL || 'http://localhost:4000';
const stamp = Date.now();

/** Minimal client with a cookie jar. */
function client() {
  let cookie = '';
  const call = async (method, path, body) => {
    const res = await fetch(BASE + path, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.getSetCookie?.() || [];
    for (const c of set) cookie = c.split(';')[0];
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : await res.text();
    return { status: res.status, data };
  };
  return { get: (p) => call('GET', p), post: (p, b) => call('POST', p, b ?? {}), put: (p, b) => call('PUT', p, b), patch: (p, b) => call('PATCH', p, b), del: (p) => call('DELETE', p) };
}

const orgInput = (n) => ({ name: `Test Org ${n}`, email: `org${n}.${stamp}@example.com`, phone: '+91 9876543210', password: 'Passw0rdTest', description: 'x' });
const eventInput = { name: `Test Fest ${stamp}`, description: 'A test event', category: 'Conference', event_date: '2027-03-01', start_time: '10:00', end_time: '16:00', mode: 'offline', venue: 'Hall A', organizer_name: 'Org', contact_email: 'c@example.com', contact_phone: '', banner_url: null, logo_url: null, promo_video_url: null };

describe('event platform API', () => {
  const a = client();
  const b = client();
  const anon = client();
  const admin = client();
  let eventId, slug, form, ticketIds;

  before(async () => {
    assert.equal((await a.post('/api/auth/register', orgInput(1))).status, 201);
    assert.equal((await b.post('/api/auth/register', orgInput(2))).status, 201);
  });

  it('rejects bad sign-up input and duplicate emails', async () => {
    const bad = await anon.post('/api/auth/register', { ...orgInput(9), password: 'short' });
    assert.equal(bad.status, 400);
    const dup = await anon.post('/api/auth/register', orgInput(1));
    assert.equal(dup.status, 400);
  });

  it('requires authentication', async () => {
    assert.equal((await anon.get('/api/events')).status, 401);
    assert.equal((await anon.get('/api/dashboard')).status, 401);
    assert.equal((await anon.get('/api/admin/overview')).status, 401);
    assert.equal((await a.get('/api/admin/overview')).status, 403);
  });

  it('login failure does not reveal which part was wrong', async () => {
    const r = await anon.post('/api/auth/login', { email: orgInput(1).email, password: 'wrongpass1' });
    assert.equal(r.status, 401);
    const r2 = await anon.post('/api/auth/login', { email: 'nobody@example.com', password: 'wrongpass1' });
    assert.equal(r2.data.error, r.data.error);
  });

  it('creates an event with defaults', async () => {
    const r = await a.post('/api/events', eventInput);
    assert.equal(r.status, 201);
    eventId = r.data.event.id;
    slug = r.data.event.slug;
    assert.match(slug, /^test-fest-\d+$/);
    const full = await a.get(`/api/events/${eventId}`);
    assert.equal(full.data.fields.length, 3);
    assert.equal(full.data.tickets.length, 1);
    form = full.data.fields;
  });

  it('validates event details', async () => {
    const r = await a.post('/api/events', { ...eventInput, end_time: '09:00' });
    assert.equal(r.status, 400);
    assert.ok(r.data.details.end_time);
  });

  it('keeps organizations isolated (server-side)', async () => {
    assert.equal((await b.get(`/api/events/${eventId}`)).status, 404);
    assert.equal((await b.put(`/api/events/${eventId}`, eventInput)).status, 404);
    assert.equal((await b.get(`/api/events/${eventId}/registrations`)).status, 404);
    assert.equal((await b.get(`/api/events/${eventId}/stats`)).status, 404);
    assert.equal((await b.post(`/api/events/${eventId}/publish`)).status, 404);
    assert.equal((await b.del(`/api/events/${eventId}`)).status, 404);
    assert.equal((await b.get('/api/events')).data.events.length, 0);
    assert.equal((await b.get('/api/events/not-a-uuid')).status, 404);
  });

  it('saves landing page and rejects unsafe URLs', async () => {
    const { data } = await a.get(`/api/events/${eventId}`);
    const page = { ...data.event.page, headline: 'Welcome', sections: [...data.event.page.sections, { id: 's_x', type: 'speakers', title: 'Speakers', enabled: true, data: { items: [{ name: 'Ada', role: 'Eng', bio: '', photo: '' }] } }] };
    assert.equal((await a.put(`/api/events/${eventId}/page`, page)).status, 200);
    const evil = { ...page, sections: [{ id: 's_y', type: 'sponsors', title: 'S', enabled: true, data: { items: [{ name: 'X', logo: '', url: 'javascript:alert(1)' }] } }] };
    assert.equal((await a.put(`/api/events/${eventId}/page`, evil)).status, 400);
  });

  it('saves a custom registration form and enforces locked fields', async () => {
    const extra = [
      { key: 'college', label: 'College', type: 'text', required: true, options: [], rules: { minLength: 3 }, system_key: null },
      { key: 'year', label: 'Year', type: 'dropdown', required: false, options: ['1st', '2nd'], rules: {}, system_key: null },
      { key: 'age', label: 'Age', type: 'number', required: false, options: [], rules: { min: 10, max: 99 }, system_key: null },
      { key: 'interests', label: 'Interests', type: 'checkbox', required: false, options: ['AI', 'Web'], rules: {}, system_key: null },
    ];
    const strip = (f) => ({ key: f.key, label: f.label, type: f.type, required: f.required, options: f.options, rules: f.rules, system_key: f.system_key });
    const fields = [...form.map(strip), ...extra];
    assert.equal((await a.put(`/api/events/${eventId}/form`, { fields })).status, 200);
    // Removing the email field is not allowed.
    assert.equal((await a.put(`/api/events/${eventId}/form`, { fields: fields.filter((f) => f.system_key !== 'email') })).status, 400);
    // Dropdown without options is not allowed.
    assert.equal((await a.put(`/api/events/${eventId}/form`, { fields: [...fields, { key: 'bad', label: 'Bad', type: 'dropdown', required: false, options: [], rules: {}, system_key: null }] })).status, 400);
  });

  it('configures tickets and capacity', async () => {
    const r = await a.put(`/api/events/${eventId}/tickets`, { max_registrations: 3, reg_start: null, reg_end: null, tickets: [{ name: 'General', description: '', quantity: 2 }, { name: 'VIP', description: '', quantity: 1 }] });
    assert.equal(r.status, 200);
    ticketIds = Object.fromEntries(r.data.tickets.map((t) => [t.name, t.id]));
    const bad = await a.put(`/api/events/${eventId}/tickets`, { max_registrations: null, tickets: [{ name: 'A', quantity: 1 }, { name: 'a', quantity: 1 }] });
    assert.equal(bad.status, 400);
  });

  it('keeps unpublished events private, then publishes', async () => {
    assert.equal((await anon.get(`/api/public/events/${slug}`)).status, 404);
    assert.equal((await a.post(`/api/events/${eventId}/publish`)).status, 200);
    const pub = await anon.get(`/api/public/events/${slug}`);
    assert.equal(pub.status, 200);
    assert.equal(pub.data.event.org_id, undefined, 'must not leak org id');
    assert.equal(pub.data.registration.open, true);
    assert.equal(pub.data.registration.remaining, 3);
  });

  const reg = (n, ticket, extra = {}) => anon.post(`/api/public/events/${slug}/register`, { ticketId: ticket, answers: { full_name: `Person ${n}`, email: `p${n}.${stamp}@example.com`, phone: '+91 9000000000', college: 'IIT Delhi', ...extra } });

  it('validates the dynamic form on the server', async () => {
    assert.equal((await reg(1, ticketIds.General, { email: 'nope' })).status, 400);
    assert.equal((await reg(1, ticketIds.General, { college: '' })).status, 400);
    assert.equal((await reg(1, ticketIds.General, { college: 'ab' })).status, 400);
    assert.equal((await reg(1, ticketIds.General, { year: '5th' })).status, 400);
    assert.equal((await reg(1, ticketIds.General, { age: 5 })).status, 400);
    assert.equal((await reg(1, ticketIds.General, { interests: ['Rust'] })).status, 400);
    assert.equal((await reg(1, 'a3bb189e-8bf9-3888-9912-ace4e6543002')).status, 400);
    assert.equal((await reg(1, ticketIds.General, { phone: 'abc' })).status, 400);
  });

  let firstCode;
  it('registers, returns a unique id, and blocks duplicate emails', async () => {
    const r = await reg(1, ticketIds.General, { year: '2nd', age: 21, interests: ['AI'] });
    assert.equal(r.status, 201);
    firstCode = r.data.registration.reg_code;
    assert.ok(firstCode.length >= 8);
    assert.equal((await reg(1, ticketIds.General)).status, 409);
    const conf = await anon.get(`/api/public/registrations/${firstCode}`);
    assert.equal(conf.status, 200);
    assert.ok(conf.data.qr.startsWith('data:image/png'));
    assert.equal((await anon.get('/api/public/registrations/NOPE-0000')).status, 404);
  });

  it('enforces ticket and event capacity (no overbooking under concurrency)', async () => {
    assert.equal((await reg(2, ticketIds.VIP)).status, 201);
    assert.equal((await reg(3, ticketIds.VIP)).status, 409, 'VIP has 1 seat');
    // 1 seat left overall (max 3). Race 5 requests for the last seat.
    const results = await Promise.all([3, 4, 5, 6, 7].map((n) => reg(n, ticketIds.General)));
    const ok = results.filter((r) => r.status === 201).length;
    assert.equal(ok, 1, 'exactly one of the racing requests may win');
    const pub = await anon.get(`/api/public/events/${slug}`);
    assert.equal(pub.data.registration.open, false);
    assert.equal(pub.data.registration.reason, 'sold_out');
    assert.equal(pub.data.registration.remaining, 0);
  });

  it('shows stats, participants, search, filters and CSV export', async () => {
    const stats = await a.get(`/api/events/${eventId}/stats`);
    assert.equal(stats.data.total, 3);
    assert.equal(stats.data.remaining, 0);
    const list = await a.get(`/api/events/${eventId}/registrations`);
    assert.equal(list.data.total, 3);
    assert.equal((await a.get(`/api/events/${eventId}/registrations?search=Person%201`)).data.total, 1);
    assert.equal((await a.get(`/api/events/${eventId}/registrations?search=%25`)).data.total, 0, 'wildcards are escaped');
    assert.equal((await a.get(`/api/events/${eventId}/registrations?ticket=${ticketIds.VIP}`)).data.total, 1);
    assert.equal((await a.get(`/api/events/${eventId}/registrations?from=2999-01-01`)).data.total, 0);
    const detail = await a.get(`/api/events/${eventId}/registrations/${list.data.items[0].id}`);
    assert.equal(detail.status, 200);
    assert.ok(detail.data.registration.answers.college);
    const csv = await a.get(`/api/events/${eventId}/registrations/export.csv`);
    assert.equal(csv.status, 200);
    assert.match(csv.data, /Registration ID/);
    assert.match(csv.data, /IIT Delhi/);
    assert.equal(csv.data.trim().split('\r\n').length, 4);
    assert.equal((await b.get(`/api/events/${eventId}/registrations/export.csv`)).status, 404);
  });

  it('neutralises CSV formula injection', async () => {
    const { csvCell } = await import('../src/lib/util.js');
    assert.equal(csvCell('=SUM(A1)'), `"'=SUM(A1)"`);
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  });

  it('lowering quantity below registrations is rejected', async () => {
    const r = await a.put(`/api/events/${eventId}/tickets`, { max_registrations: null, tickets: [{ id: ticketIds.General, name: 'General', quantity: 1 }, { id: ticketIds.VIP, name: 'VIP', quantity: 1 }] });
    assert.equal(r.status, 409);
    const del = await a.put(`/api/events/${eventId}/tickets`, { max_registrations: null, tickets: [{ id: ticketIds.General, name: 'General', quantity: 5 }] });
    assert.equal(del.status, 409, 'cannot remove a ticket that has registrations');
  });

  it('closing registrations stops sign-ups; reopen restores', async () => {
    await a.put(`/api/events/${eventId}/tickets`, { max_registrations: null, tickets: [{ id: ticketIds.General, name: 'General', quantity: 5 }, { id: ticketIds.VIP, name: 'VIP', quantity: 5 }] });
    assert.equal((await a.post(`/api/events/${eventId}/close-registration`)).status, 200);
    const closed = await reg(20, ticketIds.General);
    assert.equal(closed.status, 409);
    assert.equal((await a.post(`/api/events/${eventId}/reopen-registration`)).status, 200);
    assert.equal((await reg(20, ticketIds.General)).status, 201);
  });

  it('stops registrations automatically after the end date', async () => {
    await a.put(`/api/events/${eventId}/tickets`, { max_registrations: null, reg_start: null, reg_end: '2020-01-01T00:00:00.000Z', tickets: [{ id: ticketIds.General, name: 'General', quantity: 5 }, { id: ticketIds.VIP, name: 'VIP', quantity: 5 }] });
    const r = await reg(21, ticketIds.General);
    assert.equal(r.status, 409);
    assert.equal(r.data.details.reason, 'ended');
    await a.put(`/api/events/${eventId}/tickets`, { max_registrations: null, reg_start: '2999-01-01T00:00:00.000Z', reg_end: null, tickets: [{ id: ticketIds.General, name: 'General', quantity: 5 }, { id: ticketIds.VIP, name: 'VIP', quantity: 5 }] });
    assert.equal((await reg(22, ticketIds.General)).data.details.reason, 'not_started');
    await a.put(`/api/events/${eventId}/tickets`, { max_registrations: null, tickets: [{ id: ticketIds.General, name: 'General', quantity: 5 }, { id: ticketIds.VIP, name: 'VIP', quantity: 5 }] });
  });

  it('dashboard totals reflect data', async () => {
    const d = await a.get('/api/dashboard');
    assert.equal(d.status, 200);
    assert.equal(d.data.totals.total_events, 1);
    assert.equal(d.data.totals.total_registrations, 4);
    assert.ok(d.data.recent.length > 0);
  });

  it('admin can list, take down events and deactivate orgs', async () => {
    assert.equal((await admin.post('/api/admin/auth/login', { email: process.env.ADMIN_EMAIL || 'admin@example.com', password: process.env.ADMIN_PASSWORD || 'Admin@12345' })).status, 200);
    assert.ok((await admin.get('/api/admin/overview')).data.organizations >= 2);
    assert.equal((await admin.patch(`/api/admin/events/${eventId}/takedown`, { taken_down: true, reason: 'spam' })).status, 200);
    assert.equal((await anon.get(`/api/public/events/${slug}`)).status, 404);
    assert.equal((await a.post(`/api/events/${eventId}/publish`)).status, 403, 'organizer cannot republish a taken-down event');
    await admin.patch(`/api/admin/events/${eventId}/takedown`, { taken_down: false });
    assert.equal((await anon.get(`/api/public/events/${slug}`)).status, 200);

    const orgs = (await admin.get('/api/admin/organizations')).data.organizations;
    const mine = orgs.find((o) => o.email === orgInput(1).email);
    assert.equal((await admin.patch(`/api/admin/organizations/${mine.id}/active`, { is_active: false })).status, 200);
    assert.equal((await a.get('/api/events')).status, 403, 'deactivated org loses access immediately');
    assert.equal((await anon.get(`/api/public/events/${slug}`)).status, 404, 'its events are hidden');
    await admin.patch(`/api/admin/organizations/${mine.id}/active`, { is_active: true });
    assert.equal((await a.get('/api/events')).status, 200);
  });

  it('cancel and delete', async () => {
    assert.equal((await a.post(`/api/events/${eventId}/cancel`)).status, 200);
    assert.equal((await reg(30, ticketIds.General)).status, 409);
    assert.equal((await a.del(`/api/events/${eventId}`)).status, 200);
    assert.equal((await a.get(`/api/events/${eventId}`)).status, 404);
  });
});
