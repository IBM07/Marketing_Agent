import { describe, it, expect, vi, beforeEach } from 'vitest';
import { start } from 'workflow/api';
import { POST } from '../route';
import { prismaMock } from '@/lib/__mocks__/prisma';
import { auth } from '@clerk/nextjs/server';
import { encrypt } from '@/lib/security';

vi.mock('@clerk/nextjs/server', () => ({ auth: vi.fn(), currentUser: vi.fn() }));
vi.mock('@/lib/prisma');
vi.mock('workflow/api', () => ({ start: vi.fn() }));
vi.mock('@/workflows/send-campaign', () => ({ sendCampaign: vi.fn() }));

const campaignId = '11111111-1111-4111-8111-111111111111';
let caller = 0;

const send = (recipients: string[]) =>
  POST(new Request('http://localhost/api/campaigns/send', {
    method: 'POST',
    body: JSON.stringify({ campaignId, recipients, subject: 's', content: 'Hello<script>x</script>' }),
  }), {});

const user = (extra = {}) => ({ id: 'user_1', smtpHost: 'h', smtpPort: 587, smtpUser: 'me@example.com', smtpPassword: encrypt('p'), workspaces: [{ id: 'ws_1' }], ...extra });

describe('POST /api/campaigns/send', () => {
  beforeEach(() => {
    vi.stubEnv('ENCRYPTION_KEY', '0'.repeat(64));
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('DAILY_EMAIL_LIMIT', '10');
    vi.mocked(start).mockReset();
    vi.mocked(auth).mockResolvedValue({ userId: `clerk_${caller++}` } as any);
    prismaMock.user.findUnique.mockResolvedValue(user() as any);
    prismaMock.campaign.findUnique.mockResolvedValue({ id: campaignId, workspaceId: 'ws_1', deletedAt: null, workspace: { userId: 'user_1' } } as any);
    prismaMock.unsubscribe.findMany.mockResolvedValue([]);
    prismaMock.emailLog.findMany.mockResolvedValue([]);
    prismaMock.emailLog.count.mockResolvedValue(0);
    prismaMock.lead.findMany.mockResolvedValue([]);
  });

  const queuedRows = () => prismaMock.emailLog.createMany.mock.calls[0][0]!.data as any[];

  it('queues each address once and leaves out opted-out and already emailed people', async () => {
    prismaMock.unsubscribe.findMany.mockResolvedValue([{ email: 'out@example.com' }] as any);
    prismaMock.emailLog.findMany.mockResolvedValue([{ recipient: 'done@example.com' }] as any);
    const res = await send(['A@example.com', 'a@example.com', 'out@example.com', 'done@example.com']);
    expect(res!.status).toBe(200);
    expect(queuedRows()).toHaveLength(1);
    expect(queuedRows()[0]).toMatchObject({ recipient: 'a@example.com', status: 'PENDING', content: 'Hello' });
    expect(start).toHaveBeenCalledWith(expect.anything(), [campaignId]);
  });

  it('holds back what does not fit in the daily limit', async () => {
    prismaMock.emailLog.count.mockResolvedValue(9);
    const res = await send(['a@example.com', 'b@example.com']);
    expect(await res!.json()).toMatchObject({ queued: 1, skipped: 1, isPartial: true });
    expect(queuedRows().map((r) => r.status)).toEqual(['PENDING', 'QUOTA_EXCEEDED']);
  });

  it("refuses another user's campaign", async () => {
    prismaMock.user.findUnique.mockResolvedValue(user({ id: 'someone_else' }) as any);
    expect((await send(['a@example.com']))!.status).toBe(404);
    expect(start).not.toHaveBeenCalled();
  });

  it('asks for email settings before queueing anything', async () => {
    prismaMock.user.findUnique.mockResolvedValue(user({ smtpHost: null }) as any);
    const res = await send(['a@example.com']);
    expect(res!.status).toBe(400);
    expect((await res!.json()).code).toBe('MAIL_NOT_CONFIGURED');
    expect(prismaMock.emailLog.createMany).not.toHaveBeenCalled();
  });
});
