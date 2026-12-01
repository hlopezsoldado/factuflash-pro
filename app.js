let usuarioActual = null;
let documentoEditandoId = null;
let conceptos = [{ desc: "Servicio profesional", cant: 1, precio: 100 }];
let historialCompleto = [];
let clientesGuardados = [];

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

function escaparHTML(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function mostrarToast(mensaje, tipo = 'info') {
  const container = document.getElementById('toastContainer');
  const colores = {
    ok: 'bg-emerald-600 text-white',
    error: 'bg-rose-600 text-white',
    info: 'bg-slate-900 text-white'
  };
  const toast = document.createElement('div');
  toast.className = `toast-enter px-4 py-3 rounded-xl shadow-lg text-xs font-bold ${colores[tipo] || colores.info}`;
  toast.innerText = mensaje;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

window.onload = async () => {
  const hoy = new Date().toISOString().split('T')[0];
  document.getElementById('docFecha').value = hoy;

  verificarSaludServidor();

  const borrador = localStorage.getItem('factuflash_borrador');
  if (borrador) {
    try {
      const b = JSON.parse(borrador);
      document.getElementById('docTipo').value = b.tipo || 'FACTURA';
      document.getElementById('docNumero').value = b.numero || '2026-001';
      document.getElementById('docEstado').value = b.estado || 'PENDIENTE';
      document.getElementById('clienteNombre').value = b.cliente_nombre || '';
      document.getElementById('clienteId').value = b.cliente_id || '';
      document.getElementById('impuestoPorcentaje').value = b.impuesto ?? 21;
      document.getElementById('irpfPorcentaje').value = b.irpf ?? 0;
      document.getElementById('descuentoPorcentaje').value = b.descuento ?? 0;
      document.getElementById('docNotas').value = b.notas || '';
      if (Array.isArray(b.conceptos) && b.conceptos.length) conceptos = b.conceptos;
    } catch {}
  }

  renderInputs();
  actualizarVista();

  const savedUser = localStorage.getItem('factuflash_user');
  if (savedUser) {
    usuarioActual = JSON.parse(savedUser);
    aplicarUsuarioEnInterfaz();
  }
};

async function verificarSaludServidor() {
  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    document.getElementById('statusServidor').classList.remove('hidden');
    document.getElementById('statusTexto').innerText = `Activo (${data.engine})`;
  } catch {
    document.getElementById('statusServidor').classList.remove('hidden');
    document.getElementById('statusTexto').innerText = 'Modo Offline';
  }
}

function aplicarUsuarioEnInterfaz() {
  if (!usuarioActual) return;
  document.getElementById('authButtons').innerHTML = `
    <span class="hidden md:inline text-xs text-indigo-100">${escaparHTML(usuarioActual.email)}</span>
    <button onclick="cerrarSesion()" class="text-xs bg-indigo-800 hover:bg-indigo-900 px-3 py-1.5 rounded-lg font-semibold">Salir</button>
  `;
  document.getElementById('emisorNombre').value = usuarioActual.emisor_nombre || '';
  document.getElementById('emisorId').value = usuarioActual.emisor_id || '';
  document.getElementById('emisorContacto').value = usuarioActual.emisor_contacto || '';
  document.getElementById('emisorIban').value = usuarioActual.emisor_iban || '';
  cargarClientesGuardados();
  actualizarVista();
}

async function registrarUsuario() {
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPass').value;
  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) return mostrarToast(data.error || 'Error al registrar', 'error');

    usuarioActual = data.user;
    localStorage.setItem('factuflash_user', JSON.stringify(usuarioActual));
    cerrarModalAuth();
    aplicarUsuarioEnInterfaz();
    mostrarToast('Cuenta creada correctamente', 'ok');
  } catch {
    mostrarToast('No se pudo conectar con el servidor', 'error');
  }
}

async function iniciarSesion() {
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPass').value;
  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) return mostrarToast(data.error || 'Credenciales incorrectas', 'error');

    usuarioActual = data.user;
    localStorage.setItem('factuflash_user', JSON.stringify(usuarioActual));
    cerrarModalAuth();
    aplicarUsuarioEnInterfaz();
    mostrarToast('Sesión iniciada', 'ok');
  } catch {
    mostrarToast('Servidor no disponible', 'error');
  }
}

function cerrarSesion() {
  localStorage.removeItem('factuflash_user');
  location.reload();
}

async function cargarClientesGuardados() {
  if (!usuarioActual) return;
  try {
    const res = await fetch(`/api/clientes/${usuarioActual.id}`);
    clientesGuardados = await res.json();
    const select = document.getElementById('selectClienteRapido');
    if (clientesGuardados.length) {
      select.classList.remove('hidden');
      select.innerHTML = `<option value="">-- Cargar cliente (${clientesGuardados.length}) --</option>` +
        clientesGuardados.map((c, i) => `<option value="${i}">${escaparHTML(c.nombre)}</option>`).join('');
    }
  } catch {}
}

function seleccionarClienteGuardado() {
  const idx = document.getElementById('selectClienteRapido').value;
  if (idx === '') return;
  const cliente = clientesGuardados[Number(idx)];
  if (cliente) {
    document.getElementById('clienteNombre').value = cliente.nombre;
    document.getElementById('clienteId').value = cliente.fiscal_id || '';
    actualizarVista();
  }
}

function nuevoDocumento() {
  documentoEditandoId = null;
  document.getElementById('tituloEditor').innerText = 'Nuevo Documento';
  document.getElementById('clienteNombre').value = '';
  document.getElementById('clienteId').value = '';
  document.getElementById('docNotas').value = '';
  document.getElementById('docEstado').value = 'PENDIENTE';
  conceptos = [{ desc: '', cant: 1, precio: 0 }];
  sugerirSiguienteNumero();
  renderInputs();
  actualizarVista();
  mostrarToast('Formulario listo para nuevo documento');
}

function sugerirSiguienteNumero() {
  const actual = document.getElementById('docNumero').value;
  const match = actual.match(/(\d+)$/);
  if (match) {
    const num = String(Number(match[1]) + 1).padStart(match[1].length, '0');
    document.getElementById('docNumero').value = actual.replace(/(\d+)$/, num);
  }
}

function convertirPresupuestoAFactura() {
  documentoEditandoId = null;
  document.getElementById('docTipo').value = 'FACTURA';
  document.getElementById('docEstado').value = 'PENDIENTE';
  document.getElementById('docNumero').value = `F-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
  actualizarVista();
  mostrarToast('Convertido a Factura. Pulsa Guardar para registrarla.', 'ok');
}

async function guardarEnNube() {
  if (!usuarioActual) return abrirModalAuth();

  const emisor = {
    nombre: document.getElementById('emisorNombre').value,
    id: document.getElementById('emisorId').value,
    contacto: document.getElementById('emisorContacto').value,
    iban: document.getElementById('emisorIban').value
  };

  const totalTexto = document.getElementById('prevTotal').innerText.replace(' €', '');

  const doc = {
    id: documentoEditandoId,
    tipo: document.getElementById('docTipo').value,
    estado: document.getElementById('docEstado').value,
    numero: document.getElementById('docNumero').value,
    fecha: document.getElementById('docFecha').value,
    vencimiento: document.getElementById('docVencimiento').value,
    cliente_nombre: document.getElementById('clienteNombre').value,
    cliente_id: document.getElementById('clienteId').value,
    conceptos,
    impuesto: parseFloat(document.getElementById('impuestoPorcentaje').value) || 0,
    irpf: parseFloat(document.getElementById('irpfPorcentaje').value) || 0,
    descuento: parseFloat(document.getElementById('descuentoPorcentaje').value) || 0,
    notas: document.getElementById('docNotas').value,
    total: parseFloat(totalTexto) || 0
  };

  try {
    const res = await fetch('/api/documentos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: usuarioActual.id, emisor, doc })
    });
    const data = await res.json();
    if (!res.ok) return mostrarToast(data.error || 'Error al guardar', 'error');

    documentoEditandoId = data.id;
    usuarioActual = { ...usuarioActual, ...emisor, emisor_nombre: emisor.nombre, emisor_id: emisor.id, emisor_contacto: emisor.contacto, emisor_iban: emisor.iban };
    localStorage.setItem('factuflash_user', JSON.stringify(usuarioActual));
    cargarClientesGuardados();
    mostrarToast('Documento guardado correctamente', 'ok');
  } catch {
    mostrarToast('Error de red al guardar', 'error');
  }
}

async function cargarHistorial() {
  const contenedor = document.getElementById('listaHistorial');
  if (!usuarioActual) {
    contenedor.innerHTML = '<p>Inicia sesión arriba para ver tus documentos guardados.</p>';
    return;
  }

  contenedor.innerHTML = '<p>Cargando documentos...</p>';
  try {
    const res = await fetch(`/api/documentos/${usuarioActual.id}`);
    historialCompleto = await res.json();
    actualizarDashboard(historialCompleto);
    filtrarHistorial();
  } catch {
    contenedor.innerHTML = '<p class="text-rose-500">Error al cargar el historial.</p>';
  }
}

function actualizarDashboard(docs) {
  let cobrado = 0, pendiente = 0, presupuestos = 0;
  docs.forEach(d => {
    const total = Number(d.total) || 0;
    if (d.tipo === 'PRESUPUESTO') {
      presupuestos += total;
    } else if (d.estado === 'PAGADA') {
      cobrado += total;
    } else {
      pendiente += total;
    }
  });
  document.getElementById('statCobrado').innerText = cobrado.toFixed(2) + ' €';
  document.getElementById('statPendiente').innerText = pendiente.toFixed(2) + ' €';
  document.getElementById('statPresupuestos').innerText = presupuestos.toFixed(2) + ' €';
}

function filtrarHistorial() {
  const q = document.getElementById('buscadorHistorial').value.toLowerCase();
  const tipo = document.getElementById('filtroTipoHistorial').value;
  const contenedor = document.getElementById('listaHistorial');

  const filtrados = historialCompleto.filter(d => {
    const coincideTipo = tipo === 'TODOS' || d.tipo === tipo;
    const coincideTexto = (d.cliente_nombre || '').toLowerCase().includes(q) || (d.numero || '').toLowerCase().includes(q);
    return coincideTipo && coincideTexto;
  });

  if (!filtrados.length) {
    contenedor.innerHTML = '<p class="py-4 text-center text-slate-400">No hay documentos que coincidan con el filtro.</p>';
    return;
  }

  contenedor.innerHTML = filtrados.map(doc => {
    const badgeColor = doc.estado === 'PAGADA' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700';
    return `
      <div class="border border-slate-200 p-3.5 rounded-xl flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-slate-50/70 hover:bg-white transition">
        <div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-black text-indigo-600">${escaparHTML(doc.tipo)} #${escaparHTML(doc.numero)}</span>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded ${badgeColor}">${escaparHTML(doc.estado || 'PENDIENTE')}</span>
          </div>
          <p class="font-bold text-slate-900 mt-0.5">${escaparHTML(doc.cliente_nombre || 'Sin cliente')}</p>
          <p class="text-xs text-slate-400">${escaparHTML(doc.fecha || '')}</p>
        </div>
        <div class="flex sm:flex-col items-center sm:items-end justify-between gap-2">
          <p class="font-black text-base text-slate-900">${Number(doc.total).toFixed(2)} €</p>
          <div class="flex gap-3">
            ${doc.estado !== 'PAGADA' && doc.tipo === 'FACTURA' ? `<button onclick="marcarPagada(${doc.id})" class="text-xs text-emerald-600 font-bold hover:underline">✓ Marcar Pagada</button>` : ''}
            <button onclick="abrirDocumento(${doc.id})" class="text-xs text-indigo-600 font-bold hover:underline">Editar / PDF</button>
            <button onclick="borrarDocumento(${doc.id})" class="text-xs text-rose-500 font-bold hover:underline">Borrar</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

async function marcarPagada(id) {
  await fetch(`/api/documentos/${id}/estado`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'PAGADA' })
  });
  mostrarToast('Factura marcada como PAGADA', 'ok');
  cargarHistorial();
}

function abrirDocumento(id) {
  const doc = historialCompleto.find(d => d.id === id);
  if (!doc) return;
  documentoEditandoId = doc.id;
  document.getElementById('tituloEditor').innerText = `Editando ${doc.tipo} #${doc.numero}`;
  document.getElementById('docTipo').value = doc.tipo;
  document.getElementById('docEstado').value = doc.estado || 'PENDIENTE';
  document.getElementById('docNumero').value = doc.numero;
  if (doc.fecha) document.getElementById('docFecha').value = doc.fecha;
  document.getElementById('docVencimiento').value = doc.vencimiento || '';
  document.getElementById('clienteNombre').value = doc.cliente_nombre || '';
  document.getElementById('clienteId').value = doc.cliente_id || '';
  document.getElementById('impuestoPorcentaje').value = doc.impuesto ?? 21;
  document.getElementById('irpfPorcentaje').value = doc.irpf ?? 0;
  document.getElementById('descuentoPorcentaje').value = doc.descuento ?? 0;
  document.getElementById('docNotas').value = doc.notas || '';
  conceptos = Array.isArray(doc.conceptos) ? doc.conceptos : [];
  renderInputs();
  actualizarVista();
  cambiarTab('crear');
}

async function borrarDocumento(id) {
  if (!confirm('¿Eliminar definitivamente este documento?')) return;
  const res = await fetch(`/api/documentos/${id}`, { method: 'DELETE' });
  if (res.ok) {
    mostrarToast('Documento eliminado');
    cargarHistorial();
  }
}

function exportarBackup() {
  if (!usuarioActual) return abrirModalAuth();
  window.open(`/api/backup/${usuarioActual.id}`, '_blank');
}

function agregarConcepto() {
  conceptos.push({ desc: '', cant: 1, precio: 0 });
  renderInputs();
  actualizarVista();
}

function eliminarConcepto(index) {
  if (conceptos.length === 1) return;
  conceptos.splice(index, 1);
  renderInputs();
  actualizarVista();
}

function renderInputs() {
  const contenedor = document.getElementById('listaInputs');
  contenedor.innerHTML = conceptos.map((item, index) => `
    <div class="flex gap-1.5 items-center">
      <input type="text" placeholder="Descripción del servicio/producto" value="${escaparHTML(item.desc)}" oninput="conceptos[${index}].desc = this.value; actualizarVista()" class="flex-1 p-2 border rounded-xl text-sm">
      <input type="number" placeholder="Cant" value="${item.cant}" oninput="conceptos[${index}].cant = parseFloat(this.value)||0; actualizarVista()" class="w-16 p-2 border rounded-xl text-sm text-right">
      <input type="number" placeholder="Precio" value="${item.precio}" oninput="conceptos[${index}].precio = parseFloat(this.value)||0; actualizarVista()" class="w-24 p-2 border rounded-xl text-sm text-right">
      <button onclick="eliminarConcepto(${index})" class="text-rose-500 font-bold px-2 hover:bg-rose-50 rounded-lg">×</button>
    </div>
  `).join('');
}

function actualizarVista() {
  const tipo = document.getElementById('docTipo').value;
  const estado = document.getElementById('docEstado').value;
  const numero = document.getElementById('docNumero').value;
  const fecha = document.getElementById('docFecha').value;
  const vencimiento = document.getElementById('docVencimiento').value;

  document.getElementById('prevTipo').innerText = tipo;
  document.getElementById('prevNumero').innerText = numero;
  document.getElementById('prevFecha').innerText = fecha ? new Date(fecha).toLocaleDateString() : '';

  const badge = document.getElementById('prevEstadoBadge');
  badge.innerText = estado;
  badge.className = `text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
    estado === 'PAGADA' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
  }`;

  document.getElementById('btnConvertirFactura').classList.toggle('hidden', tipo !== 'PRESUPUESTO');

  if (vencimiento) {
    document.getElementById('prevVencimientoWrap').classList.remove('hidden');
    document.getElementById('prevVencimiento').innerText = new Date(vencimiento).toLocaleDateString();
  } else {
    document.getElementById('prevVencimientoWrap').classList.add('hidden');
  }

  document.getElementById('prevEmisorNombre').innerText = document.getElementById('emisorNombre').value || 'Tu Empresa';
  document.getElementById('prevEmisorId').innerText = document.getElementById('emisorId').value || 'NIF / CIF';
  document.getElementById('prevEmisorContacto').innerText = document.getElementById('emisorContacto').value || 'Contacto';

  const iban = document.getElementById('emisorIban').value.trim();
  document.getElementById('prevIbanWrap').classList.toggle('hidden', !iban);
  document.getElementById('prevIban').innerText = iban;

  document.getElementById('prevClienteNombre').innerText = document.getElementById('clienteNombre').value || 'Nombre del Cliente';
  document.getElementById('prevClienteId').innerText = document.getElementById('clienteId').value || 'ID Fiscal / Dirección';
  document.getElementById('prevNotas').innerText = document.getElementById('docNotas').value;

  let bruto = 0;
  document.getElementById('prevTablaCuerpo').innerHTML = conceptos.map(item => {
    const totalLinea = (Number(item.cant) || 0) * (Number(item.precio) || 0);
    bruto += totalLinea;
    return `
      <tr>
        <td class="py-2.5">${escaparHTML(item.desc || 'Concepto')}</td>
        <td class="py-2.5 text-right">${item.cant}</td>
        <td class="py-2.5 text-right">${(Number(item.precio) || 0).toFixed(2)} €</td>
        <td class="py-2.5 text-right font-semibold">${totalLinea.toFixed(2)} €</td>
      </tr>
    `;
  }).join('');

  const dtoPct = parseFloat(document.getElementById('descuentoPorcentaje').value) || 0;
  const dtoMonto = bruto * (dtoPct / 100);
  const baseImponible = bruto - dtoMonto;

  const ivaPct = parseFloat(document.getElementById('impuestoPorcentaje').value) || 0;
  const ivaMonto = baseImponible * (ivaPct / 100);

  const irpfPct = parseFloat(document.getElementById('irpfPorcentaje').value) || 0;
  const irpfMonto = baseImponible * (irpfPct / 100);

  const total = baseImponible + ivaMonto - irpfMonto;

  document.getElementById('prevSubtotal').innerText = baseImponible.toFixed(2) + ' €';
  document.getElementById('prevDtoWrap').classList.toggle('hidden', dtoPct <= 0);
  document.getElementById('prevDtoPct').innerText = dtoPct;
  document.getElementById('prevDtoMonto').innerText = `-${dtoMonto.toFixed(2)} €`;

  document.getElementById('prevIvaPct').innerText = ivaPct;
  document.getElementById('prevIvaMonto').innerText = ivaMonto.toFixed(2) + ' €';

  document.getElementById('prevIrpfWrap').classList.toggle('hidden', irpfPct <= 0);
  document.getElementById('prevIrpfPct').innerText = irpfPct;
  document.getElementById('prevIrpfMonto').innerText = `-${irpfMonto.toFixed(2)} €`;

  document.getElementById('prevTotal').innerText = total.toFixed(2) + ' €';

  localStorage.setItem('factuflash_borrador', JSON.stringify({
    tipo, estado, numero,
    cliente_nombre: document.getElementById('clienteNombre').value,
    cliente_id: document.getElementById('clienteId').value,
    conceptos, impuesto: ivaPct, irpf: irpfPct, descuento: dtoPct,
    notas: document.getElementById('docNotas').value
  }));
}

function descargarPDF() {
  const elemento = document.getElementById('documentoPDF');
  const tipo = document.getElementById('docTipo').value;
  const num = document.getElementById('docNumero').value;
  mostrarToast('Generando PDF de alta calidad...', 'info');
  html2pdf().set({
    margin: 0.3,
    filename: `${tipo}_${num}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
  }).from(elemento).save();
}

function cambiarTab(tab) {
  const esCrear = tab === 'crear';
  document.getElementById('tabCrear').classList.toggle('hidden', !esCrear);
  document.getElementById('tabHistorial').classList.toggle('hidden', esCrear);
  document.getElementById('navCrear').className = `flex flex-col items-center text-xs ${esCrear ? 'text-indigo-600 font-bold' : 'text-slate-400 font-semibold'}`;
  document.getElementById('navHistorial').className = `flex flex-col items-center text-xs ${!esCrear ? 'text-indigo-600 font-bold' : 'text-slate-400 font-semibold'}`;
  if (!esCrear) cargarHistorial();
}

function abrirModalAuth() { document.getElementById('modalAuth').classList.remove('hidden'); }
function cerrarModalAuth() { document.getElementById('modalAuth').classList.add('hidden'); }
