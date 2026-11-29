const os = require('os');
const { spawn } = require('child_process');

let publicBaseUrl = '';
let tunnelProcess = null;
let tunnelStarting = false;

function getLocalWifiIp() {
  try {
    const nets = os.networkInterfaces();
    const candidates = [];
    for (const list of Object.values(nets)) {
      for (const iface of list || []) {
        if (iface && iface.family === 'IPv4' && !iface.internal) {
          candidates.push(iface.address);
        }
      }
    }
    // Prefer standard LAN ranges (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
    return candidates[0] || '127.0.0.1';
  } catch (_) {
    return '127.0.0.1';
  }
}

function getNetworkAccessInfo(port = 3000) {
  const lanIp = getLocalWifiIp();
  const lanOrigin = `http://${lanIp}:${port}`;
  return {
    lanIp,
    lanOrigin,
    publicOrigin: publicBaseUrl || '',
    preferredOrigin: publicBaseUrl || lanOrigin
  };
}

function startPublicMobileTunnel(port = 3000) {
  if (process.env.DISABLE_TUNNEL === '1' || tunnelStarting || tunnelProcess) {
    return;
  }
  tunnelStarting = true;

  const sshCmd = process.platform === 'win32'
    ? 'C:\\Windows\\System32\\OpenSSH\\ssh.exe'
    : 'ssh';

  try {
    const nullHostsFile = process.platform === 'win32' ? 'NUL' : '/dev/null';
    const child = spawn(
      sshCmd,
      [
        '-T',
        '-o', 'StrictHostKeyChecking=no',
        '-o', `UserKnownHostsFile=${nullHostsFile}`,
        '-o', 'ServerAliveInterval=30',
        '-o', 'ExitOnForwardFailure=yes',
        '-R', `80:127.0.0.1:${port}`,
        'nokey@localhost.run'
      ],
      {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true
      }
    );

    tunnelProcess = child;
    tunnelStarting = false;

    const extractUrl = (chunk) => {
      const text = chunk.toString('utf8');
      const match = text.match(/https:\/\/[a-z0-9-]+\.lhr\.life/i);
      if (match && match[0] && match[0] !== publicBaseUrl) {
        publicBaseUrl = match[0];
        console.log(`📱 קישור ציבורי למובייל (מכל רשת): ${publicBaseUrl}/?exam=2&new=1`);
      }
    };

    child.stdout.on('data', extractUrl);
    child.stderr.on('data', extractUrl);

    child.on('close', () => {
      tunnelProcess = null;
      tunnelStarting = false;
    });

    child.on('error', () => {
      tunnelProcess = null;
      tunnelStarting = false;
    });
  } catch (_) {
    tunnelStarting = false;
  }
}

module.exports = {
  getLocalWifiIp,
  getNetworkAccessInfo,
  startPublicMobileTunnel
};
