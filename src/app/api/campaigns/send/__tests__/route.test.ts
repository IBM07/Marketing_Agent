import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from '../route';
import { prismaMock } from '@/lib/__mocks__/prisma';
import { auth } from '@clerk/nextjs/server';
import { dispatchEmailBatch } from '@/lib/mail/dispatcher';

vi.mock('@clerk/nextjs/server', () => ({ auth: vi.fn(), currentUser: vi.fn() }));
vi.mock('@/lib/prisma');
vi.mock('@/lib/mail/dispatcher', () => ({ dispatchEmailBatch: vi.fn() }));

const campaignId = '11111111-1111-4111-8111-111111111111';

describe('POST /api/campaigns/send', () => {
  beforeEach(() => vi.clearAllMocks());

  it('gives every recipient their own unsubscribe link and stores the body without it', async () => {
    vi.mocked(auth).mockResolvedValue({ userId: 'user_1' } as any);
    prismaMock.user.findUnique.mockResolvedValue({ id: 'user_1', smtpHost: 'h', smtpUser: 'u', workspaces: [{ id: 'ws_1' }] } as any);
    prismaMock.campaign.findUnique.mockResolvedValue({ id: campaignId, workspaceId: 'ws_1', deletedAt: null, workspace: { userId: 'user_1' } } as any);
    prismaMock.unsubscribe.findMany.mockResolvedValue([]);
    prismaMock.emailLog.count.mockResolvedValue(0);
    prismaMock.emailLog.create.mockResolvedValue({ id: 'log' } as any);
    prismaMock.lead.findMany.mockResolvedValue([]);
    vi.mocked(dispatchEmailBatch).mockResolvedValue([]);

    const res = await POST(new Request('http://localhost/api/campaigns/send', {
      method: 'POST',
      body: JSON.stringify({ campaignId, recipients: ['a@example.com', 'b@example.com'], subject: 's', content: 'Hello' }),
    }), {});

    expect(res!.status).toBe(200);
    const items = vi.mocked(dispatchEmailBatch).mock.calls[0][1];
    expect(items[0].htmlContent).toContain('/unsubscribe?email=a%40example.com&amp;workspaceId=ws_1');
    expect(items[1].htmlContent).toContain('/unsubscribe?email=b%40example.com&amp;workspaceId=ws_1');
    expect(items[0].htmlContent).not.toContain('b%40example.com');
  });
});
