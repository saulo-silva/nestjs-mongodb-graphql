<script lang="ts">
  import { onMount } from 'svelte';
  import AssignDialog from './components/AssignDialog.svelte';
  import DeleteDialog from './components/DeleteDialog.svelte';
  import Icon, { type IconName } from './components/Icon.svelte';
  import LessonCard from './components/LessonCard.svelte';
  import LessonDialog from './components/LessonDialog.svelte';
  import Login from './components/Login.svelte';
  import StudentDialog from './components/StudentDialog.svelte';
  import { graphql, hasSession, logout, whenSessionExpires } from './lib/api';
  import { fullName, initials, matches, plural } from './lib/format';
  import type { Dialog, Lesson, Student } from './lib/types';

  const pages = [
    { id: 'inicio', title: 'Início', subtitle: 'Visão geral da escola', icon: 'home' },
    { id: 'alunos', title: 'Alunos', subtitle: 'Todos os alunos cadastrados', icon: 'users' },
    { id: 'aulas', title: 'Aulas', subtitle: 'Agenda e matrículas', icon: 'book' },
  ] satisfies { id: string; title: string; subtitle: string; icon: IconName }[];

  // null enquanto a sessão ainda não foi verificada.
  let loggedIn = $state<boolean | null>(null);
  let notice = $state('');
  let students = $state<Student[]>([]);
  let lessons = $state<Lesson[]>([]);
  // Sem uma carga bem-sucedida, listas vazias não significam escola vazia.
  let loaded = $state(false);
  let loadError = $state('');
  let latestRefresh = 0;
  let dialog = $state<Dialog | null>(null);
  let toast = $state('');
  let hash = $state(location.hash);
  let studentSearch = $state('');
  let lessonSearch = $state('');
  let toastTimer: number;

  const page = $derived(pages.find((p) => `#${p.id}` === hash) ?? pages[0]);
  const sorted = $derived([...lessons].sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate)));
  const upcoming = $derived(sorted.filter((l) => Date.parse(l.endDate) >= Date.now()).slice(0, 6));
  const enrollments = $derived(lessons.reduce((total, l) => total + l.students.length, 0));
  const sortedStudents = $derived([...students].sort((a, b) => fullName(a).localeCompare(fullName(b), 'pt-BR')));
  const foundStudents = $derived(sortedStudents.filter((s) => matches(fullName(s), studentSearch)));
  const foundLessons = $derived(sorted.filter((l) => matches(l.name, lessonSearch)));

  // Aulas por aluno, numa única passada.
  const lessonCounts = $derived.by(() => {
    const counts: Record<string, number> = {};
    for (const s of lessons.flatMap((l) => l.students)) counts[s.id] = (counts[s.id] ?? 0) + 1;
    return counts;
  });

  function showToast(message: string) {
    toast = message;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toast = ''), 4000);
  }

  function leave(message = '') {
    notice = message;
    loggedIn = false;
    dialog = null;
    students = [];
    lessons = [];
    loaded = false;
    loadError = '';
    latestRefresh++;
  }

  async function refresh() {
    // Só a atualização mais recente vale: respostas podem chegar fora de ordem.
    const current = ++latestRefresh;
    loadError = '';
    try {
      const data = await graphql<{ students: Student[]; lessons: Lesson[] }>(`{
        students { id firstName lastName }
        lessons { id name startDate endDate students { id firstName lastName } }
      }`);
      if (current !== latestRefresh) return;
      ({ students, lessons } = data);
      loaded = true;
    } catch (failure) {
      if (current !== latestRefresh) return;
      loadError = (failure as Error).message;
      if (loaded) showToast(`Não foi possível atualizar a lista: ${loadError}`);
    }
  }

  async function enter() {
    notice = '';
    loggedIn = true;
    await refresh();
  }

  async function saved(message: string) {
    dialog = null;
    showToast(message);
    await refresh();
  }

  async function signOut() {
    try {
      await logout();
      leave();
    } catch {
      showToast('Não foi possível sair. Você continua conectado; tente de novo.');
    }
  }

  const close = () => (dialog = null);

  whenSessionExpires((message) => {
    showToast('');
    leave(message);
  });

  onMount(async () => {
    try {
      if (await hasSession()) await enter();
      else loggedIn = false;
    } catch {
      leave('Não foi possível conectar ao servidor. Tente novamente.');
    }
  });
</script>

<svelte:window onhashchange={() => (hash = location.hash)} />

{#snippet stat(value: number, label: string, icon: IconName, color: string)}
  <article class="stat">
    <span class="badge {color}"><Icon name={icon} /></span>
    <div><strong>{value}</strong><span>{label}</span></div>
  </article>
{/snippet}

{#snippet cards(list: Lesson[], emptyMessage: string)}
  <div class="cards">
    {#each list as lesson (lesson.id)}
      <LessonCard {lesson} onassign={() => (dialog = { type: 'assign', lesson })} />
    {:else}
      <p class="empty">{emptyMessage}</p>
    {/each}
  </div>
{/snippet}

{#if loggedIn === false}
  <Login onlogin={enter} {notice} />
{:else if loggedIn}
  <div class="shell">
    <aside class="sidebar">
      <div class="brand"><Icon name="cap" /> Escola</div>
      <nav aria-label="Principal">
        {#each pages as item (item.id)}
          <a href="#{item.id}" aria-current={item === page ? 'page' : undefined}><Icon name={item.icon} /> {item.title}</a>
        {/each}
      </nav>
      <button type="button" class="logout" onclick={signOut}><Icon name="out" /> Sair</button>
    </aside>

    <main class="content">
      <header class="topbar">
        <div>
          <h1>{page.title}</h1>
          <p class="muted">{page.subtitle}</p>
        </div>
        <div class="actions">
          <button type="button" class="btn" onclick={() => (dialog = { type: 'student' })}><Icon name="plus" /> Aluno</button>
          <button type="button" class="btn primary" onclick={() => (dialog = { type: 'lesson' })}><Icon name="plus" /> Aula</button>
        </div>
      </header>

      {#if !loaded}
        <div class="panel empty">
          {#if loadError}
            <p role="alert">Não foi possível carregar os dados. {loadError}</p>
            <button type="button" class="btn" onclick={refresh}>Tentar de novo</button>
          {:else}
            <p>Carregando…</p>
          {/if}
        </div>
      {:else if page.id === 'inicio'}
        <div class="stats">
          {@render stat(students.length, 'Alunos', 'users', 'blue')}
          {@render stat(lessons.length, 'Aulas', 'book', 'violet')}
          {@render stat(enrollments, 'Matrículas', 'cap', 'green')}
        </div>
        <h2 class="section-title">Próximas aulas</h2>
        {@render cards(upcoming, 'Nenhuma aula agendada. Crie uma no botão “Aula”.')}
      {:else if page.id === 'alunos'}
        <input class="search" type="search" placeholder="Buscar aluno" aria-label="Buscar aluno" bind:value={studentSearch} />
        <div class="panel">
          {#each foundStudents as student (student.id)}
            {const count = $derived(lessonCounts[student.id] ?? 0)}
            <div class="person">
              <span class="avatar">{initials(student)}</span>
              <strong>{fullName(student)}</strong>
              <span class="count">{plural(count, 'aula')}</span>
              <div class="person-actions">
                <button type="button" class="btn icon-only" title="Editar" aria-label="Editar {fullName(student)}"
                  onclick={() => (dialog = { type: 'student', student })}><Icon name="edit" /></button>
                <button type="button" class="btn icon-only delete" title="Excluir" aria-label="Excluir {fullName(student)}"
                  onclick={() => (dialog = { type: 'delete', student, lessonCount: count })}><Icon name="trash" /></button>
              </div>
            </div>
          {:else}
            <p class="empty">{students.length ? 'Nenhum aluno encontrado.' : 'Nenhum aluno cadastrado ainda.'}</p>
          {/each}
        </div>
      {:else}
        <input class="search" type="search" placeholder="Buscar aula" aria-label="Buscar aula" bind:value={lessonSearch} />
        {@render cards(foundLessons, lessons.length ? 'Nenhuma aula encontrada.' : 'Nenhuma aula criada ainda.')}
      {/if}
    </main>
  </div>

  {#if dialog?.type === 'student'}
    <StudentDialog student={dialog.student} onclose={close} onsaved={saved} />
  {:else if dialog?.type === 'delete'}
    <DeleteDialog student={dialog.student} lessonCount={dialog.lessonCount} onclose={close} onsaved={saved} />
  {:else if dialog?.type === 'lesson'}
    <LessonDialog onclose={close} onsaved={saved} />
  {:else if dialog?.type === 'assign'}
    <AssignDialog lesson={dialog.lesson} {students} onclose={close} onsaved={saved} />
  {/if}
{/if}

<div id="toast" role="status" aria-live="polite">{toast}</div>
