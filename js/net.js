/* CS2D // Multiplayer — PeerJS WebRTC data channels, host-authoritative.
   Host creates a room (peer id cs2d-XXXX), guest joins via ?room=CODE link.
   Guest sends inputs at 30 Hz; host sends world snapshots at 30 Hz. */
window.CS = window.CS || {};

CS.Net = {
  role: null,          // 'host' | 'guest' | null (solo)
  peer: null,
  conn: null,
  room: null,
  guestConnected: false,

  available() { return typeof Peer !== 'undefined'; },

  status(text) {
    const el = document.getElementById('mp-status');
    if (el) el.textContent = text;
  },

  // ---- hosting ----
  host() {
    if (!this.available()) { this.status('PEERJS FAILED TO LOAD'); return null; }
    this.role = 'host';
    const code = 'cs2d-' + Math.random().toString(36).slice(2, 8);
    this.room = code;
    this.peer = new Peer(code, { debug: 0 });
    this.peer.on('open', () => {
      const link = location.origin + location.pathname + '?room=' + code;
      const el = document.getElementById('room-link');
      if (el) { el.textContent = link; el.classList.remove('hidden'); }
      const gi = document.getElementById('mp-ingame');
      if (gi) { gi.textContent = 'CO-OP ROOM: ' + link; gi.classList.remove('hidden'); }
      this.status('ROOM OPEN — send the link, then press DEPLOY');
    });
    this.peer.on('connection', conn => this.onConnection(conn));
    this.peer.on('error', err => this.status('NET ERROR: ' + err.type));
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) {} });
    return code;
  },

  onConnection(conn) {
    this.conn = conn;
    conn.on('open', () => {
      this.guestConnected = true;
      this.status('FRIEND CONNECTED');
      if (CS.scene) CS.scene.onGuestJoined();
    });
    conn.on('data', data => { if (CS.scene) CS.scene.onRemoteInput(data); });
    conn.on('close', () => {
      this.guestConnected = false;
      if (CS.scene) CS.scene.onGuestLeft();
    });
  },

  // ---- joining ----
  join(code) {
    if (!this.available()) { this.status('PEERJS FAILED TO LOAD'); return; }
    this.role = 'guest';
    this.room = code;
    this.peer = new Peer();
    this.peer.on('open', () => {
      const conn = this.peer.connect(code, { reliable: true });
      this.conn = conn;
      conn.on('open', () => {
        this.status('CONNECTED');
        document.getElementById('start-screen').classList.add('hidden');
        if (CS.scene) CS.scene.startGame();
      });
      conn.on('data', data => { if (CS.scene) CS.scene.applySnapshot(data); });
      conn.on('close', () => { if (CS.scene) CS.scene.onHostLeft(); });
      conn.on('error', err => this.status('NET ERROR: ' + err.type));
    });
    this.peer.on('error', err => this.status('NET ERROR: ' + err.type));
  },

  sendInput(inp) { if (this.role === 'guest' && this.conn && this.conn.open) this.conn.send(inp); },
  sendSnapshot(snap) { if (this.role === 'host' && this.conn && this.conn.open) this.conn.send(snap); },
};
