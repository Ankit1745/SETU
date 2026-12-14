const { spawn } = require('child_process');

const [, , rawVariant, ...cmdArgs] = process.argv;
const variant = ['customer', 'partner', 'all'].includes(String(rawVariant || '').toLowerCase())
  ? String(rawVariant).toLowerCase()
  : 'customer';

if (cmdArgs.length === 0) {
  console.error('Usage: node scripts/run-variant.js <customer|partner|all> <tool> [...args]');
  process.exit(1);
}

const isWin = process.platform === 'win32';
const quoteArg = (arg) => (/[\s"&|<>^()]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg);
const child = isWin
  ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `npx ${cmdArgs.map(quoteArg).join(' ')}`], {
      stdio: 'inherit',
      shell: false,
      env: { ...process.env, EXPO_PUBLIC_APP_VARIANT: variant },
    })
  : spawn('npx', cmdArgs, {
      stdio: 'inherit',
      shell: false,
      env: { ...process.env, EXPO_PUBLIC_APP_VARIANT: variant },
    });

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
