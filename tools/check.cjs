const { spawn } = require('node:child_process');
const path = require('node:path');
const server = require('./preview.cjs');
const root = path.resolve(__dirname, '..');
function run(args, environment) {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, args, { cwd: root, env: environment, stdio: 'inherit', windowsHide: true });
        child.on('error', reject);
        child.on('exit', code => code === 0 ? resolve() : reject(new Error(`${args.join(' ')}: ${code}`)));
    });
}
server.listen(0, '127.0.0.1', async () => {
    const environment = { ...process.env, PREVIEW_URL: `http://127.0.0.1:${server.address().port}` };
    try {
        for (const file of ['script.js', 'experience.js', 'player-experience.js', 'easter-egg.js', 'site-analytics.js', 'admin/admin.js', 'admin/analytics.js', 'netlify/functions/analytics-events.js', 'netlify/functions/analytics-summary.js']) await run(['--check', file], environment);
        for (const file of ['tests/analytics.cjs', 'tests/secrets.cjs', 'tests/analytics-admin.cjs', 'tests/gallery-fallback.cjs', 'tests/experience.cjs', 'tests/integration-audit.cjs']) await run([file], environment);
        console.log('Todas as verificações FR32 passaram.');
    } catch (error) { console.error(error.message); process.exitCode = 1; }
    finally { server.close(); }
});
