const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});
app.use(express.static(__dirname));

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'factuflash_db.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify({ users: [], documentos: [], clientes: [] }, null, 2));
}

function readLocalDB() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return { users: [], documentos: [], clientes: [] };
  }
}

function writeLocalDB(data) {
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2));
  fs.renameSync(tmpFile, DATA_FILE);
}

let mysqlPool = null;
let usandoMySQL = false;

async function inicializarBaseDatos() {
  const puertos = [process.env.DB_PORT || 3306, 3307];
  const passwords = [process.env.DB_PASS || '', '1234', 'root'];

  for (const port of puertos) {
    for (const password of passwords) {
      try {
        const pool = mysql.createPool({
          host: 'localhost',
          port: Number(port),
          user: process.env.DB_USER || 'root',
          password,
          database: 'factuflash_db',
          waitForConnections: true,
          connectionLimit: 5,
          connectTimeout: 1500
        });
        await pool.query('SELECT 1');
        mysqlPool = pool;
        usandoMySQL = true;
        console.log(`✅ Conectado a MySQL en puerto ${port}`);
        return;
      } catch {
        // Siguiente combinación
      }
    }
  }
  console.log('🛡️ MySQL no detectado: Modo Autónomo Local (JSON Atómico) activado.');
}

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    engine: usandoMySQL ? 'MySQL' : 'LocalStorageEngine (Autónomo)',
    uptime: Math.floor(process.uptime())
  });
});

app.post('/api/register', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !email.includes('@') || password.length < 6) {
      return res.status(400).json({ error: 'Introduce un correo válido y contraseña de al menos 6 caracteres.' });
    }

    const hash = await bcrypt.hash(password, 10);

    if (usandoMySQL) {
      const [result] = await mysqlPool.execute(
        'INSERT INTO users (email, password_hash) VALUES (?, ?)',
        [email, hash]
      );
      return res.json({ user: { id: result.insertId, email, is_pro: true } });
    }

    const db = readLocalDB();
    if (db.users.some(u => u.email === email)) {
      return res.status(400).json({ error: 'Ese correo ya está registrado.' });
    }

    const newUser = {
      id: Date.now(),
      email,
      password_hash: hash,
      is_pro: true,
      emisor_nombre: '',
      emisor_id: '',
      emisor_contacto: '',
      emisor_iban: ''
    };
    db.users.push(newUser);
    writeLocalDB(db);

    const { password_hash, ...safeUser } = newUser;
    res.json({ user: safeUser });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Ese correo ya existe.' });
    res.status(500).json({ error: 'Error interno al registrar usuario.' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (usandoMySQL) {
      const [rows] = await mysqlPool.execute('SELECT * FROM users WHERE email = ?', [email]);
      if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash))) {
        return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
      }
      const u = rows[0];
      return res.json({
        user: {
          id: u.id,
          email: u.email,
          is_pro: true,
          emisor_nombre: u.emisor_nombre || '',
          emisor_id: u.emisor_id || '',
          emisor_contacto: u.emisor_contacto || '',
          emisor_iban: u.emisor_iban || ''
        }
      });
    }

    const db = readLocalDB();
    const user = db.users.find(u => u.email === email);
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    }

    const { password_hash, ...safeUser } = user;
    res.json({ user: { ...safeUser, is_pro: true } });
  } catch (err) {
    res.status(500).json({ error: 'Error al iniciar sesión.' });
  }
});

app.post('/api/documentos', async (req, res) => {
  try {
    const { userId, emisor, doc } = req.body;
    if (!userId) return res.status(401).json({ error: 'Inicia sesión para guardar en la base de datos.' });

    if (usandoMySQL) {
      await mysqlPool.execute(
        'UPDATE users SET emisor_nombre = ?, emisor_id = ?, emisor_contacto = ? WHERE id = ?',
        [emisor.nombre || '', emisor.id || '', emisor.contacto || '', userId]
      );

      const [result] = await mysqlPool.execute(
        `INSERT INTO documentos (user_id, tipo, numero, cliente_nombre, cliente_id, conceptos_json, impuesto, total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          doc.tipo,
          doc.numero,
          doc.cliente_nombre || '',
          doc.cliente_id || '',
          JSON.stringify(doc.conceptos || []),
          doc.impuesto || 0,
          doc.total || 0
        ]
      );
      return res.json({ ok: true, id: result.insertId });
    }

    const db = readLocalDB();
    const userIdx = db.users.findIndex(u => u.id === userId);
    if (userIdx !== -1) {
      db.users[userIdx] = {
        ...db.users[userIdx],
        emisor_nombre: emisor.nombre || '',
        emisor_id: emisor.id || '',
        emisor_contacto: emisor.contacto || '',
        emisor_iban: emisor.iban || ''
      };
    }

    if (doc.cliente_nombre) {
      const existeCliente = db.clientes.find(
        c => c.user_id === userId && c.nombre.toLowerCase() === doc.cliente_nombre.toLowerCase()
      );
      if (!existeCliente) {
        db.clientes.push({
          id: Date.now() + 1,
          user_id: userId,
          nombre: doc.cliente_nombre,
          fiscal_id: doc.cliente_id || ''
        });
      }
    }

    const nuevoDoc = {
      id: doc.id || Date.now(),
      user_id: userId,
      tipo: doc.tipo || 'FACTURA',
      estado: doc.estado || 'PENDIENTE',
      numero: doc.numero || '2026-001',
      fecha: doc.fecha || new Date().toISOString().split('T')[0],
      vencimiento: doc.vencimiento || '',
      cliente_nombre: doc.cliente_nombre || '',
      cliente_id: doc.cliente_id || '',
      conceptos: doc.conceptos || [],
      impuesto: Number(doc.impuesto) || 0,
      irpf: Number(doc.irpf) || 0,
      descuento: Number(doc.descuento) || 0,
      notas: doc.notas || '',
      total: Number(doc.total) || 0,
      created_at: new Date().toISOString()
    };

    const existingIdx = db.documentos.findIndex(d => d.id === nuevoDoc.id && d.user_id === userId);
    if (existingIdx !== -1) {
      db.documentos[existingIdx] = nuevoDoc;
    } else {
      db.documentos.unshift(nuevoDoc);
    }

    writeLocalDB(db);
    res.json({ ok: true, id: nuevoDoc.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/documentos/:userId', async (req, res) => {
  try {
    const userId = Number(req.params.userId);
    if (usandoMySQL) {
      const [rows] = await mysqlPool.execute(
        'SELECT * FROM documentos WHERE user_id = ? ORDER BY created_at DESC',
        [userId]
      );
      const docs = rows.map(r => ({
        ...r,
        estado: r.estado || 'PENDIENTE',
        conceptos: typeof r.conceptos_json === 'string' ? JSON.parse(r.conceptos_json) : r.conceptos_json
      }));
      return res.json(docs);
    }

    const db = readLocalDB();
    const docs = db.documentos.filter(d => d.user_id === userId);
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/documentos/:id/estado', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { estado } = req.body;
    if (!usandoMySQL) {
      const db = readLocalDB();
      const doc = db.documentos.find(d => d.id === id);
      if (doc) {
        doc.estado = estado;
        writeLocalDB(db);
      }
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/documentos/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (usandoMySQL) {
      await mysqlPool.execute('DELETE FROM documentos WHERE id = ?', [id]);
      return res.json({ ok: true });
    }
    const db = readLocalDB();
    db.documentos = db.documentos.filter(d => d.id !== id);
    writeLocalDB(db);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/clientes/:userId', (req, res) => {
  const userId = Number(req.params.userId);
  const db = readLocalDB();
  res.json(db.clientes.filter(c => c.user_id === userId));
});

app.get('/api/backup/:userId', (req, res) => {
  const userId = Number(req.params.userId);
  const db = readLocalDB();
  res.json({
    fecha_exportacion: new Date().toISOString(),
    documentos: db.documentos.filter(d => d.user_id === userId),
    clientes: db.clientes.filter(c => c.user_id === userId)
  });
});

process.on('uncaughtException', err => console.error('⚠️ Error capturado:', err.message));
process.on('unhandledRejection', err => console.error('⚠️ Promesa rechazada:', err));

inicializarBaseDatos().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`⚡ FactuFlash PRO v2.0 activo en http://localhost:${PORT}`);
  });
});
