const ESTADOS = ['Consulta', 'En preparación', 'Listo', 'Entregado'];
const PLANTILLAS = {
  'Consulta': 'Hola {nombre}, gracias por escribirnos. Sobre "{pedido}", ¿qué cantidad necesitas?',
  'En preparación': 'Hola {nombre}, ya estamos preparando tu pedido: {pedido}.',
  'Listo': 'Hola {nombre}, tu pedido ({pedido}) está listo para recoger.',
  'Entregado': 'Hola {nombre}, gracias por tu compra. ¡Te esperamos pronto!'
};
const CLAVE = 'crm-papeleria';
const $ = s => document.querySelector(s);
const form = $('#form');
let datos = { clientes: [], plantillas: { ...PLANTILLAS } };
let editando = null;
try { datos = JSON.parse(localStorage.getItem(CLAVE)) || datos; }
catch { alert('No se pudieron leer los datos guardados.'); }

function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); }
  catch { alert('No se pudo guardar. Revisa el almacenamiento del navegador.'); }
}
function el(tag, texto, props = {}) {
  return Object.assign(document.createElement(tag), { textContent: texto }, props);
}
function selectorEstado(sel, valor) {
  ESTADOS.forEach(e => sel.add(new Option(e, e)));
  if (valor) sel.value = valor;
  return sel;
}
function enlace(c) {
  const texto = datos.plantillas[c.estado]
    .replaceAll('{nombre}', () => c.nombre)
    .replaceAll('{pedido}', () => c.pedido || 'tu pedido');
  return `https://wa.me/${c.telefono.replace(/\D/g, '').replace(/^00/, '')}?text=${encodeURIComponent(texto)}`;
}
function pintar() {
  const q = $('#buscar').value.toLowerCase();
  const f = $('#filtro').value;
  const lista = datos.clientes.filter(c =>
    (!f || c.estado === f) && `${c.nombre} ${c.telefono} ${c.pedido}`.toLowerCase().includes(q));
  $('#lista').replaceChildren(...lista.map(c => {
    const li = el('li', '');
    const estado = selectorEstado(el('select', ''), c.estado);
    estado.onchange = () => { c.estado = estado.value; guardar(); pintar(); };
    const wa = el('a', 'Enviar WhatsApp', { href: enlace(c), target: '_blank', rel: 'noopener' });
    const editar = el('button', 'Editar', { type: 'button' });
    editar.onclick = () => {
      editando = c.id;
      for (const k of ['nombre', 'telefono', 'pedido', 'estado']) form[k].value = c[k];
      $('#alta').open = true;
      form.nombre.focus();
    };
    const borrar = el('button', 'Borrar', { type: 'button' });
    borrar.onclick = () => {
      if (!confirm(`¿Borrar a ${c.nombre}?`)) return;
      datos.clientes = datos.clientes.filter(x => x.id !== c.id);
      guardar(); pintar();
    };
    li.append(el('strong', c.nombre), el('span', c.telefono), el('p', c.pedido), estado, wa, editar, borrar);
    return li;
  }));
  if (!lista.length) $('#lista').append(el('li', 'No hay clientes aquí. Usa "Añadir cliente".'));
}
function pintarPlantillas() {
  $('#plantillas').replaceChildren(...ESTADOS.map(e => {
    const label = el('label', e);
    const area = el('textarea', '', { value: datos.plantillas[e], rows: 3 });
    area.onchange = () => { datos.plantillas[e] = area.value; guardar(); pintar(); };
    label.append(area);
    return label;
  }));
}

selectorEstado(form.estado);
selectorEstado($('#filtro'));
form.onsubmit = ev => {
  ev.preventDefault();
  const c = Object.fromEntries(new FormData(form));
  const previo = datos.clientes.find(x => x.id === editando);
  if (previo) Object.assign(previo, c);
  else datos.clientes.unshift({ id: Date.now(), ...c });
  editando = null;
  form.reset();
  $('#alta').open = false;
  guardar(); pintar();
};
$('#buscar').oninput = pintar;
$('#filtro').onchange = pintar;
$('#exportar').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
  el('a', '', { href: url, download: 'copia-crm.json' }).click();
  URL.revokeObjectURL(url);
};
$('#importar').onchange = async ev => {
  try {
    const nuevo = JSON.parse(await ev.target.files[0].text());
    const valido = Array.isArray(nuevo.clientes) && nuevo.plantillas &&
      ESTADOS.every(e => typeof nuevo.plantillas[e] === 'string') &&
      nuevo.clientes.every(c => typeof c.telefono === 'string' && ESTADOS.includes(c.estado));
    if (!valido) throw new Error();
    if (!confirm('Esto reemplaza los datos actuales. ¿Continuar?')) return;
    datos = nuevo;
    guardar(); pintar(); pintarPlantillas();
  } catch { alert('Ese archivo no es una copia válida.'); }
  finally { ev.target.value = ''; }
};
pintar();
pintarPlantillas();
