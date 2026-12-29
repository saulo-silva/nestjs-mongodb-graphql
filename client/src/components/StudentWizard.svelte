<script lang="ts">
  import { untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { graphql } from '../lib/api';
  import { fullName, initials, isPast, period, plural } from '../lib/format';
  import type { DialogProps, Lesson, Student } from '../lib/types';
  import DateBadge from './DateBadge.svelte';
  import Icon from './Icon.svelte';
  import PickList from './PickList.svelte';
  import Wizard from './Wizard.svelte';

  interface Props extends DialogProps {
    student?: Student;
    // Só aulas ativas: as arquivadas não aceitam matrículas.
    lessons: Lesson[];
  }
  let { student, lessons, onclose, onsaved }: Props = $props();

  // Limite de matrículas por operação no servidor.
  const MAX_LESSONS = 200;
  const steps = [
    { title: 'Dados do aluno', hint: 'Nome e sobrenome' },
    { title: 'Aulas', hint: 'Escolha as matrículas' },
    { title: 'Revisão', hint: 'Confira e confirme' },
  ];

  // Cópia inicial: o wizard é recriado a cada abertura.
  const original = untrack(() => ({
    firstName: student?.firstName ?? '',
    lastName: student?.lastName ?? '',
    lessonIds: lessons.filter((l) => l.students.some((s) => s.id === student?.id)).map((l) => l.id),
  }));

  let firstName = $state(original.firstName);
  let lastName = $state(original.lastName);
  const selected = new SvelteSet(original.lessonIds);

  const draft = $derived({ id: '', firstName: firstName.trim(), lastName: lastName.trim() });
  // Próximas primeiro; as que já terminaram vão para o fim.
  const ordered = $derived([...lessons.filter((l) => !isPast(l)), ...lessons.filter(isPast)]);
  const chosen = $derived(ordered.filter((l) => selected.has(l.id)));
  const added = $derived(chosen.filter((l) => !original.lessonIds.includes(l.id)));
  const removed = $derived(ordered.filter((l) => original.lessonIds.includes(l.id) && !selected.has(l.id)));
  const dirty = $derived(
    firstName !== original.firstName || lastName !== original.lastName || added.length > 0 || removed.length > 0,
  );

  function validate(step: number) {
    if (step === 0 && !(draft.firstName && draft.lastName)) return 'Preencha o nome e o sobrenome para continuar.';
    if (step === 1 && Math.max(added.length, removed.length) > MAX_LESSONS) {
      return `Altere no máximo ${MAX_LESSONS} aulas por vez.`;
    }
  }

  async function save() {
    // Lido antes do await: a prop deixa de existir se o wizard for desmontado.
    const message = student ? 'Aluno atualizado.' : 'Aluno cadastrado.';
    const input = {
      firstName: draft.firstName,
      lastName: draft.lastName,
      enrollIn: added.map((l) => l.id),
    };
    if (student) {
      await graphql(`mutation ($input: UpdateStudentInput!) { updateStudent(updateStudentInput: $input) { id } }`, {
        input: { ...input, id: student.id, unenrollFrom: removed.map((l) => l.id) },
      });
    } else {
      await graphql(`mutation ($input: CreateStudentInput!) { createStudent(createStudentInput: $input) { id } }`, { input });
    }
    await onsaved(message);
  }
</script>

{#snippet lessonInfo(lesson: Lesson)}
  <DateBadge value={lesson.startDate} />
  <span class="pick-info">
    <strong>{lesson.name}</strong>
    <span class="muted">{period(lesson.startDate, lesson.endDate)}</span>
  </span>
{/snippet}

<Wizard title={student ? 'Editar aluno' : 'Novo aluno'} saveLabel={student ? 'Salvar alterações' : 'Cadastrar aluno'}
  {steps} {dirty} {validate} {onclose} onsave={save}>
  {#snippet preview()}
    <div class="id-card-top"><span>Escola</span><span>Aluno</span></div>
    <div class="id-card-body">
      <span class="id-photo">{#if initials(draft)}{initials(draft)}{:else}<Icon name="users" />{/if}</span>
      <strong class={{ placeholder: !fullName(draft).trim() }}>{fullName(draft).trim() || 'Nome do aluno'}</strong>
    </div>
    <div class="id-card-foot">{selected.size ? plural(selected.size, 'aula') : 'Nenhuma aula ainda'}</div>
  {/snippet}

  {#snippet content(step, goTo, busy)}
    {#if step === 0}
      <h2>{student ? 'Atualize os dados do aluno' : 'Quem está chegando?'}</h2>
      <p class="muted lead">É assim que o nome aparece nas listas e nas aulas.</p>
      <div class="wizard-fields">
        <label>Nome <input data-focus bind:value={firstName} required maxlength="100" autocomplete="off" placeholder="Ex.: Marina" /></label>
        <label>Sobrenome <input bind:value={lastName} required maxlength="100" autocomplete="off" placeholder="Ex.: Oliveira" /></label>
      </div>
    {:else if step === 1}
      <h2 data-focus tabindex="-1">Em quais aulas {draft.firstName} entra?</h2>
      <p class="muted lead">Marque quantas quiser. Também dá para deixar para depois.</p>
      {#if lessons.length}
        <PickList items={ordered} {selected} text={(l) => l.name} searchLabel="Buscar aula" selectedWord="selecionada" row={lessonInfo}
          details={(l) => `${plural(l.students.length, 'aluno')}${isPast(l) ? ' · já encerrada' : ''}`} />
      {:else}
        <div class="wizard-empty">
          <span class="badge violet"><Icon name="book" /></span>
          <strong>Ainda não há aulas ativas</strong>
          <p class="muted">Continue o cadastro e faça a matrícula quando criar a primeira aula.</p>
        </div>
      {/if}
    {:else}
      <h2 data-focus tabindex="-1">Tudo certo com {draft.firstName}?</h2>
      <p class="muted lead">Nada foi salvo ainda. Confira antes de confirmar.</p>
      <section class="review">
        <header><h3>Aluno</h3><button type="button" class="link" disabled={busy} onclick={() => goTo(0)}>Alterar dados</button></header>
        <div class="review-row"><span class="avatar">{initials(draft)}</span><strong>{fullName(draft)}</strong></div>
      </section>
      <section class="review">
        <header><h3>{plural(chosen.length, 'aula')}</h3><button type="button" class="link" disabled={busy} onclick={() => goTo(1)}>Alterar aulas</button></header>
        {#each chosen as lesson (lesson.id)}
          <div class="review-row">
            {@render lessonInfo(lesson)}
            {#if student && added.includes(lesson)}<span class="tag new">Nova</span>{/if}
          </div>
        {:else}
          <p class="muted">Sem matrículas em aulas ativas.</p>
        {/each}
      </section>
      {#if removed.length}
        <section class="review">
          <header><h3>Matrículas que serão removidas</h3></header>
          {#each removed as lesson (lesson.id)}
            <div class="review-row">{@render lessonInfo(lesson)}<span class="tag gone">Sai</span></div>
          {/each}
        </section>
      {/if}
    {/if}
  {/snippet}
</Wizard>
