import { describe, it, expect, vi, beforeEach } from 'vitest';
import { start } from 'workflow/api';
import { POST } from '../route';
import { prismaMock } from '@/lib/__mocks__/prisma';
import { auth } from '@clerk/nextjs/server';
import { encrypt } from '@/lib/security';

vi.mock('@clerk/nextjs/server', () => ({ auth: vi.fn(), currentUser: vi.fn() }));
vi.mock('@/lib/prisma');
vi.mock('workflow/api', () => ({ start: vi.fn() }));
vi.mock('@/workflows/lead-search', () => ({ leadSearch: vi.fn() }));

const search = (body: object) =>
  POST(new Request('http://localhost/api/agent', { method: 'POST', body: JSON.stringify(body) }), {});

describe('POST /api/agent', () => {
  beforeEach(() => {
    vi.stubEnv('ENCRYPTION_KEY', '0'.repeat(64));
    for (const name of ['SERPER_API_KEY', 'GROQ_API_KEY', 'GROQ_API_KEYS', 'CEREBRAS_API_KEY', 'CEREBRAS_API_KEYS', 'GEMINI_API_KEY', 'GEMINI_API_KEYS']) vi.stubEnv(name, '');
    vi.mocked(start).mockReset();
    vi.mocked(auth).mockResolvedValue({ userId: 'clerk_1' } as any);
    prismaMock.user.findUnique.mockResolvedValue({ id: 'u', serperApiKey: encrypt('s'), groqApiKey: encrypt('g'), workspaces: [{ id: 'mine' }] } as any);
    prismaMock.$transaction.mockImplementation((fn: any) => fn(prismaMock));
    prismaMock.pipelineJob.count.mockResolvedValue(0);
    prismaMock.pipelineJob.create.mockResolvedValue({ id: 'job_1' } as any);
  });

  it("always searches in the caller's own workspace", async () => {
    const res = await search({ prompt: 'dentists in Austin', workspaceId: 'somebody-elses' });
    expect(res!.status).toBe(200);
    expect(prismaMock.pipelineJob.create.mock.calls[0][0].data).toMatchObject({ workspaceId: 'mine' });
    expect(start).toHaveBeenCalledWith(expect.anything(), ['job_1']);
  });

  it('asks for keys instead of starting a search that cannot work', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'u', workspaces: [{ id: 'mine' }] } as any);
    const res = await search({ prompt: 'dentists in Austin' });
    expect((await res!.json()).code).toBe('KEYS_MISSING');
    expect(start).not.toHaveBeenCalled();
  });

  it('allows one search at a time', async () => {
    prismaMock.pipelineJob.count.mockResolvedValueOnce(1);
    expect((await search({ prompt: 'dentists in Austin' }))!.status).toBe(409);
    expect(start).not.toHaveBeenCalled();
  });

  it('enforces the daily cap', async () => {
    prismaMock.pipelineJob.count.mockResolvedValueOnce(0).mockResolvedValueOnce(5);
    expect((await search({ prompt: 'dentists in Austin' }))!.status).toBe(429);
  });
});
