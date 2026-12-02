import { reddit } from '@devvit/web/server';
import { getDailyChallenge } from '../../shared/daily';

export const createPost = async () => {
  const daily = getDailyChallenge();
  const dayStr = String(daily.dayNumber).padStart(3, '0');
  return await reddit.submitCustomPost({
    title: `RƎMIT #${dayStr} — ${daily.title} | Think forward. Type backward.`,
  });
};
