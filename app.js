/* ToDo List - proyect */
const fs = require('fs');
const path = require('path');
const inquirer = require('inquirer').default;
const chalk = require('chalk').default;



const DATA_FILE = path.join(__dirname, 'tasks.json');

const STATES = ['Pendiente', 'En curso', 'Terminada', 'Cancelada'];
const DIFFICULTIES = ['Fácil', 'Medio', 'Difícil'];

function ensureDataFile() {
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]', 'utf8');
}

function loadTasks() {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (err) {
    console.error(chalk.red('Error leyendo tasks.json:'), err);
    return [];
  }
}ñ

function saveTasks(tasks) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2), 'utf8');
  } catch (err) {
    console.error(chalk.red('Error guardando tasks.json:'), err);
  }
}

function nowISO() {
  return new Date().toISOString();
}

function formatDateISO(iso) {
  if (!iso) return 'Sin datos';
  const d = new Date(iso);
  if (isNaN(d)) return 'Inválida';
  return d.toLocaleString();
}

function nextId(tasks) {
  const max = tasks.reduce((m, t) => Math.max(m, Number(t.id || 0)), 0);
  return String(max + 1);
}

/* UI helpers */
function shortInfoLine() {
  return chalk.gray('='.repeat(50));
}

function brief(t, i) {
  const idx = `${i + 1}.`.padEnd(4);
  const title = t.title || '(sin título)';
  const state = t.estado || 'Pendiente';
  const diff = t.dificultad || 'Fácil';
  return `${idx} ${chalk.bold(title)} ${chalk.dim(`(${state})`)} - ${diff}`;
}

function showDetails(t) {
  console.log(shortInfoLine());
  console.log(chalk.bold('Título:'), t.title || '');
  console.log(chalk.bold('Descripción:'), t.descripcion || '');
  console.log(chalk.bold('Estado:'), t.estado || 'Pendiente');
  console.log(chalk.bold('Dificultad:'), t.dificultad || 'Fácil');
  console.log(chalk.bold('Vencimiento:'), t.vencimiento ? formatDateISO(t.vencimiento) : 'Sin vencimiento');
  console.log(chalk.bold('Creación:'), t.creacion ? formatDateISO(t.creacion) : 'Sin fecha');
  console.log(chalk.bold('Última edición:'), t.ultimaEdicion ? formatDateISO(t.ultimaEdicion) : 'Nunca');
  if (t.costo != null && t.costo !== '') console.log(chalk.bold('Costo:'), t.costo);
  console.log(shortInfoLine());
}

/* Flujos */

async function mainMenu() {
  const answer = await inquirer.prompt({
    name: 'opt',
    type: 'list',
    message: '¿Qué deseas hacer?',
    choices: [
      { name: 'Ver Mis Tareas', value: 'view' },
      { name: 'Buscar una Tarea', value: 'search' },
      { name: 'Agregar una Tarea', value: 'add' },
      { name: 'Detalles / Editar una Tarea', value: 'detail' },
      { name: 'Finalizar / Cambiar Estado', value: 'finalize' },
      { name: 'Salir', value: 'exit' }
    ]
  });
  return answer.opt;
}

async function viewTasksFlow() {
  const tasks = loadTasks();
  const filtro = await inquirer.prompt({
    name: 'f',
    type: 'list',
    message: '¿Qué tareas deseas ver?',
    choices: [
      { name: 'Todas', value: 'all' },
      { name: 'Pendientes', value: 'pendiente' },
      { name: 'En curso', value: 'encurso' },
      { name: 'Terminadas', value: 'terminada' },
      { name: 'Volver', value: 'back' }
    ]
  });
  if (filtro.f === 'back') return;
  let list = tasks;
  if (filtro.f === 'pendiente') list = tasks.filter(t => t.estado === 'Pendiente');
  if (filtro.f === 'encurso') list = tasks.filter(t => t.estado === 'En curso');
  if (filtro.f === 'terminada') list = tasks.filter(t => t.estado === 'Terminada');

  if (list.length === 0) {
    console.log(chalk.yellow('No hay tareas con esa condición.'));
    return;
  }

  const choices = list.map((t, i) => ({ name: brief(t, i), value: t.id }));
  choices.push({ name: 'Volver', value: 'back' });

  const sel = await inquirer.prompt({ name: 'id', type: 'list', message: 'Selecciona una tarea para ver detalles (o Volver)', choices });
  if (sel.id === 'back') return;
  const task = list.find(x => x.id === sel.id);
  showDetails(task);
  await inquirer.prompt({ name: 'ok', type: 'input', message: 'Presiona Enter para continuar...' });
}

async function addTaskFlow() {
  const tasks = loadTasks();
  console.log(chalk.green('Creando nueva tarea (Título obligatorio).'));
  const answers = await inquirer.prompt([
    { name: 'title', message: '1) Título:', validate: v => (v && v.trim().length > 0) ? true : 'El título no puede quedar vacío.' },
    { name: 'descripcion', message: '2) Descripción (opcional):', default: '' },
    { name: 'estado', type: 'list', message: '3) Estado:', choices: STATES, default: 'Pendiente' },
    { name: 'dificultad', type: 'list', message: '4) Dificultad:', choices: DIFFICULTIES, default: 'Fácil' },
    { name: 'vencimiento', message: '5) Vencimiento (YYYY-MM-DD) o vacío:', default: '' },
    { name: 'costo', message: '6) Costo (opcional):', default: '' }
  ]);

  const newTask = {
    id: nextId(tasks),
    title: answers.title.trim(),
    descripcion: answers.descripcion.trim(),
    estado: answers.estado,
    dificultad: answers.dificultad,
    vencimiento: answers.vencimiento ? new Date(answers.vencimiento).toISOString() : null,
    creacion: nowISO(),
    ultimaEdicion: null,
    costo: answers.costo ? answers.costo : null
  };

  tasks.push(newTask);
  saveTasks(tasks);
  console.log(chalk.green('Tarea creada correctamente.'));
}

async function detailEditFlow() {
  const tasks = loadTasks();
  if (tasks.length === 0) {
    console.log(chalk.yellow('No hay tareas guardadas.'));
    return;
  }
  const choices = tasks.map((t, i) => ({ name: brief(t, i), value: t.id }));
  choices.push({ name: 'Volver', value: 'back' });
  const sel = await inquirer.prompt({ name: 'id', type: 'list', message: 'Selecciona una tarea:', choices });
  if (sel.id === 'back') return;
  const t = tasks.find(x => x.id === sel.id);
  showDetails(t);

  const action = await inquirer.prompt({
    name: 'act',
    type: 'list',
    message: '¿Qué querés hacer con esta tarea?',
    choices: [
      { name: 'Editar', value: 'edit' },
      { name: 'Volver', value: 'back' }
    ]
  });

  if (action.act === 'back') return;

  const ed = await inquirer.prompt([
    { name: 'title', message: `Título (${t.title}) :`, default: t.title },
    { name: 'descripcion', message: `Descripción:`, default: t.descripcion || '' },
    { name: 'estado', type: 'list', message: 'Estado:', choices: STATES, default: t.estado || 'Pendiente' },
    { name: 'dificultad', type: 'list', message: 'Dificultad:', choices: DIFFICULTIES, default: t.dificultad || 'Fácil' },
    { name: 'vencimiento', message: `Vencimiento (${t.vencimiento ? formatDateISO(t.vencimiento) : 'Sin vencimiento'}). Nueva fecha (YYYY-MM-DD) o vacío:`, default: t.vencimiento ? t.vencimiento.split('T')[0] : '' },
    { name: 'costo', message: `Costo (${t.costo != null ? t.costo : 'Sin costo'}):`, default: t.costo != null ? String(t.costo) : '' }
  ]);

  t.title = ed.title.trim();
  t.descripcion = ed.descripcion.trim();
  t.estado = ed.estado;
  t.dificultad = ed.dificultad;
  t.vencimiento = ed.vencimiento ? new Date(ed.vencimiento).toISOString() : null;
  t.costo = ed.costo ? ed.costo : null;
  t.ultimaEdicion = nowISO();

  saveTasks(tasks);
  console.log(chalk.green('Tarea actualizada.'));
}

async function searchFlow() {
  const tasks = loadTasks();
  const s = await inquirer.prompt({ name: 'q', message: 'Introduce el título (o parte) para buscar:' });
  if (!s.q || s.q.trim() === '') {
    console.log(chalk.yellow('Búsqueda vacía. Volviendo.'));
    return;
  }
  const q = s.q.toLowerCase();
  const res = tasks.filter(t => (t.title || '').toLowerCase().includes(q));
  if (res.length === 0) {
    console.log(chalk.yellow('No se encontraron tareas relacionadas.'));
    return;
  }
  const choices = res.map((t, i) => ({ name: brief(t, i), value: t.id }));
  choices.push({ name: 'Volver', value: 'back' });
  const sel = await inquirer.prompt({ name: 'id', type: 'list', message: 'Resultados:', choices });
  if (sel.id === 'back') return;
  const task = res.find(x => x.id === sel.id);
  showDetails(task);
  await inquirer.prompt({ name: 'ok', type: 'input', message: 'Presiona Enter para continuar...' });
}

async function finalizeFlow() {
  const tasks = loadTasks();
  if (tasks.length === 0) {
    console.log(chalk.yellow('No hay tareas guardadas.'));
    return;
  }
  const choices = tasks.map((t, i) => ({ name: brief(t, i), value: t.id }));
  choices.push({ name: 'Volver', value: 'back' });
  const sel = await inquirer.prompt({ name: 'id', type: 'list', message: 'Selecciona tarea para cambiar estado:', choices });
  if (sel.id === 'back') return;
  const t = tasks.find(x => x.id === sel.id);
  const change = await inquirer.prompt({
    name: 'st',
    type: 'list',
    message: `Estado actual: ${t.estado}. Nuevo estado:`,
    choices: [
      { name: 'Marcar como Terminada', value: 'Terminada' },
      { name: 'Marcar como En curso', value: 'En curso' },
      { name: 'Marcar como Pendiente', value: 'Pendiente' },
      { name: 'Cancelar', value: 'Cancelada' },
      { name: 'Volver', value: 'back' }
    ]
  });
  if (change.st === 'back') return;
  t.estado = change.st;
  t.ultimaEdicion = nowISO();
  saveTasks(tasks);
  console.log(chalk.green('Estado actualizado.'));
}

/* App loop */

async function runApp() {
  console.clear();
  console.log(chalk.cyan.bold('ToDo CLI - Proyecto'));
  while (true) {
    const opt = await mainMenu();
    switch (opt) {
      case 'view': await viewTasksFlow(); break;
      case 'add': await addTaskFlow(); break;
      case 'detail': await detailEditFlow(); break;
      case 'search': await searchFlow(); break;
      case 'finalize': await finalizeFlow(); break;
      case 'exit':
        console.log(chalk.green('Saliendo. ¡Hasta la próxima!')); return;
      default: console.log(chalk.red('Opción inválida')); break;
    }
  }
}

runApp().catch(err => {
  console.error(chalk.red('Error en la app:'), err);
});
