import cron from 'node-cron';
import { runSync } from './sync';
import { runActivityRefresh } from './activityRefresh';

export function startScheduler() {
  cron.schedule('0 18 * * 5', async () => {
    console.log('[Scheduler] Starting weekend event sync...');
    const result = await runSync();
    console.log(
      `[Scheduler] Event sync complete: +${result.added} added, ~${result.updated} updated`
    );
  });

  cron.schedule('0 8 * * 6', async () => {
    console.log('[Scheduler] Saturday morning event refresh...');
    await runSync();
  });

  cron.schedule('0 9 1 * *', async () => {
    console.log('[Scheduler] Starting monthly activity refresh...');
    const result = await runActivityRefresh();
    console.log(
      `[Scheduler] Activity refresh complete: ${result.refreshed} checked, ${result.updated} updated, ${result.errors} errors`
    );
  });

  console.log('[Scheduler] Running. Events: Fri 6pm + Sat 8am. Activities: 1st of month 9am.');
}
