import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LogParser } from './parseLogs';

interface LineOverrides {
    path?: string;
    query?: string;
    status?: string;
    host?: string;
    userAgent?: string;
    requestId?: string;
    time?: string;
}

function logLine(o: LineOverrides = {}): string {
    const fields = new Array(26).fill('-');
    fields[0] = '2026-12-02';
    fields[1] = o.time ?? '10:15:30';
    fields[4] = '203.0.113.7';
    fields[7] = o.path ?? '/docs/manual/crud/';
    fields[8] = o.status ?? '200';
    fields[10] = o.userAgent ?? 'claude-code/1.0';
    fields[11] = o.query ?? 'utm_source=agent-skills';
    fields[13] = 'Hit';
    fields[14] = o.requestId ?? 'req-1';
    fields[15] = o.host ?? 'www.mongodb.com';
    return fields.join('\t');
}

const parse = (...lines: string[]) =>
    new LogParser({ accessKeyId: 'x', secretAccessKey: 'y' }).parseAgentSkillsRequests(lines.join('\n'));

test('captures a matching request with all fields', () => {
    const [row] = parse(logLine());
    assert.equal(row.path, '/docs/manual/crud/');
    assert.equal(row.date, '2026-12-02');
    assert.equal(row.timestamp.toISOString(), '2026-12-02T10:15:30.000Z');
    assert.equal(row.status, 200);
    assert.equal(row.edge_result_type, 'Hit');
    assert.equal(row.request_id, 'req-1');
    assert.equal(row.query_string, 'utm_source=agent-skills');
});

test('keeps non-200 responses so error rates can be computed', () => {
    const rows = parse(logLine({ status: '404', requestId: 'a' }), logLine({ status: '503', requestId: 'b' }));
    assert.deepEqual(rows.map(r => r.status), [404, 503]);
});

test('matches utm_source case-insensitively and among other params', () => {
    assert.equal(parse(logLine({ query: 'utm_source=Agent-Skills' })).length, 1);
    assert.equal(parse(logLine({ query: 'a=1&utm_source=agent-skills&b=2' })).length, 1);
});

test('ignores other utm_source values and substring-only matches', () => {
    assert.equal(parse(logLine({ query: 'utm_source=newsletter' })).length, 0);
    assert.equal(parse(logLine({ query: 'utm_medium=agent-skills' })).length, 0);
    assert.equal(parse(logLine({ query: 'utm_source=agent-skills-x' })).length, 0);
    assert.equal(parse(logLine({ query: '-' })).length, 0);
});

test('ignores paths outside /docs', () => {
    assert.equal(parse(logLine({ path: '/products/atlas' })).length, 0);
});

test('only accepts mongodb.com hosts', () => {
    assert.equal(parse(logLine({ host: 'mongodb.com' })).length, 1);
    assert.equal(parse(logLine({ host: 'WWW.MongoDB.com' })).length, 1);
    assert.equal(parse(logLine({ host: 'evil.example.com' })).length, 0);
});

test('skips header, blank, and short lines', () => {
    assert.equal(parse('#Version: 1.0', '', 'too\tfew\tfields').length, 0);
});

test('skips lines with an invalid timestamp', () => {
    assert.equal(parse(logLine({ time: 'nope' })).length, 0);
});

test('stores a null status when sc-status is not numeric', () => {
    assert.equal(parse(logLine({ status: '-' }))[0].status, null);
});

test('decodes the user agent and tolerates invalid percent-encoding', () => {
    assert.equal(parse(logLine({ userAgent: 'Claude%20Code/1.0' }))[0].user_agent, 'Claude Code/1.0');
    assert.equal(parse(logLine({ userAgent: 'bad%ZZagent' }))[0].user_agent, 'bad%ZZagent');
});

test('falls back to a composite request_id when x-edge-request-id is missing', () => {
    const [row] = parse(logLine({ requestId: '-' }));
    assert.equal(row.request_id, '2026-12-02 10:15:30|/docs/manual/crud/|200|203.0.113.7');
});
