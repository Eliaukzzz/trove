const { execFile } = require('node:child_process');
const path = require('node:path');
const { createInterface } = require('node:readline');
const { promisify } = require('node:util');
const { createService } = require('./service.cjs');

const execute = promisify(execFile);

async function windowsShell(operation, target) {
  const encoded = Buffer.from(target, 'utf8').toString('base64');
  const code = `
    $ErrorActionPreference = 'Stop'
    [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
    $target = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}'))
    ${operation === 'shortcut' ?
      '$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($target); $shortcut.TargetPath' :
      '$start = [Diagnostics.ProcessStartInfo]::new(); $start.FileName = $target; $start.UseShellExecute = $true; [void][Diagnostics.Process]::Start($start)'}
  `;
  const { stdout } = await execute('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand',
    Buffer.from(code, 'utf16le').toString('base64')], { windowsHide: true, timeout: 30000 });
  return stdout.trim();
}

const system = {
  async readShortcut(target) { return { target: await windowsShell('shortcut', target) }; },
  async openPath(target) {
    try { await windowsShell('open', path.resolve(target)); }
    catch { throw Error('Windows 无法打开这个文件或文件夹。'); }
  },
  async openExternal(target) {
    try { await windowsShell('open', target); }
    catch { throw Error('Windows 无法打开浏览器。'); }
  }
};

const send = message => process.stdout.write(JSON.stringify(message) + '\n');
try {
  const service = createService(system, (event, payload) => send({ event, payload }));
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  input.on('line', async line => {
    let id;
    try {
      const request = JSON.parse(line);
      id = request.id;
      const result = await service.call(request.action, request.args || []);
      send({ id, result: result ?? null });
    } catch (error) {
      send({ id, error: error.message });
    }
  });
} catch (error) {
  send({ event: 'worker-error', payload: error.message });
  process.exitCode = 1;
}
