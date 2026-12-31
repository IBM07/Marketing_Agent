import { finishSend, sendNextBatch } from "@/lib/mail/campaign";
import { sleep } from "workflow";

/** Sends everything queued for one campaign, batch by batch. */
export async function sendCampaign(campaignId: string) {
  "use workflow";

  try {
    while ((await sendBatchStep(campaignId)) > 0) await sleep("2s");
  } finally {
    await finishSendStep(campaignId);
  }
}

async function sendBatchStep(campaignId: string): Promise<number> {
  "use step";
  return sendNextBatch(campaignId);
}

async function finishSendStep(campaignId: string) {
  "use step";
  await finishSend(campaignId);
}
