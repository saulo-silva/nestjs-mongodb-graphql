<script lang="ts">
  import { onMount } from 'svelte';
  import ArchiveDialog from './components/ArchiveDialog.svelte';
  import AssignDialog from './components/AssignDialog.svelte';
  import DeleteDialog from './components/DeleteDialog.svelte';
  import Icon, { type IconName } from './components/Icon.svelte';
  import LessonCard from './components/LessonCard.svelte';
  import LessonWizard from './components/LessonWizard.svelte';
  import Login from './components/Login.svelte';
  import StudentWizard from './components/StudentWizard.svelte';
  import { graphql, hasSession, logout, setLessonArchived, whenSessionExpires } from './lib/api';
  import { fullName, initials, isPast, matches, plural } from './lib/format';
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
  let showArchived = $state(false);
  let toastTimer: number;

  const page = $derived(pages.find((p) => `#${p.id}` === hash) ?? pages[0]);
  const sorted = $derived([...lessons].sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate)));
  const active = $derived(sorted.filter((l) => !l.archived));
  const archived = $derived(sorted.filter((l) => l.archived));
  const listed = $derived(showArchived ? archived : active);
  const upcoming = $derived(active.filter((l) => !isPast(l)).slice(0, 6));
  const enrollments = $derived(active.reduce((total, l) => total + l.students.length, 0));
  const sortedStudents = $derived([...students].sort((a, b) => fullName(a).localeCompare(fullName(b), 'pt-BR')));
  const foundStudents = $derived(sortedStudents.filter((s) => matches(fullName(s), studentSearch)));
  const foundLessons = $derived(listed.filter((l) => matches(l.name, lessonSearch)));

  // Aulas ativas por aluno, numa única passada.
  const lessonCounts = $derived.by(() => {
    const counts: Record<string, number> = {};
    for (const s of active.flatMap((l) => l.students)) counts[s.id] = (counts[s.id] ?? 0) + 1;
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
        lessons { id name startDate endDate archived students { id firstName lastName } }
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

  function confirmStudentDeletion(student: Student) {
    // Inclui as arquivadas: a exclusão também remove essas matrículas.
    const count = lessons.filter((l) => l.students.some((s) => s.id === student.id)).length;
    const enrolled = count ? ` e a matrícula em ${plural(count, 'aula')} será removida` : '';
    dialog = {
      type: 'delete',
      title: 'Excluir aluno?',
      message: `${fullName(student)} será excluído${enrolled}. Não dá para desfazer.`,
      mutation: 'deleteStudent',
      id: student.id,
      done: 'Aluno excluído.',
    };
  }

  function confirmLessonDeletion(lesson: Lesson) {
    const count = lesson.students.length;
    const enrolled = count ? ` junto com ${plural(count, 'matrícula')}` : '';
    const hint = lesson.archived ? '' : ' Para só tirar da lista, prefira arquivar.';
    dialog = {
      type: 'delete',
      title: 'Excluir aula?',
      message: `“${lesson.name}” será excluída${enrolled}. Não dá para desfazer.${hint}`,
      mutation: 'deleteLesson',
      id: lesson.id,
      done: 'Aula excluída.',
    };
  }

  // Sem confirmação: restaurar não remove nada e pode ser desfeito arquivando.
  async function restore(lesson: Lesson) {
    try {
      await setLessonArchived(lesson.id, false);
    } catch (failure) {
      // Com a sessão expirada, a tela de login já mostra o motivo.
      if (loggedIn) showToast((failure as Error).message);
      return;
    }
    showToast('Aula restaurada.');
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
      <LessonCard
        {lesson}
        onassign={() => (dialog = { type: 'assign', lesson })}
        onedit={() => (dialog = { type: 'lesson', lesson })}
        onarchive={() => (dialog = { type: 'archive', lesson })}
        onrestore={() => restore(lesson)}
        ondelete={() => confirmLessonDeletion(lesson)}
      />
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
          {@render stat(active.length, 'Aulas', 'book', 'violet')}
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
                  onclick={() => confirmStudentDeletion(student)}><Icon name="trash" /></button>
              </div>
            </div>
          {:else}
            <p class="empty">{students.length ? 'Nenhum aluno encontrado.' : 'Nenhum aluno cadastrado ainda.'}</p>
          {/each}
        </div>
      {:else}
        <div class="filters">
          <input class="search" type="search" placeholder="Buscar aula" aria-label="Buscar aula" bind:value={lessonSearch} />
          <div class="segmented" role="group" aria-label="Situação das aulas">
            <button type="button" aria-pressed={!showArchived} onclick={() => (showArchived = false)}>Ativas ({active.length})</button>
            <button type="button" aria-pressed={showArchived} onclick={() => (showArchived = true)}>Arquivadas ({archived.length})</button>
          </div>
        </div>
        {@render cards(
          foundLessons,
          listed.length ? 'Nenhuma aula encontrada.' : showArchived ? 'Nenhuma aula arquivada.' : 'Nenhuma aula ativa. Crie uma no botão “Aula”.',
        )}
      {/if}
    </main>
  </div>

  {#if dialog?.type === 'student'}
    <StudentWizard student={dialog.student} lessons={active} onclose={close} onsaved={saved} />
  {:else if dialog?.type === 'delete'}
    <DeleteDialog {...dialog} onclose={close} onsaved={saved} />
  {:else if dialog?.type === 'lesson'}
    <LessonWizard lesson={dialog.lesson} students={sortedStudents} onclose={close} onsaved={saved} />
  {:else if dialog?.type === 'archive'}
    <ArchiveDialog lesson={dialog.lesson} onclose={close} onsaved={saved} />
  {:else if dialog?.type === 'assign'}
    <AssignDialog lesson={dialog.lesson} {students} onclose={close} onsaved={saved} />
  {/if}
{/if}

<div id="toast" role="status" aria-live="polite">{toast}</div>
