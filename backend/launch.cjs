const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { stat, launchTypes } = require('./library.cjs');
const execute = promisify(execFile);

async function openTarget(target, args, cwd, system) {
  const ext = path.extname(target).toLowerCase();
  if (!stat(target)?.isFile() || !launchTypes.has(ext)) throw Error('启动入口不存在，请在编辑中重新选择。');
  if (ext === '.lnk') {
    let link;
    try { link = await system.readShortcut(target); } catch { throw Error('Windows 无法读取此快捷方式。'); }
    if (link.target && !stat(link.target)) throw Error('快捷方式目标已失效，请重新选择启动入口。');
  }
  if (['.lnk', '.url', '.htm', '.html'].includes(ext)) {
    if (args || cwd) throw Error('请选实际的 EXE 或脚本来设置参数和工作目录。快捷方式使用自身的启动设置。');
    await system.openPath(target);
    return;
  }
  const dir = cwd || path.dirname(target);
  if (!stat(dir)?.isDirectory()) throw Error('工作目录不存在，请在编辑中更新。');
  const payload = Buffer.from(JSON.stringify({ target, args, dir }), 'utf8').toString('base64');
  const code = `
    $ErrorActionPreference = 'Stop'
    [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
    $entry = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${payload}')) | ConvertFrom-Json
    $start = [Diagnostics.ProcessStartInfo]::new()
    $start.FileName = $entry.target
    $start.Arguments = $entry.args
    $start.WorkingDirectory = $entry.dir
    $start.UseShellExecute = $true
    [void][Diagnostics.Process]::Start($start)
  `;
  const command = Buffer.from(code, 'utf16le').toString('base64');
  try {
    await execute('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', command],
      { windowsHide: true, timeout: 30000 });
  } catch (error) {
    const detail = error.stderr?.match(/<S S="Error">([^<]+)/)?.[1]?.replace(/_x000D__x000A_/g, '') ||
      (!error.stderr?.startsWith('#< CLIXML') && error.stderr?.trim());
    throw Error(detail || 'Windows 未能启动此文件，或启动确认已取消。');
  }
}

module.exports = { openTarget };
