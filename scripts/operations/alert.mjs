// Optional Linux runner companion. Only a configured local MTA handles mail.
import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

export function notify(event, recipient, directory, send) {
  if (!['failure','success'].includes(event) || !directory ||
      !/^[a-z0-9][a-z0-9._+-]{0,63}@[a-z0-9.-]+\.[a-z]{2,}$/i.test(recipient ?? ''))
    throw Error('Invalid alert configuration');
  const marker = join(directory, 'worker-failed');
  const failed = event === 'failure';
  if (failed === existsSync(marker)) return false;
  const subject = failed ? 'worker failure' : 'worker recovered';
  const message = [
    'To: ' + recipient,
    'Subject: [UniSpent staging] ' + subject, '',
    new Date().toISOString() + ' UTC',
    failed ? 'Check the last staging job and run read-only diagnostics.' :
      'A subsequent worker run completed. Verify the backlog and close the incident.', ''
  ].join('\n');
  if (!send(message)) throw Error('Mail submission failed');
  if (failed) writeFileSync(marker,'failed\n',{mode:0o600});
  else unlinkSync(marker);
  return true;
}

if (import.meta.main) {
  try {
    notify(process.argv[2],process.env.OPERATOR_EMAIL,process.env.STATE_DIRECTORY,
      input => spawnSync('/usr/sbin/sendmail',['-oi','-t'],{
        input,timeout:15000,stdio:['pipe','ignore','ignore'],env:{PATH:'/usr/bin:/bin'}
      }).status === 0);
  } catch {
    console.error('Staging operator alert unavailable');
    process.exitCode = 1;
  }
}
